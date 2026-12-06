// Nutrition targets + food-diary math. The energy formulas are ported from OpenNutriTracker
// (GPL-3.0, github.com/simonoppowa/OpenNutriTracker, lib/core/utils/calc/): IOM 2005 TDEE,
// its PAL categories and the ±500 kcal goal adjustment. Protein deliberately differs — a gym
// app targets 1.6 g/kg bodyweight, not 15 % of energy.
import { uid, isoOf } from './format.js'

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack']
export const PAL = { sedentary: 1.25, low: 1.5, active: 1.75, very: 2.2 }
export const GOAL_ADJ = { lose: -500, maintain: 0, gain: 500 }
// A calculated goal never goes below these (common clinical minimums without supervision).
// A typed calorie override is the person's own choice and is not raised.
export const KCAL_FLOOR = { female: 1200, male: 1500, other: 1350 }
// The IOM adult equations are for adults; the targets sheet takes birth years up to this age.
export const ADULT_AGE = 18
// Breastfeeding (IOM 2005 DRI): extra energy on top of the estimate, by the baby's age. Protein: 1.6 g/kg is
// already above the lactation RDA (71 g/day), so only the no-weight fallback gets the +25 g.
export const LACT_KCAL = { '0-6': 330, '7-12': 400 }
export const LACT_PROTEIN = 25
const PROTEIN_PER_KG = 1.6
const FAT_SHARE = 0.25
const LB = 0.45359237

function paFor(pal, male) {
  if (pal < 1.4) return 1.0
  if (pal < 1.6) return male ? 1.12 : 1.14
  if (pal < 1.9) return 1.27
  return male ? 1.54 : 1.45
}

// IOM 2005 total daily energy expenditure, kcal. sex 'other' = mean of both equations.
export function tdee({ sex, age, heightCm, weightKg, pal }) {
  const v = PAL[pal] ?? PAL.low
  const h = heightCm / 100
  const male = 864 - 9.72 * age + paFor(v, true) * (14.2 * weightKg + 503 * h)
  const female = 387 - 7.31 * age + paFor(v, false) * (10.9 * weightKg + 660.7 * h)
  return sex === 'male' ? male : sex === 'female' ? female : (male + female) / 2
}

export const ageFrom = (birthYear, now = new Date()) => now.getFullYear() - birthYear

// Latest weigh-in in kg (the log stores numbers in whatever S.unit is).
export function bodyKg(S) {
  const b = S.bodyweight?.[S.bodyweight.length - 1]
  if (!b) return null
  return S.unit === 'lb' ? b.w * LB : b.w
}

// The breastfeeding band when it applies: set, and the profile isn't male (the option is hidden for male)
// p.bf is the baby's birth month ('YYYY-MM'); older builds stored the band itself ('0-6' / '7-12').
// Past 12 months there is no IOM addition, so it stops by itself.
export function bfOf(p, now = new Date()) {
  if (!p || p.sex === 'male' || !p.bf) return null
  if (Object.hasOwn(LACT_KCAL, p.bf)) return p.bf
  const m = /^(\d{4})-(\d{2})$/.exec(p.bf)
  if (!m) return null
  const months = (now.getFullYear() - +m[1]) * 12 + now.getMonth() + 1 - +m[2]
  return months < 0 ? null : months < 6 ? '0-6' : months < 12 ? '7-12' : null
}
// Breastfeeding: the IOM addition already counts on some weight loss from body fat, so a full -500 goal
// would count it twice. A smaller deficit and a higher floor (clinical review, 2026-12-06).
export const BF_MAX_DEFICIT = -250, BF_FLOOR = 1800

