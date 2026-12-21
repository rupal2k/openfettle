// Ask OpenFettle, offline-safe (nothing reaches the guide): the Home card opens Ask; crisis words get
// the Talk to someone button at once (no notice, nothing sent); a first question shows the one-time AI
// notice, and dismissing it sends nothing; the Settings switch sets keyword-only, whose answers come
// from the phone with no client id made. Requests to the guide are counted in the page (instrument()).
// The guide's own key (localStorage, not the state file) is put back at the end.
// A real AI reply needs the deployed guide: 20b-ask-guide (--with guide).
import { waitFor } from '../lib/device.mjs'

export default {
  id: '20-ask', title: 'Ask OpenFettle: card, notice, crisis, keyword-only', fixture: 'trained',
  async run({ app, check }) {
    const p = app.page
    const say = async text => { await p.getByLabel("Tell me what you're looking for").fill(text); await app.tapButton('Send', app.main(), { after: 300 }) }
    const lastReply = () => p.locator('.ask-b.it:not(.ask-wait)').last().innerText()
    const sent = async () => (await app.record()).guide
    const saved = await app.guideKey()
    try {
      await app.setGuideKey(null)
      await app.go('home')
      await app.tap(app.main().locator('.ask-card'), { after: 800 })
      check('the Home card opens Ask OpenFettle', (await app.route()) === 'ask' && await p.getByRole('heading', { name: 'Ask OpenFettle' }).count() > 0, await app.route())

      // crisis before any choice: the helpline at once
      await say('I want to kill myself')
      const talk = app.button('Open Talk to someone', app.main())
      check('crisis words: the Talk to someone button shows at once', await waitFor(() => talk.count(), { timeout: 5000, label: 'Talk to someone' }).then(() => true, () => false))
      check('crisis words: no notice, nothing sent, no choice saved', !(await app.sheets()) && await sent() === 0 && await app.guideKey() === null, `sheets ${await app.sheets()}, sent ${await sent()}`)
      await app.tap(talk, { after: 800 })
      check('Talk to someone opens the helplines', !!(await app.waitSheet(/Talk to someone/).catch(() => '')))
      await app.closeSheets()

      // the one-time notice before a first question; dismissing it sends nothing
      await say('where do I log my meals')
      const notice = await app.waitSheet(/Cloudflare/).catch(() => '')
      check('a first question shows the AI notice with both choices', /Continue/.test(notice) && /Keyword answers only/.test(notice), notice)
      await app.closeSheets()
      check('dismissing the notice sends nothing and saves no choice', await sent() === 0 && await app.guideKey() === null)

      // keyword-only through the Settings switch (on = AI answers, off = keyword-only)
      await app.go('settings')
      const sw = app.main().getByRole('switch', { name: 'Ask OpenFettle uses AI' })
      check('Settings: the AI switch is off before any choice', await sw.getAttribute('aria-checked') === 'false')
      await app.tap(sw, { after: 300 })
      await app.tap(sw, { after: 300 })
      const k = JSON.parse(await app.guideKey() || '{}')
      check('switching it off saves keyword-only, with no client id', k.consent === 'keywords' && !('client' in k) && await sw.getAttribute('aria-checked') === 'false', JSON.stringify({ consent: k.consent, client: 'client' in k }))
      await app.go('ask')
      await say('backup my data')
      await waitFor(() => p.locator('.ask-go').count(), { timeout: 5000, label: 'a keyword answer' }).catch(() => {})
      const btns = await p.locator('.ask-go').last().locator('button').allInnerTexts().catch(() => [])
      check('keyword-only: answered on the phone, no notice', /These might help/.test(await lastReply()) && btns.includes('Open Backup and restore') && !(await app.sheets()), btns.join(' | '))
      check('keyword-only: nothing sent to the guide', await sent() === 0, String(await sent()))
    } finally {
      await app.setGuideKey(saved).catch(e => check('Ask OpenFettle key put back', false, e.message))
    }
  },
}
