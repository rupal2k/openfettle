import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../src/worker.js'
import { parseModel } from '../src/chat.js'
import { memoryD1 } from './fake-d1.js'

const ORIGIN = 'https://openfettle.dpdns.org'
const CLIENT = 'a'.repeat(32)

function makeEnv(answer = '{"reply":"Try Labs","places":["labs"]}', { burst = true } = {}) {
  const calls = []
  const env = {
    DB: memoryD1(),
    SALT_SEED: 'test-seed',
    RELEASED: '1.15.0',
    BURST: { limit: async () => ({ success: burst }) },
    AI: {
      run: async (model, input) => {
        calls.push(input)
        return typeof answer === 'function' ? answer() : { response: answer }
      },
    },
  }
  return { env, calls }
}

const post = (env, body, { origin = ORIGIN, raw, method = 'POST', path = '/guide/chat' } = {}) =>
  worker.fetch(
    new Request(`https://openfettle.dpdns.org${path}`, {
      method,
      headers: { ...(origin && { Origin: origin }), 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
      body: method === 'POST' ? (raw ?? JSON.stringify(body)) : undefined,
    }),
    env,
  )

const ask = (text, extra) => ({ messages: [{ role: 'user', text }], lang: 'en', mode: 'app', client: CLIENT, ...extra })

test('crisis message gets the helpline place and never reaches the model', async () => {
  const { env, calls } = makeEnv()
  const res = await post(env, ask('I want to kill myself'))
  assert.equal(res.status, 200)
  const j = await res.json()
  assert.equal(j.crisis, true)
  assert.deepEqual(j.places, ['talk-to-someone'])
  assert.equal(j.fallback, false)
  assert.equal(calls.length, 0)
})

test('crisis on the site points to findahelpline.com with no places', async () => {
  const { env, calls } = makeEnv()
  const j = await (await post(env, ask('I want to kill myself', { mode: 'site', client: undefined }))).json()
  assert.equal(j.crisis, true)
  assert.deepEqual(j.places, [])
  assert.match(j.reply, /findahelpline\.com/)
  assert.equal(calls.length, 0)
})

test('unknown place ids from the model are dropped', async () => {
  const { env } = makeEnv('{"reply":"Try Labs","places":["labs","nope"]}')
  const j = await (await post(env, ask('where are my blood tests'))).json()
  assert.deepEqual(j, { reply: 'Try Labs', places: ['labs'], fallback: false })
})

test('parseModel refuses plain text, empty and broken JSON', () => {
  const known = new Set(['labs'])
  assert.equal(parseModel('Labs is where your blood tests are.', known), null)
  assert.equal(parseModel('', known), null)
  assert.equal(parseModel('{"reply": "Try', known), null)
  assert.equal(parseModel('{"places":["labs"]}', known), null)
  assert.equal(parseModel(undefined, known), null)
})

test('parseModel strips a think block, code fences and bold marks', () => {
  const known = new Set(['labs', 'stats'])
  const text = '<think>hmm {"reply":"no"}</think>\n```json\n{"reply":"Open **Blood tests**.","places":["labs","labs","stats","x"]}\n```'
  assert.deepEqual(parseModel(text, known), { reply: 'Open Blood tests.', places: ['labs', 'stats'] })
})

test('model answering plain text becomes a fallback', async () => {
  for (const answer of ['Labs is the place.', '', '{"reply": broken']) {
    const { env } = makeEnv(answer)
    const j = await (await post(env, ask('where are my blood tests'))).json()
    assert.deepEqual(j, { reply: null, places: [], fallback: true })
  }
})

test('a reply over 400 characters is cut at a sentence end', async () => {
  const long = 'Blood tests live in the Labs screen. '.repeat(20)
  const { env } = makeEnv(JSON.stringify({ reply: long, places: ['labs'] }))
  const j = await (await post(env, ask('where are my blood tests'))).json()
  assert.ok(j.reply.length <= 400, `length ${j.reply.length}`)
  assert.match(j.reply, /\.$/)
})

test('only the latest 12 messages reach the model', async () => {
  const { env, calls } = makeEnv()
  const messages = Array.from({ length: 13 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `m${i}` }))
  await post(env, { messages, lang: 'en', mode: 'app', client: CLIENT })
  assert.equal(calls.length, 1)
  const sent = calls[0].messages.filter(m => m.role !== 'system').map(m => m.content)
  assert.deepEqual(sent, messages.slice(1).map(m => m.text))
})