// Daily targets, or null when there isn't enough to give an honest number.
export function targets(S, now = new Date()) {
  const p = S.nutrition?.profile
  if (!p) return null
  const w = bodyKg(S)
  let kcal
  if (p.kcal) kcal = p.kcal
  else {
    if (!w || !p.heightCm || !p.birthYear) return null
    if (ageFrom(p.birthYear, now) < ADULT_AGE) return null   // the IOM adult equations do not apply
    const bf = bfOf(p, now), adj = GOAL_ADJ[p.goal] ?? 0
    kcal = tdee({ sex: p.sex, age: ageFrom(p.birthYear, now), heightCm: p.heightCm, weightKg: w, pal: p.pal })
    kcal = bf ? Math.max(kcal + Math.max(adj, BF_MAX_DEFICIT) + LACT_KCAL[bf], BF_FLOOR)
      : Math.max(kcal + adj, KCAL_FLOOR[p.sex] ?? KCAL_FLOOR.other)
  }
  kcal = Math.round(kcal)
  const protein = w ? Math.round(w * PROTEIN_PER_KG) : Math.round(kcal * 0.25 / 4) + (bfOf(p, now) ? LACT_PROTEIN : 0)
  const fat = Math.round(kcal * FAT_SHARE / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat }
}

const r1 = x => Math.round(x * 10) / 10
const ZERO = () => ({ kcal: 0, p: 0, c: 0, f: 0 })

export function entryTotals({ g, food }) {
  const k = g / 100, n = food.per100
  return { kcal: r1(n.kcal * k), p: r1(n.p * k), c: r1(n.c * k), f: r1(n.f * k) }
}

export function dayTotals(entries) {
  const sum = ZERO()
  for (const e of entries || []) {
    const k = e.g / 100, n = e.food.per100
    sum.kcal += n.kcal * k; sum.p += n.p * k; sum.c += n.c * k; sum.f += n.f * k
  }
  return { kcal: r1(sum.kcal), p: r1(sum.p), c: r1(sum.c), f: r1(sum.f) }
}

// Mutators take the draft S handed out by useStore().update(mut).
// Portion units. Entries always store grams (`g`) so totals stay per-100 g math; `u` only
// remembers what the user typed in. ponytail: volume assumes 1 ml ≈ 1 g (right for drinks,
// ~10% off for oil) — add per-food density if OFF ever gives us one.
export const UNITS = {
  g: { f: 1, step: 10, dec: false }, kg: { f: 1000, step: 0.1, dec: true }, oz: { f: 28.3495, step: 1, dec: true },
  ml: { f: 1, step: 10, dec: false }, L: { f: 1000, step: 0.1, dec: true }, 'fl oz': { f: 29.5735, step: 1, dec: true },
  // spoons and cups as metric volumes (5, 15, 240 ml), through the same 1 ml ≈ 1 g rule
  tsp: { f: 5, step: 1, dec: true }, tbsp: { f: 15, step: 1, dec: true }, cup: { f: 240, step: 0.25, dec: true },
}
export const toGrams = (qty, u = 'g', serving = null) => {
  if (u === 'serving' || u === 'portion') return Math.round((+qty || 0) * (serving || 100) * 10) / 10
  return Math.round((+qty || 0) * (UNITS[u] || UNITS.g).f * 10) / 10
}
export const fromGrams = (g, u = 'g', serving = null) => {
  if (u === 'serving' || u === 'portion') return Math.round(((+g || 0) / (serving || 100)) * 100) / 100
  return Math.round((+g || 0) / (UNITS[u] || UNITS.g).f * 100) / 100
}
export const fmtAmount = e => {
  if ((e.u === 'serving' || e.u === 'portion') && e.food?.serving) {
    const s = Math.round((e.g / e.food.serving) * 100) / 100
    const uLabel = e.food.servingUnit || 'g'
    const word = s === 1 ? 'serving' : 'servings'
    return `${s} ${word} (${e.g} ${uLabel})`
  }
  return e.u && e.u !== 'g' && UNITS[e.u] ? `${fromGrams(e.g, e.u)} ${e.u}` : `${e.g} g`
}

