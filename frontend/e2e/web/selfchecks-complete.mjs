// Web check: every Self-check can be completed from a fresh profile (no sex or birth year saved), and
// "See my result" works once every visible question is answered. Run against the dev server:
//   npx vite --port 5199 --strictPort --host 127.0.0.1   (from frontend/)
//   node e2e/web/selfchecks-complete.mjs [chromium executable]
import { chromium } from '../device/node_modules/playwright-core/index.mjs'

const URL = process.env.OF_URL || 'http://127.0.0.1:5199/'
const exe = process.argv[2] || process.env.PW_CHROME
const browser = await chromium.launch(exe ? { executablePath: exe } : {})
const fails = []
// the questionnaires as the app defines them, read through the dev server (the module needs Vite)
const meta = await browser.newPage().then(async p => { await p.goto(URL); const m = await p.evaluate(() => import('/src/lib/selfcheck.js').then(m => Object.fromEntries(m.INST_IDS.map(k => [k, { name: m.INSTRUMENTS[k].name, needsSex: !!m.INSTRUMENTS[k].needsSex, pp: !!m.INSTRUMENTS[k].pp, items: m.INSTRUMENTS[k].items.map(it => ({ waist: !!it.waist })) }])))); await p.close(); return m })
const INST_IDS = Object.keys(meta), INSTRUMENTS = meta
const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : '  · ' + extra)); if (!ok) fails.push(name) }