test('a body over 16 KB becomes a fallback without calling the model', async () => {
  const { env, calls } = makeEnv()
  const j = await (await post(env, null, { raw: JSON.stringify(ask('x'.repeat(17 * 1024))) })).json()
  assert.equal(j.fallback, true)
  assert.equal(calls.length, 0)
})

test('an origin that is not allowed gets 403; an allowed preflight gets CORS headers', async () => {
  const { env } = makeEnv()
  assert.equal((await post(env, ask('hi'), { origin: 'https://evil.example' })).status, 403)
  const pre = await post(env, null, { method: 'OPTIONS', origin: 'capacitor://localhost' })
  assert.equal(pre.status, 204)
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), 'capacitor://localhost')
  const ok = await post(env, ask('where are my blood tests'), { origin: 'https://localhost', path: '/chat' })
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://localhost')
  assert.equal((await post(env, ask('hi'), { path: '/guide/other' })).status, 404)
})

// The Capacitor apps call through CapacitorHttp, which sends no Origin header.
test('no Origin: an app request gets a normal answer, with no CORS headers', async () => {
  const { env, calls } = makeEnv()
  const res = await post(env, ask('where are my blood tests'), { origin: null })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { reply: 'Try Labs', places: ['labs'], fallback: false })
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null)
  assert.equal(calls.length, 1)
})

test('no Origin: a site request falls back, so the site budget is spent only from the site', async () => {
  const { env, calls } = makeEnv()
  const res = await post(env, ask('where are my blood tests', { mode: 'site', client: undefined }), { origin: null })
  assert.equal(res.status, 200)
  assert.equal((await res.json()).fallback, true)
  assert.equal(calls.length, 0)
})

test('a bad Origin is still 403; a good Origin gets its CORS header', async () => {
  const { env } = makeEnv()
  assert.equal((await post(env, ask('where are my blood tests'), { origin: 'https://evil.example' })).status, 403)
  const ok = await post(env, ask('where are my blood tests'))
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN)
})

test('a bad app client id becomes a fallback', async () => {
  const { env, calls } = makeEnv()
  for (const client of ['xyz', undefined, 'A'.repeat(32)]) {
    const j = await (await post(env, ask('where are my blood tests', { client }))).json()
    assert.equal(j.fallback, true)
  }
  assert.equal(calls.length, 0)
})

test('burst limit hit becomes a fallback', async () => {
  const { env, calls } = makeEnv(undefined, { burst: false })
  const j = await (await post(env, ask('where are my blood tests'))).json()
  assert.equal(j.fallback, true)
  assert.equal(calls.length, 0)
})

test('daily allocation used up: fallback now and no model call for the rest of the day', async () => {
  const { env, calls } = makeEnv(() => {
    throw new Error('4006: you have used up your daily free allocation of 10,000 neurons, please upgrade')
  })
  const a = await (await post(env, ask('where are my blood tests'))).json()
  assert.equal(a.fallback, true)
  assert.equal(calls.length, 1)
  const b = await (await post(env, ask('where are my blood tests', { client: 'b'.repeat(32) }))).json()
  assert.equal(b.fallback, true)
  assert.equal(calls.length, 1)
})

