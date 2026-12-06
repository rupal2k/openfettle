// 1.13 additions to My Meals (docs/specs/2026-12-06-release-1.13-bundle.md): more nutrients, notes from
// blood results, copy a meal, day complete, the adaptive calorie suggestion and the fasting timer.
import { useEffect, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { t } from './lib/i18n.js'
import { fmtNum, fmtDate } from './lib/format.js'
import { moreTotals, guides, copySources, copyMeal, removeEntry, isDone, toggleDone, adaptiveTdee, adaptiveTarget, ADAPT, bfOf } from './lib/nutrition.js'
import { mealNotes, hideNote } from './lib/mealnotes.js'
import { PRESETS, openFast, startFast, endFast, hoursOf, metGoal, fastStreak } from './lib/fasting.js'
import { syncFastReminder } from './lib/mobile.js'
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
  carbs: (v, d) => t('Your HbA1c on {0} was {1}%. Ask your doctor what amount of carbs suits you.', d, v),
  fat: (v, d, name, unit) => t('Your {0} on {1} was {2} {3}. Fibre and saturated fat are highlighted under More nutrients.', name, d, v, unit),
  protein: (v, d) => t('Your eGFR on {0} was {1}. Check with your doctor before eating this much protein.', d, v)
}
export function useMealNotes() {
  const st = useStore(s => s.S)
  return mealNotes(st.labs?.reports, new Date().toISOString().slice(0, 10), st.nutrition.hideNotes)
}
export function MealNotes({ notes }) {
  const sys = useStore(s => s.S.labs?.units) || 'si'
  if (!notes.length) return null
  return <div style={{ marginTop: 10 }}>
    {notes.map(n => {
      const M = MARKERS[n.key], disp = n.key === 'diabetes.hba1c' || n.key === 'biochemistry.egfr' ? { v: n.v, unit: M.unit } : fromCanonical(n.key, n.v, sys)
      const v = fmtNum(Math.round((disp.v ?? n.v) * 10) / 10), unit = disp.unit || M.unit
      return <div key={n.key} className="card small" style={{ borderLeft: '3px solid var(--orange)', marginBottom: 8 }}>
        <div>{NOTE_TEXT[n.kind](v, fmtDate(n.d), t(M.name), unit)}</div>
        <div className="dim" style={{ marginTop: 4 }}>{t('Source: {0}', n.src)}</div>
        <Button size="sm" variant="ghost" className="dim" onClick={() => update(s => hideNote(s, n.key, n.d))}>{t('Hide this note')}</Button>
      </div>
    })}
  </div>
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
export function FastingCard() {
  const S = useStore(s => s.S)
  const [goal, setGoal] = useState(() => S.fasts?.at(-1)?.goalH || 16)
  const [, tick] = useState(0)
  const f = openFast(S)
  useEffect(() => { if (!f) return; const id = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(id) }, [f])
  // not offered under 18 or while breastfeeding with postpartum support on (spec C4)
  const p = S.nutrition.profile, by = p?.birthYear
  if (bfOf(p) || (by && new Date().getFullYear() - by < 18)) return null
  const done = (S.fasts || []).filter(x => x.end != null).slice(-30).reverse(), streak = fastStreak(S.fasts)
  const start = () => {
    const first = !(S.fasts || []).length
    const go = () => { update(s => { startFast(s, goal) }); syncFastReminder(useStore.getState().S, true) }
    if (!first) return go()
    ui().openSheet(close => <>
      <h3>{t('Fasting timer')}</h3>
      <div style={{ marginBottom: 12 }}>{t('Fasting isn’t right for everyone, including during pregnancy, with an eating disorder, or with diabetes medicines. Check with your doctor.')}</div>
      <Button variant="primary" onClick={() => { close(); go() }}>{t('Start fast')}</Button>
    </>)
  }
  const end = () => { update(s => { endFast(s) }); syncFastReminder(useStore.getState().S) }
  const history = () => ui().openSheet(() => <>
    <h3>{t('Fasting history')}</h3>
    <Section>{done.map(x => <Row key={x.id} title={fmtDate(new Date(x.start).toISOString().slice(0, 10), true)} subtitle={hm(hoursOf(x)) + ' · ' + t('Goal {0} h', x.goalH)} value={metGoal(x) ? '✓' : ''} />)}</Section>
  </>)
  return <section className="sect">
    <h2 className="sect-t">{t('Fasting')}</h2>
    <div className="card">
      {f ? <>
        <div style={{ fontSize: 24, fontWeight: 600 }}>{hm(hoursOf(f))}</div>
        <div className="small muted">{t('Goal {0} h · ends at {1}', f.goalH, clock(f.start + f.goalH * 36e5))}</div>
        <div className="mtile-bar" role="progressbar" aria-label={t('Fasting')} aria-valuenow={Math.round(Math.min(100, hoursOf(f) / f.goalH * 100))} aria-valuemin={0} aria-valuemax={100} style={{ margin: '8px 0' }}>
          <div style={{ width: Math.min(100, hoursOf(f) / f.goalH * 100) + '%', background: 'var(--teal)' }} />
        </div>
        <Button variant="tinted" onClick={end}>{t('End fast')}</Button>
      </> : <>
        <div className="chips" role="group" aria-label={t('Fasting goal')} style={{ flexWrap: 'wrap', overflowX: 'visible', marginBottom: 8 }}>
          {PRESETS.map(h => <button key={h} type="button" className={'chip nocap' + (goal === h ? ' on' : '')} aria-pressed={goal === h} onClick={() => setGoal(h)}>{t('{0} h', h)}</button>)}
        </div>
        <Button variant="tinted" onClick={start}>{t('Start fast')}</Button>
      </>}
      {(streak > 0 || done.length > 0) && <div className="row between small" style={{ marginTop: 8 }}>
        <span className="muted">{streak > 0 ? t('Streak: {0} days', streak) : ''}</span>
        {done.length > 0 && <Button size="sm" variant="ghost" onClick={history}>{t('History')}</Button>}
      </div>}
    </div>
  </section>
}
