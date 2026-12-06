import { describe, it, expect } from 'vitest'
import { postpartumOn, ppAsk, INSTRUMENTS, CFPB_TABLE, traitScores, onsBand, detectRegion, healthShown, visibleChecks, missing, score, band, shown, selfHarm, waistIndex, ageIndex, ageFromYear, regionOf, dueOn, dueChecks, cleanEntry, cleanSelfchecks, cleanSelfcheckPrefs, mergeSelfchecks } from './selfcheck.js'

const e = (inst, a, extra = {}) => ({ id: inst + '-1', inst, d: '2026-11-19', at: 1, a, ...extra })

describe('WHO-5 (WHO 2024 scoring)', () => {
  it('scores 5..0 per item, shown as raw x 4', () => {
    expect(score('who5', [0, 0, 0, 0, 0])).toBe(25)          // "All of the time" everywhere
    expect(shown(e('who5', [5, 5, 5, 5, 5]))).toBe(0)
    expect(shown(e('who5', [2, 2, 2, 2, 2]))).toBe(60)       // "more than half of the time" = 3 each
  })
  it('below 50% (raw below 13) is the published cut-off', () => {
    expect(score('who5', [2, 2, 3, 3, 3])).toBe(12)            // 3+3+2+2+2 -> 48%
    expect(band(e('who5', [2, 2, 3, 3, 3])).code).toBe('low')
    expect(score('who5', [2, 2, 2, 3, 3])).toBe(13)            // -> 52%
    expect(band(e('who5', [2, 2, 2, 3, 3])).code).toBe('ok')
  })
  it('keeps the WHO wording verbatim', () => {
    expect(INSTRUMENTS.who5.items.map(i => i.q)[3]).toBe('I woke up feeling fresh and rested')
    expect(INSTRUMENTS.who5.items[0].opts.map(o => o.pts)).toEqual([5, 4, 3, 2, 1, 0])
  })
})

describe('AUDIT-C', () => {
  it('never drinking scores 0 and skips questions 2 and 3', () => {
    expect(score('auditc', [0, 4, 4])).toBe(0)
    expect(band(e('auditc', [0, 4, 4], { sex: 'm' })).code).toBe('none')
  })
  it('cut-offs: 4+ men, 3+ women', () => {
    const a = [2, 1, 0]                                          // 2 + 1 + 0 = 3
    expect(score('auditc', a)).toBe(3)
    expect(band(e('auditc', a, { sex: 'f' })).code).toBe('over')
    expect(band(e('auditc', a, { sex: 'm' })).code).toBe('under')
    expect(band(e('auditc', [4, 4, 4], { sex: 'm' })).code).toBe('over')
    expect(score('auditc', [4, 4, 4])).toBe(12)
  })
})

describe('Indian Diabetes Risk Score (Mohan 2005)', () => {
  it('maps age and waist to the bands', () => {
    expect([34, 35, 49, 50].map(ageIndex)).toEqual([0, 1, 1, 2])
    expect([79, 80, 89, 90].map(c => waistIndex(c, 'f'))).toEqual([0, 1, 1, 2])
    expect([89, 90, 99, 100].map(c => waistIndex(c, 'm'))).toEqual([0, 1, 1, 2])
  })
  it('scores 0-100 with low <30, moderate 30-50, high 60+', () => {
    expect(score('idrs', [2, 2, 2, 2])).toBe(100)
    expect(INSTRUMENTS.idrs.items[2].opts.map(o => o.pts)).toEqual([0, 20, 30])   // Mohan 2005 activity levels
    expect(score('idrs', [0, 0, 0, 0])).toBe(0)
    expect(band(e('idrs', [1, 0, 0, 0], { sex: 'm' })).code).toBe('low')       // 20
    expect(band(e('idrs', [1, 1, 0, 0], { sex: 'm' })).code).toBe('moderate')  // 30
    expect(band(e('idrs', [1, 1, 1, 0], { sex: 'm' })).code).toBe('moderate')  // 20 + 10 + 20 = 50
    expect(band(e('idrs', [2, 0, 2, 0], { sex: 'm' })).code).toBe('high')      // 30 + 30 = 60
  })
})

