// Self-checks (docs/specs/2026-11-19-self-checks.md): published questionnaires, their scoring, backup
// cleaning and sync. Pure functions only; the screens are in selfcheck-sheets.jsx.
// WHO-5 and AUDIT-C keep their validated English wording verbatim (rewording changes what a score
// means), so their text is not passed through t(). Entries store answer indices, never text.
import { isoOf } from './format.js'

const EVERY = ['All of the time', 'Most of the time', 'More than half of the time', 'Less than half of the time', 'Some of the time', 'At no time']
const desc = labels => labels.map((label, i) => ({ label, pts: labels.length - 1 - i }))   // first option scores highest
const asc = labels => labels.map((label, i) => ({ label, pts: i }))
const FREQ = asc(['Not at all', 'Several days', 'More than half the days', 'Nearly every day'])
const PFIZER = 'Developed by Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc. No permission required to reproduce, translate, display or distribute.'

// cite: the short source line on the result (the full one, `source`, is under About this questionnaire)
export const INSTRUMENTS = {
  // World Health Organization. The WHO-5. Geneva: WHO; 2024. CC BY-NC-SA 3.0 IGO.
  who5: {
    name: 'WHO-5 Well-Being Index', cite: 'WHO, 2024', verbatim: true, everyDays: 14, max: 25, mental: true, group: 'well', better: 'up',
    intro: 'Please indicate for each of the five statements which is closest to how you have been feeling over the last two weeks. Notice that higher numbers mean better well-being.',
    items: [
      'I have felt cheerful and in good spirits',
      'I have felt calm and relaxed',
      'I have felt active and vigorous',
      'I woke up feeling fresh and rested',
      'My daily life has been filled with things that interest me'
    ].map(q => ({ q, opts: desc(EVERY) })),
    source: 'World Health Organization. The World Health Organization-Five Well-Being Index (WHO-5). Geneva: WHO; 2024. Licence: CC BY-NC-SA 3.0 IGO.',
    url: 'https://cdn.who.int/media/docs/default-source/mental-health/who-5_english-original4da539d6ed4b49389e3afe47cda2326a.pdf'
  },
  // UK Office for National Statistics personal well-being questions (ONS4), self-completion wording from the
  // ONS user guide (Open Government Licence v3.0). Four separate 0-10 answers, never added up: each has its own band.
  ons4: {
    name: 'ONS personal well-being', cite: 'ONS, 2025', verbatim: true, everyDays: 30, max: 10, group: 'well', better: 'up', noTips: true,
    intro: 'There are no right or wrong answers. For each of these questions I\'d like you to give an answer on a scale of 0 to 10, where 0 is "not at all" and 10 is "completely".',
    items: [
      'Overall, how satisfied are you with your life nowadays, where 0 is "not at all satisfied" and 10 is "completely satisfied"?',
      'Overall, to what extent do you feel that the things you do in your life are worthwhile, where 0 is "not at all worthwhile" and 10 is "completely worthwhile"?',
      'Overall, how happy did you feel yesterday, where 0 is "not at all happy" and 10 is "completely happy"?',
      'On a scale where 0 is "not at all anxious" and 10 is "completely anxious", overall, how anxious did you feel yesterday?'
    ].map(q => ({ q, opts: asc(Array.from({ length: 11 }, (_, i) => String(i))), scale: true })),
    source: 'Office for National Statistics. Personal well-being user guidance, 2025. Contains public sector information licensed under the Open Government Licence v3.0.',
    url: 'https://www.ons.gov.uk/peoplepopulationandcommunity/wellbeing/methodologies/personalwellbeingsurveyuserguide'
  },
  // Three-Item Loneliness Scale (Hughes et al. 2004), wording from the English Longitudinal Study of Ageing as ONS
  // publishes it (national indicator guidance, OGL v3.0). 3 to 9; ONS: no accepted score that means "lonely".
  lonely: {
    name: 'Three-Item Loneliness Scale', cite: 'Hughes et al., 2004', verbatim: true, everyDays: 30, max: 9, group: 'well', better: 'down', noTips: true,
    intro: 'The next questions are about relationships with others. For each one, please say how often you feel that way.',
    items: [
      'How often do you feel that you lack companionship?',
      'How often do you feel left out?',
      'How often do you feel isolated from others?'
    ].map(q => ({ q, opts: ['Hardly ever or never', 'Some of the time', 'Often'].map((label, i) => ({ label, pts: i + 1 })) })),
    source: 'Hughes ME, Waite LJ, Hawkley LC, Cacioppo JT. A short scale for measuring loneliness in large surveys. Res Aging. 2004;26(6):655-72. Wording: ONS national indicators of loneliness (OGL v3.0).',
    url: 'https://www.ons.gov.uk/peoplepopulationandcommunity/wellbeing/methodologies/measuringlonelinessguidanceforuseofthenationalindicatorsonsurveys'
  },
  // Mini-IPIP (Donnellan, Oswald, Baird & Lucas 2006): 20 IPIP items, 4 per Big Five trait. IPIP items are in the
  // public domain ("any purpose, commercial or non-commercial"). Wording, keys and the 1-5 anchors from ipip.ori.org;
  // the instruction is the IPIP one, shortened. Neuroticism is shown reversed, as emotional stability (IPIP: the
  // two are opposite ends of one dimension). A description, not a score to improve: no bands, no reminders.
  bigfive: {
    name: 'Big Five personality (Mini-IPIP)', cite: 'Donnellan et al., 2006', verbatim: true, everyDays: 0, max: 20, group: 'well', noTips: true, traits: true,
    intro: 'Describe yourself as you generally are now, not as you wish to be in the future. Describe yourself as you honestly see yourself.',
    items: [
      ['Am the life of the party.', 'E'], ['Sympathize with others\' feelings.', 'A'], ['Get chores done right away.', 'C'], ['Have frequent mood swings.', 'N'], ['Have a vivid imagination.', 'I'],
      ['Don\'t talk a lot.', 'E', 1], ['Am not really interested in others.', 'A', 1], ['Often forget to put things back in their proper place.', 'C', 1], ['Am relaxed most of the time.', 'N', 1], ['Am not interested in abstract ideas.', 'I', 1],
      ['Talk to a lot of different people at parties.', 'E'], ['Feel others\' emotions.', 'A'], ['Like order.', 'C'], ['Get upset easily.', 'N'], ['Have difficulty understanding abstract ideas.', 'I', 1],
      ['Keep in the background.', 'E', 1], ['Am not interested in other people\'s problems.', 'A', 1], ['Make a mess of things.', 'C', 1], ['Seldom feel blue.', 'N', 1], ['Do not have a good imagination.', 'I', 1]
    ].map(([q, trait, rev]) => ({ q, trait, opts: ['Very Inaccurate', 'Moderately Inaccurate', 'Neither Accurate Nor Inaccurate', 'Moderately Accurate', 'Very Accurate'].map((label, i) => ({ label, pts: rev ? 5 - i : i + 1 })) })),
    source: 'Donnellan MB, Oswald FL, Baird BM, Lucas RE. The Mini-IPIP scales: tiny-yet-effective measures of the Big Five factors of personality. Psychol Assess. 2006;18(2):192-203. Items: International Personality Item Pool (ipip.ori.org), public domain.',
    url: 'https://ipip.ori.org/MiniIPIPKey.htm'
  },
  // CFPB Financial Well-Being Scale, 5-item version (scored with US norms, so offered in the US and Canada only) (US government work, public domain). The CFPB asks that wording
  // and answers stay unchanged. Raw 0-20 becomes a 0-100 score by age group (self-administered table below).
  cfpb: {
    name: 'CFPB Financial Well-Being Scale', cite: 'CFPB, 2017', verbatim: true, everyDays: 90, max: 100, group: 'well', better: 'up', noTips: true, regions: ['na'],
    items: [
      { pre: 'How well does this statement describe you or your situation?', q: 'Because of my money situation, I feel like I will never have the things I want in life', opts: asc(['Completely', 'Very well', 'Somewhat', 'Very little', 'Not at all']) },
      { pre: 'How well does this statement describe you or your situation?', q: 'I am just getting by financially', opts: asc(['Completely', 'Very well', 'Somewhat', 'Very little', 'Not at all']) },
      { pre: 'How well does this statement describe you or your situation?', q: 'I am concerned that the money I have or will save won\'t last', opts: asc(['Completely', 'Very well', 'Somewhat', 'Very little', 'Not at all']) },
      { pre: 'How often does this statement apply to you?', q: 'I have money left over at the end of the month', opts: desc(['Always', 'Often', 'Sometimes', 'Rarely', 'Never']) },
      { pre: 'How often does this statement apply to you?', q: 'My finances control my life', opts: asc(['Always', 'Often', 'Sometimes', 'Rarely', 'Never']) },
      { q: 'How old are you?', age: true, opts: [{ label: '18-61', pts: 0 }, { label: '62+', pts: 0 }] }
    ],
    source: 'Consumer Financial Protection Bureau. CFPB Financial Well-Being Scale, abbreviated version and scoring worksheet. Washington, DC: CFPB; 2017.',
    url: 'https://www.consumerfinance.gov/data-research/research-reports/financial-well-being-scale/'
  },
  // PHQ-9 and GAD-7 wording from the Pfizer forms ("No permission required..."). Its unscored 10th (difficulty) question is left out.
  // Item 9 is about self-harm: any answer above "Not at all" shows support first (selfHarm below).
  phq9: {
    name: 'PHQ-9', cite: 'Kroenke et al., 2001', group: 'health', verbatim: true, everyDays: 14, max: 27, mental: true, better: 'down',
    intro: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
    items: [
      'Little interest or pleasure in doing things',
      'Feeling down, depressed, or hopeless',
      'Trouble falling or staying asleep, or sleeping too much',
      'Feeling tired or having little energy',
      'Poor appetite or overeating',
      'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
      'Trouble concentrating on things, such as reading the newspaper or watching television',
      'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
      'Thoughts that you would be better off dead or of hurting yourself in some way'
    ].map(q => ({ q, opts: FREQ })),
    source: 'Kroenke K, Spitzer RL, Williams JB. The PHQ-9. J Gen Intern Med. 2001;16(9):606-13. ' + PFIZER,
    url: 'https://www.phqscreeners.com/select-screener'
  },
  gad7: {
    name: 'GAD-7', cite: 'Spitzer et al., 2006', group: 'health', verbatim: true, everyDays: 14, max: 21, mental: true, better: 'down',
    intro: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
    items: [
      'Feeling nervous, anxious or on edge',
      'Not being able to stop or control worrying',
      'Worrying too much about different things',
      'Trouble relaxing',
      'Being so restless that it is hard to sit still',
      'Becoming easily annoyed or irritable',
      'Feeling afraid as if something awful might happen'
    ].map(q => ({ q, opts: FREQ })),
    source: 'Spitzer RL, Kroenke K, Williams JB, Löwe B. The GAD-7. Arch Intern Med. 2006;166(10):1092-7. ' + PFIZER,
    url: 'https://www.phqscreeners.com/select-screener'
  },
  // ASRS-V1.1 Screener (Adler & Kessler; WHO). NYU: "freely available for clinical and non-clinical use, including
  // commercial use, but does require attribution"; no changes other than an electronic version. Wording, the
  // shaded boxes and the 4-or-more rule from the official form (NYU Langone copy, (c) 2023). For adults (18+).
  asrs: {
    name: 'Adult ADHD Self-Report Scale (ASRS-V1.1) Screener', cite: 'Kessler et al., 2005', group: 'health', verbatim: true, everyDays: 0, max: 6, better: 'down', noTips: true,
    intro: 'This Adult Self-Report Scale-V1.1 (ASRS-V1.1) Screener is intended for people aged 18 years or older. Check the box that best describes how you have felt and conducted yourself over the past 6 months. Please give the completed questionnaire to your healthcare professional during your next appointment to discuss the results.',
    items: [
      ['How often do you have trouble wrapping up the final details of a project, once the challenging parts have been done?', 2],
      ['How often do you have difficulty getting things in order when you have to do a task that requires organization?', 2],
      ['How often do you have problems remembering appointments or obligations?', 2],
      ['When you have a task that requires a lot of thought, how often do you avoid or delay getting started?', 3],
      ['How often do you fidget or squirm with your hands or feet when you have to sit down for a long time?', 3],
      ['How often do you feel overly active and compelled to do things, like you were driven by a motor?', 3]
    // shaded: the first answer in the darkly shaded area (Sometimes for 1-3, Often for 4-6); a mark there counts 1
    ].map(([q, shaded]) => ({ q, opts: ['Never', 'Rarely', 'Sometimes', 'Often', 'Very Often'].map((label, i) => ({ label, pts: i >= shaded ? 1 : 0 })) })),
    source: 'The 6-question Adult Self-Report Scale-Version1.1 (ASRS-V1.1) Screener is a subset of the 18-question Adult ADHD Self-Report Scale-Version1.1 (Adult ASRS-V1.1) Symptom Checklist. ASRS-V1.1 Screener, © 2023, New York University and President and Fellows of Harvard College. All rights reserved. Kessler RC, Adler L, et al. Psychol Med. 2005;35(2):245-56.',
    url: 'https://license.tov.med.nyu.edu/product/asrs6Qscreener'
  },
  // AUDIT questions 1-3 (WHO AUDIT manual, 2001). WHO: free to reproduce, not for sale.
  auditc: {
    name: 'AUDIT-C', cite: 'WHO, 2001', group: 'health', verbatim: true, everyDays: 0, max: 12, better: 'down', needsSex: true,
    items: [
      { q: 'How often do you have a drink containing alcohol?', opts: asc(['Never', 'Monthly or less', '2 to 4 times a month', '2 to 3 times a week', '4 or more times a week']) },
      { q: 'How many drinks containing alcohol do you have on a typical day when you are drinking?', opts: asc(['1 or 2', '3 or 4', '5 or 6', '7, 8, or 9', '10 or more']) },
      { q: 'How often do you have six or more drinks on one occasion?', opts: asc(['Never', 'Less than monthly', 'Monthly', 'Weekly', 'Daily or almost daily']) }
    ],
    source: 'Babor TF et al. AUDIT: The Alcohol Use Disorders Identification Test, 2nd ed. Geneva: WHO; 2001. Cut-offs: Bradley KA et al. Alcohol Clin Exp Res. 2007;31(7):1208-17.',
    url: 'https://www.who.int/publications/i/item/who-msd-msb-01.6a'
  },
  // Edinburgh Postnatal Depression Scale (Cox, Holden & Sagovsky 1987). The authors' terms: "may be reproduced
  // without further permission providing they respect copyright by quoting the names of the authors, the title and
  // the source of the paper in all reproduced copies" (source below). Wording checked against the 1987 form; only the
  // instruction's "UNDERLINE" became "choose". Items 3 and 5-10 score 3-0 from the top. Shown only while postpartum
  // support is on (pp, postpartumOn below). Item 10 is about self-harm (HARM_ITEM).
  epds: {
    name: 'Edinburgh Postnatal Depression Scale (EPDS)', cite: 'Cox et al., 1987', group: 'health', verbatim: true, everyDays: 14, max: 30, mental: true, better: 'down', noTips: true, pp: true,
    intro: 'Because you have recently had a baby, we would like to know how you are feeling. Please choose the answer that comes closest to how you have felt IN THE PAST 7 DAYS, not just how you feel today.',
    items: [
      ['I have been able to laugh and see the funny side of things.', ['As much as I always could', 'Not quite so much now', 'Definitely not so much now', 'Not at all']],
      ['I have looked forward with enjoyment to things.', ['As much as I ever did', 'Rather less than I used to', 'Definitely less than I used to', 'Hardly at all']],
      ['I have blamed myself unnecessarily when things went wrong.', ['Yes, most of the time', 'Yes, some of the time', 'Not very often', 'No, never'], 1],
      ['I have been anxious or worried for no good reason.', ['No, not at all', 'Hardly ever', 'Yes, sometimes', 'Yes, very often']],
      ['I have felt scared or panicky for no very good reason.', ['Yes, quite a lot', 'Yes, sometimes', 'No, not much', 'No, not at all'], 1],
      ['Things have been getting on top of me.', ['Yes, most of the time I haven\'t been able to cope at all', 'Yes, sometimes I haven\'t been coping as well as usual', 'No, most of the time I have coped quite well', 'No, I have been coping as well as ever'], 1],
      ['I have been so unhappy that I have had difficulty sleeping.', ['Yes, most of the time', 'Yes, sometimes', 'Not very often', 'No, not at all'], 1],
      ['I have felt sad or miserable.', ['Yes, most of the time', 'Yes, quite often', 'Not very often', 'No, not at all'], 1],
      ['I have been so unhappy that I have been crying.', ['Yes, most of the time', 'Yes, quite often', 'Only occasionally', 'No, never'], 1],
      ['The thought of harming myself has occurred to me.', ['Yes, quite often', 'Sometimes', 'Hardly ever', 'Never'], 1]
    ].map(([q, labels, rev]) => ({ q, opts: rev ? desc(labels) : asc(labels) })),
    source: 'Cox JL, Holden JM, Sagovsky R. Detection of postnatal depression. Development of the 10-item Edinburgh Postnatal Depression Scale. Br J Psychiatry. 1987;150:782-786. © 1987 The Royal College of Psychiatrists.',
    url: 'https://nj.gov/health/fhs/maternalchild/documents/PPD-Edinburgh-Scale.pdf'
  },
  // A risk score, not a fixed-wording questionnaire: its categories are translated (t() keys below).
  idrs: {
    name: 'Indian Diabetes Risk Score', cite: 'Mohan et al., 2005', group: 'health', verbatim: false, everyDays: 0, max: 100, better: 'down', needsSex: true,
    items: [
      { q: 'Your age', opts: [['Under 35', 0], ['35 to 49', 20], ['50 or older', 30]] },
      { q: 'Your waist', waist: true, opts: [['Below the lower band', 0], ['Between the bands', 10], ['At or above the upper band', 20]] },
      // the original three levels (0/20/30); some later studies split it into four, which is not this score
      { q: 'How active are you?', opts: [['Regular exercise and strenuous (manual) work', 0], ['Regular exercise or strenuous (manual) work, not both', 20], ['No exercise and sitting (sedentary) work', 30]] },
      { q: 'Do your parents have diabetes?', opts: [['Neither parent', 0], ['One parent', 10], ['Both parents', 20]] }
    ].map(it => ({ ...it, opts: it.opts.map(([label, pts]) => ({ label, pts })) })),
    source: 'Mohan V, Deepa R, Deepa M, Somannavar S, Datta M. A simplified Indian Diabetes Risk Score for screening for undiagnosed diabetic subjects. J Assoc Physicians India. 2005;53:759-63.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16334618/'
  }
}
export const INST_IDS = Object.keys(INSTRUMENTS)