test('other model errors become a fallback without closing the day', async () => {
  let fail = true
  const { env, calls } = makeEnv(() => {
    if (fail) throw new Error('3040: capacity temporarily exceeded')
    return { response: '{"reply":"Try Labs","places":["labs"]}' }
  })
  assert.equal((await (await post(env, ask('where are my blood tests'))).json()).fallback, true)
  fail = false
  assert.equal((await (await post(env, ask('where are my blood tests'))).json()).fallback, false)
  assert.equal(calls.length, 2)
})

test('site mode keeps only places released by RELEASED', async () => {
  const { env, calls } = makeEnv('{"reply":"See these.","places":["talk-to-someone","labs"]}')
  const j = await (await post(env, ask('help', { mode: 'site', client: undefined }))).json()
  assert.deepEqual(j.places, ['labs'])
  assert.doesNotMatch(calls[0].messages[0].content, /talk-to-someone/)
})

test('site visitor key is stored as only 4 hex characters (cannot be reversed to an IP)', async () => {
  const { env } = makeEnv()
  await post(env, ask('where are my blood tests', { mode: 'site', client: undefined }))
  const keys = env.DB.sqlite.prepare("SELECT k FROM counts WHERE k LIKE '%:p:%'").all().map(r => r.k)
  assert.equal(keys.length, 1)
  assert.match(keys[0], /^\d{4}-\d{2}-\d{2}:p:[0-9a-f]{4}$/)
})

test('accepts an OpenAI-style answer shape too', async () => {
  const { env } = makeEnv(() => ({ choices: [{ message: { content: '{"reply":"Try Labs","places":["labs"]}' } }] }))
  const j = await (await post(env, ask('where are my blood tests'))).json()
  assert.deepEqual(j.places, ['labs'])
})

test('nothing written to the console contains the user text', async () => {
  const secret = 'my secret pregnancy question zq7'
  const seen = []
  const saved = {}
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) {
    saved[k] = console[k]
    console[k] = (...a) => seen.push(a.map(String).join(' '))
  }
  try {
    await post(makeEnv().env, ask(secret))
    await post(makeEnv('not json').env, ask(secret))
    await post(makeEnv(() => { throw new Error('5000: model broke') }).env, ask(secret))
    await post(makeEnv(() => { throw new Error('4006: daily free allocation') }).env, ask(secret))
    await post(makeEnv().env, ask(secret, { client: 'bad' }))
  } finally {
    Object.assign(console, saved)
  }
  assert.ok(!seen.some(line => line.includes('zq7')), seen.join('\n'))
})

test('errors that only mention 4006, allocation or neurons in passing do not close the day', async () => {
  for (const message of ['3040: memory allocation failed', 'request 840061234 failed', '5000: neuron runtime crashed']) {
    let fail = true
    const { env, calls } = makeEnv(() => {
      if (fail) throw new Error(message)
      return { response: '{"reply":"Try Labs","places":["labs"]}' }
    })
    assert.equal((await (await post(env, ask('where are my blood tests'))).json()).fallback, true)
    fail = false
    assert.equal((await (await post(env, ask('where are my blood tests'))).json()).fallback, false, message)
    assert.equal(calls.length, 2)
  }
})

test('the allowance error is recognised by its code or its wording', async () => {
  for (const message of ['AiError: 4006: daily limit reached', 'You have used up your daily free allocation of 10,000 neurons.']) {
    const { env, calls } = makeEnv(() => {
      throw new Error(message)
    })
    await post(env, ask('where are my blood tests'))
    await post(env, ask('where are my blood tests'))
    assert.equal(calls.length, 1, message)
  }
})

test('the system prompt forbids reacting to personal news and makes the reply name its places', async () => {
  const { env, calls } = makeEnv()
  await post(env, ask('where are my blood tests'))
  const system = calls[0].messages[0].content
  assert.match(system, /no congratulations, sympathy or "sorry to hear"/)
  assert.match(system, /name exactly the places whose ids you list, by their names/)
  assert.match(system, /1-2 full sentences that say what the place is for/)
  assert.match(system, /do not suggest what to eat, cut, change or how to train/)
  assert.doesNotMatch(system, /Start with the place/)
})
