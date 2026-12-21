import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const backend = process.env.API_TARGET || 'http://127.0.0.1:3000'
const media = process.env.MEDIA_TARGET || 'http://127.0.0.1:8888'

// transformers.js loads ONNX Runtime's 27 MB wasm from jsDelivr (pinned to the bundled
// onnxruntime-web version) and caches it on first use; onnxruntime-web's own fallback
// `new URL('…wasm', import.meta.url)` makes Vite emit a copy nothing loads. Drop it so the
// APK and the PWA don't carry 27 MB of dead weight.
// The exact runtime files the food model may run (lib/vision/runtime.js verifies downloads
// against these before anything executes). The asyncify build is the one transformers.js picks.
const ortPath = f => fileURLToPath(new URL('./node_modules/onnxruntime-web/' + f, import.meta.url))
const ortSpec = f => { const b = readFileSync(ortPath('dist/' + f)); return { path: f, bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') } }
const ORT_RUNTIME = {
  version: JSON.parse(readFileSync(ortPath('package.json'), 'utf8')).version,
  files: { mjs: ortSpec('ort-wasm-simd-threaded.asyncify.mjs'), wasm: ortSpec('ort-wasm-simd-threaded.asyncify.wasm') },
}

const dropUnusedOrtWasm = {
  name: 'drop-unused-ort-wasm',
  apply: 'build',
  generateBundle(_, bundle) { for (const k of Object.keys(bundle)) if (/ort-wasm[^/]*\.wasm$/.test(k)) delete bundle[k] },
}

// Files that ship inside the app as plain assets under <dir>/, so the features using them never
// fetch anything: dev serves them from disk, the build emits them.
// OCR for photographed and scanned lab reports (lib/labs/ocr.js): Tesseract worker, SIMD core, English model.
// Pose for the camera rep counter: dev only. Built apps download these on first use from jsDelivr,
// hash-checked (lib/pose/landmarker.js); the dev server serves the same files to try that flow.
const bundled = (dir, files, { emit = true } = {}) => {
  const src = f => fileURLToPath(new URL('./' + files[f], import.meta.url))
  return {
    name: dir + '-assets',
    configureServer(server) {
      server.middlewares.use('/' + dir + '/', (req, res, next) => {
        const f = decodeURIComponent((req.url || '').split('?')[0].replace(/^\//, ''))
        if (!Object.hasOwn(files, f)) return next()   // not files[f]: '__proto__' would pass
        res.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
        res.end(readFileSync(src(f)))
      })
    },
    generateBundle() {
      if (emit) for (const f of Object.keys(files)) this.emitFile({ type: 'asset', fileName: dir + '/' + f, source: readFileSync(src(f)) })
    },
  }
}
const ocrAssets = bundled('ocr', {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
})
const poseAssets = bundled('pose', {
  'vision_wasm_internal.js': 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js',
  'vision_wasm_internal.wasm': 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm',
  'pose_landmarker_full.task': 'pose/pose_landmarker_full.task',
}, { emit: false })

// A host's own library (VITE_HOST_LIBRARY_BASE, see library/HOSTING.md), or another public library
// (VITE_LIBRARY_BASE), must be reachable under the page's content security policy: its origin joins the
// public library's in img-src and connect-src. Read with loadEnv, so a line in .env.mobile counts too
// (process.env alone misses .env files and the `VAR=x cmd` form fails on Windows).
const hostLibrary = env => ({
  name: 'host-library-csp',
  transformIndexHtml(html) {
    const extra = [env.VITE_HOST_LIBRARY_BASE, env.VITE_LIBRARY_BASE].filter(Boolean).map(base => {
      const origin = new URL(base).origin   // throws on a malformed setting: fail the build, not the app
      if (!origin.startsWith('https://') && !/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(origin)) throw new Error('library addresses must be https')
      return origin
    }).filter(o => o !== 'https://openfettle-library.pages.dev')
    if (extra.length) html = html.replaceAll('https://openfettle-library.pages.dev', ['https://openfettle-library.pages.dev', ...new Set(extra)].join(' '))
    // A self-hosted Ask OpenFettle guide (VITE_GUIDE_BASE, see guide/README.md) joins connect-src only.
    if (env.VITE_GUIDE_BASE) {
      const g = new URL(env.VITE_GUIDE_BASE).origin
      if (!g.startsWith('https://') && !/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(g)) throw new Error('the guide address must be https')
      if (g !== 'https://openfettle.dpdns.org') {
        const out = html.replace('https://openfettle.dpdns.org wss:', `https://openfettle.dpdns.org ${g} wss:`)
        // the CSP text moved: fail the build rather than ship a guide the CSP blocks
        if (out === html) throw new Error('could not add the guide address to connect-src in index.html')
        html = out
      }
    }
    return html
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), dropUnusedOrtWasm, ocrAssets, poseAssets, hostLibrary({ ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env })],
  // shown in Settings, so a phone can tell which build it runs
  define: { __ORT_RUNTIME__: JSON.stringify(ORT_RUNTIME), __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version) },
  base: './',
  server: {
    proxy: {
      '/api': { target: backend, changeOrigin: true },
      '/img': { target: media, changeOrigin: true },
      '/gif': { target: media, changeOrigin: true }
    }
  },
  build: { chunkSizeWarningLimit: 1500 }
}))
