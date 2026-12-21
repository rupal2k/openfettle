import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const KEY = 'openfettle-guide'
const mem = {}
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, clear: () => { for (const k in mem) delete mem[k] } }
const ok = (body) => ({ ok: true, status: 200, json: async () => body })
let mod
async function load() { vi.resetModules(); mod = await import('./client.js') }
const U = (text) => ({ role: 'user', text })
const A = (text) => ({ role: 'assistant', text })

beforeEach(async () => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
  await load()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('guideState / setConsent', () => {
  const C = '0123456789abcdef0123456789abcdef'
  it('reading the state makes no client id and writes nothing (a Settings visit stays local-only)', () => {
    expect(mod.guideState()).toEqual({ consent: null, client: null })
    expect(localStorage.getItem(KEY)).toBeNull()
  })
  it('stores consent without making a client id', () => {
    mod.setConsent('keywords')
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ consent: 'keywords' })
    expect(mod.guideState()).toEqual({ consent: 'keywords', client: null })
  })
  it('stores consent and keeps an existing client id', () => {
    localStorage.setItem(KEY, JSON.stringify({ consent: 'keywords', client: C }))
    mod.setConsent('ai')
    expect(mod.guideState()).toEqual({ consent: 'ai', client: C })
    expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ consent: 'ai', client: C })
  })
  it('starts fresh on corrupt JSON', () => {
    localStorage.setItem(KEY, '{nope')
    expect(mod.guideState()).toEqual({ consent: null, client: null })
  })
  it('setConsent does not throw when storage refuses writes', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    expect(() => mod.setConsent('ai')).not.toThrow()
  })
})

