// Ask OpenFettle with the phone's own keyboard open: the text box stays in view with the tab bar hidden
// through four messages, and the Start button isn't on this screen. Then the largest font: all seven days fit.
// Keyword answers only, so nothing is sent. The guide's key and the font size are put back at the end.
import { waitFor, shell, uiTap, appOnTop, back, readSettings, restoreSettings } from '../lib/device.mjs'
import { join } from 'node:path'

const view = p => p.evaluate(() => {
  const q = s => document.querySelector(s)?.getBoundingClientRect(), f = document.querySelector('#app form')?.getBoundingClientRect(), t = q('#tabbar')
  return { top: Math.round(f?.top), bottom: Math.round(f?.bottom), bar: t?.height ? Math.round(t.top) : null, h: Math.round(visualViewport.height), msgs: document.querySelectorAll('.ask-b').length }
})

export default {
  id: '20c-ask-keyboard', title: 'Ask OpenFettle with the keyboard open; week strip at the largest font', fixture: 'trained',
  async run(t) {
    const { check, out } = t
    const p = t.app.page, key = await t.app.guideKey(), settings = readSettings()
    try {
      await t.app.setGuideKey(JSON.stringify({ consent: 'keywords' }))
      await t.app.go('ask')
      check('no Start button over the chat', await p.locator('#startfab').count() === 0)
      const full = (await view(p)).h
      if (!appOnTop()) throw new Error('the debug app is not on top')
      await uiTap('android.widget.EditText', { attr: 'class' })
      const up = await waitFor(async () => (await view(p)).h < full * 0.8, { timeout: 6000, label: 'the keyboard' }).then(() => true, () => false)
      check('tapping the text box opens the keyboard', up, `${full} -> ${(await view(p)).h}`)
      check('the tab bar is hidden while typing, as on iPhone', await waitFor(async () => (await view(p)).bar === null, { timeout: 3000, label: 'no tab bar' }).then(() => true, () => false))
      for (let i = 1; i <= 4; i++) {
        await p.getByLabel("Tell me what you're looking for").fill('backup my data')
        await p.getByRole('button', { name: 'Send' }).evaluate(e => e.click())
        await waitFor(async () => (await view(p)).msgs >= i * 2, { label: 'the answer' })
        await new Promise(r => setTimeout(r, 600))
        const v = await view(p)
        check(`message ${i}: the text box is in view, no tab bar, keyboard still open`, v.top >= 0 && v.bottom <= v.h + 1 && v.bar === null && v.h < full * 0.8, JSON.stringify(v))
      }
      await p.screenshot({ path: join(out, '20c-keyboard.png') })   // the page only: a phone screenshot can catch a call or a notification
      back()
      check('closing the keyboard keeps the chat and the tab bar', await waitFor(async () => { const v = await view(p); return v.h === full && v.bar && v.msgs >= 8 }, { label: 'the full page' }).then(() => true, () => false), await t.app.route())
      await t.app.setGuideKey(key)

      shell('settings', 'put', 'system', 'font_scale', '2.0')
      const app = await t.relaunch(); await app.go('home')
      const w = await app.page.evaluate(() => ({ right: Math.max(...[...document.querySelectorAll('.wday')].map(e => e.getBoundingClientRect().right)), days: document.querySelectorAll('.wday').length, page: document.documentElement.scrollWidth, w: innerWidth }))
      check('largest font: all seven days fit on Home', w.days === 7 && w.right <= w.w && w.page <= w.w, JSON.stringify(w))
      await app.page.screenshot({ path: join(out, '20c-home-large.png') })
    } finally {
      restoreSettings(settings)
      await t.app.setGuideKey(key).catch(e => check('Ask OpenFettle key put back', false, e.message))
    }
  },
}
