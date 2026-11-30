// Camera rep counter (beta): the front camera watches one joint, counts full reps and says when
// one fell short. First use downloads the pose model (lib/pose/landmarker.js); frames go to it
// and nowhere else, nothing is recorded.
import { useEffect, useRef, useState } from 'react'
import { useUI } from './store/useUI.js'
import { useStore } from './store/useStore.js'
import { t } from './lib/i18n.js'
import { beep, vibrate } from './lib/sound.js'
import { ruleFor, jointAngle, inPosition, repCounter, cameraRun } from './lib/pose/reps.js'
import { poseLandmarker, poseInstalled, installPose, deletePose, POSE_BYTES } from './lib/pose/landmarker.js'
import { Button } from './components/ui.jsx'
import Icon from './components/Icon.jsx'

// shoulders, arms, hips, legs: enough skeleton to show what the camera sees
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]
const ASK_TIMES = 3   // "did the count match?" is asked on the first uses only
const Note = () => <div className="small dim" style={{ marginTop: 4 }}>{t('The video stays on your phone and is not recorded. Rep counting is general guidance, not medical advice: stop if anything hurts.')}</div>

// Side-on, the screen is out of sight and a propped phone's vibration is felt by nobody, so the
// counter speaks in tones of its own (its own mute, not the app's sound setting): one high beep
// per rep, two low ones for a short rep.
const repTone = on => beep(on, 1040, 0.12)
const shortTone = on => { beep(on, 440, 0.1); beep(on, 440, 0.1, 0.18) }

function Live({ ex, onUse }) {
  const rule = ruleFor(ex)
  const video = useRef(null), canvas = useRef(null)
  const [state, setState] = useState('loading')   // loading | live | error
  const [reps, setReps] = useState(0)
  const [cue, setCue] = useState('')
  const [sound, setSound] = useState(true)
  const soundRef = useRef(true)
  const counter = useRef(repCounter(rule))
  // The camera runs only while the app is on screen: hidden (home button, another app, screen
  // off) stops it here rather than relying on the WebView; back on screen starts it again and
  // keeps the count, counting from standing straight once more.
  const [run, setRun] = useState(() => cameraRun(undefined, document.hidden))
  useEffect(() => {
    const f = () => setRun(r => cameraRun(r, document.hidden))
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])

  useEffect(() => {
    if (!run.on) return
    counter.current.rearm()
    setState('loading')
    let stream, raf, stop = false, lost = 0, lostCue = false
    ;(async () => {
      try {
        const [lm, s] = await Promise.all([poseLandmarker(),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } })])
        if (stop) { s.getTracks().forEach(tr => tr.stop()); return }
        stream = s; video.current.srcObject = s; await video.current.play()
        setState('live')
        let lastTs = 0
        const tick = () => {
          if (stop) return
          const v = video.current, ts = performance.now()
          // a model error (e.g. a lost GPU context) must not leave the camera running behind a frozen sheet
          try { if (v.readyState >= 2 && ts > lastTs) {
            lastTs = ts
            const r = lm.detectForVideo(v, ts)
            const pts = r.landmarks && r.landmarks[0]
            draw(pts, v.videoWidth, v.videoHeight)
            // only frames showing the exercise's position count (see RULES.pose)
            const a = pts && inPosition(pts, rule, v.videoWidth, v.videoHeight) ? jointAngle(pts, rule.joint, v.videoWidth, v.videoHeight) : null
            lost = a == null ? lost + 1 : 0
            // QA hook: a tester sets globalThis.__repTrace = [] to record the angle seen per frame
            globalThis.__repTrace?.push(a == null ? null : Math.round(a))
            const o = counter.current.push(a)
            if (o.event === 'rep') { setReps(o.reps); repTone(soundRef.current); vibrate(30) }
            if (o.event === 'short') shortTone(soundRef.current)
            if (o.event) setCue(o.cue ? t(o.cue) : '')
            // ~1.5 s at 30 fps: someone in view but out of position, or nobody (fully) in view
            if (lost === 45) setCue(pts ? t('Get into the start position, side-on to the phone') : t('Step back so your whole body is in view'))
            if (a != null && lostCue) setCue('')
            lostCue = lost >= 45
          } } catch (e) { console.warn('rep camera:', e); stop = true; stream.getTracks().forEach(tr => tr.stop()); setState('error'); return }
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch (e) { console.warn('rep camera:', e); if (!stop) setState('error') }
    })()
    return () => { stop = true; cancelAnimationFrame(raf); stream && stream.getTracks().forEach(tr => tr.stop()) }
  }, [run.on, run.n])

  const draw = (pts, w, h) => {
    const c = canvas.current; if (!c) return
    if (c.width !== w) { c.width = w; c.height = h }
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h)
    if (!pts) return
    g.strokeStyle = getComputedStyle(c).getPropertyValue('--acc').trim() || '#3ddc97'; g.lineWidth = Math.max(3, w / 160); g.lineCap = 'round'
    for (const [a, b] of BONES) {
      const p = pts[a], q = pts[b]
      if ((p.visibility ?? 1) < 0.5 || (q.visibility ?? 1) < 0.5) continue
      g.beginPath(); g.moveTo(p.x * w, p.y * h); g.lineTo(q.x * w, q.y * h); g.stroke()
    }
  }
  const toggleSound = () => { soundRef.current = !soundRef.current; setSound(soundRef.current) }
  const reset = () => { counter.current.reset(); setReps(0); setCue('') }

  if (state === 'error') return <div className="small" style={{ marginBottom: 12 }}>{t('Camera unavailable')}</div>
  return <>
    <div style={{ position: 'relative' }}>
      {/* mirrored like a mirror, which is what people expect from the front camera */}
      {/* no object-fit crop: the skeleton canvas is drawn in video pixels and must cover the same box */}
      <video ref={video} playsInline muted style={{ width: '100%', minHeight: 180, borderRadius: 12, background: '#000', display: 'block', transform: 'scaleX(-1)' }} />
      <canvas ref={canvas} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: 'scaleX(-1)', pointerEvents: 'none' }} />
      {state === 'loading' && <div className="small" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff' }}>{t('Starting the camera…')}</div>}
      <div aria-live="polite" style={{ position: 'absolute', top: 8, left: 8, padding: '4px 12px', borderRadius: 10, background: 'rgba(0,0,0,.6)', color: '#fff', fontSize: 36, fontWeight: 700 }}>{reps}</div>
      <button type="button" className="iconbtn" onClick={toggleSound} aria-label={t('Rep sounds')} aria-pressed={sound}
        style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,.55)', color: '#fff' }}><Icon name={sound ? 'bell' : 'bellSlash'} /></button>
    </div>
    <div role="status" aria-live="polite" className="small" style={{ minHeight: 20, marginTop: 8, fontWeight: 600 }}>{cue}</div>
    <Note />
    <div className="row" style={{ gap: 8, marginTop: 12 }}>
      <Button size="sm" onClick={reset} disabled={!reps}>{t('Reset')}</Button>
      <Button size="sm" variant="primary" disabled={!reps} onClick={() => onUse(reps)}>{t(reps === 1 ? 'Use 1 rep' : 'Use {0} reps', reps)}</Button>
    </div>
  </>
}

