import { describe, it, expect } from 'vitest'
import { RULES, ruleFor, jointAngle, repCounter, cameraRun } from './reps.js'

const run = (rule, seq) => { const c = repCounter(rule); return seq.map(a => c.push(a)) }
const squat = ruleFor({ id: '0043' })

describe('ruleFor', () => {
  it('counts only the hand-picked exercises', () => {
    expect(ruleFor({ id: '0043', n: 'barbell full squat' }).kind).toBe('squat')
    expect(ruleFor({ id: '1460' }).cue).toBe('Bend your knees further')
    expect(ruleFor({ id: '0662' }).joint).toBe('elbow')
    expect(ruleFor({ id: '0294' }).kind).toBe('curl')
    // not listed: jump squat, jefferson squat, lying leg curl, a press
    for (const id of ['0514', '0287', '0051', '0586']) expect(ruleFor({ id })).toBe(null)
    expect(ruleFor(null)).toBe(null)
  })
  it('every listed id exists in the exercise data, once', async () => {
    const { EXIDX } = await import('../exercises.js')
    const ids = RULES.flatMap(r => r.ids)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(EXIDX[id], id).toBeTruthy()
  })
})

describe('repCounter', () => {
  it('counts full reps, flags a short one with its cue', () => {
    const out = run(squat, [170, 170, 170, 130, 100, 90, 100, 160, 160, 160, 130, 125, 130, 160, 160, 160, 120, 95, 95, 140, 165, 165])
    expect(out.at(-1).reps).toBe(2)
    const short = out.find(o => o.event === 'short')
    expect(short.cue).toBe('Go a bit lower')
    expect(out.at(-1).cue).toBe(null)   // the next full rep clears it
  })
  it('does not count until the person has stood straight once', () => {
    expect(run(squat, [95, 95, 95, 165, 165, 165]).at(-1).reps).toBe(0)
  })
  it('ignores missing frames and a one-frame spike', () => {
    const out = run(squat, [170, 170, 170, null, 168, 60, 168, 168, null, 168])
    expect(out.at(-1).reps).toBe(0)
  })
  it('rearm keeps the count but waits for standing straight again', () => {
    const c = repCounter(squat)
    for (const a of [170, 170, 170, 100, 90, 90, 170, 170, 170, 120, 100]) c.push(a)   // 1 rep, then mid-rep
    c.rearm()
    for (const a of [90, 90, 165, 165, 165]) c.push(a)   // back from a pause still bent: not a rep
    expect(c.reps).toBe(1)
  })
  it('reset starts over', () => {
    const c = repCounter(squat)
    for (const a of [170, 170, 170, 100, 90, 90, 170, 170, 170]) c.push(a)
    expect(c.reps).toBe(1)
    c.reset(); expect(c.reps).toBe(0)
  })
})

describe('jointAngle', () => {
  const pt = (x, y, visibility = 1) => ({ x, y, visibility })
  const body = (knee, vis = 1) => { const lm = []; lm[23] = pt(0, 0); lm[25] = pt(0, 1); lm[27] = knee; lm[24] = pt(5, 0, vis); lm[26] = pt(5, 1, vis); lm[28] = pt(5, 2, vis); return lm }
  it('measures the more bent visible side in pixels', () => {
    expect(jointAngle(body(pt(1, 1)), 'knee')).toBeCloseTo(90)        // left bent 90, right straight
    expect(jointAngle(body(pt(0, 2), 0.2), 'knee')).toBeCloseTo(180)  // right hidden: left only
  })
  it('uses the frame aspect ratio', () => {
    // ankle at (1,2): 135° on a square frame; a frame twice as tall stretches y and opens the angle
    expect(jointAngle(body(pt(1, 2)), 'knee', 1, 1)).toBeCloseTo(135)
    expect(jointAngle(body(pt(1, 2)), 'knee', 1, 2)).toBeCloseTo(180 - Math.atan(0.5) * 180 / Math.PI)
  })
  it('returns null when no side is visible', () => {
    const lm = body(pt(1, 1, 0.1), 0.1)
    expect(jointAngle(lm, 'knee')).toBe(null)
  })
})

