// Self-checks (docs/specs/2026-11-19-self-checks.md): the list, taking a questionnaire, the result
// and the private history. Pure logic and the questionnaires are in lib/selfcheck.js.
import { useEffect, useRef, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { t, getLang } from './lib/i18n.js'
import { fmtDate, todayISO } from './lib/format.js'
import { privacyScreen } from './lib/mobile.js'
import { latestByMarker } from './lib/labs/reports.js'
import { INSTRUMENTS, INST_IDS, AUDIT_CUT, onsBand, TRAITS, traitScores, band, shown, skipped, selfHarm, HARM_ITEM, postpartumOn, ppAsk, missing, waistIndex, ageIndex, ageFromYear, regionOf, healthShown, visibleChecks, lastOf, dueOn, dueChecks } from './lib/selfcheck.js'
import { PostpartumTools, PostpartumLines, PostpartumInvite } from './postpartum-sheets.jsx'
import { ADULT_AGE } from './lib/nutrition.js'
import { ThoughtTools } from './thought-sheets.jsx'
import { onClearDrafts } from './lib/drafts.js'
import { confirmSheet, beginWorkout, addPlanRoutines, walkRoutine, windDownSheet } from './sheets.jsx'
import { isCardio } from './lib/exercises.js'
import { lastBW } from './lib/history.js'
import { breathingSheet } from './checkin-sheets.jsx'
import { tipsFor, flagsOf, reasonFor, ownTips, sinceLast } from './lib/move.js'
import { nav } from './lib/nav.js'
import { Button, Segmented, Section, Row, NumberField } from './components/ui.jsx'
import Icon from './components/Icon.jsx'

const S = () => useStore.getState().S
// postpartum support on for this user (the EPDS and the Postpartum support section show)
const ppOf = st => postpartumOn(st.selfcheckPrefs)
const update = (...a) => useStore.getState().update(...a)
const ui = () => useUI.getState()
const toast = m => ui().toast(m)
const openUrl = url => window.open(url, '_blank', 'noopener')
// Unfinished answers, kept in memory only (never saved) so closing a questionnaire by mistake loses nothing
const drafts = {}
onClearDrafts(() => { for (const k in drafts) delete drafts[k] })
const usePrivate = () => useEffect(() => { privacyScreen(true); return () => privacyScreen(false) }, [])

// Plain names first; the official name follows in small print (short here, in full on the result)
const TITLE = { who5: () => t('Wellbeing check'), ons4: () => t('Life satisfaction'), lonely: () => t('Loneliness'), bigfive: () => t('Your personality'), cfpb: () => t('Money worries'), phq9: () => t('Low mood check'), gad7: () => t('Anxiety check'), asrs: () => t('ADHD signs in adults'), auditc: () => t('Alcohol check'), idrs: () => t('Diabetes risk'), epds: () => t('Mood after having a baby') }
const CODE = { who5: () => 'WHO-5', ons4: () => 'ONS4', lonely: () => t('3 questions'), bigfive: () => 'Big Five (Mini-IPIP)', cfpb: () => t('CFPB scale'), phq9: () => 'PHQ-9', gad7: () => 'GAD-7', asrs: () => t('ASRS screener'), auditc: () => 'AUDIT-C', idrs: () => t('Indian Diabetes Risk Score'), epds: () => 'EPDS' }
const MINUTES = { who5: 2, ons4: 1, lonely: 1, bigfive: 3, cfpb: 1, phq9: 2, gad7: 1, asrs: 2, auditc: 1, idrs: 1, epds: 2 }
const ABOUT = inst => CODE[inst]() + ' · ' + t('{0} min', MINUTES[inst]) + (inst === 'idrs' ? ' · ' + t('made for people of Indian origin') : '')
const REGION_OPTS = () => [['in', t('India')], ['na', t('US or Canada')], ['eu', t('Europe or UK')], ['intl', t('Elsewhere')]]
function RegionChips({ value, onChange, labelledBy }) {
  return <div className="chips" role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : t('Where you live')} style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
    {REGION_OPTS().map(([v, label]) => <button key={v} type="button" className={'chip nocap' + (value === v ? ' on' : '')} aria-pressed={value === v} onClick={() => onChange(v)}>{label}</button>)}
  </div>
}
const nameOf = inst => INSTRUMENTS[inst].verbatim ? INSTRUMENTS[inst].name : t(INSTRUMENTS[inst].name)   // the official name
const titleOf = inst => TITLE[inst]()
const scoreLine = e => {
  if (e.inst === 'bigfive') return t('Personality profile')
  if (e.inst === 'ons4') return t('Life satisfaction: {0} out of 10 · higher is better', shown(e))
  const max = e.inst === 'who5' ? 100 : INSTRUMENTS[e.inst].max
  return INSTRUMENTS[e.inst].better === 'up' ? t('{0} out of {1} · higher is better', shown(e), max) : t('{0} out of {1} · lower is better', shown(e), max)
}
// Lists ("Last: ..." and Your results) give the band in words; checks without bands keep the number
const LOW_SIGNS = { minimal: () => t('Few or no signs'), mild: () => t('Mild signs'), moderate: () => t('Moderate signs'), modsevere: () => t('Fairly severe signs'), severe: () => t('Severe signs') }
const BAND_WORD = {
  phq9: LOW_SIGNS, gad7: LOW_SIGNS,
  who5: { low: () => t('Lower than usual'), ok: () => t('Usual range') },
  idrs: { low: () => t('Low risk'), moderate: () => t('Moderate risk'), high: () => t('High risk') },
  auditc: { over: () => t('Risky range'), under: () => t('Below risky range'), none: () => t('No alcohol') },
  asrs: { consistent: () => t('Points to ADHD signs'), under: () => t('Few ADHD signs') },
  epds: { below: () => t('Below the cut-off'), possible: () => t('Possible depression'), likely: () => t('Likely depression') },
}
const listLine = e => BAND_WORD[e.inst]?.[band(e).code]?.() || scoreLine(e)
// a list row for a check taken: "PHQ-9 · Due · Last: 17 Dec · Mild signs"
const lastLine = (e, due) => CODE[e.inst]() + ' · ' + (due ? t('Due') + ' · ' : '') + t('Last: {0} · {1}', fmtDate(e.d), listLine(e))
const Official = ({ inst }) => <div className="small dim" style={{ marginTop: -4, marginBottom: 6 }}>{nameOf(inst)}</div>
// [plain name, official trait name, what it means]
const TRAIT_TEXT = {
  E: () => [t('Outgoing'), t('Extraversion'), t('Higher: outgoing and talkative. Lower: quieter and more reserved.')],
  A: () => [t('Warm and cooperative'), t('Agreeableness'), t('Higher: warm and caring towards others. Lower: more detached and matter-of-fact.')],
  C: () => [t('Organised'), t('Conscientiousness'), t('Higher: organised and quick to get things done. Lower: more relaxed about order and plans.')],
  S: () => [t('Calm under stress'), t('Emotional stability'), t('Higher: calm and even. Lower: moods shift more and upsets come more easily.')],
  I: () => [t('Curious and imaginative'), t('Intellect or imagination'), t('Higher: imaginative and drawn to ideas. Lower: more down-to-earth and practical.')],
}
const ONS_NAMES = () => [t('Life satisfaction'), t('Worthwhile'), t('Happiness'), t('Anxiety')]
const LINKS = {
  ada: 'https://diabetes.org/risk-test',
  hearwho: 'https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/hearwho',
  whoeyes: 'https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/whoeyes',
  helpline: 'https://findahelpline.com'
}

