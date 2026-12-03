// Thought records (docs/specs/2026-12-04-big-five-and-thought-record.md): a CBT-style exercise, kept on the
// phone like Self-check results. Pure functions only; the screen is in thought-sheets.jsx.
import { isoOf } from './format.js'

export const MAX_THOUGHTS = 300
export const TEXT_MAX = 1000
// deletions are kept longer than records, so a stale device can't bring an old one back
export const MAX_DELETED = 3000
// thinking traps (common CBT names); the sheet gives each a short explanation
export const TRAPS = ['all-or-nothing', 'catastrophising', 'mind-reading', 'fortune-telling', 'shoulds', 'labelling', 'overgeneralising', 'discounting']
const FIELDS = ['situation', 'feeling', 'thought', 'forIt', 'against', 'balanced']
const ISO = /^\d{4}-\d{2}-\d{2}$/
const plain = o => o && typeof o === 'object' && !Array.isArray(o)
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36) }
const level = v => (Number.isInteger(v) && v >= 0 && v <= 10 ? v : null)

// One record rebuilt field by field (backups and sync are untrusted). Needs at least the thought.
export function cleanThought(r) {
  if (!plain(r) || typeof r.d !== 'string' || !ISO.test(r.d) || isoOf(new Date(r.d + 'T12:00:00')) !== r.d) return null
  const out = { id: '', d: r.d, at: Number.isFinite(+r.at) && +r.at > 0 ? +r.at : new Date(r.d + 'T12:00:00').getTime() }
  for (const f of FIELDS) out[f] = typeof r[f] === 'string' ? r[f].slice(0, TEXT_MAX) : ''
  if (!out.thought.trim()) return null
  // no id (hand-edited or foreign backup): build one from the time and the text, so two such records stay apart
  out.id = typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : 'tr-' + out.at + '-' + hash(FIELDS.map(f => out[f]).join('\u0001'))
  out.before = level(r.before); out.after = level(r.after)
  out.traps = [...new Set((Array.isArray(r.traps) ? r.traps : []).filter(x => TRAPS.includes(x)))]
  return out
}
export function cleanThoughts(list) {
  const seen = new Map()
  for (const r of (Array.isArray(list) ? list : []).map(cleanThought).filter(Boolean)) seen.set(r.id, r)
  return [...seen.values()].sort((a, b) => a.at - b.at).slice(-MAX_THOUGHTS)
}
export const cleanDeleted = l => (Array.isArray(l) ? l : []).filter(x => typeof x === 'string').slice(-MAX_DELETED)
// Own-server sync: union by id, minus what either device deleted (so a deleted record never returns)
export function mergeThoughts(local = [], remote = [], ld = [], rd = []) {
  const gone = new Set([...(ld || []), ...(rd || [])])
  return cleanThoughts([...(remote || []), ...(local || [])]).filter(r => !gone.has(r.id))
}
