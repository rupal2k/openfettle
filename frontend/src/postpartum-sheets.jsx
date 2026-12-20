// Postpartum support (docs/specs/2026-12-06-postpartum-support.md): the Self-checks section with the
// support lines and three calming tools. The EPDS itself is in lib/selfcheck.js like the other checks.
// The tool texts are our own wording, in English until a reviewed translation exists (1.9.0 precedent),
// so they are not passed through t().
import { useState } from 'react'
import { useUI } from './store/useUI.js'
import { useStore } from './store/useStore.js'
import { t, getLang } from './lib/i18n.js'
import { Button, Section, Row } from './components/ui.jsx'

const ui = () => useUI.getState()
const PSI_TEL = '18009444773'
// US: HRSA's National Maternal Mental Health Hotline, free, 24 hours, call or text (checked on hrsa.gov, 2026-12-06)
const NMMHH_TEL = '18338526262'

export const AFFIRMATIONS = [
  'You are learning, and so is your baby. It is fine not to know everything yet.',
  'Resting when you can is not lazy. Your body is recovering.',
  'Asking for help is a strong thing to do.',
  'You don’t have to enjoy every moment to be a good parent.',
  'Small steps count. Getting through today is enough.',
  'Your feelings are real, and they can change.',
  'Feeding your baby in the way that works for you both is caring for them.',
  'It is all right to put the phone down, close your eyes and breathe.',
  'You matter too, not only the baby.',
  'A hard day does not mean you are doing it wrong.',
  'Your body did something huge. Give it time.',
  'You are not alone. Many new parents feel this way.'
]
export const GROUNDING = [
  ['5', 'Look around. Name five things you can see.'],
  ['4', 'Name four things you can touch, and notice how they feel.'],
  ['3', 'Listen. Name three things you can hear.'],
  ['2', 'Name two things you can smell, or two smells you like.'],
  ['1', 'Name one thing you can taste, or take a sip of water.'],
  ['', 'Take one slow breath in and a longer breath out. Notice how you feel now.']
]
export const SCENES = {
  beach: ['A quiet beach', [
    'Sit or lie somewhere comfortable. Let your shoulders drop and breathe out slowly.',
    'Picture yourself on a quiet beach early in the morning. The sand is cool and soft under you.',
    'Small waves roll in and slide back out. Let your breathing follow them: in as a wave comes in, out as it leaves.',
    'Feel a light breeze on your face, and the sun just starting to warm your skin.',
    'There is nothing you need to do here. Stay as long as you like.',
    'When you are ready, wiggle your fingers and toes, take a deeper breath and open your eyes.'
  ]],
  garden: ['A garden after rain', [
    'Find a comfortable position and let your breathing slow down on its own.',
    'Picture a small garden just after the rain. The air is fresh and the leaves are shining.',
    'Walk slowly along a path. Notice the colours of the flowers and the smell of wet earth.',
    'You find a bench in the shade and sit down. A few drops fall from the leaves around you.',
    'Each breath out lets a little more tension go, like water running off the leaves.',
    'When you are ready, bring your attention back to the room, stretch gently and open your eyes.'
  ]],
  mountain: ['A mountain view', [
    'Sit comfortably with your feet on the floor, and breathe out slowly a few times.',
    'Picture yourself at a calm lookout high on a mountain. The air is clear and cool.',
    'Far below you, valleys and small villages spread out. Everything looks small and quiet from here.',
    'Feel steady, like the mountain under you. Thoughts can pass like clouds, without you having to follow them.',
    'Breathe in the cool air, and breathe out slowly.',
    'When you are ready, come back to the room, notice the floor under your feet and open your eyes.'
  ]]
}

const EnglishNote = () => getLang() !== 'en' ? <div className="small dim" style={{ marginBottom: 8 }}>{t('Shown in English until the translation is reviewed.')}</div> : null
const dayIndex = (n, d = new Date()) => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5) % n

function Affirmations() {
  const [i, setI] = useState(() => dayIndex(AFFIRMATIONS.length))
  return <>
    <h3>{t('Affirmations')}</h3>
    <EnglishNote />
    <div className="card" aria-live="polite" aria-atomic="true" style={{ fontSize: 20, lineHeight: 1.4, padding: 20, margin: '8px 0 12px' }}>{AFFIRMATIONS[i]}</div>
    <Button variant="tinted" onClick={() => setI((i + 1) % AFFIRMATIONS.length)}>{t('Next')}</Button>
  </>
}