// Helplines for where the user lives: India's national line, else the free global directory (Tele-MANAS 14416 and 988 checked on their official pages, 2026-12-20)
// emergency numbers: India and the EU/UK 112, the US and Canada 911
const EMERGENCY = { in: '112', eu: '112', na: '911' }
function Support({ region, footer }) {
  return <Section title={t('Talk to someone')} footer={footer || (EMERGENCY[region] ? t('In an emergency, call {0}.', EMERGENCY[region]) : t('In an emergency, call your local emergency number.'))}>
    {region === 'in'
      ? <Row icon="phone" iconTint="var(--indigo)" title={t('Tele-MANAS 14416')} subtitle={t('Free mental health helpline from the Government of India, 24 hours, in many Indian languages')} onClick={() => { window.location.href = 'tel:14416' }} />
      : region === 'na'
      ? <Row icon="phone" iconTint="var(--indigo)" title={t('988 Suicide and Crisis Lifeline')} subtitle={t('Call or text 988 · free, 24 hours, in the US and Canada')} onClick={() => { window.location.href = 'tel:988' }} />
      : <Row icon="globe" iconTint="var(--indigo)" title={t('Find a helpline')} subtitle={t('Free helplines in over 130 countries (findahelpline.com)')} accessory="chevron" onClick={() => openUrl(LINKS.helpline)} />}
  </Section>
}

// Loneliness at its highest: everyday steps, not a crisis line (helplines stay in the hub's Talk to someone)
function LonelyCard() {
  return <Section title={t('If you often feel lonely')} footer={t('If you feel low or unsafe, the Talk to someone section in Self-checks lists free helplines.')}>
    <Row icon="phone" iconTint="var(--teal)" title={t('Reach out to one person')} subtitle={t('A message or a short call counts. Many people are glad to hear from someone.')} />
    <Row icon="person" iconTint="var(--teal)" title={t('Join something regular')} subtitle={t('A class, club, volunteering or a walking group: seeing the same faces each week helps.')} />
    <Row icon="heart" iconTint="var(--teal)" title={t('Talk it through')} subtitle={t('If loneliness weighs on you, a doctor or counsellor can help.')} />
  </Section>
}