function RepCam({ ex, onUse, close }) {
  const update = useStore(s => s.update)
  const [phase, setPhase] = useState('check')   // check | need | download | failed | camera | ask
  const [step, setStep] = useState([0, 0])
  const abort = useRef(null)
  const mb = Math.round(POSE_BYTES / 1e6)

  useEffect(() => {
    let live = true
    poseInstalled().then(ok => live && setPhase(ok ? 'camera' : 'need'))
    return () => { live = false; abort.current?.abort() }
  }, [])

  const download = () => {
    const ac = abort.current = new AbortController()
    setPhase('download')
    installPose({ signal: ac.signal, onFile: (i, n) => setStep([i + 1, n]) })
      .then(() => setPhase('camera'))
      .catch(e => { if (!ac.signal.aborted) { console.warn('pose download:', e); setPhase('failed') } })
  }
  const use = n => {
    onUse(n)
    if ((useStore.getState().S.repcam?.asked || 0) < ASK_TIMES) setPhase('ask'); else close()
  }
  const answer = matched => {
    update(s => { const r = s.repcam; r.asked++; if (matched) r.match++; else r.off++ })
    close()
  }
  const remove = async () => { await deletePose(); close() }

  return <>
    <h3>{t('Count reps with the camera')} <span className="tag acc">{t('Beta')}</span></h3>
    {phase !== 'ask' && <div className="small muted" style={{ marginBottom: 8 }}>{t('Prop the phone up and stand side-on to it, 2 to 4 m away, with your head and feet in view. Stand straight first: counting starts from there.')}</div>}
    {(phase === 'need' || phase === 'failed') && <>
      <div className="small" style={{ marginBottom: 10 }}>{t('The camera rep counter needs a one-time download of {0} MB. After that it runs on your phone, offline, and no video leaves the phone.', mb)}</div>
      {phase === 'failed' && <div className="small" role="alert" style={{ marginBottom: 10 }}>{t('Download failed. Check your connection and try again.')}</div>}
      <Button variant="primary" icon="download" onClick={download}>{t('Download ({0} MB)', mb)}</Button>
    </>}
    {phase === 'download' && <>
      <div className="small" role="status" style={{ marginBottom: 10 }}>{t('Downloading {0} of {1}…', step[0], step[1])}</div>
      <Button onClick={() => { abort.current?.abort(); setPhase('need') }}>{t('Cancel')}</Button>
    </>}
    {phase === 'camera' && <>
      <Live ex={ex} onUse={use} />
      <div style={{ marginTop: 14 }}><Button size="sm" variant="ghost" icon="trash" onClick={remove}>{t('Delete the download ({0} MB)', mb)}</Button></div>
    </>}
    {phase === 'ask' && <>
      <div style={{ margin: '6px 0 12px' }}>{t('Did the count match what you did?')}</div>
      <div className="small dim" style={{ marginBottom: 12 }}>{t('Your answer stays on this phone and goes into your backups. Nothing is sent.')}</div>
      <div className="row" style={{ gap: 8 }}>
        <Button variant="primary" onClick={() => answer(true)}>{t('Yes')}</Button>
        <Button onClick={() => answer(false)}>{t('It was off')}</Button>
      </div>
    </>}
    {(phase === 'need' || phase === 'download' || phase === 'failed') && <Note />}
  </>
}

export const repCamSheet = (ex, onUse) => useUI.getState().openSheet(close => <RepCam ex={ex} onUse={onUse} close={close} />)
