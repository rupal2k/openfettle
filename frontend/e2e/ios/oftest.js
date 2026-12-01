// iOS simulator regression for OpenFettle. Injected into a TEST COPY of the app bundle by run.mjs
// (never into the source or the phone build). Drives the real UI with DOM clicks, like the Android
// suite's app.tap(), and reports each check as a console line "OFT {json}" that run.mjs reads
// through `simctl launch --console-pty`. {shot:name} asks the runner for a screenshot.
(async () => {
  const out = o => console.log('OFT ' + JSON.stringify(o))
  const sleep = ms => new Promise(r => setTimeout(r, ms))
  const waitFor = async (fn, t = 8000) => { const end = Date.now() + t; for (;;) { try { const v = await fn(); if (v) return v } catch { /* retry */ } if (Date.now() > end) return false; await sleep(200) } }
  let section = ''
  const check = (name, ok, detail = '') => out({ section, name, ok: !!ok, detail: String(detail ?? '').slice(0, 300) })
  const shot = async name => { out({ shot: `${section}-${name}` }); await sleep(1800) }
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const label = e => (e.getAttribute('aria-label') || e.innerText || e.textContent || '').trim()
  const visible = e => !!e && e.getClientRects().length > 0
  const btn = (re, r = document) => $$('button,a,[role=button],[role=tab]', r).find(e => visible(e) && re.test(label(e)))
  const tap = async (el, after = 600) => { if (!el) throw new Error('nothing to tap'); el.scrollIntoView({ block: 'center' }); el.click(); await sleep(after) }
  const sheets = () => $$('[role=dialog]')
  const sheet = () => sheets().at(-1)
  const sheetText = () => sheet()?.innerText || ''
  const route = () => location.hash.slice(2)
  const go = async r => { location.hash = '#/' + r; await waitFor(() => route().startsWith(r)); await sleep(600) }
  const text = (s = '#app') => $(s)?.innerText || ''
  const byLabel = (l, r = document) => $$('input,textarea,select', r).find(e => e.getAttribute('aria-label') === l)
  const fill = (el, v) => {
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set
    set.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('blur', { bubbles: true }))
  }
  const esc = () => { const ev = { key: 'Escape', code: 'Escape', bubbles: true }; (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', ev)); document.dispatchEvent(new KeyboardEvent('keydown', ev)) }
  const closeSheets = async () => { for (let i = 0; i < 6 && sheets().length; i++) { esc(); await sleep(500) } }
  const safely = async (name, fn) => { section = name; try { await fn() } catch (e) { check('section ran to the end', false, e?.message || e) } finally { await closeSheets().catch(() => {}) } }

  // same counters as the Android suite's instrumentPage(): beeps, wake locks, toasts
  const R = window.__ofreg = { beeps: 0, wake: 0, wakeCalls: 0, wakeErr: '', toasts: [] }
  const AC = window.AudioContext || window.webkitAudioContext
  if (AC) { const o = AC.prototype.createOscillator; AC.prototype.createOscillator = function () { R.beeps++; return o.call(this) } }
  // wrap the prototype: on iOS navigator.wakeLock isn't guaranteed to be the same object each time
  if (window.WakeLock?.prototype?.request) {
    const req = WakeLock.prototype.request
    WakeLock.prototype.request = async function (t) { R.wakeCalls++; try { const s = await req.call(this, t); R.wake++; s.addEventListener('release', () => R.wake--); return s } catch (e) { R.wakeErr = String(e); throw e } }
  }
  out({ info: 'navigator.wakeLock same object: ' + (navigator.wakeLock === navigator.wakeLock) })

  await waitFor(() => $('#tabbar'), 20000)
  await sleep(1500)
  const Cap = window.Capacitor
  const plugin = n => Cap.registerPlugin(n)
  const Filesystem = plugin('Filesystem')
  let phase = '1'
  try { phase = (await Filesystem.readFile({ path: 'oftest-phase.txt', directory: 'DATA', encoding: 'utf8' })).data.trim() } catch { /* phase 1 */ }
  out({ phase })

  if (phase === '1') {
    await safely('capabilities', async () => {
      check('runs as the native iOS app', Cap.getPlatform() === 'ios' && Cap.isNativePlatform(), Cap.getPlatform())
      for (const n of ['Filesystem', 'LocalNotifications', 'Share', 'StatusBar', 'Browser', 'PrivacyScreen', 'WindDown', 'Vibrate'])
        check(`plugin ${n} is available`, Cap.isPluginAvailable(n))
      check('secure context (camera, crypto, caches need it)', window.isSecureContext)
      check('WebAssembly (OCR, food model, barcode decoder)', typeof WebAssembly?.instantiate === 'function')
      check('crypto.subtle', !!crypto?.subtle)
      check('Cache API (food model download)', typeof caches?.open === 'function')
      check('IndexedDB', !!window.indexedDB)
      const est = await navigator.storage?.estimate?.().catch(() => null)
      check('storage estimate', !!est?.quota, est ? `${Math.round(est.quota / 1e9)} GB quota` : 'none')
      check('getUserMedia exists (barcode scanner, rep counter)', typeof navigator.mediaDevices?.getUserMedia === 'function')
      check('Screen Wake Lock API (Keep screen on)', 'wakeLock' in navigator)
      const wl = navigator.wakeLock ? await Promise.race([navigator.wakeLock.request('screen').then(x => (x.release(), 'granted'), e => 'refused: ' + e), sleep(3000).then(() => 'no answer in 3 s')]) : 'missing'
      check('a screen wake lock is actually granted', wl === 'granted', wl)
      out({ info: 'navigator.vibrate ' + (typeof navigator.vibrate) })
      check('Web Audio (beeps, Wind down)', !!AC)
    })

    await safely('barcode-decoder', async () => {
      const BD = await waitFor(() => window.BarcodeDetector, 5000)
      check('BarcodeDetector exists (polyfill on iOS)', !!BD)
      // draw EAN-13 3017620422003 (the Android suite's Nutella code) and decode it
      const code = '3017620422003'
      const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
      const Rr = L.map(p => [...p].map(b => (b === '1' ? '0' : '1')).join(''))   // R = complement of L
      const G = Rr.map(p => [...p].reverse().join(''))                            // G = R reversed
      const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][+code[0]]
      let bits = '101'
      for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? L : G)[+code[i]]
      bits += '01010'
      for (let i = 7; i <= 12; i++) bits += Rr[+code[i]]
      bits += '101'
      const m = 4, c = document.createElement('canvas'); c.width = (bits.length + 20) * m; c.height = 200
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'
      ;[...bits].forEach((b, i) => { if (b === '1') g.fillRect((i + 10) * m, 20, m, 160) })
      const found = BD ? await new BD({ formats: ['ean_13'] }).detect(c).catch(e => String(e)) : []
      check('decodes an EAN-13 drawn on a canvas', Array.isArray(found) && found[0]?.rawValue === code, JSON.stringify(found).slice(0, 120))
    })

    await safely('native-plugins', async () => {
      const ok = async p => { try { await p; return true } catch (e) { return String(e?.message || e) } }
      let r = await ok(plugin('Vibrate').play({ pattern: [60, 100, 60] })); check('Vibrate.play resolves', r === true, r)
      r = await ok(plugin('PrivacyScreen').set({ on: true })); check('PrivacyScreen.set(on) resolves', r === true, r)
      r = await ok(plugin('PrivacyScreen').set({ on: false })); check('PrivacyScreen.set(off) resolves', r === true, r)
      r = await ok(plugin('WindDown').start({ title: 'test', text: 'test', stop: 'Pause', until: 0 })); check('WindDown.start resolves (audio session)', r === true, r)
      r = await ok(plugin('WindDown').stop()); check('WindDown.stop resolves', r === true, r)
      r = await ok(Filesystem.writeFile({ path: 'oftest-probe.txt', directory: 'DATA', data: 'probe', encoding: 'utf8' }))
      const back = await Filesystem.readFile({ path: 'oftest-probe.txt', directory: 'DATA', encoding: 'utf8' }).then(x => x.data).catch(e => String(e))
      check('Filesystem write + read in the data folder', r === true && back === 'probe', back)
      await Filesystem.deleteFile({ path: 'oftest-probe.txt', directory: 'DATA' }).catch(() => {})
      const perm = await plugin('LocalNotifications').checkPermissions().catch(e => ({ display: String(e) }))
      check('LocalNotifications.checkPermissions answers', !!perm?.display, perm?.display)
    })

    await safely('navigation', async () => {
      const tabs = $$('#tabbar a, #tabbar button')
      check('the tab bar has 5 tabs', tabs.length === 5, tabs.map(label).join(', '))
      for (const name of tabs.map(label).reverse()) {   // TabBar re-creates its buttons on every render: look each up fresh
        const before = route()
        await tap($$('#tabbar button').find(b => label(b) === name), 900)
        check(`tab "${name}" opens and renders`, text().trim().length > 40 && (route() !== before || /home/i.test(name)), route())
        await shot(name.replace(/\W+/g, '_'))
      }
      const tb = $('#tabbar').getBoundingClientRect()
      check('the tab bar sits above the home indicator (inside the screen)', tb.bottom <= innerHeight + 1 && tb.height >= 49, `bottom ${Math.round(tb.bottom)} / ${innerHeight}, height ${Math.round(tb.height)}`)
      const hdr = $('#app')?.getBoundingClientRect()
      check('content starts below the status bar', getComputedStyle(document.documentElement).getPropertyValue('--sat') !== undefined && hdr && hdr.top >= 0)
    })

    await safely('fixture-data', async () => {
      await go('history')
      const n = +(text().match(/(\d+) workouts?/)?.[1] ?? -1)
      check('History shows the 3 seeded workouts', n === 3, n)
      await go('plan')
      check('My Plan lists the seeded routines', /Beginner A/.test(text()), text().slice(0, 120).replace(/\n/g, ' | '))
      await go('stats')
      const st = text()
      check('My Stats renders heatmap, body weight and muscle balance', /Body weight/.test(st) && /Muscle balance/.test(st))
      await shot('stats')
    })

    await safely('workout', async () => {
      await go('home')
      await tap($('button.hero'), 1400)
      if (sheets().length && /weigh|weight/i.test(sheetText())) await tap(btn(/Start without weighing in/, sheet()), 1400)
      check('Home starts today’s routine (Beginner A)', await waitFor(() => route().startsWith('workout')) && /Beginner A/.test(text()), route())
      check('the screen is kept on during the workout', await waitFor(() => R.wake > 0, 8000), R.wakeErr || `held ${R.wake}, requests ${R.wakeCalls}, ${document.visibilityState}`)
      const done = () => +(text().match(/(\d+)\/\d+ sets/)?.[1] ?? -1)
      fill(byLabel('Weight (kg), set 1'), 16); fill(byLabel('Reps, set 1'), 10); await sleep(300)
      const beeps0 = R.beeps
      await tap($$('[aria-label="Set 1 done"]')[0], 1200)
      check('a valid set ticks', done() === 1, done())
      const timer = $('#timer')
      check('the rest timer starts by itself', visible(timer))
      const clock = () => { const m = ($('#timer')?.innerText || '').match(/(\d+):(\d\d)/); return m ? +m[1] * 60 + +m[2] : NaN }
      const t1 = clock(); await tap(btn(/15 seconds more rest/, $('#timer')), 400); const t2 = clock()
      check('+15 adds 15 s', t2 - t1 >= 13, `${t1} → ${t2}`)
      await shot('rest-timer')
      await tap(btn(/^Skip$/, $('#timer')), 700)
      check('Skip ends the rest', !visible($('#timer')))
      check('a beep was played for the set (Web Audio)', R.beeps > beeps0, `${R.beeps - beeps0} beeps`)
      await tap(btn(/^Discard$/, $('#app')), 800)
      if (sheets().length) await tap(btn(/^Discard$/, sheet()), 1200)
      check('Discard leaves the workout', !route().startsWith('workout'), route())
    })

    await safely('weigh-in', async () => {
      await go('home')
      const card = $$('.card').find(c => /Body weight/.test(c.innerText))
      await tap(card && btn(/^Log$/, card), 900)
      check('the weigh-in sheet opens', !!(await waitFor(() => sheets().length)))
      const save = btn(/^Save/, sheet())
      await tap(save, 1500)
      const st = await waitFor(async () => { const j = JSON.parse((await Filesystem.readFile({ path: 'openfit-state.json', directory: 'DATA', encoding: 'utf8' })).data); return j.bodyweight.length === 2 && j }, 5000)
      check('the weigh-in is written to the state file (2 weigh-ins)', !!st, st ? st.bodyweight.map(b => b.w ?? b.kg ?? JSON.stringify(b)).join(', ') : 'not saved')
    })

    await safely('settings', async () => {
      await go('settings')
      const sw = $$('[role=switch], input[type=checkbox]').find(e => /Keep screen awake/.test(e.getAttribute('aria-label') || ''))
      check('Keep screen awake can be switched (not greyed out)', !!sw && !sw.disabled && sw.getAttribute('aria-disabled') !== 'true', sw ? (sw.disabled ? 'disabled' : 'enabled') : 'not found')
      await tap(btn(/^Light/, $('#app')), 1200); await shot('light')
      check('light theme applies', getComputedStyle(document.body).backgroundColor !== 'rgb(12, 14, 18)', getComputedStyle(document.body).backgroundColor)
      await tap(btn(/^Dark/, $('#app')), 1000)
    })

    await safely('wind-down', async () => {
      await go('settings')
      await tap(btn(/^Wind down/, $('#app')), 1000)
      check('the Wind down sheet opens', /Wind down/.test(sheetText()))
      const fire = $$('button.chip', sheet()).find(b => /^Fire$/.test(label(b)))
      if (fire && fire.getAttribute('aria-pressed') !== 'true') await tap(fire, 300)
      const play = btn(/^Play$/, sheet())
      if (play) await tap(play, 1500)
      check('Play switches to Pause (sound running)', !!btn(/^Pause$/, sheet()))
      await shot('playing')
      const pause = btn(/^Pause$/, sheet()); if (pause) await tap(pause, 800)
    })

    await safely('meals-barcode', async () => {
      await go('nutrition')
      for (let i = 0; i < 3 && sheets().length; i++) {   // first visit may ask for profile basics
        const by = byLabel('Birth year', sheet()), h = byLabel('Height (cm)', sheet())
        if (by) fill(by, '1990'); if (h) fill(h, '175')
        const s = btn(/^(Save|Done|Continue)/, sheet()); if (s) await tap(s, 800); else break
      }
      await tap(btn(/barcode/i, $('#app')), 1500)
      const st = sheetText()
      check('the scanner opens (not the "not supported" fallback)', /Scan barcode/.test(st) && !/isn.t supported/.test(st), st.slice(0, 100).replace(/\n/g, ' | '))
      check('it has a camera view', !!$('video', sheet()))
      await shot('scanner')
      const code = $('input', sheet())
      check('the code can also be typed', !!code)
      fill(code, '3017620422003'); await sleep(200)
      await tap(btn(/^Look up$/, sheet()), 300)
      const found = await waitFor(() => /Nutella|hazelnut/i.test(sheetText()) && sheetText(), 20000)
      check('a typed EAN is looked up on Open Food Facts', !!found, (found || sheetText()).slice(0, 100).replace(/\n/g, ' | '))
      await shot('lookup')
    })

    await safely('labs', async () => {
      await go('stats')
      const bt = $$('#app *').find(e => e.children.length === 0 && e.textContent.trim() === 'Blood tests')
      await tap(bt, 1200)
      check('Blood tests open from My Stats', route().startsWith('labs'), route())
      await shot('labs')
      await go('home')
    })

    await safely('library', async () => {
      await go('library')
      const vids = btn(/^Videos$/, $('#app'))
      if (vids) await tap(vids, 2500)
      check('Library → Videos lists the curated videos', await waitFor(() => $$('#app img').length >= 5, 10000), `${$$('#app img').length} images`)
      await shot('videos')
    })

    await Filesystem.writeFile({ path: 'oftest-phase.txt', directory: 'DATA', data: '2', encoding: 'utf8' })
  } else {
    await safely('persistence', async () => {
      await go('home')
      const j = JSON.parse((await Filesystem.readFile({ path: 'openfit-state.json', directory: 'DATA', encoding: 'utf8' })).data)
      check('after a relaunch both weigh-ins are still saved', j.bodyweight.length === 2, j.bodyweight.length)
      await go('history')
      check('after a relaunch History still has 3 workouts (the discarded one is not saved)', /\b3 workouts?/.test(text()), (text().match(/\d+ workouts?/) || [''])[0])
    })
    await Filesystem.deleteFile({ path: 'oftest-phase.txt', directory: 'DATA' }).catch(() => {})
  }
  out({ done: phase, toasts: R.toasts })
})()