// IDRS waist bands in cm (women 80/90, men 90/100) -> the answer index for the waist item
export const WAIST_BANDS = { f: [80, 90], m: [90, 100] }
export const waistIndex = (cm, sex) => { const [lo, hi] = WAIST_BANDS[sex] || WAIST_BANDS.f; return cm < lo ? 0 : cm < hi ? 1 : 2 }
export const ageIndex = age => age < 35 ? 0 : age < 50 ? 1 : 2
// The profile has only a birth year, so the age is this or one less: prefill only when both fall in one band
export const ageFromYear = (birthYear, year) => { const a = year - birthYear; return birthYear && ageIndex(a) === ageIndex(a - 1) ? ageIndex(a) : null }
// Everything answered? answers: the item answers (null = not yet); sex: 'f' | 'm' | null.
// → null when complete, else what is missing first: 'sex' or the index of the first unanswered question
export function missing(inst, answers, sex) {
  if (INSTRUMENTS[inst].needsSex && !sex) return 'sex'
  const i = answers.findIndex((v, j) => v == null && !skipped(inst, answers, j))
  return i < 0 ? null : i
}
// AUDIT-C: someone who never drinks skips questions 2 and 3 (they score 0)
export const skipped = (inst, answers, i) => inst === 'auditc' && i > 0 && answers[0] === 0

