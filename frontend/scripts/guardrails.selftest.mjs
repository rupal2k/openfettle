// node --test frontend/scripts/guardrails.selftest.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { versions, sinceRelease, secretFiles, hasSecret, hosts } from './guardrails.mjs'

const good = {
  pkg: '{"version":"1.2.0"}', lock: '{"version":"1.2.0"}', gradle: 'applicationId "com.rupal2k.openfit"\nversionCode 7\nversionName "1.2.0"',
  pbx: 'CURRENT_PROJECT_VERSION = 7; MARKETING_VERSION = 1.2.0; PRODUCT_BUNDLE_IDENTIFIER = com.rupal2k.openfit;', changelog: '# Changelog\n\n## 1.2.0\n', storeNote: () => 'note',
}
test('matching versions pass, each mismatch is named', () => {
  assert.deepEqual(versions(good), [])
  for (const [k, from, to, says] of [
    ['lock', '1.2.0', '1.1.0', /package-lock/], ['gradle', '"1.2.0"', '"1.1.0"', /versionName/], ['pbx', '= 7', '= 6', /CURRENT_PROJECT/],
    ['pbx', '1.2.0', '1.1.0', /MARKETING/], ['gradle', 'rupal2k.openfit', 'rupal2k.openfettle', /applicationId/], ['changelog', '1.2.0', '1.2.01', /CHANGELOG/],
  ]) assert.match(versions({ ...good, [k]: good[k].replace(from, to) }).join(), says)
  assert.match(versions({ ...good, storeNote: () => '' }).join(), /missing/)
  assert.match(versions({ ...good, storeNote: () => 'x'.repeat(501) }).join(), /500/)
})
test('versionCode must rise with a new version', () => {
  const last = { v: '1.1.0', code: 6 }
  assert.deepEqual(sinceRelease({ v: '1.2.0', code: 7 }, last), [])
  assert.deepEqual(sinceRelease(last, last), [])
  for (const now of [{ v: '1.2.0', code: 6 }, { v: '1.1.0', code: 7 }, { v: '1.2.0', code: 5 }]) assert.equal(sinceRelease(now, last).length, 1)
})
test('secrets and hosts', () => {
  assert.deepEqual(secretFiles(['a/openfit-release.jks', 'frontend/android/keystore.properties', '.env', '.env.example', 'frontend/.env.mobile', 'src/key.js']).length, 3)
  assert.ok(hasSecret('-----BEGIN ' + 'PRIVATE KEY-----')); assert.ok(hasSecret('ghp_' + 'a'.repeat(36))); assert.ok(!hasSecret('ghp_example'))
  assert.deepEqual(hosts('fetch("https://a.example.org/x"); wss://b.example.org https://*.c.org'), ['a.example.org', 'b.example.org', '*.c.org'])
})