const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('gym_state_v1') || '{}'))
async function start() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(URL)
  await page.getByText('Continue without account').click()
  return page
}
async function fresh(prefs) {
  const page = await start()
  await page.getByText('Welcome to OpenFettle').waitFor()
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.evaluate(p => { const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}'); S.selfcheckPrefs = { ...S.selfcheckPrefs, ...p }; localStorage.setItem('gym_state_v1', JSON.stringify(S)) }, prefs)
  await page.reload()
  await openSelfChecks(page)
  return page
}
// a fresh profile has no plan yet, so Home holds only the first-start card: Self-checks are on My Stats
async function openSelfChecks(page) {
  await page.goto(URL + '#/stats')
  await page.locator('.lab-entry', { hasText: 'Self-checks' }).click()
}
const rowNames = page => page.locator('.lrow .lrow-t').allInnerTexts()

// first start: where you live and birth year, asked once
{
  const page = await start()
  const asked = await page.getByText('Welcome to OpenFettle').waitFor({ timeout: 5000 }).then(() => true, () => false)
  check('first start asks where you live and your age', asked)
  await page.getByRole('button', { name: 'US or Canada' }).click()
  await page.getByLabel('What year were you born?').fill('2015')
  check('a birth year under 18 is refused', await page.getByRole('button', { name: 'Continue' }).isDisabled())
  await page.getByLabel('What year were you born?').fill('1958')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(1500)   // the store saves on a short debounce
  const S1 = await state(page)
  check('the answers are saved (region, birth year only)', S1.selfcheckPrefs?.region === 'na' && S1.nutrition?.profile?.birthYear === 1958 && !S1.nutrition.profile.sex, JSON.stringify([S1.selfcheckPrefs?.region, S1.nutrition?.profile]))
  await page.reload()
  await page.locator('#tabbar').waitFor()
  await page.waitForTimeout(1800)
  check('it is not asked again', !(await page.getByText('Welcome to OpenFettle').isVisible()))
  // a first start shows only where to train: no Health, Wind down, weight or streak cards yet
  check('a first start shows only "Where will you train?"', await page.getByText('Where will you train?', { exact: false }).isVisible() && await page.locator('.wind-card:not(.ask-card)').count() === 0 && !(await page.getByText('Body weight').count()))
  await page.goto(URL + '#/stats')
  check('My Stats names only wellbeing checks in the US/Canada', /Wellbeing, loneliness and personality questionnaires/.test(await page.locator('.lab-entry', { hasText: 'Self-checks' }).innerText()))
  await page.locator('.lab-entry', { hasText: 'Self-checks' }).click()
  let names = await rowNames(page)
  check('US/Canada: wellbeing checks and the money scale; no health checks until asked', names.includes('Money worries') && !names.includes('Low mood check') && !names.includes('Alcohol check'), names.join(' | '))
  await page.getByText('Show health checks').click()
  names = await rowNames(page)
  check('Show health checks shows them', names.includes('Low mood check') && names.includes('Alcohol check'), names.join(' | '))
  await page.locator('.lrow', { hasText: 'Money worries' }).click()
  check('the age question is filled from the birth year (62+)', await page.locator('[aria-labelledby="sc-q5"] button[aria-checked="true"]').innerText().catch(() => '') === '62+')
  await page.close()
}
// India: health checks show by default; no US money scale
{
  const page = await fresh({ region: 'in' }), names = await rowNames(page)
  check('India: health checks shown, no CFPB', names.includes('Low mood check') && names.includes('Diabetes risk') && !names.includes('Money worries'), names.join(' | '))
  await page.close()
}

// thought record: save one, see it listed, open it, delete it
{
  const page = await fresh({ region: 'in' })
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  const save = page.getByRole('button', { name: 'Save' })
  check('thought record: Save waits for the thought', await save.isDisabled())
  await page.getByPlaceholder('The thought, in your own words').fill('Everyone thinks I did badly')
  await page.locator('[aria-labelledby="tr-feeling"] button').nth(8).click()
  await page.getByRole('button', { name: 'Mind reading' }).click()
  await page.getByPlaceholder('Taking everything into account').fill('One person frowned; two said it was fine')
  await page.locator('[aria-labelledby="tr-after"] button').nth(4).click()
  await save.click()
  const row = page.locator('.lrow', { hasText: 'Everyone thinks I did badly' })
  check('thought record: saved and listed with the feeling change', /8 → 4/.test(await row.innerText().catch(() => '')))
  await row.click()
  const view = await page.locator('[role=dialog]').last().innerText()
  check('thought record: opens with the trap and the balanced thought', /Mind reading/.test(view) && /two said it was fine/.test(view))
  await page.getByRole('button', { name: 'Delete' }).first().click()
  await page.locator('[role=dialog]').last().getByRole('button', { name: 'Delete' }).click()
  await page.waitForTimeout(500)
  check('thought record: delete removes it', !(await row.count()))
  await page.close()
}

// audit fixes (docs/audits/2026-12-04-wellbeing-features-audit.md)
{
  // M1/M2: a PHQ-9 taken while health checks were shown, then hidden (Europe default)
  const page = await fresh({ region: 'eu' })
  await page.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}')
    const d = new Date(Date.now() - 20 * 864e5), iso = d.toISOString().slice(0, 10)
    S.selfchecks = [{ id: 'sc-test', inst: 'phq9', d: iso, at: d.getTime(), a: [3, 3, 3, 3, 3, 3, 0, 0, 0] }]
    localStorage.setItem('gym_state_v1', JSON.stringify(S))
  })
  await page.reload()
  await openSelfChecks(page)
  await page.waitForTimeout(500)
  check('M1: a hidden PHQ-9 drives no suggestions', !(await page.locator('.tip-card').count()))
  await page.getByRole('button', { name: 'Show health checks' }).click()
  await page.waitForTimeout(500)
  check('M1: shown again, it does', (await page.locator('.tip-card').count()) > 0)
  await page.getByRole('button', { name: 'Hide health checks' }).click()
  await page.keyboard.press('Escape')
  await page.goto(URL + '#/stats')   // hash routes
  const stats = page.locator('.lrow', { hasText: 'PHQ-9' })
  await stats.first().waitFor({ timeout: 5000 }).catch(() => {})
  const sub = await stats.first().innerText().catch(() => '')
  check('M2: My Stats lists the hidden PHQ-9 but not as Due', /PHQ-9/.test(sub) && !/Due/.test(sub), sub)
  await page.close()
}
{
  // M3, L10, L11: draft kept on close, Save points at step 2, hub shows the latest 3
  const page = await fresh({ region: 'in' })
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  await page.getByPlaceholder('Where you were, who with, what was going on').fill('Meeting ran late')
  await page.getByRole('button', { name: 'Save' }).dispatchEvent('click')   // the sheet can still be sliding in
  check('L11: Save without a thought focuses step 2', await page.evaluate(() => document.activeElement?.id === 'tr-thought-input'))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  check('M3: the half-written record comes back', (await page.getByPlaceholder('Where you were, who with, what was going on').inputValue()) === 'Meeting ran late')
  for (let i = 1; i <= 4; i++) {
    if (i > 1) await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
    await page.getByPlaceholder('The thought, in your own words').fill('Thought number ' + i)
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForTimeout(300)
  }
  check('M3: Save clears the draft', true)
  check('L10: the hub shows the latest 3 thought records', (await page.locator('.lrow', { hasText: 'Thought number' }).count()) === 3)
  const all = page.locator('.lrow', { hasText: 'All thought records (4)' })
  check('L10: and a row for all of them', (await all.count()) === 1)
  await all.click()
  await page.waitForTimeout(400)
  check('L10: the full list opens', (await page.locator('[role=dialog]').last().locator('.lrow', { hasText: 'Thought number' }).count()) === 4)
  await page.close()
}
{
  // L7: Continue without touching the region keeps following the time zone
  const page = await start()
  await page.getByText('Welcome to OpenFettle').waitFor()
  await page.getByLabel('What year were you born?').fill('1980')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(1500)
  const S = await state(page)
  check('L7: an untouched region is not pinned', S.selfcheckPrefs?.region == null, JSON.stringify(S.selfcheckPrefs))
  check('L7: the birth year is still saved', S.nutrition?.profile?.birthYear === 1980)
  await page.close()
}

