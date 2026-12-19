// Library → Videos and Articles: the hand-picked items from the library site (lib/library.js),
// and from a host's own library first when this build has one. A video plays in an in-app
// browser window over the app (openVideo); an article opens in the reader. Nothing here loads
// anything from YouTube before a tap. Featured items sit on top, in the libraries' own order.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { loadAll, openVideo, openLink, linkHost, thumbUrl, articleThumbUrl, quizKey } from '../lib/library.js'
import { fmtSec } from '../lib/history.js'
import { fmtDate, tileInk } from '../lib/format.js'
import { articleSheet, openVideoQuiz, magnetSheet } from '../library-sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'

// Tile text: black or white, whichever reads better on the theme colour (--on-acc falls under
// 4.5:1 on red, sky, violet and pink, fine for a button label but not for a title)
function accentInk() {
  if (typeof document === 'undefined') return undefined
  const probe = document.createElement('span'); probe.style.color = 'var(--acc)'; document.body.append(probe)
  const c = getComputedStyle(probe).color; probe.remove()
  return tileInk(c)
}

// Classic Windows Phone tiles in the person's own theme colour: a wide tile per Featured item and per
// section lead, squares after it. A tile with a picture (every video, an article that has one) is a live
// tile: like Metro, now and then a random one on screen flips to a back face with the description.
// One scheduler for the whole list toggles a class (no re-render). Still when motion is reduced or
// when "Moving tiles" is off in Settings (WCAG 2.2.2), and while a sheet is open over the list.
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
function useLiveTiles(dep, on) {
  useEffect(() => {
    if (!on || reduced()) return
    let next, alive = true
    const timers = new Set()
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn() }, ms); timers.add(id) }
    const tick = () => {
      if (!alive) return
      if (!document.hidden && !document.querySelector('#modal-root.open') && !reduced()) {
        // the band between the sticky chips and the tab bar; most of a tile must be in it
        const top = document.querySelector('.chips-glass')?.getBoundingClientRect().bottom ?? 0
        const bot = document.querySelector('#tabbar')?.getBoundingClientRect().top ?? innerHeight
        const idle = [...document.querySelectorAll('.wtile.live:not(.flipped)')].filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.bottom, bot) - Math.max(r.top, top) >= r.height * .6 })
        const flipped = document.querySelectorAll('.wtile.live.flipped').length
        if (idle.length && flipped < 2) {
          const el = idle[Math.floor(Math.random() * idle.length)]
          el.classList.add('flipped')
          later(() => el.classList.remove('flipped'), 4000 + Math.random() * 4000)
        }
      }
      next = setTimeout(tick, 1400 + Math.random() * 2600)
    }
    next = setTimeout(tick, 1500)
    return () => { alive = false; clearTimeout(next); timers.forEach(clearTimeout); document.querySelectorAll('.wtile.flipped').forEach(e => e.classList.remove('flipped')) }
  }, [dep, on])
}

function Tile({ item, best, wide }) {
  const [broken, setBroken] = useState(false)
  const video = item.kind === 'video'
  const src = video ? thumbUrl(item.id, item.src.base) : item.thumb ? articleThumbUrl(item.id, item.thumb, item.src.base) : ''
  const photo = !!src && !broken
  const quiz = item.quiz ? (best ? t('Best {0}/{1}', best.best, best.of) : t('Quiz')) : null
  const link = !video && item.url   // a link item: opens another site, not the reader
  const meta = (video ? [item.creator, item.src.name] : [item.author, link ? linkHost(item.url) : t('{0} min read', item.minutes), item.src.name]).filter(Boolean).join(' · ')
  const face = <>
    <span className="wt-top" aria-hidden="true">
      {!photo && <Icon name={video ? 'play' : link ? 'link' : 'list'} />}
      <span className="wt-sp" />
      {video && <span className="wt-pill">{fmtSec(item.seconds)}</span>}
      {quiz && <span className="wt-pill">{quiz}</span>}
    </span>
    <span className="wt-foot">
      <span className="wt-title">{item.title}</span>
      {wide && !video && !photo && item.summary && <span className="wt-sum">{item.summary}</span>}
      <span className="wt-meta">{meta}</span>
    </span>
  </>
  return <div className={'wtile-cell' + (wide || (video && item.quiz) ? ' wide' : '')}>
    <button type="button" className={'wtile' + (wide ? ' wide' : '') + (photo ? ' photo live' : '')}
      onClick={() => link ? openLink(item.url) : !video ? articleSheet(item) : item.id.startsWith('magnet-') ? magnetSheet(item) : openVideo(item.id, undefined, item.url)}
      aria-label={[item.title, video ? item.creator : link ? t('Link to {0}', linkHost(item.url)) : t('Article'), !video && item.author ? t('By {0}', item.author) : '',
        video ? fmtSec(item.seconds) : link ? t('{0} min', item.minutes) : t('{0} min read', item.minutes), item.src.name, quiz].filter(Boolean).join(', ')}>
      {photo ? <span className="wt-flip" aria-hidden="true">
        <span className="wt-face wt-front"><img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />{face}</span>
        <span className="wt-face wt-back">
          {!video && <span className="wt-back-h">{item.title}</span>}
          <span className="wt-back-t">{video ? item.title : item.summary}</span>
          <span className="wt-meta">{video ? [item.creator, fmtSec(item.seconds)].join(' · ') : meta}</span>
        </span>
      </span> : face}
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
  const moving = useStore(s => s.S.liveTiles !== false)
  useLiveTiles(kind, moving)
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
  const ink = accentInk()
  const tile = (i, n) => <Tile key={i.src.key + i.id} item={i} wide={n === -1 || n === 0} best={i.quiz ? quizBest?.[quizKey(i)] : null} />
  const chip = (id, label) => <button key={id || 'all'} type="button" className={'chip nocap' + (sec === id ? ' on' : '')}
    aria-pressed={sec === id} onClick={() => setSec(id)}>{label}</button>
  return <>
    {lib.stale && <div className="small dim" style={{ marginBottom: 8 }}>{lib.updated ? t('Offline: showing the list from {0}', fmtDate(lib.updated)) : t('Offline: showing the saved list')}</div>}
    {present.length > 1 && <div className="chips chips-glass" role="group" aria-label={kind === 'video' ? t('Video topics') : t('Article topics')} style={{ marginBottom: 6 }}>
      {chip('', t('All'))}
      {present.map(([id, name]) => chip(id, t(name)))}
    </div>}
    {featured.length > 0 && <section>
      <h4 className="sec" aria-level={2}>{t('Featured')}</h4>
      <div className="wtiles" style={{ '--tile-ink': ink }}>{featured.map(i => tile(i, -1))}</div>
    </section>}
    {(sec ? present.filter(([id]) => id === sec) : present).map(([id, name]) => <section key={id}>
      <h4 className="sec" aria-level={2}>{t(name)}</h4>
      <div className="wtiles" style={{ '--tile-ink': ink }}>{shown.filter(v => v.section === id).map((v, n) => tile(v, n))}</div>
    </section>)}
    <div className="small dim" style={{ marginTop: 14 }}>{kind === 'video'
      ? t('Videos by independent creators on YouTube. OpenFettle isn’t affiliated with them and doesn’t check every claim.')
      : t('General information, not medical advice. Ask a doctor about your own health.')}</div>
  </>
}
