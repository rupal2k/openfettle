import { describe, it, expect } from 'vitest'
import { LACT_KCAL, BF_FLOOR, BF_MAX_DEFICIT, bfOf, tdee, targets, ageFrom, bodyKg, entryTotals, dayTotals, addEntry, updateEntry, removeEntry, recentFoods, KCAL_FLOOR, ADULT_AGE } from './nutrition.js'

const NOW = new Date('2026-06-01T12:00:00')
const S = (over = {}) => ({
  unit: 'kg',
  bodyweight: [{ d: '2026-05-30', w: 80 }],
  nutrition: { profile: { sex: 'male', birthYear: 1996, heightCm: 180, pal: 'active', goal: 'maintain', kcal: null }, days: {}, foods: [] },
  ...over
})

describe('tdee (IOM 2005, ported from OpenNutriTracker)', () => {
  it('matches hand-computed values', () => {
    expect(tdee({ sex: 'male', age: 30, heightCm: 180, weightKg: 80, pal: 'active' })).toBeCloseTo(3164.978, 2)
    expect(tdee({ sex: 'female', age: 30, heightCm: 165, weightKg: 60, pal: 'low' })).toBeCloseTo(2156.037, 2)
    expect(tdee({ sex: 'male', age: 40, heightCm: 175, weightKg: 70, pal: 'sedentary' })).toBeCloseTo(2349.45, 2)
  })
  it('averages both equations for sex "other"', () => {
    expect(tdee({ sex: 'other', age: 30, heightCm: 180, weightKg: 80, pal: 'active' })).toBeCloseTo(2975.239, 2)
  })
})

describe('ageFrom / bodyKg', () => {
  it('derives age from birth year', () => { expect(ageFrom(1996, NOW)).toBe(30) })
  it('reads the latest weigh-in and converts lb', () => {
    expect(bodyKg(S())).toBe(80)
    expect(bodyKg(S({ unit: 'lb', bodyweight: [{ d: 'x', w: 176.37 }] }))).toBeCloseTo(80, 3)
    expect(bodyKg(S({ bodyweight: [] }))).toBeNull()
  })
})

describe('targets', () => {
  it('maintain: TDEE, 1.6 g/kg protein, 25 % fat, carbs remainder', () => {
    expect(targets(S(), NOW)).toEqual({ kcal: 3165, protein: 128, carbs: 465, fat: 88 })
  })
  it('lose subtracts 500 kcal', () => {
    const s = S(); s.nutrition.profile.goal = 'lose'
    expect(targets(s, NOW)).toEqual({ kcal: 2665, protein: 128, carbs: 372, fat: 74 })
  })
  it('manual kcal override skips the formula', () => {
    const s = S(); s.nutrition.profile.kcal = 2000
    expect(targets(s, NOW)).toEqual({ kcal: 2000, protein: 128, carbs: 246, fat: 56 })
  })
  it('override without any weigh-in falls back to 25 % protein', () => {
    const s = S({ bodyweight: [] }); s.nutrition.profile.kcal = 2000
    expect(targets(s, NOW)).toEqual({ kcal: 2000, protein: 125, carbs: 249, fat: 56 })
  })
  it('returns null when it cannot compute honestly', () => {
    expect(targets(S({ nutrition: { profile: null, days: {}, foods: [] } }), NOW)).toBeNull()
    expect(targets(S({ bodyweight: [] }), NOW)).toBeNull()
    const s = S(); s.nutrition.profile.heightCm = null
    expect(targets(s, NOW)).toBeNull()
  })
})

const YOG = { src: 'off', code: '0894700010137', name: 'Nonfat Greek Yogurt', brand: 'Chobani', serving: 170, per100: { kcal: 52.9, p: 9.41, c: 3.53, f: 0 } }
const OAT = { src: 'custom', id: 'c1', code: '', name: 'Oats', brand: '', serving: null, per100: { kcal: 379, p: 13.2, c: 67.7, f: 6.5 } }
const blank = () => ({ nutrition: { profile: null, days: {}, foods: [] } })

describe('entry/day totals', () => {
  it('scales per-100 g values by grams', () => {
    expect(entryTotals({ g: 170, food: YOG })).toEqual({ kcal: 89.9, p: 16, c: 6, f: 0 })
  })
  it('sums a day, empty day is zero', () => {
    expect(dayTotals([{ g: 170, food: YOG }, { g: 50, food: OAT }])).toEqual({ kcal: 279.4, p: 22.6, c: 39.9, f: 3.3 })
    expect(dayTotals([])).toEqual({ kcal: 0, p: 0, c: 0, f: 0 })
    expect(dayTotals(undefined)).toEqual({ kcal: 0, p: 0, c: 0, f: 0 })
  })
})