export function addEntry(S, iso, { meal, g, u, food }) {
  const e = { id: uid(), meal, g, t: Date.now(), food: structuredClone(food) }
  if (u && u !== 'g') e.u = u
  S.nutrition ||= { profile: null, days: {}, foods: [] }
  S.nutrition.days ||= {}
  ;(S.nutrition.days[iso] ||= []).push(e)
  return e
}
export function updateEntry(S, iso, id, patch) {
  const e = (S.nutrition?.days?.[iso] || []).find(x => x.id === id)
  if (e) Object.assign(e, patch)
}
export function removeEntry(S, iso, id) {
  if (!S.nutrition?.days?.[iso]) return
  const list = S.nutrition.days[iso].filter(x => x.id !== id)
  if (list.length) S.nutrition.days[iso] = list
  else delete S.nutrition.days[iso]
}

// ponytail: scans every logged day; fine for years of logs. Index it if it ever shows in a profile.
export function recentFoods(S, limit = 20) {
  const all = Object.values(S.nutrition?.days || {}).flat().sort((a, b) => b.t - a.t)
  const seen = new Set(), out = []
  for (const e of all) {
    const key = e.food.code || e.food.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key); out.push(e.food)
    if (out.length >= limit) break
  }
  return out
}

/* ---------------------------------------- more nutrients (1.13 bundle B1) -- */
// Optional per-100 g values from Open Food Facts: fibre, sugars, saturated fat (g) and sodium (mg).
export const MORE = ['fib', 'sug', 'sat', 'na']
// Totals of the optional values, and how many entries had each (n of `of`): a food without the value isn't 0.
export function moreTotals(entries) {
  const out = { of: (entries || []).length }
  for (const k of MORE) out[k] = { v: 0, n: 0 }
  for (const e of entries || []) for (const k of MORE) {
    const v = e.food?.per100?.[k]
    if (Number.isFinite(v)) { out[k].v += v * e.g / 100; out[k].n++ }
  }
  for (const k of MORE) out[k].v = k === 'na' ? Math.round(out[k].v) : r1(out[k].v)
  return out
}
// Guide lines (not targets): fibre 14 g per 1,000 kcal (IOM 2005 AI basis), saturated fat under 10% of energy
// (WHO 2023), sodium under 2,000 mg (WHO 2012). Sugar has none: OFF gives total sugars, WHO limits free sugars.
export const guides = kcal => ({ fib: kcal ? Math.round(14 * kcal / 1000) : null, sat: kcal ? Math.round(kcal * 0.1 / 9) : null, na: 2000 })

/* ---------------------------------------- favourites, copy a meal (B2, B3) -- */
// accents ignored, so "cafe" finds "Café" (Open Food Facts search is server-side and unchanged)
export const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const foodKey = f => f.code || String(f.name || '').toLowerCase()
export const MAX_FAVS = 100
export const isFav = (S, food) => (S.nutrition?.favs || []).some(f => foodKey(f) === foodKey(food))
// Removals that sync (final audit): each key keeps when it was last removed (gone) and last added (back);
// after a merge an item is kept unless its removal is newer. Keys: 'fav:<foodKey>', 'done:<iso>', 'fast:<id>'.
export const MAX_MARKS = 500
export function mark(S, k, on) {
  const n = S.nutrition, g = n.gone || {}, b = n.back || {}
  const at = Math.max(Date.now(), (g[k] || 0) + 1, (b[k] || 0) + 1)   // strictly after the last change of this key
  if (on) n.back = { ...b, [k]: at }; else n.gone = { ...g, [k]: at }
}
export const kept = (gone, back, k) => !((gone?.[k] || 0) > (back?.[k] || 0))
export function toggleFav(S, food) {
  const k = foodKey(food), list = S.nutrition.favs || []
  const on = !list.some(f => foodKey(f) === k)
  S.nutrition.favs = on ? [structuredClone(food), ...list].slice(0, MAX_FAVS) : list.filter(f => foodKey(f) !== k)
  mark(S, 'fav:' + k, on)
}
// Replace the saved copy of a food (refresh from Open Food Facts); past diary entries keep their own copy
export function replaceFav(S, food) {
  const k = foodKey(food)
  if (S.nutrition?.favs) S.nutrition.favs = S.nutrition.favs.map(f => (foodKey(f) === k ? structuredClone(food) : f))
}
// Days in the `back` days before iso that have entries for this meal, newest first
export function copySources(S, iso, meal, back = 7) {
  const out = [], d = new Date(iso + 'T12:00:00')
  for (let i = 1; i <= back; i++) {
    d.setDate(d.getDate() - 1)
    const day = isoOf(d), list = (S.nutrition?.days?.[day] || []).filter(e => e.meal === meal)
    if (list.length) out.push({ iso: day, n: list.length, kcal: dayTotals(list).kcal })
  }
  return out
}
// Copies that meal's entries onto `to` (same grams, unit and food, new ids); returns the new ids for undo
export function copyMeal(S, from, to, meal) {
  return (S.nutrition?.days?.[from] || []).filter(e => e.meal === meal).map(e => addEntry(S, to, { meal, g: e.g, u: e.u, food: e.food }).id)
}

