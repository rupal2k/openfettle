// Ask OpenFettle with the deployed guide (opt in: --with guide). Sends ONE real question to
// openfettle.dpdns.org/guide, which uses a little of the daily Workers AI allowance: the notice's
// Continue saves AI answers, the first send makes the client id, the guide answers in its own words
// with an Open My Meals button, and the button opens My Meals. The client id is never printed.
// The guide's own key (localStorage, not the state file) is put back at the end.
import { waitFor } from '../lib/device.mjs'

export default {
  id: '20b-ask-guide', title: 'Ask OpenFettle: a real AI reply', fixture: 'trained', needs: 'guide',
  async run({ app, check }) {
    const p = app.page
    const saved = await app.guideKey()
    try {
      await app.setGuideKey(null)
      await app.go('home')
      await app.tap(app.main().locator('.ask-card'), { after: 800 })
      await p.getByLabel("Tell me what you're looking for").fill('where do I log my meals')
      await app.tapButton('Send', app.main(), { after: 300 })
      await app.waitSheet(/Cloudflare/)
      await app.tapButton('Continue', app.sheet(), { after: 300 })
      // the app gives up after 10 s and answers from keywords; wait a little longer than that
      const done = await waitFor(async () => !(await p.locator('.ask-wait').count()) && await p.locator('.ask-b.it').count(), { timeout: 15000, label: 'the reply' }).then(() => true, () => false)
      const reply = await p.locator('.ask-b.it:not(.ask-wait)').last().innerText().catch(() => '')
      const btns = await p.locator('.ask-go').last().locator('button').allInnerTexts().catch(() => [])
      const k = JSON.parse(await app.guideKey() || '{}')
      check('Continue saves AI answers and the first send makes a client id', k.consent === 'ai' && /^[0-9a-f]{32}$/.test(k.client ?? ''), JSON.stringify({ consent: k.consent, client: /^[0-9a-f]{32}$/.test(k.client ?? '') }))
      check('one request went to the guide', (await app.record()).guide === 1, String((await app.record()).guide))
      check('the guide answers in its own words (not the keyword fallback)', done && reply && reply !== 'These might help:' && !/couldn't find/i.test(reply), reply)
      check('the reply has an Open My Meals button', btns.includes('Open My Meals'), btns.join(' | '))
      if (btns.includes('Open My Meals')) {
        await app.tapButton('Open My Meals', app.main(), { after: 800 })
        check('Open My Meals goes to My Meals', (await app.route()).startsWith('nutrition'), await app.route())
      }
    } finally {
      await app.setGuideKey(saved).catch(e => check('Ask OpenFettle key put back', false, e.message))
    }
  },
}
