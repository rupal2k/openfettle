// 1.13 bundle, Parts B and C (docs/specs/2026-12-06-release-1.13-bundle.md)
import { describe, it, expect, vi } from 'vitest'
vi.hoisted(() => {   // the store module touches document and localStorage on import (as store/persist.test.js)
  const mem = {}
  globalThis.document = { addEventListener: () => {}, visibilityState: 'visible' }
  globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } }
})
import { normalizeOFF } from './off.js'
import { fold, moreTotals, guides, toGrams, fromGrams, foodKey, isFav, toggleFav, replaceFav, copySources, copyMeal, toggleDone, isDone, adaptiveTdee, adaptiveTarget, KCAL_FLOOR } from './nutrition.js'
import { mealNotes, hideNote, isRule } from './mealnotes.js'
import { startFast, endFast, openFast, cleanFasts, mergeFasts, metGoal, editFast, removeFast } from './fasting.js'
import { mergeState } from './sync.js'
import { normalizeState } from '../store/useStore.js'

const P = (per100, extra = {}) => ({ code: '12345678', product_name: 'X', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 1, carbohydrates_100g: 2, fat_100g: 3, ...per100 }, ...extra })
const food = (name, per100 = { kcal: 100, p: 0, c: 0, f: 0 }, code = '') => ({ src: 'off', code, name, per100 })

describe('B1 more nutrients', () => {
  it('reads fibre, sugars, saturated fat and sodium, missing stays absent', () => {
    expect(normalizeOFF(P({ fiber_100g: 3.21, sugars_100g: 5, 'saturated-fat_100g': 1.5, sodium_100g: 0.4 })).per100).toEqual({ kcal: 100, p: 1, c: 2, f: 3, fib: 3.2, sug: 5, sat: 1.5, na: 400 })
    expect(normalizeOFF(P({})).per100).toEqual({ kcal: 100, p: 1, c: 2, f: 3 })
    expect(normalizeOFF(P({ salt_100g: 1 })).per100.na).toBe(400)            // salt / 2.5
    expect(normalizeOFF(P({ fiber_100g: -1, sugars_100g: 'x' })).per100).not.toHaveProperty('fib')
  })
  it('totals with coverage', () => {
    const m = moreTotals([{ g: 200, food: food('a', { kcal: 0, p: 0, c: 0, f: 0, fib: 5, na: 100 }) }, { g: 100, food: food('b') }])
    expect(m.of).toBe(2)
    expect(m.fib).toEqual({ v: 10, n: 1 })
    expect(m.na).toEqual({ v: 200, n: 1 })
    expect(m.sug).toEqual({ v: 0, n: 0 })
  })
  it('guide lines', () => {
    expect(guides(2000)).toEqual({ fib: 28, sat: 22, na: 2000 })
    expect(guides(null)).toEqual({ fib: null, sat: null, na: 2000 })
  })
})

describe('B2-B6', () => {
  it('favourites toggle by key, refresh replaces the saved copy', () => {
    const S = { nutrition: { favs: [] } }, f = food('Oats', undefined, '111')
    toggleFav(S, f); expect(isFav(S, f)).toBe(true)
    replaceFav(S, { ...f, name: 'Oats new' }); expect(S.nutrition.favs[0].name).toBe('Oats new')
    toggleFav(S, f); expect(S.nutrition.favs).toEqual([])
    expect(foodKey({ name: 'Apple' })).toBe('apple')
  })
  it('copy a meal keeps grams and units, with new ids', () => {
    const e = { id: 'x', meal: 'breakfast', g: 50, u: 'tbsp', t: 1, food: food('Oats') }
    const S = { nutrition: { days: { '2026-12-04': [e, { ...e, id: 'y', meal: 'lunch' }] } } }
    expect(copySources(S, '2026-12-06', 'breakfast')).toEqual([{ iso: '2026-12-04', n: 1, kcal: 50 }])
    expect(copySources(S, '2026-12-06', 'dinner')).toEqual([])
    const ids = copyMeal(S, '2026-12-04', '2026-12-06', 'breakfast')
    expect(ids).toHaveLength(1)
    expect(S.nutrition.days['2026-12-06'][0]).toMatchObject({ meal: 'breakfast', g: 50, u: 'tbsp' })
    expect(ids[0]).not.toBe('x')
  })
  it('spoons and cups round-trip', () => {
    expect(toGrams(2, 'tbsp')).toBe(30)
    expect(toGrams(1, 'cup')).toBe(240)
    expect(fromGrams(15, 'tsp')).toBe(3)
  })
  it('search ignores accents', () => {
    expect(fold('Café Crème')).toBe('cafe creme')
    expect(fold('Plátano').includes(fold('platano'))).toBe(true)
  })
})