describe('region, due, cleaning, sync', () => {
  it('India from the time zone unless chosen', () => {
    expect(regionOf({}, 'Asia/Kolkata')).toBe('in')
    expect(regionOf({}, 'Europe/London')).toBe('eu')
    expect(regionOf({ region: 'intl' }, 'Asia/Kolkata')).toBe('intl')
  })
  it('WHO-5 is due again after 14 days; one-off checks never nag', () => {
    const list = [e('who5', [0, 0, 0, 0, 0], { d: '2026-11-01' })]
    expect(dueOn([], 'who5', '2026-11-19')).toBe(false)              // not before the first one
    expect(dueOn(list, 'who5', '2026-11-14')).toBe(false)
    expect(dueOn(list, 'who5', '2026-11-15')).toBe(true)
    expect(dueOn([], 'idrs', '2026-11-19')).toBe(false)
  })
  it('drops bad entries from a backup', () => {
    expect(cleanEntry(e('who5', [0, 0, 0, 0]))).toBe(null)             // too few answers
    expect(cleanEntry(e('who5', [0, 0, 0, 0, 6]))).toBe(null)          // out of range
    expect(cleanEntry(e('auditc', [1, 1, 1]))).toBe(null)              // no sex for the cut-off
    expect(cleanEntry(e('nope', [0]))).toBe(null)
    expect(cleanEntry({ ...e('who5', [0, 0, 0, 0, 0]), d: '2026-02-30' })).toBe(null)
    expect(cleanEntry({ ...e('who5', [0, 0, 0, 0, 0]), note: 'x' })).not.toHaveProperty('note')
    expect(cleanSelfchecks('junk')).toEqual([])
    expect(cleanSelfcheckPrefs({ region: 'mars', deleted: [1, 'a'] })).toEqual({ region: null, showHealth: null, postpartum: null, deleted: ['a'], cleared: null, hiddenTips: [], tipsShown: 0, tipsAsked: false, tipsUseful: null })
    expect(cleanSelfcheckPrefs({ hiddenTips: ['walk', 'walk', 'Bad Id!', 3] }).hiddenTips).toEqual(['walk'])
    expect(cleanSelfcheckPrefs({ tipsShown: -2, tipsAsked: 'yes', tipsUseful: 'maybe' })).toMatchObject({ tipsShown: 0, tipsAsked: false, tipsUseful: null })
    expect(cleanSelfcheckPrefs({ tipsShown: 1e9 }).tipsShown).toBe(1000)
    expect(cleanSelfcheckPrefs({ tipsAsked: true, tipsUseful: 'no' })).toMatchObject({ tipsAsked: true, tipsUseful: 'no' })
  })
  it('sync: union, and a delete on either device wins', () => {
    const a = e('who5', [0, 0, 0, 0, 0], { id: 'a', at: 10 }), b = e('who5', [1, 1, 1, 1, 1], { id: 'b', at: 20 })
    expect(mergeSelfchecks([a], [b]).map(x => x.id)).toEqual(['a', 'b'])
    expect(mergeSelfchecks([a], [a, b], {}, { deleted: ['a'] }).map(x => x.id)).toEqual(['b'])
    expect(mergeSelfchecks([a], [b], { cleared: 15 }).map(x => x.id)).toEqual(['b'])
  })
})