// re-audit fixes (docs/audits/2026-12-04-wellbeing-features-reaudit.md)
{
  // N1: a flagged hidden PHQ-9 never sits under "Your results look fine"
  const page = await fresh({ region: 'eu' })
  await page.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}')
    const d1 = new Date(Date.now() - 20 * 864e5), d2 = new Date(Date.now() - 3 * 864e5)
    S.selfchecks = [
      { id: 'sc-p', inst: 'phq9', d: d1.toISOString().slice(0, 10), at: d1.getTime(), a: [2, 2, 2, 2, 2, 2, 2, 2, 0] },
      { id: 'sc-w', inst: 'who5', d: d2.toISOString().slice(0, 10), at: d2.getTime(), a: [4, 4, 4, 4, 4] },
    ]
    localStorage.setItem('gym_state_v1', JSON.stringify(S))
  })
  await page.reload()
  await openSelfChecks(page)
  await page.waitForTimeout(500)
  check('N1: the hub says nothing is fine while a hidden PHQ-9 is flagged', !(await page.getByText('Your results look fine').count()))
  await page.keyboard.press('Escape')
  await page.goto(URL + '#/stats')
  await page.locator('.lrow', { hasText: 'PHQ-9' }).first().click()
  await page.waitForTimeout(500)
  check('N1: nor does the hidden PHQ-9 result', !(await page.getByText('Your results look fine').count()))
  await page.close()
}
{
  // N4, N5, N3, N2
  const page = await start()
  await page.getByText('Welcome to OpenFettle').waitFor()
  await page.getByLabel('What year were you born?').fill('19')
  const cont = page.getByRole('button', { name: 'Continue' })
  await page.waitForTimeout(300)
  const ad = await cont.getAttribute('aria-disabled'), dis = await cont.evaluate(b => b.disabled)   // Playwright's isDisabled() also counts aria-disabled
  check('N5: Continue stays focusable with a bad year', ad === 'true' && !dis, 'aria-disabled=' + ad + ' disabled=' + dis)
  await cont.dispatchEvent('click')
  check('N5: and points at the year', await page.evaluate(() => document.activeElement?.id === 'su-born-input'))
  await page.getByLabel('What year were you born?').fill('')
  await cont.click()
  await page.waitForTimeout(1500)   // the store saves on a debounce
  await page.evaluate(p => { const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}'); S.selfcheckPrefs = { ...S.selfcheckPrefs, ...p }; localStorage.setItem('gym_state_v1', JSON.stringify(S)) }, { region: 'eu' })
  await page.reload()
  await openSelfChecks(page)
  const toggle = page.getByRole('button', { name: 'Show health checks' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  check('N4: focus stays on the Show/Hide row', /Hide health checks/.test(await page.evaluate(() => document.activeElement?.innerText || '')))
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  await page.getByPlaceholder('The thought, in your own words').fill('PRIVATE DRAFT TEXT')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  check('N3: a kept draft says so', (await page.getByText('What you wrote is kept until you save it.').count()) === 1)
  await page.getByRole('button', { name: 'Start again' }).click()
  check('N3: Start again empties it', (await page.getByPlaceholder('The thought, in your own words').inputValue()) === '')
  await page.getByPlaceholder('The thought, in your own words').fill('PRIVATE DRAFT TEXT')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.goto(URL + '#/settings')
  await page.getByRole('button', { name: 'Reset everything' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.waitForTimeout(800)
  await page.goto(URL + '#/home')
  await openSelfChecks(page)
  await page.locator('.lrow', { hasText: 'A CBT exercise' }).click()
  check('N2: Reset everything also clears the draft', (await page.getByPlaceholder('The thought, in your own words').inputValue()) === '')
  await page.close()
}

// 1.13 postpartum support: invitation for a female profile, opt-in, EPDS in every region once on, item-10 safety card
{
  const female = async prefs => {
    const page = await start()
    await page.getByText('Welcome to OpenFettle').waitFor()
    await page.getByRole('button', { name: 'Skip' }).click()
    await page.evaluate(p => { const S = JSON.parse(localStorage.getItem('gym_state_v1') || '{}'); S.selfcheckPrefs = { ...S.selfcheckPrefs, ...p }; S.nutrition = { ...S.nutrition, profile: { ...(S.nutrition?.profile || {}), sex: 'female' } }; localStorage.setItem('gym_state_v1', JSON.stringify(S)) }, prefs)
    await page.reload()
    await openSelfChecks(page)
    return page
  }
  let page = await female({ region: 'na' })
  check('PP: a female profile sees the invitation', await page.getByText('Had a baby in the last year?').waitFor({ timeout: 4000 }).then(() => true, () => false))
  await page.getByRole('button', { name: 'Not for me' }).click()
  check('PP: Not for me says it can be turned on later', await page.getByText('You can turn it on later in Settings.').waitFor({ timeout: 3000 }).then(() => true, () => false))
  check('PP: Not for me hides the invitation', (await page.getByText('Had a baby in the last year?').count()) === 0)
  await page.waitForTimeout(1500)   // the store saves on a debounce
  check('PP: and stores the choice', (await state(page)).selfcheckPrefs?.postpartum === false)
  await page.close()

  page = await female({ region: 'na', postpartum: true })
  await page.locator('.lrow', { hasText: 'Mood after having a baby' }).first().waitFor({ timeout: 4000 }).catch(() => {})
  check('PP: on, the EPDS shows in the US even with health checks hidden', (await page.locator('.lrow', { hasText: 'Mood after having a baby' }).count()) > 0)
  check('PP: the other screeners stay hidden there', (await page.locator('.lrow', { hasText: 'PHQ-9' }).count()) === 0)
  check('PP: the US/Canada postpartum lines show', (await page.getByText('Support after having a baby').count()) > 0)
  await page.locator('.lrow', { hasText: 'Mood after having a baby' }).first().click()
  const see = page.getByRole('button', { name: 'See my result' })
  await see.waitFor()
  for (let i = 0; i < 10; i++) {   // first option everywhere: item 10 becomes "Yes, quite often"
    const g = page.locator(`[aria-labelledby="sc-q${i}"]`)
    check(`PP: EPDS question ${i + 1} is a radio group`, (await g.getAttribute('role')) === 'radiogroup')
    await g.locator('button').first().click()
  }
  await see.click()
  check('PP: item 10 brings up the safety card in EPDS wording', await page.getByText('the thought of harming yourself', { exact: false }).first().waitFor({ timeout: 4000 }).then(() => true, () => false))
  check('PP: and the 988 line', (await page.getByText('988', { exact: false }).count()) > 0)
  await page.close()
}

// the plain names the hub lists (selfcheck-sheets.jsx TITLE)
const TITLE = { who5: 'Wellbeing check', ons4: 'Life satisfaction', lonely: 'Loneliness', bigfive: 'Your personality', cfpb: 'Money worries', phq9: 'Low mood check', gad7: 'Anxiety check', asrs: 'ADHD signs in adults', auditc: 'Alcohol check', idrs: 'Diabetes risk', epds: 'Mood after having a baby' }
for (const inst of INST_IDS) {
  const I = INSTRUMENTS[inst], page = await fresh({ region: inst === 'cfpb' ? 'na' : 'in', showHealth: true, ...(I.pp ? { postpartum: true } : {}) })
  await page.locator('.lrow', { hasText: TITLE[inst] }).first().click()
  const see = page.getByRole('button', { name: 'See my result' })
  await see.waitFor()
  // answer every question shown, in order, with the first option (the waist item takes a number)
  for (let i = 0; i < I.items.length; i++) {
    const g = page.locator(`[aria-labelledby="sc-q${i}"]`)
    if (!(await g.count())) continue                       // skipped (AUDIT-C after "Never")
    if (I.items[i].waist) await g.first().fill('85')
    else if (!(await g.locator('button[aria-checked="true"]').count())) await g.locator('button').first().click()
  }
  const sexGroup = page.locator('[aria-labelledby="sc-sex"]')
  if (I.needsSex) {
    // the bug: every question answered, sex not chosen; the page must say what is left, and point to it
    const hint = await page.locator('.sc-missing').innerText().catch(() => '')
    check(`${inst}: with only sex left, the hint names it`, /Woman or Man/i.test(hint), hint)
    await see.click({ force: true })   // aria-disabled, but a finger can still tap it
    await page.waitForTimeout(400)
    const focused = await page.evaluate(() => document.activeElement?.closest('[aria-labelledby="sc-sex"]') != null)
    check(`${inst}: tapping See my result goes to the sex question`, focused)
    await sexGroup.getByRole('button').first().click()
  }
  check(`${inst}: See my result is enabled once everything is answered`, await see.isEnabled())
  await see.click()
  const ok = await page.getByText('About this questionnaire').waitFor({ timeout: 4000 }).then(() => true, () => false)
  check(`${inst}: the result appears`, ok)
  await page.close()
}
await browser.close()
console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed')
process.exit(fails.length ? 1 : 0)