// PHQ-9 item 9 above "Not at all": shown under the question as soon as it is answered, and first on the result
// announce: read out by screen readers as it appears (not when an old result is reopened)
function SafetyCard({ region, announce, inst }) {
  return <div role={announce ? 'alert' : undefined} style={{ marginTop: 10 }}>
    <div className="card" style={{ borderLeft: '3px solid var(--orange)', marginBottom: 8 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{inst === 'epds' ? t('You said the thought of harming yourself has occurred to you.') : t('You said you have had thoughts of being better off dead or of hurting yourself.')}</div>
      <div className="small">{t('Thank you for answering honestly. You don’t have to handle these thoughts alone. Please talk to someone today: a helpline, a doctor, or someone you trust.')}</div>
    </div>
    <Support region={region} footer={EMERGENCY[region]
      ? t('If you might act on these thoughts, call {0} now or go to the nearest hospital emergency department.', EMERGENCY[region])
      : t('If you might act on these thoughts, call your local emergency number now or go to the nearest emergency department.')} />
  </div>
}

/* ------------------------------------------------ things that can help -- */
// docs/specs/2026-11-26-move-for-your-mind.md. The rules are in lib/move.js; here they get words,
// a source and a button that does it. Plans go into My Plan without touching the weekly schedule.
// short citations (author, journal, year); each card names its source once, a repeat is left out
const SRC = {
  mood: 'Noetel et al., BMJ 2024 (218 trials)',
  anxiety: 'Singh et al., Br J Sports Med 2023',
  diabetes: 'Diabetes Prevention Program, NEJM 2002; Indian DPP, Diabetologia 2006',
  fine: 'WHO physical activity guidelines, 2020',
  breathing: 'Zaccaro et al., Front Hum Neurosci 2018',
}
const WHY = {
  walk: { mood: () => t('Walking and jogging lower low-mood symptoms in trials. Any amount helps.'), anxiety: () => t('Regular aerobic exercise lowers anxiety symptoms.'), diabetes: () => t('About 150 minutes of activity a week, with healthier eating, more than halved type 2 diabetes cases in a large trial.') },
  strength: { mood: () => t('Strength training lowers low-mood symptoms too.'), diabetes: () => t('Strength training helps your body use insulin.'), fine: () => t('Guidelines suggest strength training on two days a week.') },
  mobility: { mood: () => t('Yoga-style movement eases low mood and anxiety.'), anxiety: () => t('Yoga-style movement eases low mood and anxiety.'), severe: () => t('Gentle stretching, at your own pace.') },
}
WHY['keep-moving'] = WHY.walk
const sourceOf = (id, why) => id === 'breathing' ? SRC.breathing : why === 'severe' ? null : SRC[why] || null
const findRoutine = name => S().routines.find(r => r.name === name)

function tipCard(tip, why, minutes, done) {
  const go = fn => () => { done(); ui().afterClose(fn) }   // close the sheets first, then act
  // no weigh-in prompt: right after a mood result, a scale is the wrong thing to put first (spec: no weight focus)
  const start = (id, opts) => { const l = lastBW(S()); beginWorkout(id, l && l.d === todayISO() ? l.w : null, opts) }
  const startRoutine = r => go(() => start(r.id))
  const mobility = () => {
    const r = findRoutine(t('Mobility & Core'))
    return { label: t('Start'), onClick: r ? startRoutine(r) : go(() => start(addPlanRoutines('home-mobility')[0].id)) }
  }
  const walkFor = min => ({ label: t('Walk {0} min', min), onClick: go(() => start(walkRoutine(), { min })) })
  const walks = [10, 20, 30].map(walkFor)
  // spec: hard intervals feel like anxiety (racing heart), so build up
  const caution = why === 'anxiety' ? t('Hard intervals raise your heart rate like anxiety can, so build up gradually.') : null
  switch (tip.id) {
    case 'walk': return { title: t('Brisk walk, 10 minutes, 3 times this week'), note: t('Last 7 days: {0} of 150 active minutes', minutes), why: WHY.walk[why]?.(), caution, action: walks }
    case 'keep-moving': return { title: t('Keep moving'), note: t('{0} active minutes in the last 7 days. The guideline is 150 to 300.', minutes), why: WHY.walk[why]?.(), caution, action: walks }
    case 'gentle-walk': return { title: t('A 10-minute walk outside'), why: t('Gentle movement can help, when you feel ready. Talking to someone comes first.'), action: walkFor(10) }
    case 'strength': {
      // a strength routine: not the Brisk walk or another all-cardio one, not Mobility & Core
      const lifts = r => r && r.name !== t('Mobility & Core') && r.ex?.some(e => !isCardio(e.id))
      const last = [...S().workouts].reverse().map(w => S().routines.find(r => r.id === w.routineId)).find(lifts)
      const r = last || S().routines.find(lifts)
      // no routine yet: the app doesn't know where they train, so both beginner plans
      const load = (id, name) => ({ label: t(name), onClick: go(() => { const rs = addPlanRoutines(id); toast(t('Loaded “{0}” ({1} routines)', t(name), rs.length)); nav('/plan') }) })
      return {
        title: t('Strength training twice a week'), why: WHY.strength[why]?.(),
        action: r ? { label: t('Start {0}', r.name), onClick: startRoutine(r) }
          : [load('beginner-gym-3', 'Beginner Full Body (3‑day)'), load('home-bw-3', 'Home Bodyweight Full Body (3‑day)')],
      }
    }
    case 'mobility': return { title: t('Mobility & Core, about 15 minutes'), why: WHY.mobility[why]?.(), action: mobility() }
    case 'rest': return { title: t('A rest day, then Mobility & Core'), why: t('Hard training every day can wear you down. Rest is part of training.'), action: mobility() }
    case 'breathing': return { title: t('Box breathing, about a minute'), why: t('Slow breathing can calm you in the moment.'), action: { label: t('Begin'), onClick: go(breathingSheet) } }
    case 'evening': return { title: t('An evening routine instead of a drink'), why: t('Wind down sounds and a short walk can take the place of a drink. Cutting down helps at any point.'), action: [{ label: t('Wind down'), onClick: go(windDownSheet) }, walkFor(10)] }
    case 'keep': return { title: t('Your results look fine. Keep doing what you do.'), why: t('Guidelines suggest 150 to 300 active minutes a week.') }
    default: return null
  }
}

// hub: "Suggested for you" at the top of Self-checks; fresh: a result just saved, where the
// "useful?" question may be asked (once, on the second such result that shows suggestions)
function Tips({ hub, fresh, only, inst }) {
  const st = useStore(s => s.S)
  const [open, setOpen] = useState(false)
  const lang = getLang(), prefs = st.selfcheckPrefs || {}, hidden = prefs.hiddenTips || []
  // hidden health screeners never drive suggestions, except on that check's own result screen
  const vis = visibleChecks(prefs, undefined, ppOf(st)), taken = st.selfchecks || [], shownHere = e => vis.includes(e.inst) || e.inst === inst
  const res = tipsFor({ selfchecks: taken.filter(shownHere), workouts: st.workouts, today: todayISO() })
  // a flagged hidden result means "your results look fine" would be untrue: drop those tips (re-audit N1)
  const hf = flagsOf(taken.filter(e => !shownHere(e)), todayISO())
  if (hf.mood || hf.anxiety || hf.alcohol || hf.diabetes || hf.severe) res.tips = res.tips.filter(x => !x.why.every(w => w === 'fine'))
  const cards = (hub ? res.tips : ownTips(res.tips, lang, inst)).filter(x => !hidden.includes(x.id)).map(x => {
    const why = reasonFor(x, lang, hub ? null : inst)
    return why && { tip: x, reason: why, ...tipCard(x, why, res.minutes, () => ui().closeAll()) }
  }).filter(c => c && c.title)
  // counted once per result just taken that shows suggestions; asked on the second
  // never after a severe result or a self-harm answer: the suggestions are folded and it's the wrong moment
  const [shows] = useState(() => fresh && cards.length > 0 && !res.gentle)
  const [ask] = useState(() => shows && !prefs.tipsAsked && (prefs.tipsShown || 0) >= 1)
  const [answered, setAnswered] = useState(false)
  const counted = useRef(false)
  useEffect(() => {
    if (!shows || counted.current) return
    counted.current = true
    update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, tipsShown: (s.selfcheckPrefs.tipsShown || 0) + 1, ...(ask ? { tipsAsked: true } : {}) } })
  }, [shows, ask])
  if (!cards.length || (only && only !== (res.gentle ? 'gentle' : 'plain'))) return null
  const answer = v => { update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, tipsUseful: v } }); setAnswered(true); toast(t('Thanks. Your answer stays on this phone.')) }
  const hide = id => update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, hiddenTips: [...new Set([...(s.selfcheckPrefs.hiddenTips || []), id])] } })
  cards.forEach((c, i) => { c.src = sourceOf(c.tip.id, c.reason); if (i && c.src === cards[i - 1].src0) c.src = null; c.src0 = sourceOf(c.tip.id, c.reason) })
  const list = <>
    {cards.map(c => <div key={c.tip.id} className="card tip-card">
      <div className="tip-t">{c.title}</div>
      {c.note && <div className="small muted">{c.note}</div>}
      {c.why && <div className="small" style={{ marginTop: 4 }}>{c.why}</div>}
      {c.caution && <div className="small muted" style={{ marginTop: 4 }}>{c.caution}</div>}
      {c.src && <div className="small dim" style={{ marginTop: 4 }}>{t('Source: {0}', c.src)}</div>}
      <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        {[].concat(c.action || []).map(a => <Button key={a.label} size="sm" variant="tinted" onClick={a.onClick}>{a.label}</Button>)}
        <Button size="sm" variant="ghost" className="dim" onClick={() => hide(c.tip.id)}>{t('Hide this')}</Button>
      </div>
    </div>)}
    <div className="small dim" style={{ margin: '6px 0 10px' }}>{t('If you have heart trouble, chest pain, feel faint when active, or are pregnant, ask a doctor before starting harder exercise.')}</div>
    {ask && !answered && <div className="card" style={{ marginBottom: 10 }}>
      <div className="small" id="tips-useful">{t('Were these suggestions useful?')}</div>
      <div className="row" role="group" aria-labelledby="tips-useful" style={{ gap: 8, marginTop: 6 }}>
        <Button size="sm" variant="tinted" onClick={() => answer('yes')}>{t('Yes')}</Button>
        <Button size="sm" variant="tinted" onClick={() => answer('no')}>{t('Not really')}</Button>
      </div>
    </div>}
  </>
  return <div className="tips">
    <h4 className="sec" style={{ margin: '14px 0 8px' }}>{hub ? t('Suggested for you') : t('Things that can help')}</h4>
    {res.gentle
      ? <><button type="button" className="lab-more" onClick={() => setOpen(v => !v)} aria-expanded={open}>{t('When you feel ready')} <Icon name={open ? 'chevronUp' : 'chevronDown'} /></button>{open && list}</>
      : list}
  </div>
}

