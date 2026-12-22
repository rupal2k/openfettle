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

  // UI audit probe: tap targets under Apple's 44 x 44 pt, anything past the screen edge, clipped text, sideways scroll.
  // Reported as {audit} lines for the audit write-up, not as pass/fail checks.
  const scroller = () => [...$$('[role=dialog]').reverse(), $('#app'), document.scrollingElement].find(e => e && e.scrollHeight > e.clientHeight + 10) || document.scrollingElement
  const audit = async (tag, pages = 3) => {
    const W = innerWidth, small = [], over = []
    const root = sheet() || document
    for (const e of $$('button,a,[role=button],[role=tab],[role=switch],input,select,textarea', root)) {
      if (!visible(e)) continue
      const r = e.getBoundingClientRect()
      // count an invisible ::before hit area (.iconbtn, .chk, ...): it takes the taps, the box doesn't show it
      const pb = getComputedStyle(e, '::before'), grow = v => (pb.content !== 'none' && pb.position === 'absolute' && pb.pointerEvents !== 'none' ? Math.max(0, -parseFloat(v) || 0) : 0)
      const hw = r.width + grow(pb.left) + grow(pb.right), hh = r.height + grow(pb.top) + grow(pb.bottom)
      if (hw < 43.5 || hh < 43.5) small.push(`${(label(e) || e.getAttribute('placeholder') || e.tagName).replace(/\s+/g, ' ').slice(0, 28)} ${Math.round(hw)}x${Math.round(hh)}`)
      if (r.right > W + 1 || r.left < -1) over.push(label(e).slice(0, 28) || e.tagName)
    }
    const clipped = $$('*', sheet() || $('#app')).filter(e => e.children.length === 0 && visible(e) && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible')
      .map(e => e.textContent.trim().slice(0, 40))
    const hscroll = Math.max(document.scrollingElement.scrollWidth, $('#app')?.scrollWidth || 0) > W + 1
    out({ audit: tag, W, H: innerHeight, theme: document.documentElement.dataset.theme || '', fontPx: getComputedStyle(document.body).fontSize, hscroll, smallN: small.length, small: [...new Set(small)].slice(0, 15), over, clipped: [...new Set(clipped)].slice(0, 10) })
    const sc = scroller(); sc.scrollTop = 0; await sleep(300)
    for (let i = 0; i < pages; i++) {
      await shot(`${tag}-${i}`)
      if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) break
      sc.scrollTop += Math.round(sc.clientHeight * 0.85); await sleep(400)
    }
    sc.scrollTop = 0
  }
  const readState = async () => JSON.parse((await Filesystem.readFile({ path: 'openfit-state.json', directory: 'DATA', encoding: 'utf8' })).data)
  const setTheme = async name => { await go('settings'); const b = btn(new RegExp('^' + name), $('#app')); if (b) await tap(b, 1000) }

  // Ask OpenFettle with the keyboard up. Keyword answers only: nothing is sent to the live guide.
  const askChat = async () => {
    const f = $('.ask-in input'), z0 = visualViewport.scale
    const box = () => f.getBoundingClientRect(), seen = () => box().top >= 0 && box().bottom <= visualViewport.height + 1
    f.focus(); await sleep(1500)
    check('the keyboard opens', visualViewport.height * visualViewport.scale < screen.height * 0.75, Math.round(visualViewport.height))
    check('tapping the text box does not zoom the page', Math.abs(visualViewport.scale - z0) < 0.01, `${z0} -> ${visualViewport.scale}`)
    // the notice's sheet closes the keyboard for a moment: the tab bar may show then. 2 tries: the class follows a resize event
    const up = () => visualViewport.height * visualViewport.scale < screen.height * 0.75
    let was = false; const kbUp = () => { const now = up(), both = now && was; was = now; return both }
    const bad = [], tops = []
    for (const [i, q] of ['where is my weight chart', 'how do I log a meal', 'rest timer', 'export backup'].entries()) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(f, q); f.dispatchEvent(new Event('input', { bubbles: true })); await sleep(200)
      const top0 = box().top
      $('.ask-in').requestSubmit(); await sleep(800)
      const k = btn(/^Keyword answers only$/); if (k) await tap(k, 300)
      for (const end = Date.now() + 1800; Date.now() < end; await sleep(40)) if (kbUp() && visible($('#tabbar'))) { bad.push(i + 1); break }
      tops.push(`${Math.round(top0)}>${Math.round(box().top)}`)
      check(`message ${i + 1}: the text box stays in view and never jumps up the screen`, seen() && box().top >= Math.min(top0, visualViewport.height - 90) - 1, tops.at(-1) + ' of ' + Math.round(visualViewport.height))
      await shot('sent-' + (i + 1))
    }
    check('the tab bar never shows above the keyboard', !bad.length, 'messages ' + bad.join())
    document.activeElement.blur(); await sleep(1200)
    check('after the keyboard closes the tab bar is back and the page fits the screen', visible($('#tabbar')) && Math.abs(visualViewport.scale - z0) < 0.01 && document.scrollingElement.scrollWidth <= visualViewport.width + 1, `${document.scrollingElement.scrollWidth} in ${Math.round(visualViewport.width)}`)
    await shot('closed')
  }

  if (phase === 'F') {   // fresh install, no data: the first-run setup sheet (1.12)
    await safely('first-run', async () => {
      const st = await waitFor(() => /Welcome to OpenFettle/.test(sheetText()) && sheetText(), 10000)
      check('a fresh install opens the setup sheet', !!st)
      check('it asks where you live and the birth year', /Where do you live\?/.test(st) && /What year were you born\?/.test(st))
      check('the region chips are there (4 regions)', $$('button.chip', sheet()).length >= 4, $$('button.chip', sheet()).map(label).join(', '))
      await audit('setup', 2)
      const by = $('#su-born-input'); fill(by, String(new Date().getFullYear() - 5)); await sleep(300)
      check('a birth year under 18 is refused with a message', /Enter a year between 1900/.test(sheetText()))
      fill(by, '1990'); await sleep(300)
      await tap(btn(/^Continue$/, sheet()), 1200)
      check('Continue closes the sheet', !/Welcome to OpenFettle/.test(sheetText()))
      const j = await waitFor(async () => { const s = await readState(); return s.setup && s }, 6000)
      check('the birth year and "asked" are saved', j?.nutrition?.profile?.birthYear === 1990 && !!j?.setup, j ? JSON.stringify({ by: j.nutrition?.profile?.birthYear, setup: !!j.setup, region: j.selfcheckPrefs?.region ?? null }) : 'not saved')
      check('no sex or targets are picked for the user', !j?.nutrition?.profile?.sex, j?.nutrition?.profile?.sex)
      await go('home'); await audit('home-empty', 2)
    })
  }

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
      const bt = await waitFor(() => $$('#app *').find(e => e.children.length === 0 && e.textContent.trim() === 'Blood tests'))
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

    // 1.12: Self-checks hub, ONS4 wellbeing, personality (Mini-IPIP), thought record
    const openHub = async () => {
      await closeSheets(); await go('home')
      // Home's Health card opens a chooser: Self-checks or Blood tests
      await tap($$('button.wind-card').find(b => /Health/.test(b.innerText)), 1000)
      await tap($$('.lrow', sheet()).find(r => /Self-checks/.test(r.innerText)), 1200)
      return /Short questionnaires/.test(sheetText())
    }
    const hubRow = re => $$('button, [role=button]', sheet()).find(e => visible(e) && re.test(e.innerText || ''))
    const answerAll = async pickIdx => {
      for (const g of $$('[role=group],[role=radiogroup]', sheet())) {   // 1.13: answers are radio groups
        const chips = $$('button.chip', g); if (!chips.length || /Where you live/.test(g.getAttribute('aria-label') || '')) continue
        const want = chips[Math.min(typeof pickIdx === 'function' ? pickIdx(chips.length) : pickIdx, chips.length - 1)]
        if (want.getAttribute('aria-pressed') !== 'true' && want.getAttribute('aria-checked') !== 'true') { want.click(); await sleep(60) }
      }
      await sleep(300)
    }

    await safely('selfchecks', async () => {
      await closeSheets(); await go('home')
      check('Home has the Health card', !!$$('button.wind-card').find(b => /Health/.test(b.innerText)))
      check('the card opens the Self-checks hub', await openHub())
      check('the hub lists Wellbeing, Health checks and Tools', /Wellbeing/.test(sheetText()) && /health checks/i.test(sheetText()) && /Untangle a worrying thought/.test(sheetText()))
      await audit('hub', 4)
      await tap(hubRow(/Life satisfaction/), 1200)
      check('Life satisfaction (ONS4) opens with 4 questions', $$('.chips.scale11', sheet()).length === 4, $$('.chips.scale11', sheet()).length)
      check('it opens with focus on its heading, not on an answer (audit H1)', document.activeElement?.tagName === 'H3', document.activeElement?.tagName + ' ' + label(document.activeElement || document.body).slice(0, 20))
      await audit('ons4-take', 2)
      await answerAll(7)
      await tap(btn(/^See my result$/, sheet()), 1200)
      const rs = sheetText()
      check('the ONS4 result shows the four answers with bands', (rs.match(/\b7\b/g) || []).length >= 4 && /high/i.test(rs), rs.slice(0, 160).replace(/\n/g, ' | '))
      await shot('ons4-result')
      const st = await readState()
      check('the ONS4 result is saved', (st.selfchecks || []).some(e => e.inst === 'ons4' && e.a.join() === '7,7,7,7'), (st.selfchecks || []).map(e => e.inst + ':' + e.a.join('')).join(' '))

      check('back in the hub', await openHub())
      await tap(hubRow(/personality/i), 1200)
      const items = $$('[role=group],[role=radiogroup]', sheet()).filter(g => $$('button.chip', g).length).length
      check('the personality questionnaire opens (20 items)', items === 20, items)
      await answerAll(n => Math.floor(n / 2))
      await tap(btn(/^See my result$/, sheet()), 1200)
      const bf = sheetText()
      check('the personality result shows five traits "of 20"', (bf.match(/of 20/g) || []).length === 5, (bf.match(/of 20/g) || []).length)
      await audit('bigfive-result', 2)
    })

    await safely('thought-record', async () => {
      check('the hub opens', await openHub())
      await tap(hubRow(/^Untangle a worrying thought/), 1200)
      check('the thought record opens', /When a thought upsets you/.test(sheetText()))
      await sleep(600)
      check('it opens at step 1 with no keyboard: focus on the heading, not a field (audit H1)', document.activeElement?.tagName === 'H3' && scroller().scrollTop < 40 && innerHeight > 600, `${document.activeElement?.tagName} scrollTop ${Math.round(scroller().scrollTop)} height ${innerHeight}`)
      await audit('thought-take', 4)
      await tap(btn(/^Save$/, sheet()), 600)
      check('Save without a thought keeps the sheet open and says what is missing', /Write the thought \(step 2\) to save/.test(sheetText()) && document.activeElement?.id === 'tr-thought-input', document.activeElement?.id)
      fill($('#tr-situation-input'), 'Missed the morning workout'); fill($('#tr-thought-input'), 'I never stick to anything')
      const scales = $$('.chips.scale11', sheet())
      $$('button.chip', scales[0])[7].click(); await sleep(100); $$('button.chip', scales[1])[4].click(); await sleep(300)
      $$('button.chip', $('[aria-labelledby="tr-traps"]'))[0]?.click(); await sleep(200)
      await tap(btn(/^Save$/, sheet()), 1200)
      check('Save closes the sheet', !/When a thought upsets you/.test(sheetText()))
      const st = await readState()
      const tr = (st.thoughts || []).at(-1)
      check('the record is saved with feeling 7 → 4 and one trap', tr?.thought === 'I never stick to anything' && tr.before === 7 && tr.after === 4 && tr.traps.length === 1, JSON.stringify(tr || null).slice(0, 160))
      check('the hub lists the saved record', await openHub() && /I never stick to anything/.test(sheetText()))
      await tap(hubRow(/I never stick to anything/), 1000)
      check('the saved record opens with Delete', /A more balanced thought|The thought/.test(sheetText()) && !!btn(/^Delete$/, sheet()))
      check('Delete is not focused when the record opens (audit H1)', document.activeElement !== btn(/^Delete$/, sheet()), document.activeElement?.tagName)
      await shot('thought-view')
    })

    await safely('ask-keyboard', async () => {
      await go('ask'); await askChat()
    })

    await safely('ui-audit', async () => {
      for (const theme of ['Dark', 'Light']) {
        await setTheme(theme)
        for (const r of ['home', 'plan', 'stats', 'nutrition', 'library', 'history', 'settings', 'labs', 'ask']) { await closeSheets(); await go(r); await sleep(500); await audit(`${theme.toLowerCase()}-${r}`, theme === 'Dark' ? 4 : 2) }
      }
      await setTheme('Dark')
      await go('home')
      const card = $$('.card').find(c => /Body weight/.test(c.innerText)); await tap(card && btn(/^Log$/, card), 900); await audit('weighin-sheet', 1); await closeSheets()
      await go('settings'); await tap(btn(/^Wind down/, $('#app')), 1000); await audit('winddown-sheet', 2); await closeSheets()
      await go('home'); await tap($('button.hero'), 1400)
      if (sheets().length && /weigh|weight/i.test(sheetText())) await tap(btn(/Start without weighing in/, sheet()), 1400)
      await audit('workout', 3)
      await tap(btn(/^Discard$/, $('#app')), 800); if (sheets().length) await tap(btn(/^Discard$/, sheet()), 1200)
      await go('settings'); await sleep(400)
      check('no floating Start button on Settings (audit L1)', !visible($('#startfab')))
      await go('home'); window.scrollTo(0, 0); await sleep(600)
      check('at the top of Home the floating Start is tucked away; the card has Start (audit L1)', $('#startfab')?.classList.contains('tuck'), $('#startfab')?.className)
      await go('stats'); await sleep(400)
      check('Weight 30d says ±0 for no change, not "0 kg" (audit L4)', /Weight 30d\s*±0/.test(text()), (text().match(/Weight 30d\s*\S+/) || [''])[0])
      await go('settings'); await tap(btn(/^Wind down/, $('#app')), 1000)
      const mixes = $('[aria-labelledby="wd-mixes"]'), mr = mixes?.getBoundingClientRect()
      check('Wind down mixes wrap inside the screen (audit L2)', !!mixes && $$('button.chip', mixes).every(b => b.getBoundingClientRect().right <= innerWidth + 1), mr ? `${Math.round(mr.right)} / ${innerWidth}` : 'none')
      await closeSheets()
      check('UI sweep finished', true)
    })

    await Filesystem.writeFile({ path: 'oftest-phase.txt', directory: 'DATA', data: '2', encoding: 'utf8' })
  } else if (phase === '3') {   // runner set the largest accessibility text size before this launch
    await safely('large-text', async () => {
      out({ info: 'body font at accessibility text size: ' + getComputedStyle(document.body).fontSize + ', -apple-system-body: ' + (CSS.supports('font', '-apple-system-body') ? 'supported' : 'no') })
      for (const r of ['home', 'settings']) { await go(r); await audit(`largetext-${r}`, 2) }
      check('the app still renders at the largest text size', text().length > 40)
      check('Larger Text zooms the page (about 1.3x: the layout is narrower than the screen) (audit M1)', innerWidth <= screen.width / 1.25, `${innerWidth} of ${screen.width}`)
      await go('home')
      check('all seven days of the week strip fit the screen at the largest text size', $$('.wday').length === 7 && $$('.wday').every(d => d.getBoundingClientRect().right <= innerWidth - 16), $$('.wday').map(d => Math.round(d.getBoundingClientRect().right)).join(' ') + ' of ' + innerWidth)
      check('nothing scrolls sideways at the largest text size', document.scrollingElement.scrollWidth <= innerWidth + 1, document.scrollingElement.scrollWidth)
    })
    await Filesystem.writeFile({ path: 'oftest-phase.txt', directory: 'DATA', data: '4', encoding: 'utf8' })
  } else if (phase === '4') {   // runner set a text size below the default before this launch
    await safely('small-text', async () => {
      check('small text lays the page out wider than the screen, scaled to fit', innerWidth > screen.width && document.scrollingElement.scrollWidth <= visualViewport.width + 1, `${innerWidth} of ${screen.width}`)
      await go('ask'); await askChat()
    })
    await Filesystem.deleteFile({ path: 'oftest-phase.txt', directory: 'DATA' }).catch(() => {})
  } else if (phase === '2') {
    await safely('persistence', async () => {
      await go('home')
      const j = JSON.parse((await Filesystem.readFile({ path: 'openfit-state.json', directory: 'DATA', encoding: 'utf8' })).data)
      check('after a relaunch both weigh-ins are still saved', j.bodyweight.length === 2, j.bodyweight.length)
      await go('history')
      check('after a relaunch History still has 3 workouts (the discarded one is not saved)', /\b3 workouts?/.test(text()), (text().match(/\d+ workouts?/) || [''])[0])
      check('after a relaunch the self-check results and thought record are still saved', (j.selfchecks || []).length >= 2 && (j.thoughts || []).length === 1, `${(j.selfchecks || []).length} results, ${(j.thoughts || []).length} records`)
      check('the first-run setup does not open for a user with data', !/Welcome to OpenFettle/.test(sheetText()))
    })
    await Filesystem.writeFile({ path: 'oftest-phase.txt', directory: 'DATA', data: '3', encoding: 'utf8' })
  }
  out({ done: phase, toasts: R.toasts })
})()
