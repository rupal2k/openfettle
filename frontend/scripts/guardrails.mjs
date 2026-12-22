#!/usr/bin/env node
// Release-safety checks that no unit test covers. CI runs this on every pull request:
//   node frontend/scripts/guardrails.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP_ID = 'com.rupal2k.openfit'   // changing it would strand every installed copy and its data
const all = (s, re) => [...s.matchAll(re)].map(m => m[1])
const uniq = a => [...new Set(a)]

export function versions({ pkg, lock, gradle, pbx, changelog, storeNote }) {
  const v = JSON.parse(pkg).version, code = Number(all(gradle, /versionCode (\d+)/g)[0]), bad = []
  const same = (name, got, want) => got.length && got.every(x => String(x) === String(want)) || bad.push(`${name} is ${uniq(got).join(', ') || 'missing'}, expected ${want}`)
  same('package-lock.json version', [JSON.parse(lock).version], v)
  same('build.gradle versionName', all(gradle, /versionName "([^"]+)"/g), v)
  same('Xcode MARKETING_VERSION', all(pbx, /MARKETING_VERSION = ([^;]+);/g), v)
  same('Xcode CURRENT_PROJECT_VERSION', all(pbx, /CURRENT_PROJECT_VERSION = ([^;]+);/g), code)
  same('Android applicationId', all(gradle, /applicationId "([^"]+)"/g), APP_ID)
  same('iPhone bundle id', all(pbx, /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g), APP_ID)
  if (!changelog.split(/\r?\n/).includes(`## ${v}`)) bad.push(`CHANGELOG.md has no "## ${v}" section`)
  const note = storeNote(code)
  if (!note) bad.push(`fastlane changelogs/${code}.txt is missing`)
  else if ([...note].length > 500) bad.push(`fastlane changelogs/${code}.txt is over 500 characters`)
  return bad
}

// against the last release: a new version needs a higher versionCode, or phones refuse the update
export function sinceRelease(now, last) {
  if (!last) return []
  if (now.code < last.code) return [`versionCode went down: ${last.code} -> ${now.code}`]
  if (now.v !== last.v && now.code === last.code) return [`version is ${now.v} but versionCode is still ${last.code}`]
  if (now.v === last.v && now.code !== last.code) return [`versionCode is ${now.code} but the version is still ${last.v}`]
  return []
}

export const secretFiles = files => files.filter(f => /\.(jks|keystore|p12|pfx|mobileprovision|pem|key)$|(^|\/)(keystore|key)\.properties$|(^|\/)\.env(\.local|\.production)?$|(^|\/)\.dev\.vars$/i.test(f))
const SECRET = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{36}|\bgithub_pat_[A-Za-z0-9_]{60}|\bAKIA[0-9A-Z]{16}\b|\bsk-ant-[A-Za-z0-9_-]{20}|\bAIza[0-9A-Za-z_-]{35}/
export const hasSecret = text => SECRET.test(text)

export const hosts = text => uniq(all(text, /(?:https?|wss):\/\/((?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi).map(h => h.toLowerCase()))

function main() {
  const read = f => readFileSync(join(ROOT, f), 'utf8')
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] })
  const bad = []

  const pkg = read('frontend/package.json'), gradle = read('frontend/android/app/build.gradle')
  bad.push(...versions({
    pkg, gradle, lock: read('frontend/package-lock.json'), pbx: read('frontend/ios/App/App.xcodeproj/project.pbxproj'), changelog: read('CHANGELOG.md'),
    storeNote: c => { try { return read(`fastlane/metadata/android/en-US/changelogs/${c}.txt`).trim() } catch { return '' } },
  }))
  const facts = (p, g) => ({ v: JSON.parse(p).version, code: Number(all(g, /versionCode (\d+)/g)[0]) })
  let tag = ''
  try { tag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*').trim() } catch { bad.push('no release tag found: check out with fetch-depth: 0') }
  if (tag) bad.push(...sinceRelease(facts(pkg, gradle), facts(git('show', `${tag}:frontend/package.json`), git('show', `${tag}:frontend/android/app/build.gradle`))))

  const files = git('ls-files', '-z').split('\0').filter(Boolean)
  bad.push(...secretFiles(files).map(f => `secret file is tracked: ${f}`))
  for (const f of files) {
    let t; try { t = read(f) } catch { continue }   // a deleted file or a submodule
    if (hasSecret(t)) bad.push(`looks like a secret (value not shown): ${f}`)
  }

  // Android sends the app's requests past the page's CSP, so a new address anywhere in the app's code
  // must be a decision: add it to known-hosts.txt, and to PRIVACY.md if the app contacts it.
  const known = new Set(read('frontend/scripts/known-hosts.txt').split(/\r?\n/).filter(l => l && !l.startsWith('#')))
  const code = files.filter(f => f === 'frontend/index.html' || /^frontend\/src\/.*\.jsx?$/.test(f) && !/\.test\.jsx?$|^frontend\/src\/(vendor|instr|locales)\//.test(f))
  for (const f of code) for (const h of hosts(read(f))) if (!known.has(h)) bad.push(`new web address ${h} in ${f}: add it to frontend/scripts/known-hosts.txt, and to PRIVACY.md if the app contacts it`)

  if (process.argv.includes('--list-hosts')) return console.log(uniq(code.flatMap(f => hosts(read(f)))).sort().join('\n'))
  if (bad.length) { console.error('Guardrails failed:\n- ' + bad.join('\n- ')); process.exit(1) }
  console.log(`Guardrails passed: ${facts(pkg, gradle).v} (${facts(pkg, gradle).code}), last release ${tag}, ${files.length} files, ${known.size} known hosts`)
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main()