describe('PHQ-9 and GAD-7 (Pfizer manual cut points)', () => {
  const z = n => Array(n).fill(0)
  it('scores 0..3 per item; PHQ-9 bands at 5, 10, 15, 20', () => {
    expect(score('phq9', Array(9).fill(3))).toBe(27)
    const at = s => band(e('phq9', Array.from({ length: 9 }, (_, i) => Math.max(0, Math.min(3, s - 3 * i))))).code   // a total of s
    expect([4, 5, 9, 10, 14, 15, 19, 20, 27].map(at)).toEqual(['minimal', 'mild', 'mild', 'moderate', 'moderate', 'modsevere', 'modsevere', 'severe', 'severe'])
    expect(band(e('phq9', [3, 3, 3, 1, 0, 0, 0, 0, 0])).level).toBe('high')   // 10 = the yellow flag
  })
  it('GAD-7 bands at 5, 10, 15 (no moderately severe)', () => {
    expect(score('gad7', Array(7).fill(3))).toBe(21)
    expect(band(e('gad7', [3, 3, 3, 3, 3, 0, 0])).code).toBe('severe')       // 15
    expect(band(e('gad7', [3, 3, 3, 0, 0, 0, 0])).code).toBe('mild')         // 9
    expect(band(e('gad7', [3, 3, 3, 1, 0, 0, 0])).code).toBe('moderate')     // 10
  })
  it('item 9 above "Not at all" is flagged whatever the total', () => {
    expect(selfHarm('phq9', [...z(8), 1])).toBe(true)
    expect(band(e('phq9', [...z(8), 1])).code).toBe('minimal')
    expect(selfHarm('phq9', [...Array(8).fill(3), 0])).toBe(false)
    expect(selfHarm('gad7', Array(7).fill(3))).toBe(false)
    expect(INSTRUMENTS.phq9.items[8].q).toBe('Thoughts that you would be better off dead or of hurting yourself in some way')
  })
  it('cleaning keeps them without sex and drops a wrong length', () => {
    expect(cleanEntry(e('phq9', z(9)))).toMatchObject({ inst: 'phq9', a: z(9) })
    expect(cleanEntry(e('gad7', z(6)))).toBe(null)
    expect(cleanEntry(e('gad7', [...z(6), 4]))).toBe(null)
  })
})

describe('age from the profile birth year', () => {
  it('prefills only when the age band is certain', () => {
    expect(ageFromYear(1990, 2026)).toBe(1)      // 35 or 36 -> 35-49
    expect(ageFromYear(1991, 2026)).toBe(null)   // 34 or 35: either band
    expect(ageFromYear(1976, 2026)).toBe(null)   // 49 or 50
    expect(ageFromYear(1960, 2026)).toBe(2)
    expect(ageFromYear(null, 2026)).toBe(null)
  })
})

describe('dueChecks (Home card)', () => {
  it('lists only the two-weekly checks taken 14+ days ago', () => {
    const list = [e('who5', [0, 0, 0, 0, 0], { d: '2026-11-01' }), e('phq9', Array(9).fill(0), { d: '2026-11-10' }), e('idrs', [0, 0, 0, 0], { d: '2026-01-01' })]
    expect(dueChecks(list, '2026-11-15')).toEqual(['who5'])
    expect(dueChecks(list, '2026-11-24')).toEqual(['who5', 'phq9'])
    expect(dueChecks(undefined, '2026-11-24')).toEqual([])
  })
})

