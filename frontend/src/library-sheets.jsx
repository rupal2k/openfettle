// Library sheets: the article reader and the multiple-choice quiz (lib/library.js loads both).
// Articles are drawn from parsed blocks as text nodes only (lib/articleText.js): nothing in one
// becomes HTML. A quiz's best score stays on this phone (S.quizBest); nothing is sent anywhere.
import { useEffect, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { t } from './lib/i18n.js'
import { parseArticle } from './lib/articleText.js'
import { loadArticle, loadVideoQuiz, openLink, quizKey } from './lib/library.js'
import Icon from './components/Icon.jsx'
import { Button } from './components/ui.jsx'

const ui = () => useUI.getState()

function Parts({ parts }) {
  return parts.map((p, i) => p.t === 'b' ? <strong key={i}>{p.v}</strong> : p.t === 'i' ? <em key={i}>{p.v}</em>
    : p.t === 'a' ? <a key={i} href={p.href} rel="noopener noreferrer" style={{ color: 'var(--acc)' }}
      onClick={e => { e.preventDefault(); openLink(p.href) }}>{p.v}</a> : p.v)
}

export function ArticleBody({ text }) {
  return parseArticle(text).map((b, i) => b.t === 'h' ? <h4 key={i} style={{ fontSize: 17, fontWeight: 700, margin: '18px 0 8px' }}><Parts parts={b.parts} /></h4>
    : b.t === 'ul' || b.t === 'ol' ? (() => { const L = b.t; return <L key={i} style={{ paddingLeft: 22, margin: '0 0 12px' }}>{b.items.map((it, j) => <li key={j} style={{ marginBottom: 6 }}><Parts parts={it} /></li>)}</L> })()
    : <p key={i} style={{ margin: '0 0 12px', lineHeight: 1.55 }}><Parts parts={b.parts} /></p>)
}

const Source = ({ item }) => item.src?.name ? <span className="tag nocap" style={{ marginLeft: 6 }}>{item.src.name}</span> : null

function Article({ item, close }) {
  const [a, setA] = useState(undefined)
  const load = () => { setA(undefined); loadArticle(item.src.base, item.id).then(setA, () => setA(null)) }
  useEffect(load, [item])
  return <>
    <h3>{item.title}<Source item={item} /></h3>
    <div className="small dim" style={{ marginBottom: 12 }}>{item.author ? t('By {0}', item.author) + ' · ' : ''}{t('{0} min read', item.minutes)}{a?.stale ? ' · ' + t('Offline: showing the saved copy') : ''}</div>
    {a === undefined ? <div className="small muted" role="status">{t('Loading…')}</div>
      : !a ? <div className="empty"><div style={{ marginBottom: 12 }}>{t('This article needs the internet the first time. Connect and try again.')}</div>
        <Button size="sm" variant="tinted" onClick={load}>{t('Try again')}</Button></div>
      : <>
        <ArticleBody text={a.body} />
        {a.quiz && <Button variant="tinted" icon="checkCircle" onClick={() => { close(); ui().afterClose(() => quizSheet(item, a.quiz)) }}>{t('Take the quiz')}</Button>}
      </>}
    <div style={{ height: 10 }} />
    <Button variant="plain" onClick={close}>{t('Close')}</Button>
  </>
}
export const articleSheet = item => ui().openSheet(close => <Article item={item} close={close} />)

// A magnet video, played here with WebTorrent (lib/p2p.js). The first time, people are told that others
// sharing the video can see their connection address, and choose; the choice is kept on this phone.
function Magnet({ item, close }) {
  const ok = useStore(s => s.S.p2pOk)
  const [st, setSt] = useState({ p: 0, peers: 0 })   // { p, peers } while loading, { url } when ready, { err }
  useEffect(() => {
    if (!ok) return
    const ctl = new AbortController(); let got = null
    import('./lib/p2p.js').then(m => m.loadMagnet(item.url, { signal: ctl.signal, onProgress: (p, peers) => setSt(s => s.url || s.err ? s : { p, peers }) }))
      .then(r => { got = r; setSt({ url: r.url }) }, e => { if (!ctl.signal.aborted) setSt({ err: e.message }) })
    return () => { ctl.abort(); got?.close() }
  }, [ok, item])
  return <>
    <h3>{item.title}<Source item={item} /></h3>
    <div className="small dim" style={{ marginBottom: 12 }}>{item.creator}{item.licence ? ' · ' + item.licence : ''}</div>
    {!ok ? <>
      <p style={{ lineHeight: 1.5 }}>{t('This video is shared person to person (BitTorrent). While it loads, the people sharing it can see your internet connection\'s address, and it uses your data.')}</p>
      <Button onClick={() => useStore.getState().update(s => { s.p2pOk = true })}>{t('Play it')}</Button>
    </> : st.err ? <div className="empty" role="alert">{st.err === 'none' ? t('Nobody is sharing this video right now. Try again later.')
      : st.err === 'big' ? t('This video is too big to play in the app (500 MB at most).')
      : st.err === 'novideo' ? t('This link has no video the app can play (MP4, WebM or MOV).') : t('This video could not be loaded.')}</div>
      : st.url ? <video src={st.url} controls autoPlay playsInline style={{ width: '100%', borderRadius: 12, background: '#000' }} />
      : <div className="small muted" role="status">{st.p > 0 ? t('Loading {0}% from {1} people sharing it…', Math.round(st.p * 100), st.peers) : t('Looking for people sharing this video…')}</div>}
    <div style={{ height: 10 }} />
    <Button variant="plain" onClick={close}>{t('Close')}</Button>
  </>
}
export const magnetSheet = item => ui().openSheet(close => <Magnet item={item} close={close} />)

function Quiz({ item, questions, close }) {
  const key = quizKey(item)
  const best = useStore(s => s.S.quizBest?.[key])
  const [n, setN] = useState(0)            // the question shown
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  const done = n >= questions.length
  useEffect(() => {
    if (!done) return
    // keep the best result; a lower one never replaces it
    useStore.getState().update(s => {
      const prev = s.quizBest?.[key]
      if (!prev || score > prev.best || prev.of !== questions.length) s.quizBest = { ...s.quizBest, [key]: { best: score, of: questions.length } }
    })
  }, [done])   // eslint-disable-line react-hooks/exhaustive-deps

  if (done) return <>
    <h3>{t('Quiz')}: {item.title}</h3>
    <div style={{ fontSize: 34, fontWeight: 700, margin: '12px 0 4px' }} role="status">{t('{0} of {1}', score, questions.length)}</div>
    <div className="small dim" style={{ marginBottom: 16 }}>
      {best && best.of === questions.length && best.best > score ? t('Your best: {0} of {1}', best.best, best.of) : score === questions.length ? t('All right!') : t('Saved with your data. Never sent to the library.')}
    </div>
    <Button variant="tinted" icon="reset" onClick={() => { setN(0); setPicked(null); setScore(0) }}>{t('Try again')}</Button>
    <div style={{ height: 8 }} />
    <Button variant="plain" onClick={close}>{t('Close')}</Button>
  </>

  const q = questions[n], answered = picked !== null
  const choose = i => { if (answered) return; setPicked(i); if (i === q.answer) setScore(s => s + 1) }
  return <>
    <h3>{t('Quiz')}: {item.title}</h3>
    <div className="small dim" style={{ marginBottom: 10 }}>{t('Question {0} of {1}', n + 1, questions.length)}</div>
    <div id="quiz-q" style={{ fontWeight: 600, marginBottom: 12, lineHeight: 1.4 }}>{q.q}</div>
    <div className="list" role="group" aria-labelledby="quiz-q" style={{ gap: 8 }}>
      {q.choices.map((c, i) => {
        const right = answered && i === q.answer, wrong = answered && i === picked && i !== q.answer
        return <button key={i} type="button" className="item" disabled={answered && !right && !wrong}
          aria-pressed={picked === i} onClick={() => choose(i)}
          style={{ width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', minHeight: 48,
            border: right ? '1.5px solid var(--good, #3fb950)' : wrong ? '1.5px solid var(--bad, #f85149)' : undefined }}>
          <div className="grow">{c}</div>
          {right && <Icon name="checkCircle" aria-label={t('Right answer')} />}
          {wrong && <Icon name="xmark" aria-label={t('Your answer')} />}
        </button>
      })}
    </div>
    {answered && <div role="status" style={{ margin: '12px 0' }}>
      <b>{picked === q.answer ? t('Right!') : t('Not quite.')}</b>{q.explain ? ' ' + q.explain : ''}
    </div>}
    <div style={{ height: 10 }} />
    <Button variant="tinted" disabled={!answered} onClick={() => { setN(n + 1); setPicked(null) }}>
      {n + 1 < questions.length ? t('Next question') : t('See my score')}</Button>
    <div style={{ height: 8 }} />
    <Button variant="plain" onClick={close}>{t('Close')}</Button>
  </>
}
export const quizSheet = (item, questions) => ui().openSheet(close => <Quiz item={item} questions={questions} close={close} />)

// A video's quiz: fetched (and kept for offline) when first opened
export async function openVideoQuiz(item) {
  const q = await loadVideoQuiz(item.src.base, item.id).catch(() => null)
  if (q) quizSheet(item, q.questions)
  else ui().toast(t('The quiz needs the internet the first time. Connect and try again.'))
}
