import { useState, useEffect, useRef } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { nav } from '../lib/nav.js'
import { ask, guideState, setConsent, GUIDE_BASE } from '../lib/guide/client.js'
import { isCrisis } from '../lib/guide/crisis.js'
import { placeById } from '../lib/guide/places.js'
import { LAUNCHERS } from '../lib/guide/launchers.js'
import { scrollNeeded } from '../lib/keyboard.js'
import { postpartumOn, healthShown } from '../lib/selfcheck.js'
import { Button, TextField } from '../components/ui.jsx'

const ON = { postpartum: postpartumOn, health: prefs => healthShown(prefs) }

// A reply's button: open the place, or, when that feature is off for this person, go to where it is
// switched on. The check runs here on the phone; the guide is never told which features are on.
export function placeAction(place, prefs) {
  const off = !!place.requires && !ON[place.requires](prefs)
  const to = off ? place.setting : place.route || place.open   // a route, or a LAUNCHERS key
  return {
    label: t(off ? 'Turn on {0}' : 'Open {0}', t(place.name)),
    go: () => (to.startsWith('/') ? nav(to) : LAUNCHERS[to]()),
  }
}

// What the guide says for one answer from ask(): its own words, or a fixed line when it has none.
export function answerOf(r) {
  if (r.crisis) return { text: t("You don't have to go through this alone. Please talk to someone now."), places: ['talk-to-someone'] }
  const places = r.places.filter(placeById).slice(0, 3)
  return { text: r.reply ?? (places.length ? t('These might help:') : t("I couldn't find that in OpenFettle. Try other words.")), places }
}

// Plain text only: React escapes it, and nothing here may ever use dangerouslySetInnerHTML.
export const Bubble = ({ role, text }) => <div className={'ask-b ' + (role === 'user' ? 'me' : 'it')}>{text}</div>

function consentSheet(then) {
  const choose = (v, close) => { setConsent(v); close(); then() }
  useUI.getState().openSheet(close => <div style={{ textAlign: 'center', padding: '4px 0' }}>
    <h3 style={{ marginBottom: 8 }}>{t('Ask OpenFettle')}</h3>
    <div className="muted" style={{ marginBottom: 18, lineHeight: 1.5 }}>{t("What you type here is sent to Cloudflare's AI to answer you; your words are not stored.")}</div>
    <Button variant="primary" onClick={() => choose('ai', close)}>{t('Continue')}</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" onClick={() => choose('keywords', close)}>{t('Keyword answers only')}</Button>
  </div>, { kind: 'center' })
}

// The conversation lives in this component only: it is gone when the screen closes.
export default function Ask() {
  const prefs = useStore(s => s.S.selfcheckPrefs)
  const [msgs, setMsgs] = useState([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const form = useRef(null)
  // keep the text box (the newest message is right above it) clear of the keyboard or the tab bar. Only as far
  // as needed: going to the page bottom threw a short chat off the top of the screen on iOS.
  useEffect(() => {
    if (!msgs.length) return
    const bar = document.getElementById('tabbar')?.getBoundingClientRect()
    const by = scrollNeeded(form.current.getBoundingClientRect().bottom, window.visualViewport?.height ?? innerHeight, bar?.height ? bar.top : null)
    // scrollTo, not scrollBy: iOS scrolls a moment later, so a quick reply's scroll was added to the question's
    if (by) window.scrollTo(0, window.scrollY + by)
  }, [msgs.length, busy])
  // keep typing after Send: a tap on Send (or on Continue in the notice) would leave focus on a disabled button.
  // An effect, not in send(): the page is inert until the notice's sheet has gone.
  useEffect(() => { if (busy) box.current?.focus() }, [busy])

  const send = async text => {
    text = text.trim()
    if (!text || busy) return
    // nothing leaves the phone before the one-time choice; dismissing the notice sends nothing.
    // Crisis text never waits for it: ask() answers that on the phone, with the helpline, whatever the choice.
    if (GUIDE_BASE && guideState().consent === null && !isCrisis(text)) return consentSheet(() => send(text))
    const next = [...msgs, { role: 'user', text }]
    setMsgs(next); setQ(''); setBusy(true)
    const a = answerOf(await ask(next.map(m => ({ role: m.role, text: m.text }))))
    setMsgs(m => [...m, { role: 'assistant', ...a }])
    setBusy(false)
  }

  return <div className="narrow">
    <div className="hdr"><div><h1>{t('Ask OpenFettle')}</h1><div className="sub">{t("Tell me what you're looking for")}</div></div></div>
    {/* a log that does not read out the person's own words; the status line below says the guide's replies */}
    <div className="ask-list" role="log" aria-live="off">
      {msgs.map((m, i) => <div key={i} className={'ask-turn ' + (m.role === 'user' ? 'me' : 'it')}>
        <Bubble role={m.role} text={m.text} />
        {!!m.places?.length && <div className="ask-go">
          {m.places.map(id => { const a = placeAction(placeById(id), prefs); return <Button key={id} size="sm" variant="tinted" onClick={a.go}>{a.label}</Button> })}
        </div>}
      </div>)}
      {busy && <div className="ask-turn it" aria-hidden="true"><div className="ask-b it ask-wait"><span /><span /><span /></div></div>}
    </div>
    {/* a new node per reply (key), so a reply is said again even when it repeats the last one word for word */}
    <div className="sr-only" role="status">{busy ? t('Loading…') : msgs.at(-1)?.role === 'assistant' && <span key={msgs.length}>{msgs.at(-1).text}</span>}</div>
    <form ref={form} className="ask-in" onSubmit={e => { e.preventDefault(); send(q) }}>
      <TextField ref={box} value={q} onChange={e => setQ(e.target.value)} maxLength={500} enterKeyHint="send"
        placeholder={t("Tell me what you're looking for")} aria-label={t("Tell me what you're looking for")} />
      <Button type="submit" variant="primary" icon="arrowUp" aria-label={t('Send')} disabled={busy || !q.trim()} />
    </form>
  </div>
}