describe('C1 notes from blood results', () => {
  const rep = (d, markers, id = d) => ({ id, d, markers: markers.map(([key, v]) => ({ key, v })) })
  it('fires at the line and not below', () => {
    expect(mealNotes([rep('2026-11-01', [['diabetes.hba1c', 5.6]])], '2026-12-06')).toEqual([])
    expect(mealNotes([rep('2026-11-01', [['diabetes.hba1c', 5.7]])], '2026-12-06')[0]).toMatchObject({ kind: 'carbs', v: 5.7 })
    expect(mealNotes([rep('2026-11-01', [['lipids.ldl', 3.35]])], '2026-12-06')).toEqual([])
    expect(mealNotes([rep('2026-11-01', [['lipids.ldl', 3.36]])], '2026-12-06')[0].kind).toBe('fat')   // 130 mg/dL
    expect(mealNotes([rep('2026-11-01', [['biochemistry.egfr', 60]])], '2026-12-06')).toEqual([])
    expect(mealNotes([rep('2026-11-01', [['biochemistry.egfr', 59]])], '2026-12-06')[0].kind).toBe('protein')
  })
  it('says when HbA1c is in the diabetes range', () => {
    const [a] = mealNotes([rep('2026-11-01', [['diabetes.hba1c', 6.4]])], '2026-12-06'), [b] = mealNotes([rep('2026-11-01', [['diabetes.hba1c', 6.5]])], '2026-12-06')
    expect(a.high).toBe(false); expect(a.src).toMatch(/prediabetes/)
    expect(b.high).toBe(true); expect(b.src).toMatch(/diabetes range/)
  })
  it('hiding the LDL note does not bring up the non-HDL one', () => {
    const r = [rep('2026-11-01', [['lipids.ldl', 4], ['lipids.nonHdl', 5]])]
    expect(mealNotes(r, '2026-12-06', { 'lipids.ldl': '2026-11-01' })).toEqual([])
  })
  it('ignores marker keys inherited from Object.prototype (crafted backup)', () => {
    expect(isRule('constructor')).toBe(false)
    expect(() => mealNotes([{ id: 'x', d: '2026-11-01', markers: [{ key: 'constructor', v: 1 }, { key: 'toString', v: 1 }] }], '2026-12-06')).not.toThrow()
  })
  it('uses the latest value, one fat note, and only the last 365 days', () => {
    expect(mealNotes([rep('2026-01-01', [['diabetes.hba1c', 6.0]]), rep('2026-06-01', [['diabetes.hba1c', 5.4]])], '2026-12-06')).toEqual([])
    expect(mealNotes([rep('2026-11-01', [['lipids.ldl', 4], ['lipids.nonHdl', 5]])], '2026-12-06').map(n => n.key)).toEqual(['lipids.ldl'])
    expect(mealNotes([rep('2025-11-01', [['diabetes.hba1c', 6.0]])], '2026-12-06')).toEqual([])
  })
  it('hide lasts until a newer report', () => {
    const S = { nutrition: {} }
    hideNote(S, 'diabetes.hba1c', '2026-11-01')
    expect(mealNotes([rep('2026-11-01', [['diabetes.hba1c', 6]])], '2026-12-06', S.nutrition.hideNotes)).toEqual([])
    expect(mealNotes([rep('2026-11-01', [['diabetes.hba1c', 6]]), rep('2026-12-01', [['diabetes.hba1c', 6.1]])], '2026-12-06', S.nutrition.hideNotes)).toHaveLength(1)
  })
})

