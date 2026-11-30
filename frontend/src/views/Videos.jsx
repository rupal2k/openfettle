// Exercises → Videos: the hand-picked teaching videos from the library on Cloudflare Pages
// (lib/library.js). A tap opens the video on YouTube (the YouTube app when installed), the same
// path as the app's other outside links; nothing here loads anything from YouTube before that.
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.js'
import { loadLibrary, SECTIONS, watchUrl, thumbUrl } from '../lib/library.js'
import { fmtSec } from '../lib/history.js'
import { fmtDate } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'

const THUMB = { width: 89, height: 50, borderRadius: 9, objectFit: 'cover', flex: 'none', background: 'var(--surface-2)' }

function Thumb({ id }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <div className="thumb thumb-x" style={THUMB} aria-hidden="true"><Icon name="play" /></div>
  return <img src={thumbUrl(id)} alt="" loading="lazy" style={THUMB} onError={() => setBroken(true)} />
}

export default function Videos() {
  const [lib, setLib] = useState(undefined)   // undefined: loading · null: nothing to show
  const [sec, setSec] = useState('')
  const load = () => { setLib(undefined); loadLibrary().then(setLib, () => setLib(null)) }
  useEffect(load, [])

  if (lib === undefined) return <div className="small muted" role="status" style={{ padding: '24px 0' }}>{t('Loading videos…')}</div>
  if (!lib || !lib.videos.length) return <div className="empty">
    <div className="ico"><Icon name="play" /></div>
    <div style={{ marginBottom: 12 }}>{t('Videos need the internet the first time. Connect and try again.')}</div>
    <Button size="sm" variant="tinted" onClick={load}>{t('Try again')}</Button>
  </div>

  const present = SECTIONS.filter(([id]) => lib.videos.some(v => v.section === id))
  const shown = lib.videos.filter(v => !sec || v.section === sec)
  const chip = (id, label) => <button key={id || 'all'} type="button" className={'chip nocap' + (sec === id ? ' on' : '')}
    aria-pressed={sec === id} onClick={() => setSec(id)}>{label}</button>
  return <>
    {lib.stale && <div className="small dim" style={{ marginBottom: 8 }}>{lib.updated ? t('Offline: showing the list from {0}', fmtDate(lib.updated)) : t('Offline: showing the saved list')}</div>}
    <div className="lib-plans-row" role="group" aria-label={t('Video topics')} style={{ marginBottom: 12 }}>
      {chip('', t('All'))}
      {present.map(([id, name]) => chip(id, t(name)))}
    </div>
    {(sec ? present.filter(([id]) => id === sec) : present).map(([id, name]) => <section key={id}>
      <h4 className="sec" aria-level={2}>{t(name)}</h4>
      <div className="list">{shown.filter(v => v.section === id).map(v =>
        <button key={v.id} type="button" className="item" style={{ width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit' }}
          onClick={() => window.open(watchUrl(v.id), '_blank', 'noopener')} aria-label={`${v.title}, ${v.creator}, ${fmtSec(v.seconds)}`}>
          <Thumb id={v.id} />
          <div className="grow"><div className="tt">{v.title}</div><div className="ss">{v.creator} · {fmtSec(v.seconds)}</div></div>
          <Icon name="chevronRight" className="chev" />
        </button>)}</div>
    </section>)}
    <div className="small dim" style={{ marginTop: 14 }}>{t('Videos by independent creators on YouTube. OpenFettle isn’t affiliated with them and doesn’t check every claim.')}</div>
  </>
}
