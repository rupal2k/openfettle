// 1.13 on the phone, the parts 08d does not reach (docs/specs/2026-12-06-postpartum-support.md and
// 2026-12-06-release-1.13-bundle.md): postpartum opt-in, EPDS item 10, the calming tools, breastfeeding
// calories, blood-result notes, the adaptive calorie target, and removals (un-favourite, un-mark a day,
// delete a fast) that must still be gone after the app restarts. Cross-device sync is covered by unit tests.
import { screencap, contrast, waitFor } from '../lib/device.mjs'
import { readState, writeState } from '../lib/app.mjs'
import { iso } from '../lib/fixtures.mjs'

const DAY = 864e5
const ago = n => iso(Date.now() - n * DAY)
const food = name => ({ name, per100: { kcal: 200, p: 10, c: 25, f: 6 }, serving: 100 })

export default {
  id: '18-release-113', title: '1.13: postpartum, breastfeeding, blood notes, adaptive target, removals', fixture: 'trained',
  async run(t) {
    let { app, check } = t
    // the trained fixture plus: a woman born 1992, US region (the 988 and maternal lines), 12 complete days
    // of about 2,000 kcal and five weigh-ins over three weeks, one favourite, one ended fast, and a blood
    // report from a month ago with HbA1c 6.0 % and LDL 3.6 mmol/L
    const s = readState()
    const fav = food('ofreg fav oats')
    s.selfcheckPrefs = { region: 'na', deleted: [], cleared: null }
    s.nutrition = {
      profile: { sex: 'female', birthYear: 1992, heightCm: 165, pal: 'low', goal: 'maintain' },
      days: {}, foods: [], favs: [fav], done: [], hideNotes: {}, fasting: true,
    }
    for (let i = 1; i <= 12; i++) {
      const d = ago(i)
      s.nutrition.days[d] = [{ id: 'ofreg-e' + i, meal: 'lunch', g: 1000, t: Date.now() - i * DAY, food: food('ofreg meal') }]
      s.nutrition.done.push(d)
    }
    s.bodyweight = [21, 16, 11, 6, 1].map((n, i) => ({ d: ago(n), t: Date.now() - n * DAY, w: 70 - i * 0.1 }))
    s.fasts = [{ id: 'ofreg-fast', start: Date.now() - 2 * DAY, end: Date.now() - 2 * DAY + 14 * 36e5, goalH: 14 }]
    s.labs = { ...(s.labs || {}), reports: [{ id: 'ofreg-lab', d: ago(30), lab: 'ofreg', src: 'PDF', t: Date.now(), markers: [{ key: 'diabetes.hba1c', v: 6.0 }, { key: 'lipids.ldl', v: 3.6 }] }] }
    writeState(s)
    app = await t.relaunch()
    const p = app.page, sheet = () => app.sheet()
    // Home's Health card opens a chooser; Self-checks is one of its two rows
    const openSelfChecks = async () => { await app.tap(p.locator('.wind-card', { hasText: 'Health' }).first(), { after: 600 }); await app.tap(sheet().locator('.lrow', { hasText: 'Self-checks' }).first(), { after: 800 }) }
    const body = () => app.text('#app')

    // ---- postpartum: the invitation, then the Settings switch
    await app.go('home')
    await openSelfChecks()
    check('a woman sees the postpartum invitation', await p.getByText('Had a baby in the last year?', { exact: false }).first().waitFor({ timeout: 5000 }).then(() => true, () => false))
    check('the EPDS is not shown before she opts in', await p.locator('.lrow', { hasText: 'EPDS' }).count() === 0)
    await app.tapButton('Turn on', sheet(), { after: 800 })
    check('Turn on lists the EPDS', await waitFor(async () => await p.locator('.lrow', { hasText: 'EPDS' }).count() > 0, { timeout: 4000, label: 'EPDS row' }).catch(() => false))
    check('and the US maternal support lines', await p.getByText('Support after having a baby').count() > 0)

    // calming tools
    await app.tap(p.locator('.lrow', { hasText: 'Affirmations' }).first(), { after: 600 })
    const a1 = await app.sheetText()
    await app.tapButton('Next', sheet(), { after: 400 })
    check('Affirmations: Next shows another thought', /Affirmations/.test(a1) && (await app.sheetText()) !== a1)
    await app.closeSheets()
    await openSelfChecks()
    await app.tap(p.locator('.lrow', { hasText: '5-4-3-2-1 grounding' }).first(), { after: 600 })
    check('5-4-3-2-1 grounding opens at step 1', /Step 1 of \d/.test(await app.sheetText()), (await app.sheetText()).slice(0, 80))
    await app.closeSheets()
    await openSelfChecks()
    const scene = p.locator('.lrow', { hasText: 'Guided visualization' })
    const nScenes = await scene.count()
    if (nScenes) await app.tap(scene.first(), { after: 600 })
    check('guided visualizations are listed and open', nScenes > 0 && (await app.sheetText()).length > 80, `${nScenes} scenes`)
    await app.closeSheets()

    // EPDS item 10 (the first option everywhere makes item 10 "Yes, quite often")
    await openSelfChecks()
    await app.tap(p.locator('.lrow', { hasText: 'EPDS' }).first(), { after: 800 })
    const see = p.getByRole('button', { name: 'See my result' })
    await see.waitFor({ timeout: 5000 })
    for (let i = 0; i < 10; i++) await app.tap(p.locator(`[aria-labelledby="sc-q${i}"] button`).first(), { after: 150 })
    await app.tap(see, { after: 1000 })
    check('EPDS item 10 brings up the support-first card', await p.getByText('the thought of harming yourself', { exact: false }).first().waitFor({ timeout: 5000 }).then(() => true, () => false))
    check('with the 988 line', await p.getByText('988', { exact: false }).count() > 0)
    check('the EPDS result is kept out of screenshots', await waitFor(() => contrast(screencap()) < 2, { timeout: 4000, label: 'a black screenshot' }).catch(() => false))
    await app.closeSheets()
    await app.go('settings')
    const ppSwitch = p.getByRole('switch', { name: 'Postpartum support' })
    check('Settings shows Postpartum support on', (await ppSwitch.getAttribute('aria-checked')) === 'true')

    // ---- blood-result notes on My Meals (postpartum on: the HbA1c note adds the after-birth caveat)
    await app.go('nutrition')
    const notes = p.getByRole('region', { name: 'Notes from your blood results' })
    check('My Meals shows one folded notes row for HbA1c and LDL', await waitFor(async () => /Notes from your blood results \(2\)/.test(await body()), { timeout: 5000, label: 'notes row' }).catch(() => false))
    check('the notes keep My Meals out of screenshots', await waitFor(() => contrast(screencap()) < 2, { timeout: 4000, label: 'a black screenshot' }).catch(() => false))
    await app.tap(notes.locator('button[aria-expanded]').first(), { after: 500 })
    const nt = await notes.innerText()
    check('HbA1c 6.0 says prediabetes range with its source', /prediabetes/i.test(nt) && /ADA/.test(nt), nt.slice(0, 160))
    check('and, postpartum on, that HbA1c can read low after birth', /after giving birth/.test(nt))
    check('LDL 3.6 says borderline high (NCEP)', /NCEP/.test(nt))
    await app.tap(notes.getByRole('button', { name: /See .*HbA1c.* results/i }).first(), { after: 1000 })
    check('See results opens the marker’s results', (await app.sheets()) > 0 && /HbA1c/i.test(await app.sheetText()))
    await app.closeSheets()
    await app.tap(notes.getByRole('button', { name: /^Hide the .* note$/ }).last(), { after: 1600 })
    app = await t.relaunch()
    await app.go('nutrition')
    check('a hidden note stays hidden after a restart', await waitFor(async () => /Notes from your blood results \(1\)/.test(await app.text('#app')), { timeout: 5000, label: 'one note' }).catch(() => false), (await app.text('#app')).match(/Notes from your blood results \(\d\)/)?.[0])

    // ---- adaptive target: 12 complete days, 5 weigh-ins over 20 days
    let txt = await app.text('#app')
    check('the adaptive estimate shows on today', /Your log suggests you burn about [\d,]+ kcal a day \(12 complete days, 5 weigh-ins/.test(txt), txt.match(/Your log suggests[^.]*\./)?.[0] || txt.match(/Mark \d+ complete days[^.]*\./)?.[0])
    const use = app.page.getByRole('button', { name: /^Use as my target/ })
    const want = +((await use.innerText().catch(() => '')).match(/([\d,]+) kcal/)?.[1] || '').replace(/,/g, '')
    if (await use.count()) await app.tap(use, { after: 1600 })
    check('Use as my target sets the calorie override', want > 0 && readState()?.nutrition?.profile?.kcal === want, `${want} → ${readState()?.nutrition?.profile?.kcal}`)
    check('and the button goes away once the target matches', await app.page.getByRole('button', { name: /^Use as my target/ }).count() === 0)

    // ---- un-mark a day: stays un-marked after a restart
    await app.tapButton('Previous day', app.main(), { after: 600 })
    await app.tapButton('Day complete', app.main(), { after: 1600 })
    app = await t.relaunch()
    check('an un-marked day stays un-marked after a restart', !(readState()?.nutrition?.done || []).includes(ago(1)))

    // ---- un-favourite: stays gone after a restart
    await app.go('nutrition')
    await app.tap(app.main().getByRole('button', { name: /Add food/ }).first(), { after: 900 })
    check('the food search lists Favourites first', /Favourites[\s\S]*ofreg fav oats/.test(await app.sheetText()))
    await app.tap(app.sheet().locator('button.lrow', { hasText: 'ofreg fav oats' }).first(), { after: 900 })
    const star = app.sheet().getByRole('button', { name: 'Favourites' })
    check('the amount sheet shows it as a favourite', (await star.getAttribute('aria-pressed')) === 'true')
    await app.tap(star, { after: 1600 })
    await app.closeSheets()
    app = await t.relaunch()
    check('an un-favourited food stays gone after a restart', !(readState()?.nutrition?.favs || []).some(f => f.name === 'ofreg fav oats'))

    // ---- delete a fast: stays deleted after a restart
    await app.go('nutrition')
    await app.tapButton('History', app.main(), { after: 800 })
    await app.tap(app.sheet().locator('.lrow').first(), { after: 800 })
    await app.tapButton('Delete', app.sheet(), { after: 1600 })
    await app.closeSheets()
    app = await t.relaunch()
    check('a deleted fast stays deleted after a restart', !(readState()?.fasts || []).some(f => f.id === 'ofreg-fast'))

    // ---- breastfeeding: the baby's birth month adds the IOM allowance (330 kcal for 0-6 months)
    await app.go('nutrition')
    await app.tapButton('Targets', app.main())
    await app.waitSheet(/Your targets/)
    const kcalOverride = app.sheet().getByLabel('Your own calorie target')
    await kcalOverride.fill('')
    const preview = async () => +((await app.sheetText()).match(/([\d,]+) kcal\n/)?.[1] || '').replace(/,/g, '')
    await app.page.waitForTimeout(400)
    const k0 = await preview()
    await app.tapButton('Yes', app.sheet(), { after: 300 })
    check('Breastfeeding asks for the baby’s birth month', /Enter the baby’s birth month/.test(await app.sheetText()))
    await app.sheet().getByLabel('Baby’s birth month').fill(ago(60).slice(0, 7))
    await app.page.waitForTimeout(400)
    const k1 = await preview()
    check('a baby born two months ago adds 330 kcal', k0 > 0 && k1 - k0 === 330, `${k0} → ${k1}`)
    await app.tapButton('Save', app.sheet(), { after: 1200 }); await app.closeSheets()
    const after = await app.text('#app')
    check('the fasting card is hidden while breastfeeding', !/Start fast/.test(after))
    check('the adaptive estimate is hidden while breastfeeding', !/Your log suggests you burn/.test(after))
  },
}
