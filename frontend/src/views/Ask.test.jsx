import { describe, it, expect, vi, beforeEach } from 'vitest'
vi.hoisted(() => {   // the store touches document and localStorage on import (as places.test.js)
  const mem = {}
  globalThis.document = { addEventListener: () => {}, visibilityState: 'visible' }
  globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } }
})
vi.mock('../lib/nav.js', () => ({ nav: vi.fn(), setNav: vi.fn() }))
vi.mock('../lib/guide/launchers.js', () => ({ LAUNCHERS: { selfChecks: vi.fn(), talkToSomeone: vi.fn(), checkin: vi.fn(), windDown: vi.fn() } }))
import { renderToString } from 'react-dom/server'
import { nav } from '../lib/nav.js'
import { LAUNCHERS } from '../lib/guide/launchers.js'
import { placeById } from '../lib/guide/places.js'
import { placeAction, answerOf, Bubble } from './Ask.jsx'

beforeEach(() => vi.clearAllMocks())

describe('placeAction', () => {
  it('a place with a route navigates there', () => {
    const a = placeAction(placeById('stats'), {})
    expect(a.label).toBe('Open My Stats')
    a.go()
    expect(nav).toHaveBeenCalledWith('/stats')
  })
  it('a place with a sheet opens its launcher', () => {
    placeAction(placeById('wind-down'), {}).go()
    expect(LAUNCHERS.windDown).toHaveBeenCalled()
    expect(nav).not.toHaveBeenCalled()
  })
  it('postpartum while switched off: "Turn on …" goes to its setting (a route)', () => {
    const a = placeAction(placeById('postpartum'), {})
    expect(a.label).toBe('Turn on Postpartum support')
    a.go()
    expect(nav).toHaveBeenCalledWith('/settings')
    expect(LAUNCHERS.selfChecks).not.toHaveBeenCalled()
  })
  it('postpartum when on opens Self-checks', () => {
    const a = placeAction(placeById('postpartum'), { postpartum: true })
    expect(a.label).toBe('Open Postpartum support')
    a.go()
    expect(LAUNCHERS.selfChecks).toHaveBeenCalled()
  })
  it('health checks hidden by region: "Turn on …" goes to its setting (a launcher)', () => {
    const a = placeAction(placeById('health-checks'), { region: 'na' })
    expect(a.label).toBe('Turn on Health checks')
    a.go()
    expect(LAUNCHERS.selfChecks).toHaveBeenCalled()
    expect(nav).not.toHaveBeenCalled()
  })
  it('health checks shown in India, or when switched on anywhere', () => {
    expect(placeAction(placeById('health-checks'), { region: 'in' }).label).toBe('Open Health checks')
    expect(placeAction(placeById('health-checks'), { region: 'eu', showHealth: true }).label).toBe('Open Health checks')
  })
})

describe('answerOf', () => {
  it('keeps an AI reply and drops unknown or extra place ids', () => {
    expect(answerOf({ reply: 'Try My Stats.', places: ['stats', 'nope', 'history', 'labs', 'library'], fallback: false }))
      .toEqual({ text: 'Try My Stats.', places: ['stats', 'history', 'labs'] })
  })
  it('keyword answers say "These might help:"', () => {
    expect(answerOf({ reply: null, places: ['stats'], fallback: true }).text).toBe('These might help:')
  })
  it('no match says so plainly', () => {
    expect(answerOf({ reply: null, places: [], fallback: true })).toEqual({ text: "I couldn't find that in OpenFettle. Try other words.", places: [] })
  })
  it('crisis shows its own text and only the helpline button', () => {
    expect(answerOf({ reply: null, places: ['stats'], fallback: false, crisis: true }))
      .toEqual({ text: "You don't have to go through this alone. Please talk to someone now.", places: ['talk-to-someone'] })
  })
})

describe('Bubble', () => {
  it('shows reply text as text, never as HTML', () => {
    const html = renderToString(<Bubble role="assistant" text={'<b>x</b><img src=x onerror=alert(1)>'} />)
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;')
    expect(html).not.toContain('<b>')
    expect(html).not.toContain('<img')
  })
})