// CFPB self-administered scoring worksheet: total response value 0..20 -> financial well-being score, by age group
export const CFPB_TABLE = {
  young: [19, 25, 29, 32, 36, 38, 41, 43, 46, 48, 50, 53, 55, 57, 60, 63, 65, 68, 72, 76, 82],
  older: [20, 26, 31, 34, 37, 40, 43, 46, 48, 51, 53, 55, 58, 61, 63, 66, 69, 73, 76, 81, 90]
}
// ONS thresholds: life satisfaction, worthwhile and happiness 0-4 low, 5-6 medium, 7-8 high, 9-10 very high;
// anxiety 0-1 very low, 2-3 low, 4-5 medium, 6-10 high
export const onsBand = (i, v) => i === 3 ? (v <= 1 ? 'Very low' : v <= 3 ? 'Low' : v <= 5 ? 'Medium' : 'High') : (v <= 4 ? 'Low' : v <= 6 ? 'Medium' : v <= 8 ? 'High' : 'Very high')

// Big Five: each trait 4-20 (sum of its 4 items, reverse keys applied). Emotional stability = 24 - neuroticism.
export const TRAITS = ['E', 'A', 'C', 'S', 'I']
export function traitScores(answers) {
  const t = { E: 0, A: 0, C: 0, N: 0, I: 0 }
  INSTRUMENTS.bigfive.items.forEach((it, i) => { t[it.trait] += it.opts[answers[i]]?.pts ?? 0 })
  return { E: t.E, A: t.A, C: t.C, S: 24 - t.N, I: t.I }
}