/* ---------------------------------------------------------------- hub -- */
function SelfChecks() {
  usePrivate()
  const st = useStore(s => s.S)
  const list = st.selfchecks || [], prefs = st.selfcheckPrefs, region = regionOf(prefs), today = todayISO()
  const pp = ppOf(st), shownIds = visibleChecks(prefs, region, pp), health = healthShown(prefs, region)
  const setHealth = v => update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, showHealth: v } })
  const results = [...list].reverse()
  const removeAll = () => confirmSheet({ title: t('Delete all results?'), message: t('Deletes every self-check result on this device. This cannot be undone.'), confirmText: t('Delete all results'), danger: true, onConfirm: () => {
    update(s => { s.selfchecks = []; s.selfcheckPrefs = { ...s.selfcheckPrefs, cleared: Date.now(), deleted: [] } }); for (const k in drafts) delete drafts[k]; toast(t('All results deleted'))
  } })
  return <>
    <h3>{t('Self-checks')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>{t('Short questionnaires that doctors and researchers use. They can point to something worth checking; they can’t diagnose anything. Your answers stay on this phone.')}</div>
    <Tips hub only="plain" />
    {[['well', t('Wellbeing'), t('About how life is going. No health questions.')], ['health', t('Health checks'), health ? null : t('Questionnaires about mood, anxiety, ADHD, alcohol and diabetes risk. Hidden until you choose to show them.')]].map(([g, title, footer]) => <Section key={g} title={title} footer={footer}>
      {/* one row whose title switches, so keyboard and screen-reader focus stays on it */}
      {g === 'health' && <Row key="health-toggle" title={health ? t('Hide health checks') : t('Show health checks')} onClick={() => setHealth(!health)} />}
      {shownIds.filter(inst => INSTRUMENTS[inst].group === g).map(inst => {
        const last = lastOf(list, inst), due = dueOn(list, inst, today)
        return <Row key={inst} title={titleOf(inst)} subtitle={last ? lastLine(last, due) : (due ? t('Due') + ' · ' : '') + ABOUT(inst)}
          accessory="chevron" onClick={() => takeSheet(inst)} />
      })}
    </Section>)}
    {health && <Section title={t('More checks')} footer={t('These open other websites and apps.')}>
      <Row icon="globe" iconTint="var(--teal)" title={t('American Diabetes Association risk test')} subtitle={t('Type 2 diabetes risk for other populations')} accessory="chevron" onClick={() => openUrl(LINKS.ada)} />
      <Row icon="globe" iconTint="var(--teal)" title={t('hearWHO (hearing)')} subtitle={t('Free WHO app · needs earphones')} accessory="chevron" onClick={() => openUrl(LINKS.hearwho)} />
      <Row icon="globe" iconTint="var(--teal)" title={t('WHOeyes (vision)')} subtitle={t('Free WHO app · near and distance vision')} accessory="chevron" onClick={() => openUrl(LINKS.whoeyes)} />
    </Section>}
    <ThoughtTools />
    {pp ? <PostpartumTools region={region} /> : ppAsk(prefs, st.nutrition?.profile?.sex) && <PostpartumInvite />}
    <Support region={region} />
    <Tips hub only="gentle" />
    <Section title={t('Where you live')} footer={t('Sets which checks show, the helplines and drink sizes. Found from your phone’s time zone until you choose.')}>
      <div style={{ padding: '10px 14px' }}><RegionChips value={region} onChange={v => update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, region: v } })} /></div>
    </Section>
    <Section title={t('Your results')} footer={t('Results stay on this phone. Backup files include them.')}>
      {!results.length && <div className="small muted" style={{ padding: '12px 14px' }}>{t('No results yet.')}</div>}
      {results.map(e => <Row key={e.id} title={titleOf(e.inst)} subtitle={CODE[e.inst]() + ' · ' + fmtDate(e.d, true) + ' · ' + listLine(e)} accessory="chevron"
        onClick={() => ui().openSheet(close => <Detail e={e} close={close} />)} />)}
    </Section>
    {results.length > 0 && <Button variant="ghost" className="danger" onClick={removeAll}>{t('Delete all results')}</Button>}
    <div style={{ height: 8 }} />
  </>
}