describe('C2-C3 day complete and adaptive target', () => {
  const day = (i, kcal) => [`2026-11-${String(i).padStart(2, '0')}`, [{ id: 'e' + i, meal: 'lunch', g: 100, food: food('f', { kcal, p: 0, c: 0, f: 0 }) }]]
  const build = ({ kcal = 2500, slope = 0, done = 12, weighins = [9, 16, 23, 30], profile = {} } = {}) => {
    const days = Object.fromEntries(Array.from({ length: 28 }, (_, k) => day(k + 3, kcal)))
    return {
      unit: 'kg',
      bodyweight: weighins.map(i => ({ d: `2026-11-${String(i).padStart(2, '0')}`, w: 80 + slope * (i - 9) })),
      nutrition: { profile: { sex: 'male', birthYear: 1990, goal: 'maintain', ...profile }, days, done: Object.keys(days).slice(-done) }
    }
  }
  it('toggles a complete day', () => {
    const S = { nutrition: {} }
    toggleDone(S, '2026-12-06'); expect(isDone(S, '2026-12-06')).toBe(true)
    toggleDone(S, '2026-12-06'); expect(isDone(S, '2026-12-06')).toBe(false)
  })
  it('stable weight: burn equals intake; losing 0.5 kg a week adds 550 kcal', () => {
    expect(adaptiveTdee(build(), '2026-11-30')).toMatchObject({ kcal: 2500, done: 12, weighins: 4 })
    expect(adaptiveTdee(build({ slope: -0.5 / 7 }), '2026-11-30').kcal).toBe(3050)
  })
  it('needs enough data and sane numbers, and skips breastfeeding and under-18', () => {
    expect(adaptiveTdee(build({ done: 9 }), '2026-11-30').reason).toBe('data')
    expect(adaptiveTdee(build({ weighins: [9, 10, 11, 12] }), '2026-11-30').reason).toBe('data')
    expect(adaptiveTdee(build({ kcal: 600 }), '2026-11-30').reason).toBe('range')
    expect(adaptiveTdee(build({ profile: { sex: 'female', bf: '0-6' } }), '2026-11-30').reason).toBe('bf')
    expect(adaptiveTdee(build({ profile: { birthYear: 2012 } }), '2026-11-30').reason).toBe('age')
  })
  it('target adds the goal and keeps the floor', () => {
    expect(adaptiveTarget(2500, { goal: 'lose', sex: 'male' })).toBe(2000)
    expect(adaptiveTarget(1500, { goal: 'lose', sex: 'female' })).toBe(KCAL_FLOOR.female)
  })
})

describe('C4 fasting', () => {
  const H = 36e5, T0 = new Date('2026-12-01T20:00:00').getTime()
  it('one open fast at a time', () => {
    const S = {}
    expect(startFast(S, 16, T0)).toBeTruthy()
    expect(startFast(S, 16, T0 + H)).toBe(null)
    endFast(S, T0 + 17 * H)
    expect(openFast(S)).toBe(null)
    expect(metGoal(S.fasts[0])).toBe(true)
  })
  it('a fast ended on another device stays ended after sync, whichever side merges', () => {
    const open = { id: 'x', start: T0, end: null, goalH: 16 }, ended = { ...open, end: T0 + 16 * H }
    expect(mergeFasts([open], [ended])[0].end).toBe(T0 + 16 * H)
    expect(mergeFasts([ended], [open])[0].end).toBe(T0 + 16 * H)
  })
  it('edits and deletes a fast, refusing times that make no sense', () => {
    const S = { fasts: [{ id: 'a', start: T0, end: T0 + 16 * H, goalH: 16 }] }
    expect(editFast(S, 'a', T0 - H, T0 + 15 * H)).toBe(true)
    expect(S.fasts[0]).toMatchObject({ start: T0 - H, end: T0 + 15 * H })
    expect(editFast(S, 'a', T0 + 20 * H, T0 + 15 * H)).toBe(false)   // end before start
    expect(editFast(S, 'a', Date.now() + H, null)).toBe(false)        // future start
    removeFast(S, 'a'); expect(S.fasts).toEqual([])
  })
  it('cleaner drops bad records and keeps one open fast', () => {
    const out = cleanFasts([{ id: 'a', start: 1, end: null, goalH: 16 }, { id: 'b', start: 2, end: null, goalH: 16 }, { id: 'c', start: 5, end: 3, goalH: 16 }, { id: 'd', start: 1, end: 2, goalH: 99 }, 'x'])
    expect(out.map(f => f.id)).toEqual(['b'])
  })
})

