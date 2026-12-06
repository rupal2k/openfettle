// Blood results that bear on the meal targets (docs/specs/2026-12-06-release-1.13-bundle.md, C1). Notes and
// highlights only: a lab value never changes a target by itself. Values are canonical (lib/labs/units.js).
// Glucose is left out: the catalog doesn't tell fasting from random glucose, so a threshold would misfire.
import { byDate } from './labs/reports.js'

// key → [threshold test, what it highlights, source]
export const NOTE_RULES = {
  'diabetes.hba1c': [v => v >= 5.7, 'carbs', 'ADA Standards of Care: 5.7% to 6.4% is prediabetes'],
  'lipids.ldl': [v => v >= 3.4, 'fat', 'NCEP ATP III: LDL 130 mg/dL (3.4 mmol/L) or more is borderline high'],
  'lipids.nonHdl': [v => v >= 4.1, 'fat', 'NCEP ATP III: non-HDL 160 mg/dL (4.1 mmol/L) or more is borderline high'],
  'biochemistry.egfr': [v => v < 60, 'protein', 'KDIGO 2024: an eGFR under 60 is CKD stage G3a or beyond'],
}
const DAY = 864e5

// The latest value of each rule's marker from reports in the last `days` days (of `today`), when it crosses
// the line and the user hasn't hidden it for that report date. → [{ key, v, d, reportId, kind, src }]
export function mealNotes(reports, today, hidden = {}, days = 365) {
  const last = new Map(), now = Date.parse(today + 'T12:00:00')
  for (const r of byDate(reports || [])) {
    if (now - Date.parse(r.d + 'T12:00:00') > days * DAY) continue
    for (const m of r.markers) if (NOTE_RULES[m.key]) last.set(m.key, { m, r })
  }
  const out = []
  for (const [key, { m, r }] of last) {
    const [test, kind, src] = NOTE_RULES[key]
    if (!test(m.v) || (hidden[key] && hidden[key] >= r.d)) continue
    out.push({ key, v: m.v, d: r.d, reportId: r.id, kind, src })
  }
  // LDL and non-HDL say the same thing: one fat note, LDL first
  return out.filter(n => !(n.key === 'lipids.nonHdl' && out.some(o => o.key === 'lipids.ldl')))
}
// "Hide this note" lasts until a newer report: remember the report date it was hidden at
export function hideNote(S, key, d) { S.nutrition.hideNotes = { ...(S.nutrition.hideNotes || {}), [key]: d } }