export function score(inst, answers) {
  if (inst === 'cfpb') { const raw = answers.slice(0, 5).reduce((s, v, i) => s + (INSTRUMENTS.cfpb.items[i].opts[v]?.pts ?? 0), 0); return CFPB_TABLE[answers[5] === 1 ? 'older' : 'young'][raw] }
  if (inst === 'ons4') return answers[0]   // the headline number is life satisfaction; all four show on the result
  const I = INSTRUMENTS[inst]
  return I.items.reduce((s, it, i) => s + (skipped(inst, answers, i) ? 0 : it.opts[answers[i]]?.pts ?? 0), 0)
}
// AUDIT-C positive screen: 4+ for men, 3+ for women (Bradley 2007)
export const AUDIT_CUT = { m: 4, f: 3 }

// noTips: results that don't drive the activity suggestions (lib/move.js): money or loneliness isn't a reason to train
// level: 'good' | 'mid' | 'high' (as lib/labs/scores.js); code picks the result text in the sheet
export function band(e) {
  const s = score(e.inst, e.a)
  if (e.inst === 'who5') return s * 4 < 50 ? { code: 'low', level: 'high' } : { code: 'ok', level: 'good' }
  // PHQ-9 / GAD-7: cut points 5, 10, 15 (and 20 for PHQ-9); 10+ is the manual's "yellow flag"
  if (e.inst === 'phq9' || e.inst === 'gad7') {
    const code = s < 5 ? 'minimal' : s < 10 ? 'mild' : s < 15 ? 'moderate' : e.inst === 'phq9' && s < 20 ? 'modsevere' : 'severe'
    return { code, level: s < 5 ? 'good' : s < 10 ? 'mid' : 'high' }
  }
  // ONS4: amber when life satisfaction, worthwhile or happiness is low, or anxiety high; never the orange "see someone" level
  if (e.inst === 'ons4') return e.a.some((v, i) => i === 3 ? v >= 6 : v <= 4) ? { code: 'some', level: 'mid' } : { code: 'ok', level: 'good' }
  // no published cut-offs for these two: the number and what it means, no flag
  if (e.inst === 'lonely' || e.inst === 'cfpb' || e.inst === 'bigfive') return { code: 'none', level: 'good' }
  // ASRS: 4 or more marks in the shaded area 'may be consistent with Adult ADHD'
  if (e.inst === 'asrs') return score('asrs', e.a) >= 4 ? { code: 'consistent', level: 'high' } : { code: 'under', level: 'good' }
  if (e.inst === 'auditc') return e.a[0] === 0 ? { code: 'none', level: 'good' } : s >= AUDIT_CUT[e.sex || 'f'] ? { code: 'over', level: 'high' } : { code: 'under', level: 'good' }
  // EPDS: under 10 below the usual cut-off; 10-12 possible depression; 13 or more likely depression
  if (e.inst === 'epds') return s < 10 ? { code: 'below', level: 'good' } : s < 13 ? { code: 'possible', level: 'mid' } : { code: 'likely', level: 'high' }
  return s < 30 ? { code: 'low', level: 'good' } : s < 60 ? { code: 'moderate', level: 'mid' } : { code: 'high', level: 'high' }
}
// The self-harm question (PHQ-9 item 9, EPDS item 10) answered with anything that scores above 0
export const HARM_ITEM = { phq9: 8, epds: 9 }
export const selfHarm = (inst, answers) => HARM_ITEM[inst] != null && (INSTRUMENTS[inst].items[HARM_ITEM[inst]].opts[answers[HARM_ITEM[inst]]]?.pts ?? 0) > 0
// What the result screen shows as the number: WHO-5 as a percentage (raw x 4, 0-100)
export const shown = e => e.inst === 'who5' ? score(e.inst, e.a) * 4 : score(e.inst, e.a)

