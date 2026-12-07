// Blood results that bear on the meal targets (docs/specs/2026-12-06-release-1.13-bundle.md, C1). Notes and
// highlights only: a lab value never changes a target by itself. Values are canonical (lib/labs/units.js).
// Glucose is left out: the catalog doesn't tell fasting from random glucose, so a threshold would misfire.
import { byDate } from './labs/reports.js'

// key → [threshold test, what it highlights, source]
export const NOTE_RULES = {
  'diabetes.hba1c': [v => v >= 5.7, 'carbs', v => v >= 6.5 ? 'ADA Standards of Care: 6.5% or more is in the diabetes range' : 'ADA Standards of Care: 5.7% to 6.4% is prediabetes'],
  // 130 mg/dL is 3.36 mmol/L (÷ 38.67)
  'lipids.ldl': [v => v >= 3.36, 'fat', 'NCEP ATP III (US): LDL 130 mg/dL (3.4 mmol/L) or more is borderline high'],
  'lipids.nonHdl': [v => v >= 4.1, 'fat', 'NCEP ATP III (US): non-HDL 160 mg/dL (4.1 mmol/L) or more is borderline high'],
  'biochemistry.egfr': [v => v < 60, 'protein', 'KDIGO 2024: an eGFR under 60 for 3 months or more is CKD stage G3a or beyond'],
}
const DAY = 864e5
// own keys only: a backup's marker named "constructor" must not match Object.prototype
export const isRule = k => Object.hasOwn(NOTE_RULES, k)

// The latest value of each rule's marker from reports in the last `days` days (of `today`), when it crosses
// the line and the user hasn't hidden it for that report date. → [{ key, v, d, reportId, kind, src }]
// opts.pp: postpartum support is on; HbA1c can read low for months after birth, so its note says so
export function mealNotes(reports, today, hidden = {}, days = 365, opts = {}) {
  const last = new Map(), now = Date.parse(today + 'T12:00:00')
  for (const r of byDate(reports || [])) {
    if (now - Date.parse(r.d + 'T12:00:00') > days * DAY) continue
    for (const m of r.markers) if (isRule(m.key)) last.set(m.key, { m, r })
  }
  const out = []
  for (const [key, { m, r }] of last) {
    const [test, kind, src] = NOTE_RULES[key]
    if (test(m.v)) out.push({ key, v: m.v, d: r.d, reportId: r.id, kind, src: typeof src === 'function' ? src(m.v) : src, high: key === 'diabetes.hba1c' && m.v >= 6.5, afterBirth: key === 'diabetes.hba1c' && !!opts.pp })
  }
  // LDL and non-HDL say the same thing: one fat note, LDL first. Deduped before hiding, so hiding the LDL
  // note doesn't bring up the same message from non-HDL.
  return out.filter(n => !(n.key === 'lipids.nonHdl' && out.some(o => o.key === 'lipids.ldl')))
    .filter(n => !(hidden[n.key] && hidden[n.key] >= n.d))
}
// "Hide this note" lasts until a newer report: remember the report date it was hidden at
export function hideNote(S, key, d) { S.nutrition.hideNotes = { ...(S.nutrition.hideNotes || {}), [key]: d } }
