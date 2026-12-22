// iOS simulator regression runner. Installs a TEST COPY of the simulator build with oftest.js
// injected, seeds the Android suite's "trained" fixture into the app's data folder, runs phase 1
// (UI + plugins) and phase 2 (relaunch: persistence), checks backup exclusion and tmp cleanup from
// the outside, and writes reports/<time>/report.md with screenshots.
//   usage: SIM=<udid> APP=<path to Debug-iphonesimulator/App.app> REPO=~/dev/openfettle node run.mjs
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { SIM, APP, REPO } = process.env
const BID = 'com.rupal2k.openfit'
const env = { ...process.env, DEVELOPER_DIR: '/Applications/Xcode.app/Contents/Developer' }
const sc = (...a) => execFileSync('xcrun', ['simctl', ...a], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const here = fileURLToPath(new URL('.', import.meta.url))   // .pathname keeps %20 for spaces
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const OUT = join(here, 'reports', stamp); mkdirSync(OUT, { recursive: true })
const { fixtures, FACTS } = await import(pathToFileURL(join(REPO, 'frontend/e2e/device/lib/fixtures.mjs')))

// test copy of the app with the harness injected (re-signed ad hoc for the simulator)
const TMP = join(here, 'build'); rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP)
const TAPP = join(TMP, 'App.app'); cpSync(APP, TAPP, { recursive: true })
const idx = join(TAPP, 'public/index.html')
writeFileSync(idx, readFileSync(idx, 'utf8').replace('</body>', '<script src="oftest.js"></script></body>'))
cpSync(join(here, 'oftest.js'), join(TAPP, 'public/oftest.js'))
execFileSync('codesign', ['--force', '--sign', '-', '--deep', TAPP], { stdio: 'ignore' })

function install() {
  try { sc('terminate', SIM, BID) } catch { /* not running */ }
  try { sc('uninstall', SIM, BID) } catch { /* not installed */ }
  sc('install', SIM, TAPP)
  try { sc('privacy', SIM, 'grant', 'camera', BID) } catch { /* older simctl */ }
  const d = sc('get_app_container', SIM, BID, 'data').trim()
  mkdirSync(join(d, 'Documents'), { recursive: true }); mkdirSync(join(d, 'tmp'), { recursive: true })
  return d
}
const DEVICE = Object.values(JSON.parse(sc('list', 'devices', '-j')).devices).flat().find(d => d.udid === SIM)?.name || SIM

const results = [], natives = [], errors = [], shots = [], audits = []
// Known noise: with the scene lifecycle iOS posts willEnterForeground at cold launch, and Capacitor's
// bridge turns it into document 'resume' before the page exists (CapacitorBridge.setupCordovaCompatibility):
// that eval fails once per launch, harmlessly. oftest.js itself reads a phase file that phase 1 doesn't have.
const KNOWN = [/JS Eval error A JavaScript exception occurred/, /oftest-phase\.txt/, /'readdir' failed because file at .*\/(Pictures|picks)\/' does not exist/, /'readFile' failed because file at .*oftest-phase\.txt' does not exist/, /^\s*$/]
// a fresh install has no state file yet (nor the pre-rename opengym-state.json): the app reads, gets 'does not exist', starts empty
const KNOWN_FRESH = [/'readFile' failed because file at .*(openfit|opengym)-state\.json'\s+does not exist/]

function runPhase(phase, timeoutMs = 6 * 60e3) {
  return new Promise(resolve => {
    const p = spawn('xcrun', ['simctl', 'launch', '--console-pty', '--terminate-running-process', SIM, BID], { env })
    let buf = '', finished = false, prev = ''
    const end = () => { if (finished) return; finished = true; try { p.kill('SIGINT') } catch { /* gone */ } try { sc('terminate', SIM, BID) } catch { /* gone */ } resolve() }
    const timer = setTimeout(() => { results.push({ section: 'runner', name: `phase ${phase} finished in time`, ok: false, detail: 'timeout' }); end() }, timeoutMs)
    p.stdout.on('data', d => {
      buf += d.toString(); let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1)
        appendFileSync(join(OUT, `console-phase${phase}.log`), line + '\n')
        const m = line.match(/OFT (\{.*\})/)
        if (m) {
          let o; try { o = JSON.parse(m[1]) } catch { continue }
          if (o.shot) { const f = `${String(shots.length + 1).padStart(2, '0')}-${o.shot}.png`; try { sc('io', SIM, 'screenshot', join(OUT, f)); shots.push(f) } catch { /* skip */ } }
          else if ('ok' in o) { results.push({ phase, ...o }); console.log(`${o.ok ? 'PASS' : 'FAIL'} [${o.section}] ${o.name}${o.detail ? ' — ' + o.detail : ''}`) }
          else if (o.audit) audits.push({ phase, ...o })
          else if (o.info) console.log('INFO ' + o.info)
          else if (o.done) { clearTimeout(timer); setTimeout(end, 500) }
          continue
        }
        // the pty sometimes joins two log lines: count every native call on the line, not just the first
        for (const n of line.matchAll(/To Native ->\s+(\w+) (\w+)/g)) natives.push(`${n[1]}.${n[2]}`)
        // or prints another line in the middle of one: the call's name then starts the next line
        const cut = /To Native ->\s+\W*\[/.test(prev) && line.match(/^(\w+) (\w+) \d+$/)
        if (cut) natives.push(`${cut[1]}.${cut[2]}`)
        if (/\[error\]|JS Eval error/.test(line) && !KNOWN.some(k => k.test(line)) && !(phase === 'F' && KNOWN_FRESH.some(k => k.test(line)))) errors.push(`${line.slice(0, 200)}  (after: ${prev.slice(0, 120)})`)
        prev = line
      }
    })
    p.on('exit', () => { clearTimeout(timer); end() })
  })
}

