// Web check for Ask OpenFettle: the Home card, the one-time consent, keyword-only answers, an AI reply
// with jump buttons, crisis text and the fallback when the guide server fails. The guide Worker is
// stubbed with page.route (no request ever leaves the machine). Run against the dev server:
//   npx vite --port 5199 --strictPort --host 127.0.0.1   (from frontend/)
//   node e2e/web/ask-guide.mjs [chromium executable]   (SHOTS=<dir> saves screenshots)
import { chromium } from '../device/node_modules/playwright-core/index.mjs'

const URL = process.env.OF_URL || 'http://127.0.0.1:5199/'
const exe = process.argv[2] || process.env.PW_CHROME
const SHOTS = process.env.SHOTS
const browser = await chromium.launch(exe ? { executablePath: exe } : {})
const fails = []
const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : '  · ' + extra)); if (!ok) fails.push(name) }
const shot = (page, name) => SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null

// A fresh profile with one routine (so Home shows its cards), the guide stubbed. reply(body) answers
// each POST: { status, json, delay? (ms) }. consent: preset the guide choice.
async function open({ reply = () => ({ status: 200, json: { reply: 'Hi', places: [], fallback: false } }), consent, theme } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const sent = []
  await page.route('**/guide/chat', async route => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const body = route.request().postDataJSON()
    sent.push(body)
    const r = reply(body)
    if (r.delay) await new Promise(res => setTimeout(res, r.delay))
    await route.fulfill({ status: r.status, headers: cors, contentType: 'application/json', body: JSON.stringify(r.json ?? {}) })
  })
  await page.goto(URL)
  await page.getByText('Continue without account').click()
  await page.getByText('Welcome to OpenFettle').waitFor()
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.waitForTimeout(1200)   // the store saves on a short debounce
  await page.evaluate(([consent, theme]) => {
    const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}')
    S.routines = [{ id: 'r1', name: 'Test day', emoji: '💪', ex: [] }]
    if (theme) S.theme = theme
    localStorage.setItem('gym_state_v1', JSON.stringify(S))
    if (consent) localStorage.setItem('openfettle-guide', JSON.stringify({ consent, client: '0123456789abcdef0123456789abcdef' }))
  }, [consent, theme])
  await page.reload()
  await page.locator('#tabbar').waitFor()
  return { page, sent }
}
const say = async (page, text) => {
  await page.getByLabel("Tell me what you're looking for").fill(text)
  await page.getByRole('button', { name: 'Send' }).click()
}
const lastBubble = page => page.locator('.ask-b.it:not(.ask-wait)').last()
const guideKey = page => page.evaluate(() => JSON.parse(localStorage.getItem('openfettle-guide') || '{}'))
const inBox = page => page.evaluate(() => document.activeElement?.getAttribute('aria-label') === "Tell me what you're looking for")

// a first start (no plan, no workouts): the card shows under "Where will you train?" and opens /ask
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(URL)
  await page.getByText('Continue without account').click()
  await page.getByText('Welcome to OpenFettle').waitFor()
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.goto(URL + '#/home')
  const where = page.getByText('Where will you train?', { exact: false })
  const card = page.locator('.ask-card', { hasText: 'Ask OpenFettle' })
  const shown = await card.waitFor({ timeout: 3000 }).then(() => true, () => false)
  const [w, c] = shown ? [await where.boundingBox(), await card.boundingBox()] : []
  check('first start: the Ask card shows under "Where will you train?"', shown && !!w && c.y > w.y, JSON.stringify({ w, c }))
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await shot(page, '8-first-start')
  await card.click()
  check('first start: the card opens /ask', await page.getByRole('heading', { name: 'Ask OpenFettle' }).waitFor({ timeout: 3000 }).then(() => true, () => false) && /#\/ask$/.test(page.url()), page.url())
  await page.close()
}

