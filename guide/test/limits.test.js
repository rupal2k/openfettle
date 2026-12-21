import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as limits from '../src/limits.js'
import { memoryD1 } from './fake-d1.js'

const D1 = '2026-12-21'
const D2 = '2026-12-22'

test('31st message from the same person on the same day is refused', async () => {
  const env = { DB: memoryD1() }
  for (let i = 0; i < 30; i++) assert.equal(await limits.check(env, { key: 'p1', mode: 'app', day: D1 }), 'ok')
  assert.equal(await limits.check(env, { key: 'p1', mode: 'app', day: D1 }), 'person')
  assert.equal(await limits.check(env, { key: 'p2', mode: 'app', day: D1 }), 'ok')
  assert.equal(await limits.check(env, { key: 'p1', mode: 'app', day: D2 }), 'ok')
})

test('site budget is 175 a day and does not touch the app', async () => {
  const env = { DB: memoryD1() }
  for (let i = 0; i < 175; i++) assert.equal(await limits.check(env, { key: `s${i}`, mode: 'site', day: D1 }), 'ok')
  assert.equal(await limits.check(env, { key: 'late', mode: 'site', day: D1 }), 'site')
  assert.equal(await limits.check(env, { key: 'app1', mode: 'app', day: D1 }), 'ok')
})

test('rows for earlier days are deleted on the first write of a new day', async () => {
  const env = { DB: memoryD1() }
  await limits.check(env, { key: 'p1', mode: 'site', day: D1 })
  await limits.check(env, { key: 'p2', mode: 'app', day: D1 })
  await limits.check(env, { key: 'p1', mode: 'app', day: D2 })
  const old = env.DB.sqlite.prepare('SELECT count(*) AS n FROM counts WHERE k LIKE ?').get(`${D1}%`)
  assert.equal(old.n, 0)
  const now = env.DB.sqlite.prepare('SELECT count(*) AS n FROM counts WHERE k LIKE ?').get(`${D2}%`)
  assert.equal(now.n, 1)
})

test('markSpent closes the rest of that UTC day only', async () => {
  const env = { DB: memoryD1() }
  await limits.markSpent(env, D1)
  assert.equal(await limits.check(env, { key: 'p1', mode: 'app', day: D1 }), 'spent')
  assert.equal(await limits.check(env, { key: 'p1', mode: 'app', day: D2 }), 'ok')
})