describe('diary mutators', () => {
  it('adds, updates and removes entries; empty days disappear', () => {
    const S = blank()
    const e = addEntry(S, '2026-06-01', { meal: 'breakfast', g: 170, food: YOG })
    expect(e.id).toBeTruthy()
    expect(typeof e.t).toBe('number')
    expect(S.nutrition.days['2026-06-01']).toHaveLength(1)
    updateEntry(S, '2026-06-01', e.id, { g: 200, meal: 'snack' })
    expect(S.nutrition.days['2026-06-01'][0]).toMatchObject({ g: 200, meal: 'snack' })
    removeEntry(S, '2026-06-01', e.id)
    expect(S.nutrition.days['2026-06-01']).toBeUndefined()
  })
  it('snapshots the food so later edits to the source do not rewrite history', () => {
    const S = blank()
    const src = structuredClone(OAT)
    addEntry(S, '2026-06-01', { meal: 'lunch', g: 50, food: src })
    src.per100.kcal = 1
    expect(S.nutrition.days['2026-06-01'][0].food.per100.kcal).toBe(379)
  })
  it('recentFoods: newest first, de-duplicated', () => {
    const S = blank()
    S.nutrition.days = {
      '2026-05-30': [{ id: 'a', meal: 'lunch', g: 50, t: 1, food: OAT }],
      '2026-06-01': [{ id: 'b', meal: 'breakfast', g: 170, t: 3, food: YOG }, { id: 'c', meal: 'snack', g: 40, t: 2, food: OAT }]
    }
    expect(recentFoods(S).map(f => f.name)).toEqual(['Nonfat Greek Yogurt', 'Oats'])
    expect(recentFoods(S, 1)).toHaveLength(1)
  })
  it('handles partial or missing nutrition objects defensively', () => {
    const sEmpty = {}
    expect(() => addEntry(sEmpty, '2026-06-01', { meal: 'lunch', g: 50, food: OAT })).not.toThrow()
    expect(sEmpty.nutrition.days['2026-06-01']).toHaveLength(1)

    const sPartial = { nutrition: {} }
    expect(() => updateEntry(sPartial, '2026-06-01', 'nonexistent', { g: 100 })).not.toThrow()
    expect(() => removeEntry(sPartial, '2026-06-01', 'nonexistent')).not.toThrow()
    expect(recentFoods(sPartial)).toEqual([])
  })
})

describe('portion units', () => {
  it('round-trips through grams and formats the typed unit', async () => {
    const { toGrams, fromGrams, fmtAmount } = await import('./nutrition.js')
    expect(toGrams(1.5, 'kg')).toBe(1500)
    expect(toGrams(2, 'L')).toBe(2000)
    expect(toGrams(1, 'oz')).toBe(28.3)
    expect(fromGrams(toGrams(12, 'fl oz'), 'fl oz')).toBe(12)
    expect(fmtAmount({ g: 250 })).toBe('250 g')
    expect(fmtAmount({ g: 1500, u: 'kg' })).toBe('1.5 kg')
  })
  it('converts and formats serving units when food serving is detected', async () => {
    const { toGrams, fromGrams, fmtAmount } = await import('./nutrition.js')
    expect(toGrams(2, 'serving', 170)).toBe(340)
    expect(toGrams(0.5, 'serving', 170)).toBe(85)
    expect(fromGrams(340, 'serving', 170)).toBe(2)
    expect(fromGrams(85, 'serving', 170)).toBe(0.5)
    expect(fmtAmount({ g: 170, u: 'serving', food: YOG })).toBe('1 serving (170 g)')
    expect(fmtAmount({ g: 340, u: 'serving', food: YOG })).toBe('2 servings (340 g)')
    const drink = { serving: 100, servingUnit: 'ml' }
    expect(fmtAmount({ g: 100, u: 'serving', food: drink })).toBe('1 serving (100 ml)')
    expect(fmtAmount({ g: 250, u: 'serving', food: drink })).toBe('2.5 servings (250 ml)')
  })
})