function Grounding({ close }) {
  const [i, setI] = useState(0), [n, text] = GROUNDING[i], last = i === GROUNDING.length - 1
  return <>
    <h3>{t('5-4-3-2-1 grounding')}</h3>
    <EnglishNote />
    <div className="card" aria-live="polite" aria-atomic="true" style={{ padding: 20, margin: '8px 0 12px', textAlign: 'center' }}>
      <div className="small muted">{t('Step {0} of {1}', i + 1, GROUNDING.length)}</div>
      {n && <div aria-hidden="true" style={{ fontSize: 44, fontWeight: 700, color: 'var(--teal)' }}>{n}</div>}
      <div style={{ fontSize: 18, lineHeight: 1.4 }}>{text}</div>
    </div>
    <Button variant="tinted" onClick={last ? close : () => setI(i + 1)}>{last ? t('Done') : t('Next')}</Button>
  </>
}

function Scene({ id }) {
  const [title, paras] = SCENES[id]
  return <>
    <h3>{title}</h3>
    <EnglishNote />
    {paras.map((p, i) => <p key={i} style={{ fontSize: 17, lineHeight: 1.5 }}>{p}</p>)}
  </>
}

// US and Canada: HRSA's 24-hour hotline (US) and Postpartum Support International's HelpLine, which answers
// messages in business hours (both checked on mchb.hrsa.gov and postpartum.net, 2026-12-20).
// Other regions: their usual Talk to someone lines, which the hub and the result already show.
export function PostpartumLines({ region }) {
  if (region !== 'na') return null
  const call = n => () => { window.location.href = 'tel:' + n }
  return <Section title={t('Support after having a baby')} footer={t('Neither is an emergency line. In a crisis, call or text 988.')}>
    <Row icon="phone" iconTint="var(--indigo)" title={t('National Maternal Mental Health Hotline')} subtitle={t('Tap to call · or text 1-833-852-6262 · free, 24 hours, in the US')} onClick={call(NMMHH_TEL)} />
    <Row icon="phone" iconTint="var(--indigo)" title={t('Postpartum Support International HelpLine')} subtitle={t('Tap to call 1-800-944-4773 (English or Spanish) · text in English, or in Spanish to 971-203-7773 · replies in business hours')} onClick={call(PSI_TEL)} />
  </Section>
}

// A female profile that hasn't said yes or no yet: one invitation instead of a screener nobody asked for
export function PostpartumInvite() {
  const set = v => useStore.getState().update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, postpartum: v } })
  return <section className="sect">
    <h2 className="sect-t">{t('Postpartum support')}</h2>
    <div className="card small">
      <div style={{ marginBottom: 8 }}>{t('Had a baby in the last year? Turn on a mood check and calming tools for after having a baby.')}</div>
      <div className="row" style={{ gap: 8 }}>
        <Button size="sm" variant="tinted" onClick={() => set(true)}>{t('Turn on')}</Button>
        <Button size="sm" variant="ghost" onClick={() => { set(false); ui().toast(t('You can turn it on later in Settings.')) }}>{t('Not for me')}</Button>
      </div>
    </div>
  </section>
}

export function PostpartumTools({ region }) {
  const open = C => () => ui().openSheet(close => <C close={close} />)
  return <>
    <Section title={t('Postpartum support')} footer={t('You turned this on. You can turn it off in Settings.')}>
      <Row icon="heart" iconTint="var(--pink, var(--teal))" title={t('Affirmations')} subtitle={t('A kind thought for today')} accessory="chevron" onClick={open(Affirmations)} />
      <Row icon="sparkles" iconTint="var(--teal)" title={t('5-4-3-2-1 grounding')} subtitle={t('Come back to the present with your senses · 2 min')} accessory="chevron" onClick={open(Grounding)} />
      {Object.entries(SCENES).map(([id, [title]]) => <Row key={id} icon="sun" iconTint="var(--teal)" title={title} subtitle={t('Guided visualization · read slowly, at your own pace · 3 min')} accessory="chevron" onClick={open(() => <Scene id={id} />)} />)}
    </Section>
    <PostpartumLines region={region} />
  </>
}
