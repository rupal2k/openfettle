// Video library: a hand-picked list of teaching videos, published on Cloudflare Pages
// (library/ in this repo) so it changes without an app release. The app shows it with its own
// screens and opens a video on YouTube only when tapped: nothing here contacts YouTube or Google.
// The JSON is untrusted input: only shapes the screen can render are kept, and the YouTube link
// is built from a checked id, never taken from the file.
export const LIB_BASE = import.meta.env?.VITE_LIBRARY_BASE || 'https://openfettle-library.pages.dev/'
export const SECTIONS = [
  ['form', 'Form and technique'], ['workouts', 'Follow-along workouts'],
  ['mobility', 'Warm-up, mobility and yoga'], ['calm', 'Breathing and calm'], ['food', 'Food basics'],
]
const ID = /^[A-Za-z0-9_-]{11}$/
const KNOWN = new Set(SECTIONS.map(([id]) => id))
const MAX = 200
const MAX_BYTES = 512 * 1024   // 26 videos are ~10 KB; anything this big is broken or not ours
const HOUR = 3600e3
const CACHE = 'openfit-library-v1'
const KEY = () => LIB_BASE + 'library.json'

export const watchUrl = id => 'https://www.youtube.com/watch?v=' + id
export const thumbUrl = id => LIB_BASE + 'thumbs/' + id + '.webp'

const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max
const video = v => v && typeof v === 'object' && typeof v.id === 'string' && ID.test(v.id) && str(v.title, 140) && str(v.creator, 60)
  && Number.isInteger(v.seconds) && v.seconds >= 1 && v.seconds <= 14400 && KNOWN.has(v.section)

// { updated, videos } or null for anything it can't trust
export function parseLibrary(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.videos) || raw.videos.length > MAX) return null
  const videos = raw.videos.filter(video)
    .map(v => ({ id: v.id, title: v.title, creator: v.creator, seconds: v.seconds, section: v.section, lang: v.lang === 'hi' ? 'hi' : 'en' }))
  if (!videos.length) return null   // nothing usable: never let it replace a good saved copy
  const day = typeof raw.updated === 'string' ? raw.updated.slice(0, 10) : ''
  return { updated: /^\d{4}-\d{2}-\d{2}$/.test(day) && !isNaN(Date.parse(day)) ? day : '', videos }
}

async function openCache() {
  try { return typeof caches !== 'undefined' ? await caches.open(CACHE) : null } catch { return null }
}
async function readCache(c) {
  try { const r = c && await c.match(KEY()); return r ? JSON.parse(await r.text()) : null } catch { return null }
}

// The list, from the network at most once an hour, else the last good copy (stale: true).
// null only when there is neither. A failed or broken fetch never replaces a good copy.
// timeoutMs: a stalled connection (captive portal, dead mobile data) gives up and shows the saved copy
export async function loadLibrary({ fetchFn = fetch, now = Date.now(), timeoutMs = 8000 } = {}) {
  const c = await openCache(), hit = await readCache(c)
  const cached = hit && parseLibrary(hit.data)
  if (cached && now - hit.fetchedAt < HOUR && now >= hit.fetchedAt) return { ...cached, stale: false }
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeoutMs)
  try {
    const res = await fetchFn(KEY(), { signal: ac.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    if (+res.headers?.get?.('content-length') > MAX_BYTES) throw new Error('library too large')
    // the body counts against the same time limit: a stall mid-download aborts too
    const text = await Promise.race([res.text(), new Promise((_, no) => ac.signal.addEventListener('abort', () => no(new Error('timeout'))))])
    clearTimeout(timer)
    if (text.length > MAX_BYTES) throw new Error('library too large')
    const data = JSON.parse(text)
    const lib = parseLibrary(data)
    if (!lib) throw new Error('bad library')
    if (c) await c.put(KEY(), new Response(JSON.stringify({ fetchedAt: now, data }))).catch(() => {})
    return { ...lib, stale: false }
  } catch {
    clearTimeout(timer)
    return cached ? { ...cached, stale: true } : null
  }
}