/* ---------------------------------------- day complete, adaptive target (C2, C3) -- */
export const isDone = (S, iso) => (S.nutrition?.done || []).includes(iso)
export function toggleDone(S, iso) {
  const list = S.nutrition.done || []
  const on = !list.includes(iso)
  S.nutrition.done = on ? [...list, iso].sort().slice(-1000) : list.filter(d => d !== iso)
  mark(S, 'done:' + iso, on)
}
export const ADAPT = { days: 28, minDone: 10, minWeighins: 4, minSpan: 14, kcalPerKg: 7700, lo: 1000, hi: 5000 }
const dayNo = iso => Math.round(new Date(iso + 'T12:00:00').getTime() / 864e5)
// Estimated daily burn from the last 28 days: mean intake on complete days minus the weight trend x 7,700 kcal/kg.
// → { kcal, done, weighins } | { reason: 'data' | 'range' | 'bf' | 'age' } | null without a profile
export function adaptiveTdee(S, today, now = new Date(today + 'T12:00:00')) {
  const p = S.nutrition?.profile
  if (!p) return null
  if (bfOf(p) || p?.bf === 'yes') return { reason: 'bf' }
  if (!p.birthYear || ageFrom(p.birthYear, now) < ADULT_AGE) return { reason: 'age' }
  const end = dayNo(today), start = end - ADAPT.days + 1, inWin = iso => dayNo(iso) >= start && dayNo(iso) <= end
  const done = (S.nutrition.done || []).filter(inWin).filter(d => (S.nutrition.days?.[d] || []).length)
  const kg = b => (S.unit === 'lb' ? b.w * LB : +b.w)
  const ws = (S.bodyweight || []).filter(b => inWin(b.d)).map(b => [dayNo(b.d), kg(b)])
  const span = ws.length ? Math.max(...ws.map(w => w[0])) - Math.min(...ws.map(w => w[0])) : 0
  if (done.length < ADAPT.minDone || ws.length < ADAPT.minWeighins || span < ADAPT.minSpan) return { reason: 'data', done: done.length, weighins: ws.length }
  const mx = ws.reduce((s, w) => s + w[0], 0) / ws.length, my = ws.reduce((s, w) => s + w[1], 0) / ws.length
  const slope = ws.reduce((s, w) => s + (w[0] - mx) * (w[1] - my), 0) / ws.reduce((s, w) => s + (w[0] - mx) ** 2, 0)   // kg/day
  const intake = done.reduce((s, d) => s + dayTotals(S.nutrition.days[d]).kcal, 0) / done.length
  const kcal = Math.round((intake - slope * ADAPT.kcalPerKg) / 10) * 10
  if (kcal < ADAPT.lo || kcal > ADAPT.hi) return { reason: 'range', kcal }
  return { kcal, done: done.length, weighins: ws.length }
}
// What "Use as my target" stores as the calorie override: the estimate with the goal's ±500, never under the floor
export const adaptiveTarget = (est, p) => Math.max(est + (GOAL_ADJ[p.goal] ?? 0), KCAL_FLOOR[p.sex] ?? KCAL_FLOOR.other)