describe('wellbeing checks (non-clinical)', () => {
  it('CFPB: worst answers give the table floor, best the ceiling, by age group', () => {
    // Part 1 "Completely" = 0, item 4 "Never" = 0, item 5 "Always" = 0 -> raw 0
    expect(score('cfpb', [0, 0, 0, 4, 0, 0])).toBe(19)
    expect(score('cfpb', [0, 0, 0, 4, 0, 1])).toBe(20)
    expect(score('cfpb', [4, 4, 4, 0, 4, 0])).toBe(82)   // raw 20
    expect(score('cfpb', [4, 4, 4, 0, 4, 1])).toBe(90)
    expect(score('cfpb', [2, 2, 2, 2, 2, 0])).toBe(50)   // raw 10, CFPB worksheet row 10
    expect(CFPB_TABLE.young).toHaveLength(21); expect(CFPB_TABLE.older).toHaveLength(21)
  })
  it('ONS4: thresholds per question, anxiety on its own scale', () => {
    expect([0, 4, 5, 6, 7, 8, 9, 10].map(v => onsBand(0, v))).toEqual(['Low', 'Low', 'Medium', 'Medium', 'High', 'High', 'Very high', 'Very high'])
    expect([0, 1, 2, 3, 4, 5, 6, 10].map(v => onsBand(3, v))).toEqual(['Very low', 'Very low', 'Low', 'Low', 'Medium', 'Medium', 'High', 'High'])
    expect(band(e('ons4', [7, 8, 7, 2])).level).toBe('good')
    expect(band(e('ons4', [7, 8, 7, 6])).level).toBe('mid')   // high anxiety yesterday: amber, never orange
    expect(band(e('ons4', [4, 8, 7, 0])).level).toBe('mid')
    expect(shown(e('ons4', [7, 8, 7, 2]))).toBe(7)
  })
  it('loneliness: 1-3 per item, 3 to 9, no cut-off flag', () => {
    expect(score('lonely', [0, 0, 0])).toBe(3)
    expect(score('lonely', [2, 2, 2])).toBe(9)
    expect(band(e('lonely', [2, 2, 2])).level).toBe('good')
  })
  it('wellbeing checks come first and are never clinical', () => {
    const well = Object.entries(INSTRUMENTS).filter(([, I]) => I.group === 'well').map(([k]) => k)
    expect(well).toEqual(['who5', 'ons4', 'lonely', 'bigfive', 'cfpb'])
    expect(Object.values(INSTRUMENTS).every(I => I.group === 'well' || I.group === 'health')).toBe(true)
  })
  it('a saved result survives backup cleaning', () => {
    expect(cleanEntry(e('cfpb', [1, 2, 3, 1, 2, 0]))).not.toBeNull()
    expect(cleanEntry(e('ons4', [10, 0, 5, 11]))).toBeNull()   // 11 is not an answer
  })
})

describe('region from the phone', () => {
  it('time zone first: India, US/Canada, Europe/UK, elsewhere', () => {
    expect(detectRegion('Asia/Kolkata', ['en-US'])).toBe('in')              // Indian phones often run en-US
    expect(detectRegion('America/Chicago', ['es-MX'])).toBe('na')
    expect(detectRegion('America/Toronto')).toBe('na')
    expect(detectRegion('America/Puerto_Rico')).toBe('na')                  // US territories (audit L14)
    expect(detectRegion('Pacific/Guam')).toBe('na')
    expect(detectRegion('America/Mexico_City', ['en-US'])).toBe('intl')    // not US/Canada
    expect(detectRegion('Europe/London')).toBe('eu')
    expect(detectRegion('Europe/Moscow')).toBe('intl')
    expect(detectRegion('Asia/Tokyo', ['en-GB'])).toBe('intl')
  })
  it('the language region only when the zone says nothing', () => {
    expect(detectRegion('UTC', ['fr-CA', 'fr'])).toBe('na')
    expect(detectRegion('Etc/GMT', ['de-DE'])).toBe('eu')
    expect(detectRegion(null, ['hi-IN'])).toBe('in')
    expect(detectRegion('UTC', ['en'])).toBe('intl')
  })
  it('health screeners: shown by default in India and elsewhere, behind Show in North America and Europe', () => {
    const ids = p => visibleChecks(p)
    expect(ids({ region: 'in' })).toEqual(['who5', 'ons4', 'lonely', 'bigfive', 'phq9', 'gad7', 'asrs', 'auditc', 'idrs'])
    expect(ids({ region: 'na' })).toEqual(['who5', 'ons4', 'lonely', 'bigfive', 'cfpb'])
    expect(ids({ region: 'eu' })).toEqual(['who5', 'ons4', 'lonely', 'bigfive'])
    expect(ids({ region: 'na', showHealth: true })).toContain('phq9')
    expect(ids({ region: 'in', showHealth: false })).toEqual(['who5', 'ons4', 'lonely', 'bigfive'])
    expect(healthShown({ region: 'intl' })).toBe(true)
  })
  it('the CFPB money scale (US norms) only in the US and Canada', () => {
    expect(visibleChecks({ region: 'intl' })).not.toContain('cfpb')
  })
  it('keeps the chosen region and Show/Hide through backup cleaning', () => {
    expect(cleanSelfcheckPrefs({ region: 'na', showHealth: true })).toMatchObject({ region: 'na', showHealth: true })
    expect(cleanSelfcheckPrefs({ region: 'mars', showHealth: 'yes' })).toMatchObject({ region: null, showHealth: null })
  })
})