/* -------------------------------------------------------- one check -- */
const profileSex = () => ({ female: 'f', male: 'm' }[S().nutrition?.profile?.sex] || null)
const profileAgeIndex = () => ageFromYear(S().nutrition?.profile?.birthYear, new Date().getFullYear())
// CFPB age group (18-61 / 62+) from the birth year, only when both possible ages fall in one group
const profileCfpbAge = () => { const by = S().nutrition?.profile?.birthYear, a = by && new Date().getFullYear() - by; return !a ? null : a - 1 >= 62 ? 1 : a <= 61 ? 0 : null }

function Take({ inst }) {
  usePrivate()
  const [n, setN] = useState(0)
  // one heading for the sheet's life: the dialog is named after it when it opens (Modals.jsx)
  return <><h3>{titleOf(inst)}</h3><Official inst={inst} /><TakeForm key={n} inst={inst} restart={() => { delete drafts[inst]; setN(n + 1) }} /></>
}

function TakeForm({ inst, restart }) {
  const I = INSTRUMENTS[inst], region = regionOf(S().selfcheckPrefs)
  const [d] = useState(() => drafts[inst])   // the draft as it was when the form opened (the effect below keeps updating drafts)
  const [a, setA] = useState(() => d?.a || I.items.map((it, i) => (inst === 'idrs' && i === 0 ? profileAgeIndex() : inst === 'cfpb' && it.age ? profileCfpbAge() : null)))
  const [sex, setSex] = useState(() => (d ? d.sex : profileSex()))
  const [waist, setWaist] = useState(d?.waist ?? null), [inch, setInch] = useState(d?.inch ?? false)
  const [saved, setSaved] = useState(null)
  const resumed = !!d && !saved
  const start = useRef(JSON.stringify([a, sex, waist, inch]))   // prefilled answers alone aren't a draft
  useEffect(() => { if (!saved && JSON.stringify([a, sex, waist, inch]) !== start.current) drafts[inst] = { a, sex, waist, inch } }, [a, sex, waist, inch, saved])
  // switching units converts what was typed, so 86 cm doesn't become 86 in
  const setUnit = v => { if (v !== inch) setWaist(w => (w == null ? w : Math.round((v ? w / 2.54 : w * 2.54) * 10) / 10)); setInch(v) }
  const cm = waist && (inch ? waist * 2.54 : waist), cmOk = cm >= 40 && cm <= 200   // a typo can't set the band
  const answers = inst === 'idrs' ? a.map((v, i) => (i === 1 ? (cmOk && sex ? waistIndex(cm, sex) : null) : v)) : a
  const left = missing(inst, answers, sex), done = left == null
  // "See my result" before everything is answered: go to the first thing left, so it can't hide above the fold
  const goToMissing = () => {
    const el = document.querySelector(left === 'sex' ? '[aria-labelledby="sc-sex"] button' : `[aria-labelledby="sc-q${left}"] button, [aria-labelledby="sc-q${left}"]`)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true })
  }
  const pick = (i, v) => setA(x => x.map((y, j) => (j === i ? v : y)))
  const save = () => {
    const at = Date.now(), e = { id: inst + '-' + at, inst, d: todayISO(), at, a: answers.map(v => v ?? 0) }
    if (I.needsSex) e.sex = sex
    update(s => { s.selfchecks = [...(s.selfchecks || []), e] })
    delete drafts[inst]; setSaved(e)
  }
  if (saved) return <Result e={saved} noTitle />
  const label = s => (I.verbatim ? s : t(s))
  return <>
    {resumed && <div className="card small row" style={{ marginBottom: 8, gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{t('Your earlier answers are kept until you see your result.')}</span>
      <Button variant="plain" size="sm" style={{ flex: 'none', whiteSpace: 'nowrap' }} onClick={restart}>{t('Start again')}</Button>
    </div>}
    {I.verbatim && getLang() !== 'en' && <div className="small dim" style={{ marginBottom: 8 }}>{t('Shown in English, the wording it was tested in.')}</div>}
    {I.intro && <div className="muted small" style={{ marginBottom: 8 }}>{I.intro}</div>}
    {inst === 'auditc' && <div className="card small" style={{ marginBottom: 8 }}>{region === 'na'
      ? t('One standard drink is 14 g of alcohol in the US (13.5 g in Canada): a 12 oz beer, a 5 oz glass of wine, or a 1.5 oz shot of spirits.')
      : region === 'in'
      ? t('One drink is 10 g of alcohol: a small peg (30 ml) of whisky, rum or vodka, a 100 ml glass of wine, or a 250 ml glass of beer. A large peg (60 ml) is two drinks.')
      : t('One drink is 10 g of alcohol: a 30 ml shot of spirits, a 100 ml glass of wine, or a 250 ml glass of beer. Your country may count drinks differently.')}</div>}
    {I.needsSex && <>
      <div className="small" id="sc-sex" style={{ margin: '16px 0 2px', fontWeight: 600, color: left === 'sex' && answers.some(v => v != null) ? 'var(--orange-ink)' : undefined }}>{t('Woman or man?')}</div>
      <div className="small dim" style={{ marginBottom: 6 }}>{t('The cut-offs differ for women and men')}</div>
      <div role="group" aria-labelledby="sc-sex"><Segmented noneOk options={[{ value: 'f', label: t('Woman') }, { value: 'm', label: t('Man') }]} value={sex} onChange={setSex} /></div>
    </>}
    {I.items.map((it, i) => skipped(inst, answers, i) ? null : <div key={i}>
      {it.pre && it.pre !== I.items[i - 1]?.pre && <div className="muted small" id={'sc-pre' + i} style={{ marginTop: 18 }}>{it.pre}</div>}
      <div className="small" id={'sc-q' + i} style={{ margin: '16px 0 6px', fontWeight: 600 }}>{(i + 1) + '. ' + label(it.q)}</div>
      {it.waist
        ? <>
          <div className="small dim" style={{ marginBottom: 6 }}>{t('Measure around your bare waist, midway between your lowest rib and the top of your hip bone, after breathing out.')}</div>
          <div className="row" style={{ gap: 8 }}>
            <NumberField nullable className="input" value={waist} onChange={setWaist} placeholder={inch ? '34' : '86'} aria-labelledby={'sc-q' + i} style={{ maxWidth: 110 }} />
            <Segmented className="seg-inline" options={[{ value: false, label: 'cm' }, { value: true, label: 'in' }]} value={inch} onChange={setUnit} />
          </div>
          {waist != null && !cmOk && <div className="small" style={{ color: 'var(--red)', marginTop: 6 }}>{t('Enter a waist between 40 and 200 cm (16 and 79 in)')}</div>}
        </>
        : <div className={it.scale ? 'chips scale11' : 'chips'} role="radiogroup" aria-labelledby={'sc-q' + i} aria-describedby={it.pre ? 'sc-pre' + I.items.findIndex(x => x.pre === it.pre) : undefined} style={it.scale ? undefined : { flexWrap: 'wrap', overflowX: 'visible' }}>
          {it.opts.map((o, j) => <button key={j} type="button" className={'chip nocap' + (a[i] === j ? ' on' : '')} role="radio" aria-checked={a[i] === j}
            style={it.scale ? undefined : { flex: '1 1 100%', maxWidth: '100%', minHeight: 44, whiteSpace: 'normal', textAlign: 'left' }}
            onClick={() => pick(i, a[i] === j ? null : j)}>{label(o.label)}</button>)}
        </div>}
      {i === HARM_ITEM[inst] && selfHarm(inst, a) && <SafetyCard region={region} inst={inst} announce />}
    </div>)}
    <div style={{ height: 16 }} />
    <Button variant="primary" aria-disabled={!done} style={done ? undefined : { opacity: 0.5 }} onClick={done ? save : goToMissing}>{t('See my result')}</Button>
    {!done && <div className="small dim sc-missing" style={{ marginTop: 6 }}>{left === 'sex' ? t('Choose Woman or Man above to see your result.') : t('Answer every question to see your result.')}</div>}
  </>
}

/* ----------------------------------------------------------- result -- */
function resultText(e) {
  const b = band(e).code
  if (e.inst === 'who5') return b === 'low'
    ? t('Below 50: lower than usual wellbeing. It is worth talking over with a doctor or counsellor. It is not a diagnosis.')
    : t('50 or above. Higher scores mean better wellbeing. Take it again in two weeks to see how it changes.')
  if (e.inst === 'ons4') return b === 'some'
    ? t('One or more answers is in the lowest band for life satisfaction, worthwhile or happiness, or the highest for anxiety. Everyone has hard days; if it stays this way, talking to someone you trust can help.')
    : t('Your answers are in the middle or upper bands. Take it again in a month to see how it changes.')
  if (e.inst === 'lonely') return t('From 3 to 9. Higher means feeling lonely more often. There is no agreed score that means someone is lonely, so it is most useful for seeing how it changes over time.')
  if (e.inst === 'asrs') return b === 'consistent'
    ? t('{0} of your 6 answers point to ADHD signs. 4 or more is the usual sign that a doctor’s assessment could help. Only a doctor can diagnose ADHD.', shown(e))
    : t('{0} of your 6 answers point to ADHD signs, under the 4 that usually suggest an assessment. If attention problems still trouble you, a doctor can look at them with you.', shown(e))
  if (e.inst === 'bigfive') return t('Each trait runs from 4 to 20, with 12 in the middle. Neither end is better: this describes how you see yourself, and many people change over the years.')
  if (e.inst === 'cfpb') return t('From 0 to 100. Higher means more financial well-being. There is no cut-off for a good or bad score, and most people score somewhere in the middle.')
  if (e.inst === 'auditc') return b === 'none' ? t('You don’t drink alcohol.')
    : b === 'over' ? t('In the risky-drinking range ({0} or more). Your drinking may be harming your health. A doctor can help you look at it, and cutting down helps at any point.', AUDIT_CUT[e.sex])
      : t('Below the usual cut-off for risky drinking ({0} or more).', AUDIT_CUT[e.sex])
  if (e.inst === 'phq9') return {
    minimal: t('Few or no signs of low mood (0 to 4). Take it again in two weeks to see how it changes.'),
    mild: t('Mild signs of low mood (5 to 9). Keep an eye on it and take it again in two weeks. If it doesn’t ease, talk it over with a doctor or counsellor.'),
    moderate: t('Moderate signs of low mood (10 to 14). 10 or more is the usual sign of depression worth looking at. Please talk it over with a doctor or counsellor. It is not a diagnosis.'),
    modsevere: t('Fairly severe signs of low mood (15 to 19). Please see a doctor or counsellor soon. Depression can be treated, and help works. It is not a diagnosis.'),
    severe: t('Severe signs of low mood (20 to 27). Please see a doctor or counsellor soon. Depression can be treated, and help works. It is not a diagnosis.')
  }[b]
  if (e.inst === 'gad7') return {
    minimal: t('Few or no signs of anxiety (0 to 4). Take it again in two weeks to see how it changes.'),
    mild: t('Mild signs of anxiety (5 to 9). Keep an eye on it and take it again in two weeks. If it doesn’t ease, talk it over with a doctor or counsellor.'),
    moderate: t('Moderate signs of anxiety (10 to 14). 10 or more is the usual sign of anxiety worth looking at. Please talk it over with a doctor or counsellor. It is not a diagnosis.'),
    severe: t('Severe signs of anxiety (15 to 21). Please see a doctor or counsellor soon. Anxiety can be treated, and help works. It is not a diagnosis.')
  }[b]
  if (e.inst === 'epds') return {
    below: t('Below 10, under the usual cut-off. Take it again in two weeks if you like, and talk to your doctor or midwife if you are worried.'),
    possible: t('10 to 12. Possible depression. Please talk it over with your doctor, midwife or health visitor. It is not a diagnosis, and help works.'),
    likely: t('13 or more. Likely depression. Please see your doctor or midwife soon. Depression after having a baby is common and can be treated. It is not a diagnosis.')
  }[b]
  return b === 'low' ? t('Low risk (under 30). Staying active keeps it that way.')
    : b === 'moderate' ? t('Moderate risk (30 to 50). More activity and a smaller waist lower it. Ask a doctor whether a blood sugar test makes sense for you.')
      : t('High risk (60 or more). Ask a doctor for a blood sugar test (HbA1c or fasting glucose). These show your average and your morning blood sugar. Only a blood test can show diabetes.')
}

function Result({ e, onDelete, noTitle }) {
  const st = useStore(s => s.S)
  const I = INSTRUMENTS[e.inst], b = band(e), region = regionOf(st.selfcheckPrefs)
  const prev = (st.selfchecks || []).filter(x => x.inst === e.inst && x.at < e.at).sort((x, y) => x.at - y.at).at(-1)
  const harm = selfHarm(e.inst, e.a), diff = prev ? (shown(e) > shown(prev) ? '+' : '') + (shown(e) - shown(prev)) : ''
  const a1c = e.inst === 'idrs' && latestByMarker(st.labs?.reports || []).find(x => x.key === 'diabetes.hba1c')
  const isLatest = lastOf(st.selfchecks, e.inst)?.id === e.id   // advice follows the latest results, so not on an old one
  // only shown when something was logged: a "0 sessions" line after a mood check would read as a nudge
  const since = I.everyDays > 0 && prev && sinceLast(st.workouts, prev.d, e.d)
  return <>
    {!noTitle && <><h3>{titleOf(e.inst)}</h3><Official inst={e.inst} /></>}
    <div className="small muted">{fmtDate(e.d, true)}</div>
    {harm && <SafetyCard region={region} inst={e.inst} announce={!onDelete} />}
    {e.inst !== 'ons4' && e.inst !== 'bigfive' && <div style={{ fontSize: 28, fontWeight: 600, margin: '8px 0', color: b.level === 'high' ? 'var(--orange)' : undefined }}>{scoreLine(e)}</div>}
    {I.everyDays > 0 && prev && <div className="small muted" style={{ margin: e.inst === 'ons4' ? '8px 0 6px' : '0 0 6px' }}>{e.inst === 'ons4' ? t('Life satisfaction since last time: {0} (higher is better)', diff) : I.better === 'up' ? t('Change since last time: {0} (higher is better)', diff) : t('Change since last time: {0} (lower is better)', diff)}</div>}
    {since?.n > 0 && <div className="small muted" style={{ marginBottom: 6 }}>{t('Since your last check · Sessions: {0} · Active minutes: {1}', since.n, since.minutes)}</div>}
    {e.inst === 'bigfive' && (() => { const ts = traitScores(e.a); return <Section>{TRAITS.map(k => { const [n, o, d] = TRAIT_TEXT[k](); return <Row key={k} title={<>{n}<span className="small dim" style={{ display: 'block', fontWeight: 400 }}>{o}</span></>} subtitle={d} value={t('{0} of 20', ts[k])} /> })}</Section> })()}
    {e.inst === 'ons4' && <Section>{ONS_NAMES().map((n, i) => <Row key={i} title={n} subtitle={t(onsBand(i, e.a[i]))} value={String(e.a[i])}
      className={(i === 3 ? e.a[i] >= 6 : e.a[i] <= 4) ? 'sc-high' : ''} />)}</Section>}
    <div style={{ marginBottom: 10 }}>{resultText(e)}</div>
    {a1c && <div className="card small" style={{ marginBottom: 10 }}>{t('Your latest HbA1c in Blood tests: {0}% ({1}). A measured value tells you more than a risk score.', a1c.m.v, fmtDate(a1c.report.d))}</div>}
    {(b.level === 'high' || (e.inst === 'epds' && b.level === 'mid')) && I.mental && !harm && <Support region={region} />}
    {e.inst === 'lonely' && shown(e) === 9 && <LonelyCard />}
    {e.inst === 'epds' && <PostpartumLines region={region} />}
    {isLatest && !I.noTips && <Tips fresh={noTitle} inst={e.inst} />}
    <div className="small dim" style={{ margin: '10px 0' }}>{t('Source: {0}', I.cite)}</div>
    <AboutCheck inst={e.inst} />
    {onDelete && <><div style={{ height: 8 }} /><Button variant="ghost" className="danger" icon="trash" onClick={onDelete}>{t('Delete result')}</Button></>}
  </>
}

// The official name and the full citation (some licences ask for it), folded under one button
function AboutCheck({ inst }) {
  const [open, setOpen] = useState(false), I = INSTRUMENTS[inst]
  return <>
    <Button variant="plain" size="sm" icon="info" aria-expanded={open} onClick={() => setOpen(v => !v)}>{t('About this questionnaire')}</Button>
    {open && <div className="card small" style={{ margin: '6px 0 10px' }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{nameOf(inst)}</div>
      <div className="dim">{I.source}</div>
      <Button variant="plain" size="sm" icon="link" onClick={() => openUrl(I.url)}>{t('Open the source')}</Button>
    </div>}
  </>
}

function Detail({ e, close }) {
  usePrivate()
  const remove = () => { close(); confirmSheet({ title: t('Delete this result?'), message: titleOf(e.inst) + ' · ' + fmtDate(e.d, true), confirmText: t('Delete'), danger: true, onConfirm: () => {
    update(s => { s.selfchecks = s.selfchecks.filter(x => x.id !== e.id); s.selfcheckPrefs = { ...s.selfcheckPrefs, deleted: [...(s.selfcheckPrefs.deleted || []), e.id] } }); toast(t('Result deleted'))
  } }) }
  return <Result e={e} onDelete={remove} />
}

const takeSheet = inst => ui().openSheet(() => <Take inst={inst} />)
export const selfChecksSheet = () => ui().openSheet(() => <SelfChecks />)
// Just the helplines for where the user lives, for when the guide (or anything else) needs to point there
function TalkToSomeone() {
  const region = regionOf(useStore(st => st.S.selfcheckPrefs))
  return <>
    <h3>{t('Talk to someone')}</h3>
    <Support region={region} />
  </>
}
export const talkToSomeoneSheet = () => ui().openSheet(() => <TalkToSomeone />)

// Home card: how many checks are due, never which ones or their scores (Home can be screenshotted
// and seen over a shoulder; the hub and My Stats name them)
export function SelfChecksHomeCard({ S }) {
  const prefs = S.selfcheckPrefs, due = dueChecks(S.selfchecks, todayISO(), visibleChecks(prefs, undefined, ppOf(S)))
  // no aria-label: TalkBack reads the title and which checks are due
  return <button type="button" className="card tappable wind-card" onClick={selfChecksSheet}>
    <span className="lrow-i" style={{ '--tint': 'var(--indigo)' }}><Icon name="clipboard" /></span>
    <span className="wind-m">
      <span className="wind-t">{t('Self-checks')}</span>
      <span className="muted small">{due.length ? t('Due') + ' · ' + t(due.length === 1 ? '1 questionnaire' : '{0} questionnaires', due.length) : (healthShown(prefs) ? t('Wellbeing, mood, anxiety, ADHD, alcohol and diabetes risk questionnaires') : t('Wellbeing, loneliness and personality questionnaires'))}</span>
    </span>
    <Icon name="chevronRight" className="chev" />
  </button>
}

// My Stats: the latest result of each questionnaire taken; scores on screen, so the screen goes private
function StatsResults({ list, prefs, pp }) {
  usePrivate()
  const today = todayISO(), vis = visibleChecks(prefs, undefined, pp)   // a hidden check is listed but never "Due"
  return <Section>
    {INST_IDS.map(inst => lastOf(list, inst)).filter(Boolean).map(e => {
      // a self-harm answer is flagged whatever the total, as the result sheet's support card is
      const high = band(e).level === 'high' || selfHarm(e.inst, e.a)
      return <Row key={e.inst} title={titleOf(e.inst)} accessory="chevron"
        subtitle={lastLine(e, vis.includes(e.inst) && dueOn(list, e.inst, today))}
        className={high ? 'sc-high' : ''} onClick={() => ui().openSheet(close => <Detail e={e} close={close} />)} />
    })}
  </Section>
}
export function SelfChecksStatsCard({ S }) {
  const list = S.selfchecks || [], prefs = S.selfcheckPrefs
  return <>
    <button type="button" className="card lab-entry" onClick={selfChecksSheet}>
      <span className="lrow-i" style={{ '--tint': 'var(--indigo)' }}><Icon name="clipboard" /></span>
      <span><b>{t('Self-checks')}</b><br /><span className="muted small">{(healthShown(prefs) ? t('Wellbeing, mood, anxiety, ADHD, alcohol and diabetes risk questionnaires') : t('Wellbeing, loneliness and personality questionnaires'))}</span></span>
      <Icon name="chevronRight" />
    </button>
    {list.length > 0 && <StatsResults list={list} prefs={prefs} pp={ppOf(S)} />}
  </>
}

/* ------------------------------------------------- first-run setup -- */
// Asked once, on a fresh start (no data yet): where the user lives and their birth year, so Self-checks,
// helplines and age questions fit. Both can be changed later (Self-checks, nutrition profile).
function Setup({ close }) {
  const st = S(), cur = new Date().getFullYear()
  const [region, setRegion] = useState(() => regionOf(st.selfcheckPrefs))
  const [picked, setPicked] = useState(false)   // untouched: keep following the phone's time zone
  const [by, setBy] = useState(st.nutrition?.profile?.birthYear ?? null)
  const okYear = by == null || (Number.isInteger(by) && by >= 1900 && by <= cur - ADULT_AGE)
  const save = () => {
    update(s => {
      if (picked) s.selfcheckPrefs = { ...s.selfcheckPrefs, region }
      // only the birth year: a profile created here must not pick a sex or targets for them
      if (by) s.nutrition.profile = { ...(s.nutrition.profile || {}), birthYear: by }
    })
    close()
  }
  return <>
    <h3>{t('Welcome to OpenFettle')}</h3>
    <div className="muted small">{t('Two quick questions so the app fits where you live and your age. You can change them later.')}</div>
    <div className="small" id="su-where" style={{ margin: '18px 0 6px', fontWeight: 600 }}>{t('Where do you live?')}</div>
    <RegionChips value={region} onChange={v => { setRegion(v); setPicked(true) }} labelledBy="su-where" />
    <div className="small dim" style={{ marginTop: 6 }}>{t('Sets which self-checks show first, the helplines and drink sizes.')}</div>
    <div className="small" id="su-born" style={{ margin: '18px 0 6px', fontWeight: 600 }}>{t('What year were you born?')}</div>
    <NumberField nullable decimal={false} className="input" id="su-born-input" value={by} onChange={setBy} placeholder="1990" aria-labelledby="su-born" style={{ maxWidth: 140 }} />
    {!okYear && <div className="small" style={{ color: 'var(--red)', marginTop: 6 }}>{t('Enter a year between 1900 and {0}.', cur - ADULT_AGE)}</div>}
    <div className="small dim" style={{ marginTop: 6 }}>{t('Optional. Fills in age questions for you and helps with nutrition targets.')}</div>
    <div style={{ height: 18 }} />
    <Button variant="primary" aria-disabled={!okYear} style={okYear ? undefined : { opacity: 0.5 }} onClick={okYear ? save : () => document.getElementById('su-born-input')?.focus()}>{t('Continue')}</Button>
    <Button variant="ghost" className="dim" onClick={close}>{t('Skip')}</Button>
  </>
}
// marks it asked first, so closing the sheet any way (Skip, back, swipe) never brings it back
export function firstRunSetup() {
  update(s => { s.setup = { at: Date.now() } })
  ui().openSheet(close => <Setup close={close} />)
}
