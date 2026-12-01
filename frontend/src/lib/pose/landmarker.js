// MediaPipe Pose Landmarker for the camera rep counter. Not bundled (it would add ~13 MB to every
// APK): the first use downloads the runtime and the model from jsDelivr, already in the CSP,
// pinned to an exact version/commit and checked against the size and SHA-256 below before
// anything runs. Verified copies are cached and re-checked on every load, like the food model's
// runtime (lib/vision/runtime.js). Frames never leave the phone.
import { verifyBuffer } from '../vision/verify.js'

// MediaPipe's web runtime also posts usage logs to Google (odml.pa.googleapis.com/v1/log) about
// once a minute from every task, with no option to turn it off. The CSP blocks that in browsers,
// but on Android CapacitorHttp sends page fetches natively, past the CSP. So refuse any
// googleapis.com request here; after one failed send the logger stops itself.
// reps.test.js checks the bundle has no other network address.
export const BLOCKED = /^https:\/\/([a-z0-9-]+\.)*googleapis\.com\//i
export function blockGoogleApis(g = globalThis) {
  if (!g.fetch || g.fetch.poseGuard) return
  const real = g.fetch
  const guarded = (input, init) => BLOCKED.test(typeof input === 'string' ? input : input?.url ?? String(input))
    ? Promise.reject(new TypeError('blocked: no network from on-device features'))
    : real.call(g, input, init)
  guarded.poseGuard = true
  g.fetch = guarded
}

// @mediapipe/tasks-vision is pinned to this exact version in package.json; reps.test.js checks
// these sizes and hashes against node_modules. The model is Google's Pose Landmarker Full
// (Apache-2.0), committed under frontend/pose/ and served from that commit (see pose/README.md).
export const MP_VERSION = '1.2.3'
export const MODEL_COMMIT = '65259cbdcea33628c94cf627e7ed02537f5eddf6'
const NPM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm/`
export const POSE_FILES = [
  { path: 'vision_wasm_internal.js', bytes: 336624, sha256: '2aa5fd3fdd3d8208cd7587df0bb19fb6925c4ea16a76dd025aedc1f64d6a6309', url: NPM + 'vision_wasm_internal.js', type: 'text/javascript' },
  { path: 'vision_wasm_internal.wasm', bytes: 14665716, sha256: '225bc06c0f51a9cf31fea0e9e0b0243e9e01fb5ef332cc1a7fa6656dbdfdaabf', url: NPM + 'vision_wasm_internal.wasm', type: 'application/wasm' },
  { path: 'pose_landmarker_full.task', bytes: 9398198, sha256: '4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad', url: `https://cdn.jsdelivr.net/gh/rupal2k/openfettle@${MODEL_COMMIT}/frontend/pose/pose_landmarker_full.task`, type: 'application/octet-stream' },
]
export const POSE_BYTES = POSE_FILES.reduce((s, f) => s + f.bytes, 0)
const CACHE = 'openfit-pose-v1'
// the dev server serves the same files from disk (vite.config.js), so the flow is tried before a push
const urlOf = f => (import.meta.env?.DEV ? new URL('pose/' + f.path, document.baseURI).href : f.url)
const open = async () => { try { return typeof caches !== 'undefined' ? await caches.open(CACHE) : null } catch { return null } }

async function cached(f) {
  const c = await open(), hit = c && await c.match(f.url).catch(() => null)
  if (!hit) return null
  const buf = await hit.arrayBuffer()
  try { await verifyBuffer(buf, f); return buf } catch { await c.delete(f.url).catch(() => {}); return null }
}

export async function poseInstalled() {
  for (const f of POSE_FILES) if (!await cached(f)) return false
  return true
}

// onFile(i, n) before each file; a mismatch or a network error throws, nothing unverified is kept
export async function installPose({ signal, onFile } = {}) {
  const c = await open()
  for (const [i, f] of POSE_FILES.entries()) {
    onFile?.(i, POSE_FILES.length)
    if (await cached(f)) continue
    const res = await fetch(urlOf(f), { signal })
    if (!res.ok) throw new Error(`${res.status} ${f.path}`)
    const buf = await res.arrayBuffer()
    await verifyBuffer(buf, f)
    if (c) await c.put(f.url, new Response(buf, { headers: { 'Content-Type': f.type } }))
  }
}

let ready = null
export async function deletePose() {
  ready = null
  try { await caches.delete(CACHE) } catch { /* no cache API: nothing stored */ }
}

export function poseLandmarker() {
  ready ??= (async () => {
    blockGoogleApis()
    const [loader, wasm, model] = await Promise.all(POSE_FILES.map(async f => {
      const b = await cached(f)
      if (!b) throw new Error('pose model not installed')
      return b
    }))
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision')
    const blob = (b, type) => URL.createObjectURL(new Blob([b], { type }))
    const fileset = { wasmLoaderPath: blob(loader, 'text/javascript'), wasmBinaryPath: blob(wasm, 'application/wasm') }
    const make = delegate => PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate },
      runningMode: 'VIDEO', numPoses: 1,
    })
    // GPU is several times faster where WebGL works; some WebViews refuse it
    try { return await make('GPU') } catch { return await make('CPU') }
  })().catch(e => { ready = null; throw e })
  return ready
}