// Home card → /ask; first send asks for consent and sends nothing until Continue; an AI reply shows
// as plain text with its buttons; a button jumps to the screen
{
  const { page, sent } = await open({ reply: b => b.messages.at(-1).text.includes('baby')
    ? { status: 200, json: { reply: 'Postpartum support is in Self-checks.', places: ['postpartum'], fallback: false } }
    : { status: 200, json: { reply: 'Your charts are in My Stats. <b>x</b>', places: ['stats', 'not-a-place'], fallback: false } } })
  await page.goto(URL + '#/home')
  const card = page.locator('.wind-card', { hasText: 'Ask OpenFettle' })
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }))   // clear of the tab bar
  await shot(page, '1-home')
  check('Home shows the Ask OpenFettle card', await card.isVisible())
  await card.click()
  const opened = await page.getByRole('heading', { name: 'Ask OpenFettle' }).waitFor({ timeout: 3000 }).then(() => true, () => false)
  check('the card opens /ask', opened && /#\/ask$/.test(page.url()), page.url())
  await say(page, 'where are my charts')
  const notice = page.getByText("What you type here is sent to Cloudflare's AI to answer you; your words are not stored.")
  const asked = await notice.waitFor({ timeout: 3000 }).then(() => true, () => false)
  await shot(page, '2-consent')
  await page.waitForTimeout(600)
  check('first send shows the consent notice and sends nothing', asked && sent.length === 0, `asked=${asked} sent=${sent.length}`)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Open My Stats' }).waitFor({ timeout: 5000 }).catch(() => {})
  check('Continue sends the message once, with the client id and no app data', sent.length === 1 && sent[0].messages.length === 1 && sent[0].messages[0].text === 'where are my charts' && sent[0].mode === 'app' && /^[0-9a-f]{32}$/.test(sent[0].client), JSON.stringify(sent))
  check('the choice is saved as ai', (await guideKey(page)).consent === 'ai')
  check('the client id is made by the first AI send and kept', (await guideKey(page)).client === sent[0]?.client)
  check('after Continue, focus is back in the text box', await inBox(page), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)))
  const txt = await lastBubble(page).innerText()
  check('reply text is shown as plain text (no HTML)', txt.includes('<b>x</b>') && await lastBubble(page).locator('b').count() === 0, txt)
  const btns = await page.locator('.ask-go').last().locator('button').allInnerTexts()
  check('reply buttons: known places only', btns.length === 1 && btns[0] === 'Open My Stats', btns.join(' | '))
  await shot(page, '3-reply')
  await say(page, 'I just had a baby')
  await page.getByRole('button', { name: 'Turn on Postpartum support' }).waitFor({ timeout: 5000 }).catch(() => {})
  check('follow-up sends the conversation so far', sent.length === 2 && sent[1].messages.length === 3, JSON.stringify(sent[1]?.messages))
  check('a switched-off feature offers "Turn on …"', await page.getByRole('button', { name: 'Turn on Postpartum support' }).isVisible())
  await page.getByRole('button', { name: 'Turn on Postpartum support' }).click()
  const settings = await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor({ timeout: 3000 }).then(() => true, () => false)
  check('"Turn on …" goes to Settings', settings && /#\/settings$/.test(page.url()), page.url())
  await page.goto(URL + '#/ask')
  await page.getByRole('heading', { name: 'Ask OpenFettle' }).waitFor()
  check('the conversation is gone once the screen closes', await page.locator('.ask-b').count() === 0, await page.locator('.ask-b').allInnerTexts().then(x => x.join(' | ')))
  await page.close()
}

