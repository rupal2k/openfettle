// Camera rep counter (beta): the button shows only on exercises it can count, the pose model
// downloads once from jsDelivr (24 MB, hash-checked) and starts on the phone, frames are
// processed, nothing else goes to the network (MediaPipe's usage log to googleapis.com is
// refused in the page), "Delete the download" removes it, and closing the sheet frees the camera.
// Counting itself needs a person moving in front of the phone: left as a manual check.
// Uses the front camera for about 20 s; no screenshot is taken while it is on. Opt in: --with camera
import { shell, grepOnPhone, waitFor, sleep, PKG, ACTIVITY } from '../lib/device.mjs'

// the camera service's event log, newest first, filtered on the phone to the debug app's lines
const lastCameraEvent = () => (grepOnPhone('dumpsys media.camera', 'client for package ' + PKG).match(/(DISCONNECT|CONNECT)/) || [])[1]

export default {
  id: '16-repcam', title: 'Camera rep counter (beta)', fixture: 'repcam', needs: 'camera',
  async run(t) {
    let { app, check, manual } = t
    shell('pm', 'grant', PKG, 'android.permission.CAMERA')
    app = await t.relaunch()
    let p = app.page
    await app.startTodaysWorkout()
    const camBtn = () => p.getByRole('button', { name: 'Count reps with the camera (Beta)', exact: true })
    check('push-ups show the camera button', await camBtn().count() === 1)

    // log every request the page makes below MediaPipe's guard (installed when the model loads)
    await p.evaluate(() => {
      window.__net = []; window.__repTrace = []
      const f = window.fetch
      window.fetch = (u, o) => { window.__net.push(typeof u === 'string' ? u : u?.url ?? String(u)); return f.call(window, u, o) }
    })
    const t0 = Date.now()
    await app.tap(camBtn(), { after: 300 })
    await app.waitSheet(/Count reps with the camera/)
    // first use: the one-time download (a previous run's copy is deleted at the end of this section)
    const offer = await waitFor(async () => { const s = await app.sheetText(); return /one-time download of \d+ MB|Starting the camera|Reset/.test(s) && s }, { timeout: 8000, label: 'the download offer' })
    if (/one-time download/.test(offer)) {
      check('first use offers the one-time download with its size', /one-time download of 24 MB/.test(offer))
      const d0 = Date.now()
      await app.tap(app.sheet().getByRole('button', { name: /^Download \(\d+ MB\)$/ }), { after: 300 })
      const ok = await waitFor(async () => { const s = await app.sheetText(); if (/Download failed/.test(s)) throw new Error('download failed'); return /Starting the camera|Reset/.test(s) }, { timeout: 120000, label: 'the download' }).then(() => true).catch(e => String(e.message || e))
      check('the pose model downloads and is verified', ok === true, ok === true ? `${((Date.now() - d0) / 1000).toFixed(1)} s` : ok)
    }
    const started = await waitFor(async () => {
      const s = await app.sheetText()
      if (/Camera unavailable/.test(s)) throw new Error('camera unavailable')
      return !/Starting the camera/.test(s) && await p.evaluate(() => { const v = document.querySelector('[role=dialog] video'); return v && v.readyState >= 2 && !v.paused })
    }, { timeout: 30000, label: 'the camera and pose model' }).then(() => true).catch(e => (check('the camera and model start', false, String(e.message || e)), false))
    if (started) {
      const ms = Date.now() - t0
      check('the camera and the pose model start', true, `${(ms / 1000).toFixed(1)} s`)
      await p.evaluate(() => { window.__repTrace.length = 0 })
      await sleep(10000)
      const trace = await p.evaluate(() => window.__repTrace)
      const fps = trace.length / 10
      check('frames are processed in real time (≥ 10 per second)', fps >= 10, `${fps.toFixed(1)} fps, ${trace.filter(a => a != null).length} with a pose`)
      check('the camera is in use by the app', lastCameraEvent() === 'CONNECT')
      const sheet = await app.sheetText()
      const count = await app.sheet().locator('[aria-live=polite]').first().innerText()
      const hit = trace.filter(a => a != null)
      check('no reps counted while nobody exercises', count.trim() === '0', `count ${count.trim()}, angles seen ${hit.length ? Math.min(...hit) + '–' + Math.max(...hit) + '°' : 'none'}`)
      if (trace.every(a => a == null)) check('with nobody in view, it asks you to step back', /Step back so your whole body is in view/.test(sheet))
      check('the sheet says the video stays on the phone, not medical advice', /stays on your phone/.test(sheet) && /not medical advice/.test(sheet))
      check('MediaPipe’s fetch guard is installed', await p.evaluate(() => !!window.fetch.poseGuard))
    }
    const net = await p.evaluate(() => window.__net)
    // expected: the app's own origin, the exercise pictures it already caches, and the three pinned
    // pose downloads; nothing else (in particular nothing to googleapis.com)
    const ok = u => /^https:\/\/localhost\//.test(u) || /^https:\/\/cdn\.jsdelivr\.net\/(gh\/hasaneyldrm\/|npm\/@mediapipe\/tasks-vision@1\.2\.3\/wasm\/|gh\/rupal2k\/openfettle@[0-9a-f]{40}\/frontend\/pose\/)/.test(u)
    const out = net.filter(u => /^https?:/.test(u) && !ok(u))
    check('no network request from the camera rep counter', out.length === 0, out.slice(0, 3).join(', ') || `none (${net.length} local/media requests)`)

    // the app goes to the background: the camera stops; back on screen it starts again
    if (started) {
      await p.evaluate(() => { window.__vis = []; document.addEventListener('visibilitychange', () => window.__vis.push(document.hidden ? 'H' : 'S'))
        const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md)
        md.getUserMedia = c => { window.__vis.push('g'); return gum(c).then(s => { window.__vis.push('ok'); return s }, e => { window.__vis.push('err:' + e.name); throw e }) }
        const w = console.warn; console.warn = (...a) => { window.__vis.push('warn:' + String(a[1] ?? a[0]).slice(0, 60)); w(...a) } })
      shell('input', 'keyevent', 'KEYCODE_HOME')
      check('leaving the app releases the camera', await waitFor(() => lastCameraEvent() === 'DISCONNECT', { timeout: 6000, label: 'the camera to be released' }).then(() => true).catch(() => false))
      shell('am', 'start', '-n', ACTIVITY)
      app = await t.reconnect(); p = app.page
      const back = await waitFor(() => lastCameraEvent() === 'CONNECT' && app.page.evaluate(() => { const v = document.querySelector('[role=dialog] video'); return !!v && v.readyState >= 2 }), { timeout: 15000, label: 'the camera to start again' }).then(() => true).catch(() => false)
      // on a failure, say what the sheet shows (an error message, still loading) and the camera's last event
      check('coming back starts the camera again', back, back ? '' : `${JSON.stringify(await p.evaluate(() => { const v = document.querySelector('[role=dialog] video'); return v && { rs: v.readyState, track: v.srcObject?.getVideoTracks?.()[0]?.readyState, hidden: document.hidden, vis: (window.__vis || ['none']).join(',') } }))} · ${lastCameraEvent()} · ${(await app.sheet().innerText().catch(() => '?')).replace(/\s+/g, ' ').slice(0, 40)}`)
    }
    // Delete the download: the next open offers it again (and this run leaves nothing behind)
    if (started) {
      await app.tap(app.sheet().getByRole('button', { name: /^Delete the download/ }), { after: 800 })
      await app.tap(camBtn(), { after: 300 })
      check('Delete the download removes it: the next open offers it again', !!await app.waitSheet(/one-time download/).catch(() => false))
    }
    // Back closes the sheet, the camera is released, the workout is still there
    await app.closeSheets()
    const freed = await waitFor(() => lastCameraEvent() === 'DISCONNECT', { timeout: 5000, label: 'the camera to be released' }).then(() => true).catch(() => false)
    check('closing the sheet releases the camera', freed)
    check('the workout is still open after Back', (await app.route()).startsWith('workout'))

    // every set ticked: no button (a count must never rewrite a logged set)
    for (let i = 1; i <= 3; i++) {
      const r = p.getByLabel(`Reps, set ${i}`, { exact: true })
      if (!(+(await r.inputValue()) > 0)) { await r.fill('8'); await r.blur(); await sleep(150) }
      await app.tap(p.getByLabel(`Set ${i} done`, { exact: true }), { after: 500 })
      const skip = p.locator('#timer').getByRole('button', { name: 'Skip' })
      if (await skip.isVisible().catch(() => false)) await app.tap(skip, { after: 300 })
      if (await app.sheets()) await app.closeSheets()
    }
    check('with every set ticked, the button is gone', await camBtn().count() === 0)

    // an exercise it can't count: no button
    await app.tap(p.getByRole('button', { name: 'Next', exact: true }), { after: 700 })
    check('bench press has no camera button', /bench press/i.test(await app.text('#app')) && await camBtn().count() === 0)
    await app.discardWorkout()
    manual('counting reps with a person', 'Stand side-on 2–4 m from the phone, do 5 push-ups or squats; the count reaches 5, a deliberately shallow rep says "Go a bit lower", and "Use 5 reps" fills set 1 without ticking it')
  },
}