describe('questionnaire completion', () => {
  it('names what is left: sex first, then the first unanswered question', () => {
    expect(missing('auditc', [1, 1, 1], null)).toBe('sex')
    expect(missing('auditc', [1, 1, 1], 'f')).toBeNull()
    expect(missing('auditc', [0, null, null], 'm')).toBeNull()             // "Never" skips 2 and 3
    expect(missing('auditc', [1, null, 0], 'm')).toBe(1)
    expect(missing('who5', [0, 0, null, 0, 0], null)).toBe(2)
    expect(missing('cfpb', [0, 0, 0, 0, 0, null], null)).toBe(5)
    expect(missing('ons4', [10, 0, 5, 3], null)).toBeNull()
  })
})

describe('Big Five (Mini-IPIP)', () => {
  it('scores each trait 4-20 with the IPIP reverse keys; stability = 24 - neuroticism', () => {
    const all = v => Array(20).fill(v)
    // "Very Accurate" everywhere: + keyed items 5, - keyed items 1
    expect(traitScores(all(4))).toEqual({ E: 12, A: 12, C: 12, S: 12, I: 8 })   // I has 1 + and 3 - keyed
    expect(traitScores(all(2))).toEqual({ E: 12, A: 12, C: 12, S: 12, I: 12 })
    const pos = INSTRUMENTS.bigfive.items.map(it => it.opts[4].pts === 5 ? 4 : 0)   // agree with + keyed, disagree with - keyed
    expect(traitScores(pos)).toEqual({ E: 20, A: 20, C: 20, S: 4, I: 20 })       // + keyed N items are mood swings, upset
  })
  it('keeps the IPIP wording and counts 9 + and 11 - keyed items', () => {
    expect(INSTRUMENTS.bigfive.items[0].q).toBe('Am the life of the party.')
    expect(INSTRUMENTS.bigfive.items.filter(it => it.opts[0].pts === 5)).toHaveLength(11)
  })
})

describe('ASRS-V1.1 Screener', () => {
  const b = a => band({ inst: 'asrs', a }).code
  it('counts the shaded boxes: Sometimes+ on items 1-3, Often+ on items 4-6; 4 or more is consistent', () => {
    expect(b([2, 2, 2, 2, 2, 2])).toBe('under')        // 3 (Sometimes counts only on 1-3)
    expect(b([2, 2, 2, 3, 0, 0])).toBe('consistent')   // 4
    expect(b([1, 1, 1, 4, 4, 4])).toBe('under')        // 3
    expect(b([4, 4, 4, 4, 4, 4])).toBe('consistent')
  })
  it('keeps the official wording and five answers', () => {
    expect(INSTRUMENTS.asrs.items).toHaveLength(6)
    expect(INSTRUMENTS.asrs.items[0].opts.map(o => o.label)).toEqual(['Never', 'Rarely', 'Sometimes', 'Often', 'Very Often'])
    expect(INSTRUMENTS.asrs.source).toMatch(/New York University and President and Fellows of Harvard College/)
  })
})