describe('MediaPipe network guard', async () => {
  const { BLOCKED, blockGoogleApis } = await import('./landmarker.js')
  it('refuses googleapis.com and passes everything else through', async () => {
    const seen = [], g = { fetch: async u => { seen.push(u); return 'ok' } }
    blockGoogleApis(g); blockGoogleApis(g)   // installing twice must not double-wrap
    await expect(g.fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST' })).rejects.toThrow('blocked')
    await expect(g.fetch(new Request('https://x.googleapis.com/a'))).rejects.toThrow('blocked')
    expect(await g.fetch('pose/pose_landmarker_full.task')).toBe('ok')
    expect(seen).toEqual(['pose/pose_landmarker_full.task'])
  })
  // an upgrade that adds a new endpoint must fail here, not leak on Android
  it('the bundled MediaPipe sends only to addresses the guard blocks', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync(new URL('../../../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs', import.meta.url), 'utf8')
    const urls = [...src.matchAll(/url:\s*"(https?:\/\/[^"]+)"/g)].map(m => m[1])
    expect(urls.length).toBeGreaterThan(0)
    for (const u of urls) expect(u).toMatch(BLOCKED)
    expect(src).not.toMatch(/sendBeacon|XMLHttpRequest/)
  })
})

describe('pinned pose downloads', async () => {
  const { POSE_FILES, MP_VERSION, MODEL_COMMIT } = await import('./landmarker.js')
  const fs = await import('node:fs'), { createHash } = await import('node:crypto')
  const local = { 'vision_wasm_internal.js': 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'vision_wasm_internal.wasm': 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', 'pose_landmarker_full.task': 'pose/pose_landmarker_full.task' }
  it('size and SHA-256 match the files they describe', () => {
    for (const f of POSE_FILES) {
      const b = fs.readFileSync(new URL('../../../' + local[f.path], import.meta.url))
      expect([f.path, b.length, createHash('sha256').update(b).digest('hex')]).toEqual([f.path, f.bytes, f.sha256])
    }
  })
  it('the runtime version is the installed one and the model is pinned to a commit', () => {
    const pkg = JSON.parse(fs.readFileSync(new URL('../../../node_modules/@mediapipe/tasks-vision/package.json', import.meta.url), 'utf8'))
    expect(pkg.version).toBe(MP_VERSION)
    expect(MODEL_COMMIT).toMatch(/^[0-9a-f]{40}$/)
    for (const f of POSE_FILES) expect(f.url).toMatch(/^https:\/\/cdn\.jsdelivr\.net\//)   // the only download host the CSP allows for this
  })
})

describe('inPosition', async () => {
  const { inPosition, torsoTilt } = await import('./reps.js')
  const pt = (x, y, visibility = 1) => ({ x, y, visibility })
  // shoulders at (sx, sy), hips at (hx, hy), ankles visible or not
  const body = (sx, sy, hx, hy, ankles = 1) => { const lm = []; lm[11] = lm[12] = pt(sx, sy); lm[23] = lm[24] = pt(hx, hy); lm[27] = lm[28] = pt(hx, hy + 0.4, ankles); return lm }
  const upright = body(0.5, 0.2, 0.5, 0.5), flat = body(0.2, 0.6, 0.6, 0.62), leaning = body(0.45, 0.3, 0.6, 0.55)
  const rule = id => ruleFor({ id })
  it('measures the torso tilt from vertical', () => {
    expect(torsoTilt(upright)).toBeCloseTo(0)
    expect(torsoTilt(flat)).toBeGreaterThan(80)
  })
  it('push-ups count only with the body near horizontal: arms moving at a desk do not', () => {
    expect(inPosition(flat, rule('0662'))).toBe(true)
    expect(inPosition(upright, rule('0662'))).toBe(false)
    expect(inPosition(body(0.3, 0.35, 0.6, 0.6), rule('0493'))).toBe(true)   // incline push-up, ~50°
  })
  it('squats and lunges need an ankle in view and the torso up', () => {
    expect(inPosition(upright, rule('0043'))).toBe(true)
    expect(inPosition(leaning, rule('0043'))).toBe(true)                     // forward lean at the bottom
    expect(inPosition(body(0.5, 0.2, 0.5, 0.5, 0.1), rule('0043'))).toBe(false)   // feet out of frame
    expect(inPosition(flat, rule('1460'))).toBe(false)
  })
  it('curls need an upright torso, and nothing counts without shoulders and hips', () => {
    expect(inPosition(upright, rule('0294'))).toBe(true)
    expect(inPosition(flat, rule('0294'))).toBe(false)
    expect(inPosition([], rule('0294'))).toBe(false)
  })
})

describe('cameraRun (when the camera must start again)', () => {
  it('a hide and a show delivered together still restart the camera', () => {
    // Android pauses the page in the background and delivers both events on return, while the
    // WebView has already ended the camera track: React batches them, so the state must differ
    const start = cameraRun(undefined, false)
    const back = cameraRun(cameraRun(start, true), false)
    expect(back.on).toBe(true)
    expect(back).not.toEqual(start)
  })
  it('hidden turns the camera off', () => {
    expect(cameraRun(cameraRun(undefined, false), true).on).toBe(false)
  })
  it('opening while hidden starts off', () => {
    expect(cameraRun(undefined, true).on).toBe(false)
  })
})