// Where the user lives sets the helplines, the drink sizes and which checks show first:
// in India, the US and Canada (na), Europe and the UK (eu), or elsewhere (intl).
export const REGIONS = ['in', 'na', 'eu', 'intl']
export const IN_ZONES = ['Asia/Kolkata', 'Asia/Calcutta']
const NA_ZONE = /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Boise|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+|Toronto|Montreal|Nipigon|Thunder_Bay|Rainy_River|Atikokan|Vancouver|Edmonton|Winnipeg|Regina|Swift_Current|Halifax|Glace_Bay|Moncton|Goose_Bay|St_Johns|Whitehorse|Dawson|Dawson_Creek|Creston|Fort_Nelson|Yellowknife|Inuvik|Cambridge_Bay|Rankin_Inlet|Resolute|Iqaluit|Pangnirtung|Blanc-Sablon|Puerto_Rico|St_Thomas)|US\/.+|Canada\/.+|Pacific\/(Honolulu|Guam|Saipan|Pago_Pago))$/
// Europe/... zones, minus Russia, Belarus and Turkey (not covered by the EU/UK data-protection rules this follows)
const EU_ZONE = /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Faroe|Reykjavik)$)/
const NOT_EU = /^Europe\/(Moscow|Kaliningrad|Volgograd|Samara|Kirov|Ulyanovsk|Astrakhan|Saratov|Simferopol|Minsk|Istanbul)$/
const EU_CC = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB IS LI NO CH'.split(' '))
// The phone's time zone says where it is (Indian phones often run en-US, so the language region
// can mislead); the language region (en-CA, fr-FR...) is used only when the zone says nothing (UTC).
export function detectRegion(tz, langs = []) {
  if (IN_ZONES.includes(tz)) return 'in'
  if (NA_ZONE.test(tz || '')) return 'na'
  if (EU_ZONE.test(tz || '') && !NOT_EU.test(tz)) return 'eu'
  if (tz && !/^(UTC|GMT|Etc\/|Universal|Zulu)/.test(tz)) return 'intl'
  for (const l of langs || []) {
    const cc = (String(l).split('-').find((x, i) => i > 0 && /^[A-Za-z]{2}$/.test(x)) || '').toUpperCase()
    if (cc === 'IN') return 'in'
    if (cc === 'US' || cc === 'CA') return 'na'
    if (EU_CC.has(cc)) return 'eu'
    if (cc) return 'intl'
  }
  return 'intl'
}
const phoneTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return null } }
const phoneLangs = () => (typeof navigator !== 'undefined' && navigator.languages) || []
export function regionOf(prefs, tz = phoneTz(), langs = phoneLangs()) {
  return REGIONS.includes(prefs?.region) ? prefs.region : detectRegion(tz, langs)
}
// Health screeners (mood, anxiety, alcohol, diabetes risk) show by default in India and elsewhere; in North
// America and Europe, where health questions in a wellness app read as intrusive, they wait behind "Show".
export const HEALTH_DEFAULT = { in: true, intl: true, na: false, eu: false }
export const healthShown = (prefs, region = regionOf(prefs)) => typeof prefs?.showHealth === 'boolean' ? prefs.showHealth : HEALTH_DEFAULT[region]
// Postpartum support (docs/specs/2026-12-06-postpartum-support.md): opt-in. Asking "recently had a baby" of
// everyone with a female profile hurt after a loss (clinical review 2026-12-06), so a female profile only gets
// an invitation (ppAsk) until the user says yes or no.
export const postpartumOn = prefs => prefs?.postpartum === true
export const ppAsk = (prefs, sex) => sex === 'female' && typeof prefs?.postpartum !== 'boolean'
// pp: postpartumOn(...) for this user; the EPDS shows only then, and then in every region (turning it on is the opt-in)
export function visibleChecks(prefs, region = regionOf(prefs), pp = false) {
  const health = healthShown(prefs, region)
  return INST_IDS.filter(i => (!INSTRUMENTS[i].regions || INSTRUMENTS[i].regions.includes(region)) && (!INSTRUMENTS[i].pp || pp) && (INSTRUMENTS[i].group === 'well' || health || INSTRUMENTS[i].pp))
}

