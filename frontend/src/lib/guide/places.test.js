import { describe, it, expect, vi } from 'vitest'
vi.hoisted(() => {   // launchers pull in the store, which touches document and localStorage on import (as meal-bundle.test.js)
  const mem = {}
  globalThis.document = { addEventListener: () => {}, visibilityState: 'visible' }
  globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } }
})
import { readFileSync } from 'node:fs'
import { PLACES, placeById } from './places.js'
import { LAUNCHERS } from './launchers.js'

const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8')
const routes = [...app.matchAll(/path="([^"]+)"/g)].map(m => m[1])

describe('places', () => {
  it('has unique, well-formed ids and lengths', () => {
    const ids = PLACES.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of PLACES) {
      expect(p.id).toMatch(/^[a-z][a-z0-9-]{1,31}$/)
      expect(p.name.length).toBeLessThanOrEqual(40)
      expect(p.about.length).toBeLessThanOrEqual(200)
      expect(p.keywords.length).toBeGreaterThan(0)
      expect(p.since).toMatch(/^\d+\.\d+\.\d+$/)
    }
  })
  it('has exactly one of route/open', () => {
    for (const p of PLACES) expect(!!p.route !== !!p.open, p.id).toBe(true)
  })
  it('routes exist in App.jsx and never point at /admin', () => {
    for (const p of PLACES.filter(p => p.route)) expect(routes, p.id).toContain(p.route)
    expect(PLACES.some(p => p.route === '/admin')).toBe(false)
  })
  it('opens name a launcher function', () => {
    for (const p of PLACES.filter(p => p.open)) expect(typeof LAUNCHERS[p.open], p.id).toBe('function')
  })
  it('gated places say where the switch is', () => {
    for (const p of PLACES.filter(p => p.requires)) {
      expect(['postpartum', 'health']).toContain(p.requires)
      expect(p.setting, p.id).toBeTruthy()
    }
  })
  it('has Talk to someone, and placeById finds it', () => {
    expect(placeById('talk-to-someone').open).toBe('talkToSomeone')
    expect(placeById('nope')).toBeUndefined()
  })
})