describe('storage and sync', () => {
  it('keeps the new fields through a backup', () => {
    const s = normalizeState({ nutrition: { favs: [food('a'), { bad: 1 }], done: ['2026-12-01', 'x'], hideNotes: { 'diabetes.hba1c': '2026-11-01', junk: '2026-01-01' } }, fasts: [{ id: 'a', start: 1, end: 2, goalH: 16 }] })
    expect(s.nutrition.favs).toHaveLength(1)
    expect(s.nutrition.done).toEqual(['2026-12-01'])
    expect(s.nutrition.hideNotes).toEqual({ 'diabetes.hba1c': '2026-11-01' })
    expect(s.fasts).toHaveLength(1)
  })
  it('merges favourites, complete days and fasts', () => {
    const m = mergeState({ nutrition: { favs: [food('a')], done: ['2026-12-01'] }, fasts: [{ id: 'x', start: 1, end: 2, goalH: 16 }] },
      { nutrition: { favs: [food('b'), food('A')], done: ['2026-12-02'] }, fasts: [{ id: 'y', start: 3, end: 4, goalH: 14 }] })
    expect(m.nutrition.favs.map(f => f.name).sort()).toEqual(['a', 'b'])
    expect(m.nutrition.done).toEqual(['2026-12-01', '2026-12-02'])
    expect(m.fasts.map(f => f.id)).toEqual(['x', 'y'])
  })
  it('keeps an explicit postpartum choice from either device', () => {
    expect(mergeState({ selfcheckPrefs: { postpartum: null } }, { selfcheckPrefs: { postpartum: false } }).selfcheckPrefs.postpartum).toBe(false)
    expect(mergeState({ selfcheckPrefs: { postpartum: true } }, { selfcheckPrefs: { postpartum: false } }).selfcheckPrefs.postpartum).toBe(true)
  })
  it('keeps a hidden note to the newest report date and survives malformed remote lists', () => {
    const m = mergeState({ nutrition: { hideNotes: { 'lipids.ldl': '2026-01-01' } } }, { nutrition: { hideNotes: { 'lipids.ldl': '2026-06-01' }, favs: [null, 'x'], done: 'abc' } })
    expect(m.nutrition.hideNotes['lipids.ldl']).toBe('2026-06-01')
    expect(m.nutrition.favs).toEqual([])
    expect(m.nutrition.done).toEqual([])
  })
  it('keeps the fasting timer off unless turned on, and the choice through backup and sync', () => {
    expect(normalizeState({}).nutrition.fasting).toBe(false)
    expect(normalizeState({ nutrition: { fasting: 'yes' } }).nutrition.fasting).toBe(false)
    expect(normalizeState({ nutrition: { fasting: true } }).nutrition.fasting).toBe(true)
    expect(mergeState({ nutrition: {} }, { nutrition: { fasting: true } }).nutrition.fasting).toBe(true)
    expect(mergeState({ nutrition: { fasting: false } }, { nutrition: { fasting: true } }).nutrition.fasting).toBe(false)
  })
  it('rejects an edit that would leave a fast ending before it starts, and future starts from a backup', () => {
    const S = { fasts: [{ id: 'a', start: Date.now() - 10 * 36e5, end: Date.now() - 2 * 36e5, goalH: 12 }] }
    expect(editFast(S, 'a', Date.now() - 36e5, null)).toBe(false)        // new start after the kept end
    expect(S.fasts[0].end).toBeGreaterThan(S.fasts[0].start)
    expect(cleanFasts([{ id: 'b', start: Date.now() + 3 * 864e5, end: null, goalH: 16 }])).toEqual([])
  })
  it('keeps a breastfeeding birth month or old band from a backup, and drops anything else', () => {
    const bf = v => normalizeState({ nutrition: { profile: { sex: 'female', bf: v } } }).nutrition.profile.bf
    expect(bf('2026-10')).toBe('2026-10')
    expect(bf('0-6')).toBe('yes')   // old bands become 'yes' (see below)
    expect(bf('yes')).toBe('yes')
    expect(bf('2026-13')).toBe(null)
    expect(bf({ x: 1 })).toBe(null)
  })
  it('drops favourites with non-numeric nutrients from a backup', () => {
    const s = normalizeState({ nutrition: { favs: [food('a'), { ...food('b'), per100: { kcal: 'x', p: 1, c: 1, f: 1 } }] } })
    expect(s.nutrition.favs.map(f => f.name)).toEqual(['a'])
  })
})