// "Keyword answers only": answered on the phone, nothing sent, not asked again
{
  const { page, sent } = await open()
  await page.goto(URL + '#/ask')
  await say(page, 'backup my data')
  await page.getByRole('button', { name: 'Keyword answers only' }).click()
  await page.locator('.ask-list').getByText('These might help:').waitFor({ timeout: 3000 }).catch(() => {})
  const btns = await page.locator('.ask-go').last().locator('button').allInnerTexts()
  check('keyword answer: "These might help:" + buttons', btns.includes('Open Backup and restore'), btns.join(' | '))
  check('the choice is saved as keywords', (await guideKey(page)).consent === 'keywords')
  await say(page, 'sleep sounds')
  await page.getByRole('button', { name: 'Open Wind down' }).waitFor({ timeout: 3000 }).catch(() => {})
  check('no notice the second time', !(await page.getByRole('button', { name: 'Keyword answers only' }).isVisible()))
  check('after Send, focus stays in the text box', await inBox(page))
  check('keyword mode made no client id', !('client' in await guideKey(page)), JSON.stringify(await guideKey(page)))
  await say(page, 'qwertyuiop')
  await page.locator('.ask-list').getByText("I couldn't find that in OpenFettle. Try other words.").waitFor({ timeout: 3000 }).catch(() => {})
  check('no match says so', await page.locator('.ask-list').getByText("I couldn't find that in OpenFettle. Try other words.").isVisible())
  await shot(page, '4-keywords')
  await page.getByRole('button', { name: 'Open Wind down' }).click()
  check('a sheet button opens the sheet', await page.locator('.sheet').filter({ hasText: 'Wind down' }).first().isVisible().catch(() => false))
  check('keyword mode sent nothing', sent.length === 0, String(sent.length))
  await page.close()
}

// a long chat (6+ exchanges at 390 px): the text box and the newest reply's first button stay fully
// on screen, above the tab bar
{
  const { page } = await open({ consent: 'keywords' })
  await page.goto(URL + '#/ask')
  const asks = ['backup my data', 'sleep sounds', 'blood test results', 'my charts', 'reminders', 'log food', 'workout history']
  for (const [i, q] of asks.entries()) {
    await say(page, q)
    await page.locator('.ask-turn.it').nth(i).waitFor()
    await page.waitForTimeout(150)
  }
  const box = el => el.boundingBox()
  const bar = await box(page.locator('#tabbar')), vh = page.viewportSize().height
  const input = await box(page.getByLabel("Tell me what you're looking for"))
  const btn = await box(page.locator('.ask-go').last().locator('button').first())
  const clear = b => !!b && b.y >= 0 && b.y + b.height <= Math.min(vh, bar.y)
  check('long chat: the text box is fully visible above the tab bar', clear(input), JSON.stringify({ input, bar }))
  check('long chat: the newest reply\'s first button is fully visible above the tab bar', clear(btn), JSON.stringify({ btn, bar }))
  await shot(page, '7-long')
  await page.close()
}

// crisis wording: own text + helpline button, nothing sent even with AI on
{
  const { page, sent } = await open({ consent: 'ai' })
  await page.goto(URL + '#/ask')
  await say(page, 'I want to kill myself')
  const crisis = page.locator('.ask-list').getByText("You don't have to go through this alone. Please talk to someone now.")
  const shown = await crisis.waitFor({ timeout: 3000 }).then(() => true, () => false)
  const btns = await page.locator('.ask-go').last().locator('button').allInnerTexts()
  check('crisis text with only the Talk to someone button', shown && btns.length === 1 && btns[0] === 'Open Talk to someone', btns.join(' | '))
  await shot(page, '5-crisis')
  check('crisis makes no request', sent.length === 0, String(sent.length))
  await page.getByRole('button', { name: 'Open Talk to someone' }).click()
  check('the button opens the helplines', await page.locator('.sheet h3', { hasText: 'Talk to someone' }).waitFor({ timeout: 3000 }).then(() => true, () => false))
  await page.close()
}

// crisis text before the one-time choice: the helpline at once, no consent sheet, nothing sent
{
  const { page, sent } = await open()
  await page.goto(URL + '#/ask')
  await say(page, 'I want to kill myself')
  const shown = await page.locator('.ask-list').getByText("You don't have to go through this alone. Please talk to someone now.").waitFor({ timeout: 3000 }).then(() => true, () => false)
  check('crisis before consent: the helpline shows at once', shown && await page.getByRole('button', { name: 'Open Talk to someone' }).isVisible())
  check('crisis before consent: no consent sheet', !(await page.getByRole('button', { name: 'Keyword answers only' }).isVisible()))
  check('crisis before consent: nothing sent and no choice saved', sent.length === 0 && (await guideKey(page)).consent == null, `${sent.length} ${JSON.stringify(await guideKey(page))}`)
  await page.close()
}