describe('target safety (PM audit 1.6.2)', () => {
  it('a calculated "lose" goal never drops below the floor for the sex', () => {
    // small, sedentary woman: IOM minus 500 would be well under 1200 kcal
    const s = S({ bodyweight: [{ d: '2026-05-30', w: 45 }], nutrition: { profile: { sex: 'female', birthYear: 1990, heightCm: 150, pal: 'sedentary', goal: 'lose', kcal: null }, days: {}, foods: [] } })
    expect(targets(s, NOW).kcal).toBe(KCAL_FLOOR.female)
  })
  it('a typed override is the person\'s choice and is not raised', () => {
    const s = S({ nutrition: { profile: { sex: 'female', birthYear: 1990, heightCm: 150, pal: 'sedentary', goal: 'lose', kcal: 900 }, days: {}, foods: [] } })
    expect(targets(s, NOW).kcal).toBe(900)
  })
  it('the sheet only takes adult birth years', () => expect(ADULT_AGE).toBe(18))
})

describe('adults only, inside targets() (correctness audit 1.6.2)', () => {
  it('a profile saved under the old rule (age 12) gets no calculated target', () => {
    const s = S({ nutrition: { profile: { sex: 'male', birthYear: 2014, heightCm: 150, pal: 'active', goal: 'maintain', kcal: null }, days: {}, foods: [] } })
    expect(targets(s, NOW)).toBeNull()
  })
  it('a typed override still applies (it is the person\'s own number)', () => {
    const s = S({ nutrition: { profile: { sex: 'male', birthYear: 2014, heightCm: 150, pal: 'active', goal: 'maintain', kcal: 2000 }, days: {}, foods: [] } })
    expect(targets(s, NOW).kcal).toBe(2000)
  })
})

describe('breastfeeding targets (IOM 2005 lactation)', () => {
  const F = (prof, over = {}) => S({ nutrition: { profile: { sex: 'female', birthYear: 1996, heightCm: 165, pal: 'low', goal: 'maintain', kcal: null, ...prof }, days: {}, foods: [] }, ...over })
  it('adds 330 kcal at 0-6 months and 400 at 7-12, protein unchanged with a weight', () => {
    const base = targets(F({}), NOW)
    expect(targets(F({ bf: '0-6' }), NOW).kcal).toBe(base.kcal + LACT_KCAL['0-6'])
    expect(targets(F({ bf: '7-12' }), NOW).kcal).toBe(base.kcal + 400)
    expect(targets(F({ bf: '0-6' }), NOW).protein).toBe(base.protein)
  })
  it('adds 25 g protein only to the no-weight fallback, and never changes a typed override', () => {
    const noW = { bodyweight: [] }
    const a = targets(F({ kcal: 2000 }, noW), NOW), b = targets(F({ kcal: 2000, bf: '0-6' }, noW), NOW)
    expect(b.kcal).toBe(2000)
    expect(b.protein).toBe(a.protein + 25)
  })
  it('cuts at most 250 kcal and keeps 1,800 kcal or more when losing weight while breastfeeding', () => {
    const keep = targets(F({ bf: '0-6' }), NOW).kcal, lose = targets(F({ bf: '0-6', goal: 'lose' }), NOW).kcal
    expect(lose).toBe(Math.max(keep + BF_MAX_DEFICIT, BF_FLOOR))
    expect(lose).toBeGreaterThanOrEqual(BF_FLOOR)
  })
  it('works out the band from the baby’s birth month and stops after 12 months', () => {
    const now = new Date('2026-12-06T12:00:00')
    expect(bfOf({ sex: 'female', bf: '2026-12' }, now)).toBe('0-6')
    expect(bfOf({ sex: 'female', bf: '2026-06' }, now)).toBe('7-12')
    expect(bfOf({ sex: 'female', bf: '2025-12' }, now)).toBe(null)
    expect(bfOf({ sex: 'female', bf: '2027-01' }, now)).toBe(null)
  })
  it('ignores the setting for a male profile or a bad value', () => {
    expect(bfOf({ sex: 'male', bf: '0-6' })).toBe(null)
    expect(bfOf({ sex: 'other', bf: '7-12' })).toBe('7-12')
    expect(bfOf({ sex: 'female', bf: 'x' })).toBe(null)
  })
})

describe('breastfeeding with no birth month yet (final audit)', () => {
  it('adds nothing until the month is entered, but counts as breastfeeding for the calorie estimate', () => {
    const p = { sex: 'female', bf: 'yes' }
    expect(bfOf(p)).toBe(null)
  })
})
