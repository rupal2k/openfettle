import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { EXDB, BODYPARTS, allExercises, equipmentOf, matchesQuery } from '../lib/exercises.js'
import { bestWeightFor } from '../lib/history.js'
import { fmtNum } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { Thumb } from '../components/Media.jsx'
import { exerciseDetailSheet, addToRoutineSheet, customExSheet, planCatalogSheet } from '../sheets.jsx'
import { PLAN_WHERE, PLAN_TEMPLATES } from '../lib/starter.js'
import { targetName } from '../lib/muscles.js'
import Icon from '../components/Icon.jsx'
import { Button, SelectChip, Segmented } from '../components/ui.jsx'
import Videos from './Videos.jsx'

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
const PLAN_ICON = { gym: 'barbell', home: 'figureStrength', homegym: 'dumbbell', intervals: 'timer' }

export default function Library() {
  const S = useStore(s => s.S)
  const [q, setQ] = useState('')
  const [bp, setBp] = useState('')
  const [eq, setEq] = useState('')
  const [shown, setShown] = useState(40)
  // Workouts | Exercises | Videos | Articles, remembered for the session (Back from a video lands
  // on the same view). Ready-made workouts come first: an easier start than 1,300 exercises.
  const [tab, setTabState] = useState(() => { try { const v = sessionStorage.getItem('lib-tab'); return ['ex', 'videos', 'articles'].includes(v) ? v : 'plans' } catch { return 'plans' } })
  const setTab = v => { setTabState(v); try { sessionStorage.setItem('lib-tab', v) } catch { /* private mode */ } }
  const ql = q.toLowerCase().trim()
  const base = allExercises(S).filter(e => (!bp || e.bp === bp) && matchesQuery(e, ql))
  const eqOpts = equipmentOf(base)
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = eqOpts.includes(eq) ? eq : ''
  const f = eqOn ? base.filter(e => e.eq === eqOn) : base

  return <>
    {/* the tab is the Library: exercises and videos; the subtitle follows the switch */}
    <div className="hdr"><div><h1>{t('Library')}</h1><div className="sub">{tab === 'plans' ? t('Ready-made workouts') : tab === 'videos' ? t('Hand-picked videos from independent creators') : tab === 'articles' ? t('Short reads, readable offline once opened') : t('{0} exercises with animations', EXDB.length)}</div></div></div>
    <Segmented className="seg-range" value={tab} onChange={setTab}
      options={[{ value: 'plans', label: t('Plans') }, { value: 'ex', label: t('Exercises') }, { value: 'videos', label: t('Videos') }, { value: 'articles', label: t('Articles') }]} />
    <div style={{ height: 10 }} />
    {tab === 'plans' ? <>
      <div className="list">
        {PLAN_WHERE.map(([w, label]) => <button key={w} type="button" className="item" onClick={() => planCatalogSheet(w)}>
          <span className="lrow-i"><Icon name={PLAN_ICON[w]} /></span>
          <div className="grow"><div className="tt">{t(label)}</div><div className="ss">{PLAN_TEMPLATES.filter(p => p.where === w).map(p => t(p.name)).join(' · ')}</div></div>
          <Icon name="chevronRight" className="chev" />
        </button>)}
      </div>
      <div style={{ height: 10 }} />
      <Button icon="list" onClick={() => setTab('ex')}>{t('Browse all {0} exercises', EXDB.length)}</Button>
    </> : tab !== 'ex' ? <Videos kind={tab === 'articles' ? 'article' : 'video'} /> : <>
    <div className="search" style={{ marginBottom: 10 }}><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
      <input className="input" placeholder={t('Search…')} aria-label={t('Search exercises')} value={q} onChange={e => { setQ(e.target.value); setShown(40) }} /></div>
    {/* dropdowns instead of chip rows: two scrolling rows got cut off at the screen edge */}
    <div className="filters">
      <SelectChip label={t('Body part')} value={bp} none=""
        options={[{ value: '', label: t('All') }, ...BODYPARTS.map(b => ({ value: b, label: cap(t(b)) }))]}
        onChange={v => { setBp(v); setEq(''); setShown(40) }} />
      {eqOpts.length > 1 && <SelectChip label={t('Equipment')} value={eqOn} none=""
        options={[{ value: '', label: t('Any') }, ...eqOpts.map(x => ({ value: x, label: cap(t(x)) }))]}
        onChange={v => { setEq(v); setShown(40) }} />}
    </div>
    <div className="list">
      <div className="item" onClick={() => customExSheet(null, ex => exerciseDetailSheet(ex), q.trim())}>
        <div className="thumb thumb-x"><Icon name="sparkles" /></div>
        <div className="grow"><div className="tt">{t('Create your own exercise')}</div><div className="ss">{t('name + body part, no animation')}</div></div><Icon name="plus" className="chev" />
      </div>
      {f.slice(0, shown).map(e => {
        const best = bestWeightFor(S, e.id)
        return <div key={e.id} className="item" onClick={() => exerciseDetailSheet(e)}>
          <Thumb ex={e} />
          <div className="grow"><div className="tt capitalize">{e.n}</div><div className="ss capitalize">{[targetName(e.tg) || e.bp, e.eq].filter(Boolean).map(x => t(x)).join(' · ')}</div></div>
          {best > 0 && <span className="tag acc">{fmtNum(best)}</span>}
          <Button size="sm" variant="tinted" icon="plus" onClick={ev => { ev.stopPropagation(); addToRoutineSheet(e) }}>{t('Plan')}</Button>
        </div>
      })}
      {f.length === 0 && <div className="empty"><div className="ico"><Icon name="magnifier" /></div>{t('No match')}</div>}
    </div>
    {f.length > shown && <><div style={{ height: 10 }} /><Button onClick={() => setShown(s => s + 40)}>{t('Show more')}</Button></>}
    </>}
  </>
}
