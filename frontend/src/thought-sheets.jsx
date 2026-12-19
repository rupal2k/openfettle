// Thought record: a CBT exercise for looking at an upsetting thought from all sides, then rating the feeling
// again. Our own wording (no copyrighted worksheet). Records stay on the phone (lib/thoughts.js).
import { useEffect, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { t } from './lib/i18n.js'
import { fmtDate, todayISO } from './lib/format.js'
import { privacyScreen } from './lib/mobile.js'
import { TRAPS, TEXT_MAX } from './lib/thoughts.js'
import { onClearDrafts } from './lib/drafts.js'
import { confirmSheet } from './sheets.jsx'
import { Button, Section, Row, TextArea, TextField } from './components/ui.jsx'
import Icon from './components/Icon.jsx'

const update = (...a) => useStore.getState().update(...a)
const ui = () => useUI.getState()
const usePrivate = () => useEffect(() => { privacyScreen(true); return () => privacyScreen(false) }, [])

const TRAP_TEXT = {
  'all-or-nothing': () => [t('All-or-nothing'), t('Seeing things as total success or total failure.')],
  catastrophising: () => [t('Catastrophising'), t('Expecting the worst, and that it will be unbearable.')],
  'mind-reading': () => [t('Mind reading'), t('Being sure you know what others think of you.')],
  'fortune-telling': () => [t('Fortune telling'), t('Treating a guess about the future as a fact.')],
  shoulds: () => [t('Should statements'), t('Rigid rules about how you or others must be.')],
  labelling: () => [t('Labelling'), t('Calling yourself a name instead of describing what happened.')],
  overgeneralising: () => [t('Overgeneralising'), t('One bad thing becomes “always” or “never”.')],
  discounting: () => [t('Discounting the positive'), t('Deciding the good things don’t count.')],
}

function Scale({ value, onChange, id }) {
  return <>
    <div className="chips scale11" role="group" aria-labelledby={id}>
      {Array.from({ length: 11 }, (_, i) => <button key={i} type="button" className={'chip nocap' + (value === i ? ' on' : '')} aria-pressed={value === i} onClick={() => onChange(value === i ? null : i)}>{i}</button>)}
    </div>
    <div className="small dim" style={{ marginTop: 4 }}>{t('0 = not at all · 10 = the strongest')}</div>
  </>
}

const EMPTY = { situation: '', feeling: '', before: null, thought: '', traps: [], forIt: '', against: '', balanced: '', after: null }
let draft = null   // kept while the app runs, so closing the sheet by mistake loses nothing; cleared on Save
onClearDrafts(() => { draft = null })

const Q = ({ id, children, hint }) => <>
  <div className="small" id={id} style={{ margin: '18px 0 6px', fontWeight: 600 }}>{children}</div>
  {hint && <div className="small dim" style={{ marginBottom: 6 }}>{hint}</div>}
</>

function Record({ close }) {
  usePrivate()
  const [r, setR] = useState(() => draft || EMPTY)
  const [resumed, setResumed] = useState(() => !!draft)
  const restart = () => { draft = null; setR(EMPTY); setResumed(false) }
  useEffect(() => { draft = r === EMPTY ? null : r }, [r])
  const [open, setOpen] = useState(false)
  const set = k => v => setR(o => ({ ...o, [k]: v }))
  const text = (k, label, rows = 3) => <TextArea id={'tr-' + k + '-input'} rows={rows} maxLength={TEXT_MAX} aria-labelledby={'tr-' + k} value={r[k]} onChange={e => set(k)(e.target.value)} placeholder={label} />
  const toggleTrap = id => set('traps')(r.traps.includes(id) ? r.traps.filter(x => x !== id) : [...r.traps, id])
  const save = () => {
    // say what's missing instead of a dead button
    if (!r.thought.trim()) { document.getElementById('tr-thought-input')?.focus(); return }
    const at = Date.now()
    draft = null
    update(s => { s.thoughts = [...(s.thoughts || []), { ...r, id: 'tr-' + at, d: todayISO(), at }] })
    close()
    ui().toast(r.before != null && r.after != null ? t('Saved. Feeling: {0} → {1}', r.before, r.after) : t('Saved'))
  }
  return <>
    <h3>{t('Untangle a worrying thought')}</h3>
    {resumed && <div className="card small row" style={{ margin: '8px 0', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{t('What you wrote is kept until you save it.')}</span>
      <Button variant="plain" size="sm" style={{ flex: 'none', whiteSpace: 'nowrap' }} onClick={restart}>{t('Start again')}</Button>
    </div>}
    <div className="muted small">{t('When a thought upsets you, write it down and look at it from all sides. It is a common exercise in cognitive behavioural therapy (CBT). It is not a treatment.')}</div>
    <Q id="tr-situation">{t('1. What happened?')}</Q>{text('situation', t('Where you were, who with, what was going on'), 2)}
    <Q id="tr-thought">{t('2. What went through your mind?')}</Q>{text('thought', t('The thought, in your own words'))}
    <Q id="tr-feeling">{t('3. What did you feel, and how strongly?')}</Q>
    <TextField maxLength={80} aria-labelledby="tr-feeling" value={r.feeling} onChange={e => set('feeling')(e.target.value)} placeholder={t('For example: anxious, sad, angry')} />
    <div style={{ height: 8 }} /><Scale id="tr-feeling" value={r.before} onChange={set('before')} />
    <Q id="tr-traps" hint={t('Optional. Tap any you notice.')}>{t('4. Any thinking traps?')}</Q>
    <div className="chips" role="group" aria-labelledby="tr-traps" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
      {TRAPS.map(id => <button key={id} type="button" className={'chip nocap' + (r.traps.includes(id) ? ' on' : '')} aria-pressed={r.traps.includes(id)} onClick={() => toggleTrap(id)}>{TRAP_TEXT[id]()[0]}</button>)}
    </div>
    <button type="button" className="lab-more" onClick={() => setOpen(v => !v)} aria-expanded={open}>{t('What these mean')} <Icon name={open ? 'chevronUp' : 'chevronDown'} /></button>
    {open && <div className="small" style={{ marginBottom: 6 }}>{TRAPS.map(id => { const [n, d] = TRAP_TEXT[id](); return <div key={id} style={{ marginBottom: 4 }}><b>{n}</b>: {d}</div> })}</div>}
    <Q id="tr-forIt">{t('5. What supports the thought?')}</Q>{text('forIt', t('Facts, not feelings'))}
    <Q id="tr-against">{t('6. What doesn’t fit with it?')}</Q>{text('against', t('What would you tell a friend who thought this?'))}
    <Q id="tr-balanced">{t('7. A more balanced thought')}</Q>{text('balanced', t('Taking everything into account'))}
    <Q id="tr-after">{t('8. How strong is the feeling now?')}</Q><Scale id="tr-after" value={r.after} onChange={set('after')} />
    <div style={{ height: 16 }} />
    <Button variant="primary" aria-disabled={!r.thought.trim()} style={r.thought.trim() ? undefined : { opacity: 0.5 }} onClick={save}>{t('Save')}</Button>
    {!r.thought.trim() && <div className="small dim" style={{ marginTop: 6 }}>{t('Write the thought (step 2) to save.')}</div>}
    <div className="small dim" style={{ marginTop: 10 }}>{t('Saved on this phone and in your backups.')}</div>
  </>
}

function View({ r, close }) {
  usePrivate()
  const remove = () => { close(); confirmSheet({ title: t('Delete this thought record?'), message: fmtDate(r.d, true), confirmText: t('Delete'), danger: true, onConfirm: () => {
    update(s => { s.thoughts = (s.thoughts || []).filter(x => x.id !== r.id); s.thoughtsDeleted = [...(s.thoughtsDeleted || []), r.id] }); ui().toast(t('Deleted'))
  } }) }
  const line = (label, v) => v ? <div style={{ marginBottom: 10 }}><div className="small muted">{label}</div><div style={{ whiteSpace: 'pre-wrap' }}>{v}</div></div> : null
  return <>
    <h3>{t('Thought record')}</h3>
    <div className="small muted" style={{ marginBottom: 10 }}>{fmtDate(r.d, true)}</div>
    {line(t('What happened'), r.situation)}
    {line(t('The thought'), r.thought)}
    {line(t('Feeling'), [r.feeling, r.before != null && (r.after != null ? r.before + ' → ' + r.after : String(r.before))].filter(Boolean).join(' · '))}
    {line(t('Thinking traps'), r.traps.map(id => TRAP_TEXT[id]()[0]).join(', '))}
    {line(t('What supports it'), r.forIt)}
    {line(t('What doesn’t fit'), r.against)}
    {line(t('A more balanced thought'), r.balanced)}
    <Button variant="ghost" className="danger" icon="trash" onClick={remove}>{t('Delete')}</Button>
  </>
}

// In Self-checks: start one, and the ones saved
const recordRow = r => <Row key={r.id} title={r.thought.split('\n')[0].slice(0, 60)} subtitle={fmtDate(r.d) + (r.before != null && r.after != null ? ' · ' + r.before + ' → ' + r.after : '')} accessory="chevron" onClick={() => ui().openSheet(close => <View r={r} close={close} />)} />

function AllRecords() {
  usePrivate()
  const list = [...(useStore(s => s.S.thoughts) || [])].reverse()
  return <>
    <h3>{t('All thought records')}</h3>
    <Section>{list.map(recordRow)}</Section>
  </>
}

// the latest 3 only, so helplines and results further down the hub stay close
export function ThoughtTools() {
  const list = [...(useStore(s => s.S.thoughts) || [])].reverse()
  return <Section title={t('Tools')}>
    <Row icon="pencil" iconTint="var(--teal)" title={t('Untangle a worrying thought')} subtitle={t('A CBT exercise · 5 min')} accessory="chevron" onClick={() => ui().openSheet(close => <Record close={close} />)} />
    {list.slice(0, 3).map(recordRow)}
    {list.length > 3 && <Row title={t('All thought records ({0})', list.length)} accessory="chevron" onClick={() => ui().openSheet(() => <AllRecords />)} />}
  </Section>
}