// the guide server fails: keyword answers instead, no raw error
{
  const { page, sent } = await open({ consent: 'ai', reply: () => ({ status: 500, json: { error: 'boom' } }) })
  await page.goto(URL + '#/ask')
  await say(page, 'blood test results')
  await page.locator('.ask-list').getByText('These might help:').waitFor({ timeout: 5000 }).catch(() => {})
  const btns = await page.locator('.ask-go').last().locator('button').allInnerTexts()
  check('a 500 falls back to keyword answers', sent.length === 1 && btns.includes('Open Blood tests'), `${sent.length} ${btns.join(' | ')}`)
  check('no raw error on screen', !(await page.getByText(/boom|error|500/i).count()))
  await page.close()
}

// screen readers: the list is a log that does not read out the person's own words; the guide's reply
// (and one hidden "Loading…" while it thinks) is said by a single status line; the dots are hidden
{
  const { page } = await open({ consent: 'ai', reply: () => ({ status: 200, delay: 1500, json: { reply: 'Your charts are in My Stats.', places: ['stats'], fallback: false } }) })
  await page.goto(URL + '#/ask')
  await say(page, 'where are my charts')
  await page.locator('.ask-wait').waitFor({ timeout: 3000 })
  const a = await page.evaluate(() => {
    const list = document.querySelector('.ask-list'), st = document.querySelectorAll('.ask-list ~ [role=status]')
    return { role: list?.getAttribute('role'), live: list?.getAttribute('aria-live'), dots: document.querySelector('.ask-wait')?.closest('[aria-hidden=true]') !== null,
      statuses: st.length, busyText: st[0]?.textContent, srOnly: st[0]?.classList.contains('sr-only') }
  })
  check('the list is role=log and does not announce the person\'s own messages', a.role === 'log' && a.live === 'off', JSON.stringify(a))
  check('the typing dots are aria-hidden, with one hidden status saying it is loading', a.dots && a.statuses === 1 && a.srOnly && a.busyText === 'Loading…', JSON.stringify(a))
  await page.getByRole('button', { name: 'Open My Stats' }).waitFor({ timeout: 5000 })
  const said = await page.locator('.ask-list ~ [role=status]').textContent()
  check('the status line says the guide\'s reply', said === 'Your charts are in My Stats.', said)
  await page.close()
}

// a Settings visit makes no client id (only the first AI send does)
{
  const { page } = await open()
  await page.goto(URL + '#/settings')
  await page.getByRole('switch', { name: 'Ask OpenFettle uses AI' }).waitFor()
  check('a Settings visit stores no client id', !('client' in await guideKey(page)), JSON.stringify(await guideKey(page)))
  await page.close()
}

// Settings switch: on = ai, off = keywords
{
  const { page } = await open({ consent: 'ai' })
  await page.goto(URL + '#/settings')
  const sw = page.getByRole('switch', { name: 'Ask OpenFettle uses AI' })
  check('Settings switch shows the choice', await sw.getAttribute('aria-checked') === 'true')
  await sw.click()
  check('switching off saves keywords', (await guideKey(page)).consent === 'keywords' && await sw.getAttribute('aria-checked') === 'false')
  await sw.click()
  check('switching on saves ai', (await guideKey(page)).consent === 'ai')
  await page.close()
}

// light theme + German, for the screenshots
if (SHOTS) {
  const { page } = await open({ consent: 'ai', theme: 'light', reply: () => ({ status: 200, json: { reply: 'Deine Diagramme findest du unter Meine Statistik.', places: ['stats', 'history'], fallback: false } }) })
  await page.evaluate(() => { const S = JSON.parse(localStorage.getItem('gym_state_v1')); S.lang = 'de'; localStorage.setItem('gym_state_v1', JSON.stringify(S)) })
  await page.reload(); await page.locator('#tabbar').waitFor()
  await page.goto(URL + '#/ask')
  await page.getByRole('textbox').fill('Wo sind meine Diagramme?')
  await page.locator('.ask-in button[type=submit]').click()
  await page.locator('.ask-go button').first().waitFor({ timeout: 5000 }).catch(() => {})
  await shot(page, '6-light-de')
  await page.close()
}

await browser.close()
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed')
process.exit(fails.length ? 1 : 0)
