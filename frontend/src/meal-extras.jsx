// 1.13 additions to My Meals (docs/specs/2026-12-06-release-1.13-bundle.md): more nutrients, notes from
// blood results, copy a meal, day complete, the adaptive calorie suggestion and the fasting timer.
import { useEffect, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { t } from './lib/i18n.js'
import { fmtNum, fmtDate, todayISO, isoOf } from './lib/format.js'
import { moreTotals, guides, copySources, copyMeal, removeEntry, isDone, toggleDone, adaptiveTdee, adaptiveTarget, ADAPT, bfOf, ageFrom, ADULT_AGE } from './lib/nutrition.js'
import { mealNotes, hideNote } from './lib/mealnotes.js'
import { PRESETS, openFast, startFast, endFast, hoursOf, metGoal, editFast, removeFast } from './lib/fasting.js'
import { syncFastReminder, privacyScreen } from './lib/mobile.js'
import { postpartumOn } from './lib/selfcheck.js'
import { MARKERS } from './lib/labs/catalog.js'
import { fromCanonical } from './lib/labs/units.js'
import { MEAL_LABEL } from './nutrition-sheets.jsx'
import { Button, Section, Row } from './components/ui.jsx'
import Icon from './components/Icon.jsx'

const update = (...a) => useStore.getState().update(...a)
const ui = () => useUI.getState()

/* ------------------------------------------------ more nutrients (B1) -- */
// hl: kinds a blood-result note highlights ('carbs' → sugar, 'fat' → fibre and saturated fat)
export function MoreNutrients({ entries, kcalGoal, hl = [] }) {
  const [open, setOpen] = useState(false)
  const m = moreTotals(entries), g = guides(kcalGoal)
  if (!m.of) return null
  const rows = [
    ['fib', t('Fibre'), 'g', g.fib && t('Guide: at least {0} g', g.fib), hl.includes('fat')],
    ['sug', t('Sugars'), 'g', null, hl.includes('carbs')],
    ['sat', t('Saturated fat'), 'g', g.sat && t('Guide: under {0} g', g.sat), hl.includes('fat')],
    ['na', t('Sodium'), 'mg', t('Guide: under {0} mg', fmtNum(g.na)), false]
  ]
  return <div style={{ marginTop: 10 }}>
    <button type="button" className="lab-more" onClick={() => setOpen(v => !v)} aria-expanded={open}>{t('More nutrients')} <Icon name={open ? 'chevronUp' : 'chevronDown'} /></button>
    {open && <div className="small" style={{ marginTop: 6 }}>
      {rows.map(([k, label, unit, guide, mark]) => <div key={k} className="row between" style={{ padding: '4px 0', borderLeft: mark ? '3px solid var(--orange)' : undefined, paddingLeft: mark ? 6 : 0 }}>
        <span>{label}{guide && <span className="dim"> · {guide}</span>}</span>
        <span>{m[k].n ? fmtNum(m[k].v) + ' ' + unit : '—'}{m[k].n && m[k].n < m.of ? <span className="dim"> · {t('from {0} of {1} foods', m[k].n, m.of)}</span> : null}</span>
      </div>)}
      <div className="dim" style={{ marginTop: 4 }}>{t('Guides: fibre IOM 2005, saturated fat WHO 2023, sodium WHO 2012. Sugars are total sugars, so there is no guide.')}</div>
    </div>}
  </div>
}

/* ------------------------------------------- notes from blood results (C1) -- */
const NOTE_TEXT = {
  carbs: (v, d, n) => (n.high ? t('Your HbA1c on {0} was {1}%, in the diabetes range. Please see your doctor about it, and ask what amount of carbs suits you.', d, v)
    : t('Your HbA1c on {0} was {1}%, in the prediabetes range. Ask your doctor what amount of carbs suits you.', d, v))
    + (n.afterBirth ? ' ' + t('HbA1c can read low in the months after giving birth; after diabetes in pregnancy, doctors usually check with a glucose test instead.') : ''),
  fat: (v, d, n, name, unit) => t('Your {0} on {1} was {2} {3}. Fibre and saturated fat are highlighted under More nutrients.', name, d, v, unit),
  protein: (v, d) => t('Your eGFR (kidney function) on {0} was {1}, below the usual range. Ask your doctor how much protein suits you.', d, v)
}
export function useMealNotes() {
  const st = useStore(s => s.S)
  return mealNotes(st.labs?.reports, todayISO(), st.nutrition.hideNotes, 365, { pp: postpartumOn(st.selfcheckPrefs) })
}
// Lab values are health data: folded away by default; MealNotes keeps the screen out of screenshots (like Labs)
function NoteList({ notes }) {
  const sys = useStore(s => s.S.labs?.units) || 'si'
  const history = key => import('./views/Labs.jsx').then(m => ui().openSheet(close => <m.MarkerSheet markerKey={key} close={close} />))
  return notes.map(n => {
    const M = MARKERS[n.key], disp = n.key === 'diabetes.hba1c' || n.key === 'biochemistry.egfr' ? { v: n.v, unit: M.unit } : fromCanonical(n.key, n.v, sys)
    const v = fmtNum(Math.round((disp.v ?? n.v) * 10) / 10), unit = disp.unit || M.unit, name = t(M.name)
    return <div key={n.key} className="card small" style={{ borderLeft: '3px solid var(--orange)', margin: '8px 0 0' }}>
      <div>{NOTE_TEXT[n.kind](v, fmtDate(n.d), n, name, unit)}</div>
      <div className="dim" style={{ marginTop: 4 }}>{t('Source: {0}', n.src)}</div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <Button size="sm" variant="ghost" onClick={() => history(n.key)} aria-label={t('See {0} results', name)}>{t('See results')}</Button>
        <Button size="sm" variant="ghost" className="dim" onClick={() => { const before = useStore.getState().S.nutrition.hideNotes?.[n.key]; update(s => hideNote(s, n.key, n.d)); ui().toast(t('Note hidden'), { undo: () => update(s => { const h = { ...s.nutrition.hideNotes }; if (before) h[n.key] = before; else delete h[n.key]; s.nutrition.hideNotes = h }) }) }} aria-label={t('Hide the {0} note', name)}>{t('Hide this note')}</Button>
      </div>
    </div>
  })
}
export function MealNotes({ notes }) {
  const [open, setOpen] = useState(false)
  // screened whenever notes exist: the count and the tile outlines also hint at the results
  const any = notes.length > 0
  useEffect(() => { if (!any) return; privacyScreen(true); return () => privacyScreen(false) }, [any])
  if (!any) return null
  return <section role="region" aria-label={t('Notes from your blood results')} style={{ marginTop: 10 }}>
    <button type="button" className="lrow tap card" style={{ borderLeft: '3px solid var(--orange)', width: '100%' }} aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <span className="lrow-i"><Icon name="info" /></span>
      <span className="lrow-m"><span className="lrow-t">{t('Notes from your blood results ({0})', notes.length)}</span></span>
      <Icon name={open ? 'chevronUp' : 'chevronDown'} />
    </button>
    {open && <NoteList notes={notes} />}
  </section>
}

/* ------------------------------------------------- copy a meal (B3) -- */
export function CopyMealRow({ iso, meal }) {
  const S = useStore(s => s.S)
  const src = copySources(S, iso, meal)
  if (!src.length) return null
  const copy = from => {
    let ids = []
    update(s => { ids = copyMeal(s, from, iso, meal) })
    ui().closeAll()
    ui().toast(t('Copied {0} items', ids.length), { undo: () => update(s => ids.forEach(id => removeEntry(s, iso, id))) })
  }
  const pick = () => ui().openSheet(() => <>
    <h3>{t('Copy {0} from…', t(MEAL_LABEL[meal]))}</h3>
    <Section>{src.map(x => <Row key={x.iso} title={fmtDate(x.iso, true)} subtitle={x.n === 1 ? t('1 item') : t('{0} items', x.n)} value={fmtNum(x.kcal) + ' kcal'} accessory="chevron" onClick={() => copy(x.iso)} />)}</Section>
  </>)
  return <button className="lrow tap" onClick={pick}>
    <span className="lrow-i"><Icon name="history" /></span>
    <span className="lrow-m"><span className="lrow-t">{t('Copy from another day')}</span></span>
  </button>
}

/* ------------------------------------------------ day complete (C2) -- */
export function DayComplete({ iso, hasEntries }) {
  const done = useStore(s => isDone(s.S, iso))
  if (!hasEntries && !done) return null
  return <div style={{ margin: '12px 0' }}>
    <Button variant={done ? 'tinted' : 'ghost'} icon={done ? 'checkCircle' : 'check'} onClick={() => update(s => toggleDone(s, iso))}>{done ? t('Day complete') : t('Mark day complete')}</Button>
    <div className="small dim" style={{ marginTop: 4 }}>{t('Tells the app this day holds everything you ate, for the calorie estimate.')}</div>
  </div>
}

/* ---------------------------------------------- adaptive target (C3) -- */
export function AdaptiveCard({ today }) {
  const S = useStore(s => s.S), p = S.nutrition.profile
  const est = adaptiveTdee(S, today)
  if (!est || est.reason === 'bf' || est.reason === 'age') return null
  // the hint waits until the person has marked a day complete, so day one isn't cluttered
  if (est.reason === 'data') return !est.done ? null : <div className="small dim" style={{ marginTop: 10 }}>{t('Mark {0} complete days and log {1} weigh-ins over two weeks or more, and the app can estimate how much you really burn. So far: {2} days, {3} weigh-ins.', ADAPT.minDone, ADAPT.minWeighins, est.done, est.weighins)}</div>
  if (est.reason === 'range') return <div className="small dim" style={{ marginTop: 10 }}>{t('Your log gives an estimate of {0} kcal a day, which looks wrong. Some days may be missing food.', fmtNum(est.kcal))}</div>
  const target = adaptiveTarget(est.kcal, p)
  return <div className="card small" style={{ marginTop: 10 }}>
    <div>{t('Your log suggests you burn about {0} kcal a day ({1} complete days, {2} weigh-ins, last 28 days).', fmtNum(est.kcal), est.done, est.weighins)}</div>
    {p.kcal !== target && <Button size="sm" variant="tinted" style={{ marginTop: 8 }} onClick={() => { update(s => { s.nutrition.profile = { ...s.nutrition.profile, kcal: target } }); ui().toast(t('Target set to {0} kcal', fmtNum(target))) }}>{t('Use as my target ({0} kcal)', fmtNum(target))}</Button>}
  </div>
}

/* ------------------------------------------------ fasting timer (C4) -- */
const hm = h => { const m = Math.max(0, Math.floor(h * 60)); return t('{0} h {1} min', Math.floor(m / 60), m % 60) }
const clock = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
// datetime-local works in local time: 'YYYY-MM-DDTHH:MM' both ways
const toLocal = ms => { const d = new Date(ms); return isoOf(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }
const fromLocal = s => (s ? new Date(s).getTime() : null)
function FastEdit({ fast, close }) {
  const [start, setStart] = useState(toLocal(fast.start)), [end, setEnd] = useState(fast.end ? toLocal(fast.end) : '')
  const [bad, setBad] = useState(false)
  const save = () => {
    let ok = false
    if (fast.end != null && !end) return setBad(true)   // an ended fast needs its end; empty would keep the old one silently
    update(s => { ok = editFast(s, fast.id, fromLocal(start), fast.end != null ? fromLocal(end) : null) })
    if (!ok) return setBad(true)
    syncFastReminder(useStore.getState().S); close()
  }
  return <>
    <h3>{t('Edit fast')}</h3>
    <label className="small muted">{t('Started')}<input className="input" type="datetime-local" aria-invalid={bad || undefined} aria-describedby={bad ? 'fast-bad' : undefined} style={{ marginTop: 4 }} value={start} max={toLocal(Date.now())} onChange={e => setStart(e.target.value)} /></label>
    {fast.end != null && <label className="small muted" style={{ display: 'block', marginTop: 8 }}>{t('Ended')}<input className="input" type="datetime-local" aria-invalid={bad || undefined} aria-describedby={bad ? 'fast-bad' : undefined} style={{ marginTop: 4 }} value={end} max={toLocal(Date.now())} onChange={e => setEnd(e.target.value)} /></label>}
     {bad && <div id="fast-bad" className="small" role="alert" style={{ color: 'var(--red)', marginTop: 6 }}>{t('The end must be after the start, and neither in the future.')}</div>}
    <Button variant="primary" style={{ marginTop: 12 }} onClick={save}>{t('Save')}</Button>
    <Button variant="ghost" style={{ marginTop: 6 }} onClick={() => { update(s => removeFast(s, fast.id)); syncFastReminder(useStore.getState().S); close() }}>{t('Delete')}</Button>
  </>
}
const FAST_CAUTION = () => t('Fasting isn’t right for everyone: not during pregnancy or breastfeeding, with an eating disorder or kidney disease, or on insulin or other diabetes medicines that can cause low blood sugar. Check with your doctor.')
export function FastingCard() {
  const S = useStore(s => s.S)
  const [goal, setGoal] = useState(() => S.fasts?.at(-1)?.goalH || 16)
  const [, tick] = useState(0)
  const f = openFast(S)
  useEffect(() => { if (!f) return; const id = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(id) }, [f])
  // Opt-in from Settings. Not offered under 18, with no birth year, or while breastfeeding (spec C4, clinical review). A fast that is
  // already running still shows, so it can be ended.
  const p = S.nutrition.profile, by = p?.birthYear
  if (!f && (!S.nutrition.fasting || bfOf(p) || p?.bf === 'yes' || !by || ageFrom(by) < ADULT_AGE)) return null
  const done = (S.fasts || []).filter(x => x.end != null).slice(-30).reverse()
  const start = () => { update(s => { startFast(s, goal) }); syncFastReminder(useStore.getState().S, true) }
  const end = () => { update(s => { endFast(s) }); syncFastReminder(useStore.getState().S) }
  const edit = x => ui().openSheet(close => <FastEdit fast={x} close={close} />)
  const history = () => ui().openSheet(() => <>
    <h3>{t('Fasting history')}</h3>
    <Section>{done.map(x => <Row key={x.id} title={fmtDate(isoOf(new Date(x.start)), true)} subtitle={hm(hoursOf(x)) + ' · ' + t('Goal {0} h', x.goalH)} value={metGoal(x) ? t('Goal met') : ''} accessory="chevron" onClick={() => edit(x)} />)}</Section>
  </>)
  return <section className="sect">
    <h2 className="sect-t">{t('Fasting')}</h2>
    <div className="card">
      {f ? <>
        <div style={{ fontSize: 24, fontWeight: 600 }}>{hm(hoursOf(f))}</div>
        <div className="small muted">{t('Goal {0} h · ends at {1}', f.goalH, clock(f.start + f.goalH * 36e5))}</div>
        <div className="mtile-bar" role="progressbar" aria-label={t('Fasting')} aria-valuenow={Math.round(Math.min(100, hoursOf(f) / f.goalH * 100))} aria-valuemin={0} aria-valuemax={100} aria-valuetext={hm(hoursOf(f)) + ' / ' + t('{0} h', f.goalH)} style={{ margin: '8px 0' }}>
          <div style={{ width: Math.min(100, hoursOf(f) / f.goalH * 100) + '%', background: 'var(--teal)' }} />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="tinted" onClick={end}>{t('End fast')}</Button>
          <Button variant="ghost" onClick={() => edit(f)}>{t('Edit')}</Button>
        </div>
      </> : <>
        <div className="chips" role="group" aria-label={t('Fasting goal')} style={{ flexWrap: 'wrap', overflowX: 'visible', marginBottom: 8 }}>
          {PRESETS.map(h => <button key={h} type="button" className={'chip nocap' + (goal === h ? ' on' : '')} style={{ minHeight: 44 }} aria-pressed={goal === h} onClick={() => setGoal(h)}>{t('{0} h', h)}</button>)}
        </div>
        <div className="small" style={{ marginBottom: 8 }}>{FAST_CAUTION()}</div>
        <Button variant="primary" onClick={start}>{t('Start fast')}</Button>
      </>}
      {f && <div className="small muted" style={{ marginTop: 8 }}>{FAST_CAUTION()}</div>}
      {done.length > 0 && <Button size="sm" variant="ghost" style={{ marginTop: 4 }} onClick={history}>{t('History')}</Button>}
    </div>
  </section>
}
