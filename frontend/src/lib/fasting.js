// Fasting timer (docs/specs/2026-12-06-release-1.13-bundle.md, C4). S.fasts: [{ id, start, end|null, goalH }],
// times in ms. One open fast at a time. Pure functions; the card is in views/Nutrition.jsx.
import { uid } from './format.js'
import { mark } from './nutrition.js'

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
// Backup and sync: only well-formed fasts, at most one open (the newest), by id
export function cleanFasts(list) {
  const seen = new Map()
  for (const f of Array.isArray(list) ? list : []) {
    if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !f.id) continue
    const start = +f.start, end = f.end == null ? null : +f.end, goalH = +f.goalH
    if (!Number.isFinite(start) || start <= 0 || start > Date.now() + 864e5 || !Number.isFinite(goalH) || goalH < 1 || goalH > 72) continue
    if (end !== null && (!Number.isFinite(end) || end < start)) continue
    const id = f.id.slice(0, 40), prev = seen.get(id)
    // the same fast from two devices: an ended copy beats an open one (else the later copy, this device's)
    if (prev && prev.end != null && end == null) continue
    seen.set(id, { id, start, end, goalH })
  }
  const all = [...seen.values()].sort((a, b) => a.start - b.start)
  const open = all.filter(f => f.end == null)
  return all.filter(f => f.end != null || f === open.at(-1)).slice(-MAX_FASTS)
}
// Edit a past or running fast (spec C4). Returns false when the times don't make sense.
export function editFast(S, id, start, end) {
  const f = (S.fasts || []).find(x => x.id === id)
  const e = end ?? f?.end ?? null
  if (!f || !Number.isFinite(start) || start > Date.now() || (e != null && (!Number.isFinite(e) || e < start || e > Date.now()))) return false
  f.start = start; f.end = e
  return true
}
export const removeFast = (S, id) => { S.fasts = (S.fasts || []).filter(x => x.id !== id); if (S.nutrition) mark(S, 'fast:' + id, false) }
export const mergeFasts = (local, remote) => cleanFasts([...(remote || []), ...(local || [])])