// phase F: a fresh install with no data (first-run setup); then reinstall and seed the trained fixture
let DATA = install()
writeFileSync(join(DATA, 'Documents/oftest-phase.txt'), 'F')
await runPhase('F')
DATA = install()
writeFileSync(join(DATA, 'Documents/openfit-state.json'), JSON.stringify(fixtures.trained()))
writeFileSync(join(DATA, 'tmp/ofreg-leftover.jpg'), 'not a real photo')
await runPhase('1', 10 * 60e3)   // the longest phase: over 6 min on the iPhone SE simulator
const tmpLeft = existsSync(join(DATA, 'tmp/ofreg-leftover.jpg'))
await runPhase('2')
// phase 3: the largest accessibility text size (Settings > Accessibility > Larger Text), then back to the default
try { sc('ui', SIM, 'content_size', 'accessibility-extra-extra-extra-large'); await runPhase('3')
  // phase 4: below the default size, where iOS used to zoom in on a tapped text box and stay there
  sc('ui', SIM, 'content_size', 'small'); await runPhase('4') } finally { try { sc('ui', SIM, 'content_size', 'large') } catch { /* older simctl */ } }

// checks from outside the app
const ext = (name, ok, detail = '') => { results.push({ phase: 'host', section: 'host', name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} [host] ${name}${detail ? ' — ' + detail : ''}`) }
const excl = execFileSync('swift', [join(here, 'excluded.swift'), join(DATA, 'Documents'), join(DATA, 'Library')], { env, encoding: 'utf8' }).trim()
ext('Documents and Library are excluded from iCloud/Finder backups (A1)', !/false/.test(excl), excl.replaceAll(DATA, '<data>').replace(/\n/g, '; '))
ext('photos left in tmp/ are removed at launch (A5)', !tmpLeft, tmpLeft ? 'still there' : 'removed')
const count = k => natives.filter(n => n === k).length
ext('the app itself calls Vibrate.play on a ticked set / rest (B2)', count('Vibrate.play') >= 2, `${count('Vibrate.play')} calls (1 from the probe)`)
ext('Blood tests turn the privacy cover on (A2)', count('PrivacyScreen.set') >= 3, `${count('PrivacyScreen.set')} calls (2 from the probe)`)
ext('Wind down Play starts the native audio session (A3)', count('WindDown.start') >= 2, `${count('WindDown.start')} calls (1 from the probe)`)
ext('no unexpected JavaScript errors in the console', errors.length === 0, errors.length ? `${errors.length}: ${errors[0]}` : '')

const pass = results.filter(r => r.ok).length, fail = results.length - pass
const bySection = {}
for (const r of results) (bySection[r.section] ||= []).push(r)
let md = `# OpenFettle iOS simulator regression — ${stamp}\n\n` +
  `Simulator: ${DEVICE}, iOS 27.2 (\`${SIM}\`). Build: test copy of the Debug simulator build with \`oftest.js\` injected. Fixture: \`trained\` (${FACTS.workouts} workouts, today = ${FACTS.todayRoutine}).\n\n` +
  `**${pass} pass / ${fail} fail** (${results.length} checks)\n\n`
for (const [s, rs] of Object.entries(bySection)) {
  md += `## ${s}\n\n| | Check | Detail |\n|---|---|---|\n`
  for (const r of rs) md += `| ${r.ok ? '✅' : '❌'} | ${r.name} | ${String(r.detail || '').replace(/\|/g, '/')} |\n`
  md += '\n'
}
md += `## Native calls seen\n\n${Object.entries(natives.reduce((a, n) => ((a[n] = (a[n] || 0) + 1), a), {})).map(([k, v]) => `- ${k} × ${v}`).join('\n')}\n\n`
md += `## Unexpected console errors\n\n${errors.length ? errors.map(e => '- `' + e.replace(/`/g, "'") + '`').join('\n') : 'none'}\n\n`
md += '## UI probe (tap targets under 44 x 44 pt, past the edge, clipped, sideways scroll)\n\n| Screen | Size | Font | Small targets | Past edge | Clipped | Sideways scroll |\n|---|---|---|---|---|---|---|\n' +
  audits.map(a => `| ${a.audit} | ${a.W}x${a.H} | ${a.fontPx} | ${a.smallN} | ${a.over.length} | ${a.clipped.length} | ${a.hscroll ? 'yes' : ''} |`).join('\n') + '\n\n'
md += `## Screenshots\n\n${shots.map(f => `- ${f}`).join('\n')}\n`
writeFileSync(join(OUT, 'report.md'), md)
writeFileSync(join(OUT, 'results.json'), JSON.stringify({ results, natives, errors, shots }, null, 2))
writeFileSync(join(OUT, 'audit.json'), JSON.stringify({ device: DEVICE, audits }, null, 2))
console.log(`\n${pass} pass / ${fail} fail — ${join(OUT, 'report.md')}`)
