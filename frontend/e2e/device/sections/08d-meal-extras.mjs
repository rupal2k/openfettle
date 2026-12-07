// 1.13 (docs/specs/2026-12-06-release-1.13-bundle.md): copy a meal from another day, day complete, and the
// opt-in fasting timer, whose goal alert must be scheduled on start and removed on end. No network needed.
import { grepOnPhone, waitFor, PKG } from '../lib/device.mjs'

export default {
  id: '08d-meal-extras', title: 'My Meals extras (1.13)', fixture: 'trained',
  async run({ app, check }) {
    const sheet = () => app.sheet()
    // a profile with a birth year: the fasting card needs an adult age
    await app.go('nutrition')
    await app.tapButton('Targets', app.main())
    await app.waitSheet(/Your targets/)
    await app.tapButton('Male', sheet(), { after: 200 })
    await sheet().getByLabel('Birth year').fill('1990')
    await sheet().getByLabel('Height (cm)').fill('175')
    await app.tapButton('Save', sheet(), { after: 800 }); await app.closeSheets()

    // copy a meal: a custom food logged yesterday, copied into today's breakfast
    const name = 'Copy oats ' + Date.now().toString(36)
    await app.tapButton('Previous day', app.main(), { after: 600 })
    await app.tap(app.main().getByRole('button', { name: /Add food/ }).first())
    await app.tapButton('New food', sheet(), { after: 800 })
    const fields = sheet().locator('input')
    await fields.nth(0).fill(name)
    for (let i = 1; i < await fields.count(); i++) {
      const lab = (await fields.nth(i).getAttribute('aria-label')) || (await fields.nth(i).getAttribute('placeholder')) || ''
      if (/kcal|Calories/i.test(lab)) await fields.nth(i).fill('380')
    }
    await app.tap(sheet().getByRole('button', { name: /^(Save|Add|Create)/ }).last(), { after: 1000 })
    if (await app.sheets()) { const a = sheet().getByRole('button', { name: /^Add/ }).last(); if (await a.count()) await app.tap(a, { after: 1000 }) }
    await app.closeSheets()
    await app.tapButton('Next day', app.main(), { after: 600 })
    check('today does not have the food yet', !(await app.text('#app')).includes(name))
    await app.tap(app.main().getByRole('button', { name: /Copy from another day/ }).first(), { after: 800 })
    await app.tap(sheet().locator('button.lrow').first(), { after: 1200 })
    check('copy a meal: yesterday’s food lands in today’s meal', await waitFor(async () => (await app.text('#app')).includes(name), { timeout: 5000, label: 'copied food' }).catch(() => false))

    // day complete toggles
    await app.tapButton('Mark day complete', app.main(), { after: 600 })
    check('day complete: the button switches to Day complete', /Day complete/.test(await app.text('#app')))

    // fasting: hidden until turned on in Settings
    check('the fasting card is off by default', !/Start fast/.test(await app.text('#app')))
    await app.go('settings')
    await app.tap(app.main().getByRole('switch', { name: 'Fasting timer' }), { after: 600 })
    await app.go('nutrition')
    check('turning it on shows the fasting card', await waitFor(async () => /Start fast/.test(await app.text('#app')), { timeout: 4000, label: 'fasting card' }).catch(() => false))

    // pending alarms only ("… #n: Alarm{… <package>}"), filtered on the phone to the debug app
    const alarms = () => grepOnPhone('dumpsys alarm', PKG).split(/\r?\n/).filter(l => /#\d+: Alarm\{/.test(l)).length
    const a0 = alarms()
    await app.tapButton('12 h', app.main(), { after: 300 })
    await app.tapButton('Start fast', app.main(), { after: 1500 })
    check('starting a fast schedules the goal alert', await waitFor(() => alarms() > a0, { timeout: 6000, label: 'fast alarm' }).catch(() => false), `${a0} → ${alarms()} alarm lines`)
    await app.tapButton('End fast', app.main(), { after: 1500 })
    check('ending it removes the alert', await waitFor(() => alarms() <= a0, { timeout: 6000, label: 'fast alarm gone' }).catch(() => false), `${alarms()} alarm lines`)
  },
}