describe('EPDS and postpartum support (Cox, Holden & Sagovsky 1987)', () => {
  const ep = a => e('epds', a)
  it('scores items 1, 2 and 4 top-down 0-3 and the rest reversed', () => {
    expect(INSTRUMENTS.epds.items).toHaveLength(10)
    expect(score('epds', Array(10).fill(0))).toBe(21)          // top answers: 0 on 1, 2, 4; 3 on the seven reversed
    expect(score('epds', [0, 0, 3, 0, 3, 3, 3, 3, 3, 3])).toBe(0)
    expect(score('epds', [3, 3, 0, 3, 0, 0, 0, 0, 0, 0])).toBe(30)
  })
  it('cites the 1987 paper and its copyright holder, and links an official copy', () => {
    expect(INSTRUMENTS.epds.source).toMatch(/Cox JL, Holden JM, Sagovsky R.*Br J Psychiatry\. 1987;150:782-786.*Royal College of Psychiatrists/)
    expect(INSTRUMENTS.epds.url).toMatch(/^https:\/\/nj\.gov\//)
    expect(INSTRUMENTS.epds.verbatim).toBe(true)
  })
  it('bands at 10 and 13', () => {
    const cases = [[[3, 3, 0, 0, 3, 3, 3, 3, 3, 3], 9, 'below'], [[3, 3, 0, 1, 3, 3, 3, 3, 3, 3], 10, 'possible'], [[3, 3, 0, 3, 3, 3, 3, 3, 3, 3], 12, 'possible'], [[3, 3, 0, 3, 2, 3, 3, 3, 3, 3], 13, 'likely']]
    for (const [a, total, code] of cases) { expect(score('epds', a)).toBe(total); expect(band(ep(a)).code).toBe(code) }
  })
  it('flags any answer above Never on item 10, as PHQ-9 item 9', () => {
    const a = [0, 0, 3, 0, 3, 3, 3, 3, 3, 3]
    expect(selfHarm('epds', a)).toBe(false)
    expect(selfHarm('epds', [...a.slice(0, 9), 2])).toBe(true)   // "Hardly ever" scores 1
    expect(selfHarm('epds', [...a.slice(0, 9), null])).toBe(false)
    expect(selfHarm('phq9', [0, 0, 0, 0, 0, 0, 0, 0, 1])).toBe(true)
    expect(selfHarm('phq9', [0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(false)
  })
  it('is opt-in (a female profile is only invited) and shows only with health screeners shown', () => {
    expect(postpartumOn({})).toBe(false)
    expect(postpartumOn({ postpartum: false })).toBe(false)
    expect(postpartumOn({ postpartum: true })).toBe(true)
    expect(ppAsk({}, 'female')).toBe(true)
    expect(ppAsk({ postpartum: false }, 'female')).toBe(false)
    expect(ppAsk({ postpartum: true }, 'female')).toBe(false)
    expect(ppAsk({}, 'male')).toBe(false)
    expect(visibleChecks({ region: 'in' })).not.toContain('epds')
    expect(visibleChecks({ region: 'in' }, 'in', true)).toContain('epds')
    expect(visibleChecks({ region: 'na' }, 'na', true)).toContain('epds')        // turning support on is the opt-in, in every region
    expect(visibleChecks({ region: 'na' }, 'na', true)).not.toContain('phq9')
    expect(visibleChecks({ region: 'na', showHealth: true }, 'na', true)).toContain('epds')
  })
  it('keeps the postpartum choice through a backup', () => {
    expect(cleanSelfcheckPrefs({ postpartum: false }).postpartum).toBe(false)
    expect(cleanSelfcheckPrefs({ postpartum: 'yes' }).postpartum).toBe(null)
    expect(cleanEntry(ep(Array(10).fill(1)))).toMatchObject({ inst: 'epds' })
    expect(cleanEntry(ep(Array(10).fill(4)))).toBe(null)
  })
})