describe('removals carry across devices (final audit: tombstones)', () => {
  const food = { src: 'off', code: '12345678', name: 'Oats', per100: { kcal: 370, p: 13, c: 60, f: 7 } }
  const dev = () => ({ nutrition: { days: {}, favs: [], done: [] }, fasts: [] })
  it('un-favouriting on one device removes the favourite on the other after sync', () => {
    const a = dev(), b = dev()
    toggleFav(a, food); b.nutrition.favs = structuredClone(a.nutrition.favs); b.nutrition.back = { ...a.nutrition.back }
    toggleFav(a, food)                                   // un-favourite on A
    expect(mergeState(b, a).nutrition.favs).toHaveLength(0)
    expect(mergeState(a, b).nutrition.favs).toHaveLength(0)
  })
  it('favouriting again after an un-favourite wins over the older removal', () => {
    const a = dev(), b = dev()
    toggleFav(a, food); toggleFav(a, food)               // on, off
    b.nutrition.gone = { ...a.nutrition.gone }
    toggleFav(b, food)                                   // B favourites it later
    expect(mergeState(a, b).nutrition.favs).toHaveLength(1)
  })
  it('un-marking a complete day carries across', () => {
    const a = dev(), b = dev()
    toggleDone(a, '2026-12-01'); b.nutrition.done = ['2026-12-01']; b.nutrition.back = { ...a.nutrition.back }
    toggleDone(a, '2026-12-01')
    expect(mergeState(b, a).nutrition.done).toEqual([])
  })
  it('a deleted fast does not come back from the other device', () => {
    const f = { id: 'f1', start: Date.now() - 20 * 36e5, end: Date.now() - 4 * 36e5, goalH: 16 }
    const a = { ...dev(), fasts: [{ ...f }] }, b = { ...dev(), fasts: [{ ...f }] }
    removeFast(a, 'f1')
    expect(mergeState(b, a).fasts).toEqual([])
    expect(mergeState(a, b).fasts).toEqual([])
  })
  it('cleans the removal maps from a backup', () => {
    const n = normalizeState({ nutrition: { gone: { 'fav:x': 5, bad: 'x', ['k'.repeat(300)]: 1, __proto__: { y: 1 } }, back: [] } }).nutrition
    expect(n.gone).toEqual({ 'fav:x': 5 })
    expect(n.back).toEqual({})
  })
})

describe('old breastfeeding bands (final audit)', () => {
  it('turns a stored 0-6 or 7-12 band into "yes", so the birth month is asked and the allowance cannot run forever', () => {
    const bf = v => normalizeState({ nutrition: { profile: { sex: 'female', bf: v } } }).nutrition.profile.bf
    expect(bf('0-6')).toBe('yes')
    expect(bf('7-12')).toBe('yes')
  })
})

describe('HbA1c after giving birth (final clinical review)', () => {
  const reports = [{ id: 'r', d: '2026-11-20', markers: [{ key: 'diabetes.hba1c', v: 5.9 }] }]
  it('flags the HbA1c note when postpartum support is on, since HbA1c can read low in the months after birth', () => {
    expect(mealNotes(reports, '2026-12-06', {}, 365, { pp: true })[0].afterBirth).toBe(true)
    expect(mealNotes(reports, '2026-12-06')[0].afterBirth).toBeFalsy()
  })
})
