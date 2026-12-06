// Fasting timer (docs/specs/2026-12-06-release-1.13-bundle.md, C4). S.fasts: [{ id, start, end|null, goalH }],
// times in ms. One open fast at a time. Pure functions; the card is in views/Nutrition.jsx.
import { uid, isoOf } from './format.js'

export const PRESETS = [12, 14, 16, 18, 20]
export const MAX_FASTS = 1000
export const openFast = S => (S.fasts || []).find(f => f.end == null) || null
export function startFast(S, goalH, now = Date.now()) {
  if (openFast(S)) return null
  const f = { id: uid(), start: now, end: null, goalH }
  S.fasts = [...(S.fasts || []), f].slice(-MAX_FASTS)
  return f
}
export function endFast(S, now = Date.now()) {
  const f = openFast(S)
  if (f) f.end = Math.max(now, f.start)
  return f
}
export const hoursOf = (f, now = Date.now()) => ((f.end ?? now) - f.start) / 36e5
export const metGoal = f => f.end != null && hoursOf(f) >= f.goalH
// Consecutive days, counting back from today (or yesterday, when today has none yet), that ended a fast
// which met its goal. A day is the local date the fast ended.
export function fastStreak(fasts, now = Date.now()) {
  const days = new Set((fasts || []).filter(metGoal).map(f => isoOf(new Date(f.end))))
  const d = new Date(now)
  if (!days.has(isoOf(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(isoOf(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}
// Backup and sync: only well-formed fasts, at most one open (the newest), by id
export function cleanFasts(list) {
  const seen = new Map()
  for (const f of Array.isArray(list) ? list : []) {
    if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !f.id) continue
    const start = +f.start, end = f.end == null ? null : +f.end, goalH = +f.goalH
    if (!Number.isFinite(start) || start <= 0 || !Number.isFinite(goalH) || goalH < 1 || goalH > 72) continue
    if (end !== null && (!Number.isFinite(end) || end < start)) continue
    seen.set(f.id.slice(0, 40), { id: f.id.slice(0, 40), start, end, goalH })
  }
  const all = [...seen.values()].sort((a, b) => a.start - b.start)
  const open = all.filter(f => f.end == null)
  return all.filter(f => f.end != null || f === open.at(-1)).slice(-MAX_FASTS)
}
export const mergeFasts = (local, remote) => cleanFasts([...(remote || []), ...(local || [])])