export const lastOf = (list, inst) => (list || []).filter(e => e.inst === inst).sort((a, b) => a.at - b.at).at(-1) || null
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5)
// The two-weekly checks are offered again 14 days after the last one (never before the first: no nagging)
export function dueOn(list, inst, today) {
  const n = INSTRUMENTS[inst].everyDays, last = lastOf(list, inst)
  return !!n && !!last && days(last.d, today) >= n
}

export const dueChecks = (list, today, ids = INST_IDS) => ids.filter(inst => dueOn(list, inst, today))

/* ------------------------------------------------ backup and sync -- */
export const MAX_SELFCHECKS = 500
export const PREFS_DEF = Object.freeze({ region: null, showHealth: null, postpartum: null, deleted: [], cleared: null, hiddenTips: [] })
const ISO = /^\d{4}-\d{2}-\d{2}$/
const plain = o => o && typeof o === 'object' && !Array.isArray(o)

// One entry rebuilt field by field: an unknown questionnaire, a missing or out-of-range answer drops it.
export function cleanEntry(e) {
  if (!plain(e) || !INSTRUMENTS[e.inst] || typeof e.d !== 'string' || !ISO.test(e.d) || isoOf(new Date(e.d + 'T12:00:00')) !== e.d) return null
  const I = INSTRUMENTS[e.inst], at = Number.isFinite(+e.at) && +e.at > 0 ? +e.at : new Date(e.d + 'T12:00:00').getTime()
  if (!Array.isArray(e.a) || e.a.length !== I.items.length) return null
  if (!e.a.every((v, i) => Number.isInteger(v) && v >= 0 && v < I.items[i].opts.length)) return null
  const out = { id: typeof e.id === 'string' && e.id ? e.id.slice(0, 40) : e.inst + '-' + at, inst: e.inst, d: e.d, at, a: [...e.a] }
  if (I.needsSex) { if (e.sex !== 'f' && e.sex !== 'm') return null; out.sex = e.sex }
  return out
}
export function cleanSelfchecks(list) {
  const seen = new Map()
  for (const e of (Array.isArray(list) ? list : []).map(cleanEntry).filter(Boolean)) seen.set(e.id, e)
  return [...seen.values()].sort((a, b) => a.at - b.at).slice(-MAX_SELFCHECKS)
}
export function cleanSelfcheckPrefs(p) {
  p = plain(p) ? p : {}
  return {
    region: REGIONS.includes(p.region) ? p.region : null,
    // null: the region's default (HEALTH_DEFAULT); true/false: the user chose
    showHealth: typeof p.showHealth === 'boolean' ? p.showHealth : null,
    // null: not asked yet (a female profile sees an invitation); true/false: the user chose
    postpartum: typeof p.postpartum === 'boolean' ? p.postpartum : null,
    deleted: (Array.isArray(p.deleted) ? p.deleted : []).filter(x => typeof x === 'string').slice(-MAX_SELFCHECKS),
    cleared: Number.isFinite(+p.cleared) && +p.cleared > 0 ? +p.cleared : null,
    // "Things that can help" cards the user hid (tip ids from lib/move.js)
    hiddenTips: [...new Set((Array.isArray(p.hiddenTips) ? p.hiddenTips : []).filter(x => typeof x === 'string' && /^[a-z-]{1,20}$/.test(x)))].slice(0, 20),
    // "Were these suggestions useful?": asked once; the answer stays on the phone
    tipsShown: Number.isInteger(p.tipsShown) && p.tipsShown > 0 ? Math.min(p.tipsShown, 1000) : 0,
    tipsAsked: p.tipsAsked === true,
    tipsUseful: p.tipsUseful === 'yes' || p.tipsUseful === 'no' ? p.tipsUseful : null
  }
}
// Own-server sync: union by id, then drop what either device deleted, so a deleted result never returns
export function mergeSelfchecks(local = [], remote = [], lp = {}, rp = {}) {
  const deleted = new Set([...(lp.deleted || []), ...(rp.deleted || [])])
  const cleared = Math.max(lp.cleared || 0, rp.cleared || 0)
  return cleanSelfchecks([...(remote || []), ...(local || [])]).filter(e => !deleted.has(e.id) && e.at > cleared)
}
