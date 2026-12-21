import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { effectiveRoutine, effectiveRoutineId, streakWeeks, lastBW, setsDoneActive } from '../lib/history.js'
import { checkinDue } from '../lib/checkin.js'
import { fmtNum, fmtDate, todayISO, isoOf, weekKey, DAYS } from '../lib/format.js'
import { t, dateLocale } from '../lib/i18n.js'
import { bwSheet, goalSheet, dayOverrideSheet, calendarSheet, startFlow, loadStarterPlan, planCatalogSheet, bwDeltaColor, windDownSheet } from '../sheets.jsx'
import LineChart from '../components/LineChart.jsx'
import Icon from '../components/Icon.jsx'
import { Button, Segmented, Section, Row } from '../components/ui.jsx'
import { hasWeights } from '../lib/units-convert.js'
import { glyphOf } from '../lib/glyphs.js'
import { selfChecksSheet } from '../selfcheck-sheets.jsx'
import { dueChecks, visibleChecks, postpartumOn, healthShown } from '../lib/selfcheck.js'
import { useUI } from '../store/useUI.js'

// One Home card for Self-checks and Blood tests: it opens a small chooser, and says when a
// self-check is due (how many, never which).
function healthSheet(nav, S) {
  const prefs = S.selfcheckPrefs, due = dueChecks(S.selfchecks, todayISO(), visibleChecks(prefs, undefined, postpartumOn(prefs))).length
  const ui = useUI.getState()
  ui.openSheet(close => <>
    <h3>{t('Health')}</h3>
    <Section>
      <Row icon="clipboard" iconTint="var(--indigo)" title={t('Self-checks')} accessory="chevron" onClick={() => { close(); selfChecksSheet() }}
        subtitle={due ? t('Due') + ' · ' + t(due === 1 ? '1 questionnaire' : '{0} questionnaires', due) : (healthShown(prefs) ? t('Wellbeing, mood, anxiety, ADHD, alcohol and diabetes risk questionnaires') : t('Wellbeing, loneliness and personality questionnaires'))} />
      <Row icon="heart" iconTint="var(--red)" title={t('Blood tests')} accessory="chevron" onClick={() => { close(); ui.afterClose(() => nav('/labs')) }}
        subtitle={(S.labs?.reports || []).length ? t('{0} reports · charts and scores', S.labs.reports.length) : t('Import a lab report, read on this device')} />
    </Section>
  </>)
}
function HealthCard({ S, nav }) {
  const due = dueChecks(S.selfchecks, todayISO(), visibleChecks(S.selfcheckPrefs, undefined, postpartumOn(S.selfcheckPrefs))).length
  // no aria-label: TalkBack reads the title and whether a check is due
  return <button type="button" className="card tappable wind-card" onClick={() => healthSheet(nav, S)}>
    <span className="lrow-i" style={{ '--tint': 'var(--red)' }}><Icon name="heart" /></span>
    <span className="wind-m">
      <span className="wind-t">{t('Health')}</span>
      <span className="muted small">{due ? t('Due') + ' · ' + t(due === 1 ? '1 check' : '{0} checks', due) : t('Self-checks and blood tests')}</span>
    </span>
    <Icon name="chevronRight" className="chev" />
  </button>
}

