// Library → Videos and Articles: the hand-picked items from the library site (lib/library.js),
// and from a host's own library first when this build has one. A video plays in an in-app
// browser window over the app (openVideo); an article opens in the reader. Nothing here loads
// anything from YouTube before a tap. Featured items sit on top, in the libraries' own order.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { loadAll, openVideo, thumbUrl, quizKey } from '../lib/library.js'
import { fmtSec } from '../lib/history.js'
import { fmtDate } from '../lib/format.js'
import { articleSheet, openVideoQuiz } from '../library-sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'

const THUMB = { width: 89, height: 50, borderRadius: 9, objectFit: 'cover', flex: 'none', background: 'var(--surface-2)' }
const ROW = { width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit' }

function Thumb({ item }) {
  const [broken, setBroken] = useState(false)
  if (item.kind === 'article') return <div className="thumb thumb-x" style={THUMB} aria-hidden="true"><Icon name="list" /></div>
  if (broken) return <div className="thumb thumb-x" style={THUMB} aria-hidden="true"><Icon name="play" /></div>
  return <img src={thumbUrl(item.id, item.src.base)} alt="" loading="lazy" style={THUMB} onError={() => setBroken(true)} />
}

function Row({ item, best }) {
  const video = item.kind === 'video'
  const meta = video ? `${item.creator} · ${fmtSec(item.seconds)}` : `${t('{0} min read', item.minutes)} · ${item.summary}`
  const score = best ? t('Best {0}/{1}', best.best, best.of) : null
  // minmax(0, 1fr): a grid column otherwise grows to its widest line and pushes the row off a phone screen
  return <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
    <button type="button" className="item" style={ROW} onClick={() => video ? openVideo(item.id) : articleSheet(item)}
      aria-label={[item.title, video ? item.creator : t('Article'), video ? fmtSec(item.seconds) : t('{0} min read', item.minutes), item.src.name].filter(Boolean).join(', ')}>
      <Thumb item={item} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="tt">{item.title}</div>
        <div className="ss" style={video ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
          : { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>{meta}</div>
        {(item.src.name || item.quiz) && <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {item.src.name && <span className="tag nocap">{item.src.name}</span>}
          {item.quiz && <span className="tag nocap">{score || t('Quiz')}</span>}
        </div>}
      </div>
      <Icon name="chevronRight" className="chev" />
    </button>
    {/* an article's quiz is at the end of the article; a video's has its own button */}
    {video && item.quiz && <Button size="sm" variant="tinted" icon="checkCircle" onClick={() => openVideoQuiz(item)}
      aria-label={t('Quiz on {0}', item.title)}>{t('Take the quiz')}</Button>}
  </div>
}

export default function Videos({ kind = 'video' }) {
  const [lib, setLib] = useState(undefined)   // undefined: loading · null: nothing to show
  const [sec, setSec] = useState('')
  const quizBest = useStore(s => s.S.quizBest)
  const load = () => { setLib(undefined); loadAll().then(setLib, () => setLib(null)) }
  useEffect(load, [])
  useEffect(() => setSec(''), [kind])
  const word = kind === 'video' ? { loading: t('Loading videos…'), offline: t('Videos need the internet the first time. Connect and try again.'), none: t('No videos yet.') }
    : { loading: t('Loading articles…'), offline: t('Articles need the internet the first time. Connect and try again.'), none: t('No articles yet.') }

  if (lib === undefined) return <div className="small muted" role="status" style={{ padding: '24px 0' }}>{word.loading}</div>
  const items = lib ? (kind === 'video' ? lib.videos : lib.articles) : []
  if (!items.length) return <div className="empty">
    <div className="ico"><Icon name={kind === 'video' ? 'play' : 'list'} /></div>
    <div style={{ marginBottom: 12 }}>{lib ? word.none : word.offline}</div>
    {!lib && <Button size="sm" variant="tinted" onClick={load}>{t('Try again')}</Button>}
  </div>

  const present = lib.sections.filter(([id]) => items.some(v => v.section === id))
  const shown = items.filter(v => !sec || v.section === sec)
  const featured = sec ? [] : lib.featured.filter(i => i.kind === kind)
  const row = i => <Row key={i.src.key + i.id} item={i} best={i.quiz ? quizBest?.[quizKey(i)] : null} />
  const chip = (id, label) => <button key={id || 'all'} type="button" className={'chip nocap' + (sec === id ? ' on' : '')}
    aria-pressed={sec === id} onClick={() => setSec(id)}>{label}</button>
  return <>
    {lib.stale && <div className="small dim" style={{ marginBottom: 8 }}>{lib.updated ? t('Offline: showing the list from {0}', fmtDate(lib.updated)) : t('Offline: showing the saved list')}</div>}
    {present.length > 1 && <div className="chips" role="group" aria-label={kind === 'video' ? t('Video topics') : t('Article topics')} style={{ marginBottom: 6 }}>
      {chip('', t('All'))}
      {present.map(([id, name]) => chip(id, t(name)))}
    </div>}
    {featured.length > 0 && <section>
      <h4 className="sec" aria-level={2}>{t('Featured')}</h4>
      <div className="list">{featured.map(row)}</div>
    </section>}
    {(sec ? present.filter(([id]) => id === sec) : present).map(([id, name]) => <section key={id}>
      <h4 className="sec" aria-level={2}>{t(name)}</h4>
      <div className="list">{shown.filter(v => v.section === id).map(row)}</div>
    </section>)}
    <div className="small dim" style={{ marginTop: 14 }}>{kind === 'video'
      ? t('Videos by independent creators on YouTube. OpenFettle isn’t affiliated with them and doesn’t check every claim.')
      : t('General information, not medical advice. Ask a doctor about your own health.')}</div>
  </>
}
