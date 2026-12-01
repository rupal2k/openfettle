// Camera rep counter (beta): which exercises it can count, the joint angle it watches, and a
// small state machine that turns a stream of angles into reps and "go further" cues.
// A pose-model test on the app's exercise GIFs (2026-11-30) showed MediaPipe finds the top and
// bottom of a rep reliably but single-frame angles wander 15-25°, so this only counts reps and
// flags clearly short ones; it does not score form.

// MediaPipe pose landmark indices: [a, vertex, c] for the left and right side
const JOINTS = {
  knee: [[23, 25, 27], [24, 26, 28]],
  elbow: [[11, 13, 15], [12, 14, 16]],
}
const MIN_VIS = 0.5

// bent: the angle a full rep must reach; straight: the angle that ends a rep (and arms the next).
// A hand-picked list, not name patterns: matching names let in sideways lunges, clap push-ups and
// jump squats, which a side-on camera and these thresholds can't judge. Add an id only after
// checking the movement is a plain bend-and-straighten seen from the side.
// pose: the body position a frame must show before its angle counts, so an elbow bending while
// someone sits at a desk is not a push-up (device run 2026-11-30 counted 2 that way). Torso tilt
// is from vertical: 0 standing, 90 lying flat. Push-ups allow 40+ (incline push-ups on a bench
// sit near 45); squats lean forward at the bottom, so up to 60; feet = an ankle must be in view.
export const RULES = [
  { kind: 'squat', joint: 'knee', bent: 110, straight: 155, cue: 'Go a bit lower', pose: { maxTilt: 60, feet: true },
    ids: ['0042', '0043', '1760', '0413', '0534'] },
  { kind: 'lunge', joint: 'knee', bent: 115, straight: 150, cue: 'Bend your knees further', pose: { maxTilt: 45, feet: true },
    ids: ['0054', '0078', '0336', '0381', '2368', '1460', '3470'] },
  { kind: 'push-up', joint: 'elbow', bent: 110, straight: 150, cue: 'Lower your chest further', pose: { minTilt: 40 },
    ids: ['0662', '0259', '0279', '0283', '0493', '1311', '3211'] },
  { kind: 'curl', joint: 'elbow', bent: 80, straight: 140, cue: 'Curl all the way up', pose: { maxTilt: 55 },
    ids: ['0031', '0868', '0285', '0294', '0297', '0313', '0416', '0447'] },
]
// Languages whose camera-counter wording (the safety line above all) a native speaker has reviewed,
// the Self-checks rule (lib/move.js TIP_LANGS); add each one once checked.
export const REPCAM_LANGS = ['en']
const BY_ID = new Map(RULES.flatMap(r => r.ids.map(id => [id, r])))
export const ruleFor = ex => (ex && BY_ID.get(ex.id)) || null

const angle = (a, b, c) => {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  return d ? Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI : null
}

// The watched angle in one frame, in degrees, or null when the joint isn't clearly visible.
// Image-plane angle (pixels, so the frame's aspect ratio counts): with the phone side-on it is
// the real flexion, and in the GIF test it beat the 3D "world" points, which guess depth.
// Of the visible sides, the more bent one: the front knee in a lunge, the working arm in a curl.
export function jointAngle(lm, joint, w = 1, h = 1) {
  let best = null
  for (const ids of JOINTS[joint]) {
    const p = ids.map(i => lm && lm[i])
    if (p.some(q => !q || (q.visibility ?? 1) < MIN_VIS)) continue
    const a = angle(...p.map(q => ({ x: q.x * w, y: q.y * h })))
    if (a != null && (best == null || a < best)) best = a
  }
  return best
}

const seen = q => q && (q.visibility ?? 1) >= MIN_VIS
const mid = (lm, ids, w, h) => {
  const v = ids.map(i => lm && lm[i]).filter(seen)
  return v.length ? { x: v.reduce((s, q) => s + q.x, 0) / v.length * w, y: v.reduce((s, q) => s + q.y, 0) / v.length * h } : null
}
// Tilt of the shoulder-to-hip line from vertical, in degrees (pixels), or null if not in view.
export function torsoTilt(lm, w = 1, h = 1) {
  const s = mid(lm, [11, 12], w, h), hip = mid(lm, [23, 24], w, h)
  if (!s || !hip || (s.x === hip.x && s.y === hip.y)) return null
  return Math.atan2(Math.abs(s.x - hip.x), Math.abs(s.y - hip.y)) * 180 / Math.PI
}
// Is the body in the exercise's position (rule.pose) in this frame?
export function inPosition(lm, rule, w = 1, h = 1) {
  const tilt = torsoTilt(lm, w, h), p = rule.pose || {}
  if (tilt == null) return false
  if (p.minTilt != null && tilt < p.minTilt) return false
  if (p.maxTilt != null && tilt > p.maxTilt) return false
  return !p.feet || [27, 28].some(i => seen(lm[i]))
}

// push(angle|null) -> { reps, event: 'rep' | 'short' | null, cue }
// Counting starts only after the person has been seen standing straight once, so walking into
// frame or starting mid-rep doesn't count. A median of the last 3 angles drops one-frame spikes.
export function repCounter(rule) {
  let phase = 'wait', low = 180, reps = 0, cue = null
  const last = []
  return {
    get reps() { return reps },
    reset() { phase = 'wait'; low = 180; reps = 0; cue = null; last.length = 0 },
    // after a pause (the app was in the background): keep the count, wait for standing straight again
    rearm() { phase = 'wait'; low = 180; last.length = 0 },
    push(raw) {
      let event = null
      if (raw != null) {
        last.push(raw); if (last.length > 3) last.shift()
        const a = [...last].sort((x, y) => x - y)[last.length >> 1]
        if (phase === 'wait') { if (a >= rule.straight) phase = 'top' }
        else if (phase === 'top') { if (a < rule.straight - 20) { phase = 'move'; low = a } }
        else {
          low = Math.min(low, a)
          if (a >= rule.straight) {
            if (low <= rule.bent) { reps++; event = 'rep'; cue = null } else { event = 'short'; cue = rule.cue }
            phase = 'top'
          }
        }
      }
      return { reps, event, cue }
    },
  }
}

// The camera's run state across the app going to the background and back. Every return counts as a
// new run (n), not just a change of on: Android pauses the page in the background and delivers
// "hidden" and "shown" together on return, which React batches into no change, while the WebView
// has already ended the camera track. A new n makes the sheet start the camera again.
export const cameraRun = (prev = { on: false, n: 0 }, hidden) => hidden ? { ...prev, on: false } : { on: true, n: prev.n + 1 }