// Home = what to do now + a quick glance. Deep charts & history live in Stats.
export default function Home() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const [weekOffset, setWeekOffset] = useState(0)

  const today = new Date()
  const routine = effectiveRoutine(S, todayISO())
  const todayOvr = S.dayPlan[todayISO()] !== undefined
  const bw = lastBW(S)
  const prevBW = S.bodyweight.length > 1 ? S.bodyweight[S.bodyweight.length - 2] : null
  const delta = bw && prevBW ? bw.w - prevBW.w : null

  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) + weekOffset * 7)
  const doneDays = new Set(S.workouts.map(w => w.d))
  const strip = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday); d.setDate(monday.getDate() + i)
    const iso = isoOf(d)
    const eff = effectiveRoutineId(S, iso), ovr = S.dayPlan[iso] !== undefined, done = doneDays.has(iso)
    const ring = done ? ' done' : ovr && eff ? ' ovr' : eff ? ' plan' : ''
    const state = done ? t('trained') : eff ? t('planned') : ''
    strip.push(<button type="button" key={i} className={'wday' + ring + (iso === todayISO() ? ' today' : '')} onClick={() => dayOverrideSheet(iso)} aria-label={`${t(DAYS[d.getDay()])} ${d.getDate()}${state ? ', ' + state : ''}`}>
      <div className="lbl">{t(DAYS[d.getDay()])}</div><div className="num">{d.getDate()}</div></button>)
  }
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6)
  const wkLabel = weekOffset === 0 ? t('This week') : `${monday.getDate()} ${monday.toLocaleDateString(dateLocale(), { month: 'short' })} – ${sunday.getDate()} ${sunday.toLocaleDateString(dateLocale(), { month: 'short' })}`

  const wThisWeek = S.workouts.filter(w => weekKey(w.d) === weekKey(todayISO())).length
  const plannedPerWeek = Object.keys(S.week).filter(k => S.week[k]).length
  const bwPoints = S.bodyweight.slice(-30).map(b => ({ t: b.t || new Date(b.d).getTime(), y: b.w, d: b.d }))

  // A first start (no plan, no workouts) shows only where to train: the rest of Home has
  // nothing to say yet and waits until a plan is picked or a workout is logged.
  const firstStart = !S.routines.length && !S.workouts.length && !S.active

  // today's session shown right under the week strip
  const onToday = () => { if (S.active) nav('/workout'); else if (routine) startFlow(routine.id); else dayOverrideSheet(todayISO()) }

  return <div className="narrow">
    <div className="hdr home-hdr">
      <div className="row" style={{ gap: 12, minWidth: 0 }}>
        {user
          ? <span className="avatar" aria-hidden="true">{(user.name || '?').trim().charAt(0).toUpperCase()}</span>
          : <img className="avatar" src={import.meta.env.BASE_URL + 'icon-512.png'} alt="" />}
        <div style={{ minWidth: 0 }}>
          <h1>{user ? t('Hi {0}', user.name) : t('Hi there')} <span aria-hidden="true">👋</span></h1>
          <div className="sub">{today.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="iconbtn streak-btn" onClick={() => calendarSheet()} aria-label={t('{0} week streak', streakWeeks(S))}>
          <Icon name="flame" />{streakWeeks(S) > 0 && <b>{streakWeeks(S)}</b>}
        </button>
        <button className="iconbtn" onClick={() => nav('/settings')} aria-label={t('Settings')}><Icon name="gear" /></button>
      </div>
    </div>

    {!firstStart && <>
    <button type="button" className={'hero' + (S.active ? ' rec' : !routine ? ' rest' : '')} onClick={onToday}
      aria-label={S.active ? t('{0} — in progress', S.active.name) : routine ? routine.name : t('Rest day')}>
      <span className="hero-i"><Icon name={S.active ? 'timer' : routine ? glyphOf(routine.emoji) : 'moon'} /></span>
      <span className="hero-m">
        <span className="hero-l">{S.active ? t('In progress') : t('Today')}{todayOvr && routine ? ' · ' + t('moved from another day') : ''}</span>
        <span className="hero-t">{S.active ? S.active.name : routine ? routine.name : t('Rest day')}</span>
        <span className="hero-s">{S.active ? t('Pick up where you left off') : routine ? t(routine.ex.length === 1 ? '{0} exercise' : '{0} exercises', routine.ex.length) : t('Recover — or add a session')}</span>
      </span>
      <span className="hero-cta">{S.active ? t('Resume') : routine ? t('Start') : <Icon name="plus" />}</span>
    </button>


    <div className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w - 1)} aria-label={t('Previous week')}><Icon name="chevronLeft" /></button>
        <div className="small muted" style={{ fontWeight: 500 }}>{wkLabel}</div>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w + 1)} aria-label={t('Next week')}><Icon name="chevronRight" /></button>
      </div>
      <div className="week">{strip}</div>
    </div>
    </>}

    {!S.routines.length && !S.active && (
      <div className="card">
        <div className="row" style={{ gap: 10, marginBottom: 6 }}>
          <span className="lrow-i"><Icon name="sparkles" /></span>
          <div className="big" style={{ fontSize: 22 }}>{t('Welcome!')}</div>
        </div>
        <div className="muted small" style={{ marginBottom: 12 }}>{t('Where will you train? Pick one and we’ll show plans that fit. Beginner plans come first.')}</div>
        <div className="start-where">
          {[['gym', 'barbell', 'At a gym'], ['home', 'figureStrength', 'At home, no equipment'], ['homegym', 'dumbbell', 'Home gym']].map(([w, ic, label]) =>
            <Button key={w} variant={w === 'home' ? 'primary' : 'tinted'} icon={ic} onClick={() => planCatalogSheet(w)}>{t(label)}</Button>)}
        </div>
        <div className="row between" style={{ marginTop: 12, gap: 10 }}>
          <span className="small muted">{t('Weights in')}</span>
          <Segmented className="seg-inline" options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
            value={S.unit} onChange={v => useStore.getState().update(s => { if (!hasWeights(s)) s.unit = v })} />
        </div>
        <div style={{ height: 8 }} /><Button variant="ghost" onClick={() => nav('/plan')}>{t('Build my own plan')}</Button>
      </div>
    )}

    {!firstStart && <>
    <div className="card">
      <div className="row between" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>{t('Body weight')}</h2>
        <div className="row" style={{ gap: 8 }}>
          <Button size="sm" icon="target" style={S.targetW ? { color: 'var(--yellow)' } : undefined} onClick={goalSheet}>{S.targetW ? fmtNum(S.targetW) : t('Goal')}</Button>
          <Button size="sm" icon="plus" onClick={() => bwSheet()}>{t('Log')}</Button>
        </div>
      </div>
      {bw ? <>
        <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
          <div className="big">{fmtNum(bw.w)} <span className="muted" style={{ fontSize: '1rem' }}>{S.unit}</span></div>
          {/* only when it actually moved — an unchanged weight used to read as "− 0" */}
          {!!delta && (
            <span className="small row" style={{ gap: 2, fontWeight: 500, color: bwDeltaColor(delta, bw.w) }}>
              <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} style={{ fontSize: 12 }} />
              {fmtNum(Math.abs(delta))}
            </span>
          )}
          <span className="dim small" style={{ marginLeft: 'auto' }}>{fmtDate(bw.d, true)}</span>
        </div>
        {S.targetW && (
          <div className="small row" style={{ color: 'var(--yellow)', marginTop: 4, gap: 5 }}>
            <Icon name="target" style={{ fontSize: 13 }} />
            <span>{t('Goal')} {fmtNum(S.targetW)} {S.unit} · {Math.abs(S.targetW - bw.w) < 0.05 ? t('reached!') : t(S.targetW > bw.w ? '{0} to gain' : '{0} to lose', fmtNum(Math.abs(S.targetW - bw.w)) + ' ' + S.unit)}</span>
          </div>
        )}
        <div className="chart" style={{ marginTop: 8 }}><LineChart points={bwPoints} h={130} unit={S.unit} goal={S.targetW} /></div>
      </> : <div className="muted small">{t("No entries yet — log your weight to start the curve. It's also asked before every workout.")}</div>}
    </div>

    <div className="card tappable" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => calendarSheet()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); calendarSheet() } }} aria-label={t('{0} week streak', streakWeeks(S))}>
      <div className="row between">
        <div>
          <div className="row" style={{ gap: 7, fontSize: 22, fontWeight: 600, letterSpacing: '-.021em' }}>
            <Icon name="flame" style={{ color: 'var(--orange)' }} />
            {S.workouts.length ? t('{0} week streak', streakWeeks(S)) : t('Your streak starts here')}
          </div>
          {!S.workouts.length ? <div className="muted small" style={{ marginTop: 2 }}>{t('Finish one workout this week to start it. Any workout counts.')}</div> :
          <div className="muted small" style={{ marginTop: 2 }}>{wThisWeek}{plannedPerWeek ? ' / ' + plannedPerWeek : ''} {t('this week')} · {t(S.workouts.length === 1 ? '{0} workout total' : '{0} workouts total', S.workouts.length)}</div>}
        </div>
        <Icon name="calendar" className="chev" style={{ fontSize: 20 }} />
      </div>
    </div>

    {!S.active && (
      <button type="button" className="card tappable wind-card" onClick={windDownSheet} aria-label={t('Wind down')}>
        <span className="lrow-i" style={{ '--tint': 'var(--indigo)' }}><Icon name="moon" /></span>
        <span className="wind-m">
          <span className="wind-t">{t('Wind down')}</span>
          <span className="muted small">{checkinDue(S, today) ? t('End-of-day check-in') : t('Mix noise, fire, water and night sounds to help you rest')}</span>
        </span>
        <Icon name="chevronRight" className="chev" />
      </button>
    )}
    {!S.active && <HealthCard S={S} nav={nav} />}
    </>}
    {/* outside the first-start rule: someone new to the app is who most needs to ask where things are.
        Last on the page, so a first start shows it under "Where will you train?" */}
    {!S.active && (
      <button type="button" className="card tappable wind-card ask-card" onClick={() => nav('/ask')}>
        <span className="lrow-i" style={{ '--tint': 'var(--teal)' }}><Icon name="magnifier" /></span>
        <span className="wind-m">
          <span className="wind-t">{t('Ask OpenFettle')}</span>
          <span className="muted small">{t("Tell me what you're looking for")}</span>
        </span>
        <Icon name="chevronRight" className="chev" />
      </button>
    )}
  </div>
}