describe('ask', () => {
  it('never calls fetch with consent null or keywords', async () => {
    for (const c of [null, 'keywords']) {
      localStorage.setItem(KEY, JSON.stringify({ consent: c, client: 'a'.repeat(32) }))
      const r = await mod.ask([U('I want to sleep better')])
      expect(r.fallback).toBe(true)
      expect(r.places).toContain('wind-down')
    }
    expect(fetch).not.toHaveBeenCalled()
  })
  it('adds a missing trailing slash to GUIDE_BASE', async () => {
    vi.stubEnv('VITE_GUIDE_BASE', 'https://guide.example/guide')
    await load()
    expect(mod.GUIDE_BASE).toBe('https://guide.example/guide/')
    vi.stubEnv('VITE_GUIDE_BASE', 'https://guide.example/guide/')
    await load()
    expect(mod.GUIDE_BASE).toBe('https://guide.example/guide/')
  })
  it('never calls fetch when GUIDE_BASE is empty', async () => {
    vi.stubEnv('VITE_GUIDE_BASE', '')
    await load()
    mod.setConsent('ai')
    const r = await mod.ask([U('sleep')])
    expect(fetch).not.toHaveBeenCalled()
    expect(r.fallback).toBe(true)
  })
  it('answers crisis text locally without fetch', async () => {
    mod.setConsent('ai')
    const r = await mod.ask([U('I want to kill myself')])
    expect(fetch).not.toHaveBeenCalled()
    expect(r.crisis).toBe(true)
    expect(r.places).toEqual(['talk-to-someone'])
  })
  it('makes the client id on the first AI send only, stores it, and reuses it', async () => {
    mod.setConsent('ai')
    expect(mod.guideState().client).toBeNull()
    fetch.mockResolvedValue(ok({ reply: 'hi', places: [], fallback: false }))
    await mod.ask([U('where are my meals')])
    const c = JSON.parse(fetch.mock.calls[0][1].body).client
    expect(c).toMatch(/^[0-9a-f]{32}$/)
    expect(mod.guideState().client).toBe(c)
    await mod.ask([U('and my sleep')])
    expect(JSON.parse(fetch.mock.calls[1][1].body).client).toBe(c)
  })
  it('keyword and crisis answers make no client id', async () => {
    mod.setConsent('keywords')
    await mod.ask([U('sleep')])
    mod.setConsent('ai')
    await mod.ask([U('I want to kill myself')])
    expect(mod.guideState().client).toBeNull()
  })
  it('still answers when storage refuses writes (the dots never spin forever)', async () => {
    localStorage.setItem(KEY, JSON.stringify({ consent: 'ai' }))
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    fetch.mockResolvedValue(ok({ reply: 'hi', places: [], fallback: false }))
    const r = await mod.ask([U('where are my meals')])
    expect(r).toEqual({ reply: 'hi', places: [], fallback: false })
    expect(JSON.parse(fetch.mock.calls[0][1].body).client).toMatch(/^[0-9a-f]{32}$/)
  })
  it('sends only the allowed body, last 12 messages cut to 500 chars', async () => {
    mod.setConsent('ai')
    fetch.mockResolvedValue(ok({ reply: 'hi', places: ['wind-down'], fallback: false }))
    const msgs = []
    for (let i = 0; i < 8; i++) msgs.push(U('q' + i + 'x'.repeat(600)), A('a' + i))
    msgs.push(U('last'))
    const r = await mod.ask(msgs)
    expect(r).toEqual({ reply: 'hi', places: ['wind-down'], fallback: false })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe(mod.GUIDE_BASE + 'chat')
    const body = JSON.parse(init.body)
    expect(Object.keys(body).sort()).toEqual(['client', 'lang', 'messages', 'mode', 'version'])
    expect(body.mode).toBe('app')
    expect(body.messages).toHaveLength(12)
    expect(body.messages.at(-1)).toEqual({ role: 'user', text: 'last' })
    expect(body.messages.every((m) => m.text.length <= 500)).toBe(true)
    expect(init.headers.Origin).toBeUndefined()
  })
  it('drops crisis turns (user + following reply) from history', async () => {
    mod.setConsent('ai')
    fetch.mockResolvedValue(ok({ reply: 'ok', places: [], fallback: false }))
    await mod.ask([U('I want to kill myself'), A('please call'), U('what about sleep'), A('try wind down'), U('thanks')])
    const body = JSON.parse(fetch.mock.calls[0][1].body)
    expect(body.messages.map((m) => m.text)).toEqual(['what about sleep', 'try wind down', 'thanks'])
  })
  it('returns reply null when the worker says crisis', async () => {
    mod.setConsent('ai')
    fetch.mockResolvedValue(ok({ reply: 'English crisis text', places: ['talk-to-someone'], fallback: false, crisis: true }))
    const r = await mod.ask([U('hello there')])
    expect(r).toMatchObject({ reply: null, places: ['talk-to-someone'], crisis: true })
  })
  it.each([
    ['reject', () => fetch.mockRejectedValue(new Error('net'))],
    ['500', () => fetch.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })],
    ['bad json', () => fetch.mockResolvedValue({ ok: true, status: 200, json: async () => { throw new Error('x') } })],
    ['wrong shape', () => fetch.mockResolvedValue(ok({ reply: 5, places: [], fallback: false }))],
    ['long reply', () => fetch.mockResolvedValue(ok({ reply: 'x'.repeat(601), places: [], fallback: false }))],
    ['too many places', () => fetch.mockResolvedValue(ok({ reply: 'a', places: ['a', 'b', 'c', 'd'], fallback: false }))],
    ['worker fallback', () => fetch.mockResolvedValue(ok({ reply: null, places: [], fallback: true }))],
  ])('falls back to keywords on %s', async (_n, setup) => {
    mod.setConsent('ai')
    setup()
    const r = await mod.ask([U('help me sleep')])
    expect(r.fallback).toBe(true)
    expect(r.reply).toBeNull()
    expect(r.places).toContain('wind-down')
  })
  it('falls back after 10 s', async () => {
    vi.useFakeTimers()
    mod.setConsent('ai')
    fetch.mockImplementation((_u, init) => new Promise((_res, rej) => init.signal.addEventListener('abort', () => rej(new Error('abort')))))
    const p = mod.ask([U('help me sleep')])
    await vi.advanceTimersByTimeAsync(10001)
    expect((await p).fallback).toBe(true)
  })
})
