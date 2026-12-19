// Library: hand-picked videos and articles (with optional quizzes), published by the library site
// (library/ in this repo) so they change without an app release. The app shows them with its own
// screens and opens a video on YouTube only when tapped: nothing here contacts YouTube or Google.
// Everything fetched is untrusted input: only shapes the screens can render are kept, and a YouTube
// link is built from a checked id, never taken from the file.
//
// Up to two libraries: an organisation hosting OpenFettle can build the app with its own library
// (VITE_HOST_LIBRARY_BASE); its items come first and OpenFettle's public library follows. A host that
// wants only its own content builds with VITE_LIBRARY_BASE= (empty), which turns the public one off.
const PUBLIC_BASE = 'https://openfettle-library.pages.dev/'
export const LIB_BASE = import.meta.env?.VITE_LIBRARY_BASE ?? PUBLIC_BASE
export const HOST_BASE = import.meta.env?.VITE_HOST_LIBRARY_BASE || ''
// The built-in sections, used when the list carries none (or a broken set); the list's own
// sections (managed in the library admin) replace them, so new sections need no app release
export const SECTIONS = [
  ['form', 'Form and technique'], ['workouts', 'Follow-along workouts'],
  ['mobility', 'Warm-up, mobility and yoga'], ['calm', 'Breathing and calm'], ['food', 'Food basics'],
]
// a video's id: YouTube's 11 characters, or vimeo-<n> / file-<hex> / magnet-<hex> for the kinds that carry their own url
const ID = /^(?:[A-Za-z0-9_-]{11}|vimeo-\d{1,12}|(?:file|magnet)-[a-f0-9]{12})$/
const YT_ID = /^[A-Za-z0-9_-]{11}$/
const ARTICLE_ID = /^[a-z0-9][a-z0-9-]{2,63}$/
const SECTION_ID = /^[a-z][a-z0-9-]{1,23}$/
const MAX_SECTIONS = 20
const MAX = 200
const MAX_BYTES = 512 * 1024   // 70 videos are ~20 KB; anything this big is broken or not ours
const HOUR = 3600e3
const CACHE = 'openfit-library-v1'

export const watchUrl = id => 'https://www.youtube.com/watch?v=' + id
export const thumbUrl = (id, base = LIB_BASE) => base + 'thumbs/' + id + '.webp'
// an article's picture: v (its version in the list) changes with every new picture
export const articleThumbUrl = (id, v, base = LIB_BASE) => base + 'athumbs/' + id + '-' + v + '.webp'

const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max
const obj = v => v && typeof v === 'object' && !Array.isArray(v)
const featured = v => (Number.isInteger(v) && v >= 1 && v <= 10 ? v : null)
// YouTube needs no url; Vimeo and file videos carry an https one, magnet videos a magnet: one
const link = v => YT_ID.test(v.id) || (v.id.startsWith('magnet-')
  ? typeof v.url === 'string' && v.url.length <= 2000 && /^magnet:\?xt=urn:btih:/i.test(v.url)
  : typeof v.url === 'string' && v.url.length <= 500 && /^https:\/\//.test(v.url))
const video = known => v => obj(v) && typeof v.id === 'string' && ID.test(v.id) && link(v) && str(v.title, 140) && str(v.creator, 60)
  && Number.isInteger(v.seconds) && v.seconds >= 1 && v.seconds <= 14400 && known.has(v.section)
const article = known => a => obj(a) && typeof a.id === 'string' && ARTICLE_ID.test(a.id) && str(a.title, 120) && str(a.summary, 200)
  && Number.isInteger(a.minutes) && a.minutes >= 1 && a.minutes <= 600 && known.has(a.section)

// [[id, name]] from the list, or the built-in set when it has none that can be trusted
function parseSections(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_SECTIONS) return SECTIONS
  const out = raw.filter(s => obj(s) && typeof s.id === 'string' && SECTION_ID.test(s.id) && str(s.name, 40))
    .map(s => [s.id, s.name])
  return out.length === raw.length && new Set(out.map(([id]) => id)).size === out.length ? out : SECTIONS
}

// { name, updated, sections, videos, articles } or null for anything it can't trust
export function parseLibrary(raw) {
  if (!obj(raw) || raw.v !== 1 || !Array.isArray(raw.videos) || raw.videos.length > MAX) return null
  const sections = parseSections(raw.sections)
  const known = new Set(sections.map(([id]) => id))
  const videos = raw.videos.filter(video(known))
    .map(v => ({ id: v.id, title: v.title, creator: v.creator, seconds: v.seconds, section: v.section, lang: v.lang === 'hi' ? 'hi' : 'en',
      featured: featured(v.featured), quiz: v.quiz === true,
      ...(YT_ID.test(v.id) ? {} : { url: v.url }), ...(str(v.licence, 80) ? { licence: v.licence } : {}) }))
  const articles = (Array.isArray(raw.articles) && raw.articles.length <= MAX ? raw.articles : []).filter(article(known))
    .map(a => ({ id: a.id, title: a.title, summary: a.summary, minutes: a.minutes, section: a.section, lang: a.lang === 'hi' ? 'hi' : 'en',
      featured: featured(a.featured), thumb: Number.isSafeInteger(a.thumb) && a.thumb > 0 ? a.thumb : 0, quiz: a.quiz === true,
      // a link item opens another site (an article elsewhere, a podcast) instead of the reader; only an https address counts
      ...(typeof a.url === 'string' && a.url.length <= 500 && /^https:\/\/[^\s]+$/.test(a.url) ? { url: a.url } : {}), ...(str(a.author, 60) ? { author: a.author } : {}) }))
  if (!videos.length && !articles.length) return null   // nothing usable: never let it replace a good saved copy
  const day = typeof raw.updated === 'string' ? raw.updated.slice(0, 10) : ''
  return { name: str(raw.name, 40) ? raw.name : '', updated: /^\d{4}-\d{2}-\d{2}$/.test(day) && !isNaN(Date.parse(day)) ? day : '', sections, videos, articles }
}

// A quiz's questions, or null: 4-5 questions, each with 4 choices and the index of the right one
export function parseQuiz(raw) {
  if (!Array.isArray(raw) || raw.length < 4 || raw.length > 5) return null
  const qs = raw.filter(q => obj(q) && str(q.q, 200) && Array.isArray(q.choices) && q.choices.length === 4 && q.choices.every(c => str(c, 120))
    && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 && (q.explain == null || q.explain === '' || str(q.explain, 200)))
    .map(q => ({ q: q.q, choices: [...q.choices], answer: q.answer, explain: q.explain || '' }))
  return qs.length === raw.length ? qs : null
}

// { id, title, summary, body, minutes, quiz } or null
export function parseArticleFile(raw) {
  if (!obj(raw) || typeof raw.id !== 'string' || !ARTICLE_ID.test(raw.id) || !str(raw.title, 120) || !str(raw.body, 20000)) return null
  return { id: raw.id, title: raw.title, summary: str(raw.summary, 200) ? raw.summary : '', body: raw.body,
    minutes: Number.isInteger(raw.minutes) && raw.minutes > 0 ? raw.minutes : 1, quiz: raw.quiz == null ? null : parseQuiz(raw.quiz) }
}

async function openCache() {
  try { return typeof caches !== 'undefined' ? await caches.open(CACHE) : null } catch { return null }
}
async function readCache(c, url) {
  try { const r = c && await c.match(url); return r ? JSON.parse(await r.text()) : null } catch { return null }
}

// A JSON file from a library: from the network at most once an hour, else the last good copy
// (stale: true). null only when there is neither. A failed or broken fetch never replaces a good copy.
// timeoutMs: a stalled connection (captive portal, dead mobile data) gives up and shows the saved copy
async function cachedJson(url, parse, { fetchFn = fetch, now = Date.now(), timeoutMs = 8000 } = {}) {
  const c = await openCache(), hit = await readCache(c, url)
  const cached = hit && parse(hit.data)
  if (cached && now - hit.fetchedAt < HOUR && now >= hit.fetchedAt) return { ...cached, stale: false }
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeoutMs)
  try {
    const res = await fetchFn(url, { signal: ac.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    if (+res.headers?.get?.('content-length') > MAX_BYTES) throw new Error('too large')
    // the body counts against the same time limit: a stall mid-download aborts too
    const text = await Promise.race([res.text(), new Promise((_, no) => ac.signal.addEventListener('abort', () => no(new Error('timeout'))))])
    clearTimeout(timer)
    if (text.length > MAX_BYTES) throw new Error('too large')
    const data = JSON.parse(text)
    const out = parse(data)
    if (!out) throw new Error('bad file')
    if (c) await c.put(url, new Response(JSON.stringify({ fetchedAt: now, data }))).catch(() => {})
    return { ...out, stale: false }
  } catch {
    clearTimeout(timer)
    return cached ? { ...cached, stale: true } : null
  }
}

export const loadLibrary = ({ base = LIB_BASE, ...opts } = {}) => cachedJson(base + 'library.json', parseLibrary, opts)
// An article's text and quiz; kept for offline reading once opened
export const loadArticle = (base, id, opts) => ARTICLE_ID.test(id) ? cachedJson(`${base}articles/${id}.json`, parseArticleFile, opts) : Promise.resolve(null)
export const loadVideoQuiz = (base, id, opts) => ID.test(id)
  ? cachedJson(`${base}quizzes/${id}.json`, raw => { const qs = parseQuiz(raw?.questions); return qs && { questions: qs } }, opts) : Promise.resolve(null)

// The libraries this build reads: the host's first, then OpenFettle's public one. Turning the
// public one off (VITE_LIBRARY_BASE empty) only counts when there is a host library: a build
// without its own library always mirrors the public one, never shows none.
export const sources = (host = HOST_BASE, main = LIB_BASE) => {
  if (!host && !main) main = PUBLIC_BASE
  return [host && { key: 'host', base: host }, main && main !== host && { key: 'main', base: main }].filter(Boolean)
}

// One view over the loaded libraries ([{ key, base, lib }], host first). Every item carries its
// source (src: { key, base, name }) so thumbnails, articles and quizzes come from the library that
// listed it. Sections: the first library's, then any extra ones from the next. Featured: each
// library's featured items in its own order, the host's first.
export function mergeLibraries(loaded) {
  const libs = loaded.filter(x => x.lib)
  if (!libs.length) return null
  const sections = [], seen = new Set()
  for (const { lib } of libs) for (const s of lib.sections) if (!seen.has(s[0])) { seen.add(s[0]); sections.push(s) }
  const tag = ({ key, base, lib }, kind) => item => ({ ...item, kind, src: { key, base, name: key === 'host' ? lib.name : '' } })
  const videos = libs.flatMap(x => x.lib.videos.map(tag(x, 'video')))
  const articles = libs.flatMap(x => x.lib.articles.map(tag(x, 'article')))
  const featuredItems = libs.flatMap(x => [...x.lib.videos.map(tag(x, 'video')), ...x.lib.articles.map(tag(x, 'article'))]
    .filter(i => i.featured).sort((a, b) => a.featured - b.featured))
  const dates = libs.map(x => x.lib.updated).filter(Boolean).sort()
  return { sections, videos, articles, featured: featuredItems, stale: libs.some(x => x.lib.stale), updated: dates[0] || '' }
}

export async function loadAll(opts = {}) {
  const list = sources(opts.host, opts.main)
  return mergeLibraries(await Promise.all(list.map(async s => ({ ...s, lib: await loadLibrary({ ...opts, base: s.base }) }))))
}

// The key a quiz's best score is kept under (S.quizBest)
export const quizKey = item => `${item.src?.key || 'main'}:${item.kind}:${item.id}`

// Opens a link in an in-app browser window over OpenFettle (Chrome Custom Tabs on Android, an
// in-app Safari view on iOS) with a close button that returns to the same place; a plain new tab
// on the web. https only. deps are for tests.
// The site a link item opens, for its tile: example.org
export const linkHost = url => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }

export async function openLink(url, { native, browser, open } = {}) {
  if (typeof url !== 'string' || !/^https:\/\/[^\s]+$/.test(url)) return
  const tab = open || ((...a) => window.open(...a))
  if (native ?? (await import('@capacitor/core')).Capacitor.isNativePlatform()) {
    try { await (browser || (await import('@capacitor/browser')).Browser).open({ url }); return } catch { /* no plugin: a new tab still works */ }
  }
  tab(url, '_blank', 'noopener')
}

// Plays a video in the in-app browser window. Only a checked id (and, for Vimeo and file videos, an https url) becomes a link.
// Magnet videos play in the app's own player instead (library-sheets.jsx magnetSheet).
export async function openVideo(id, deps, link) {
  if (typeof id !== 'string' || !ID.test(id)) return
  const url = YT_ID.test(id) ? watchUrl(id) : typeof link === 'string' && /^https:\/\//.test(link) && link.length <= 500 ? link : null
  if (!url) return
  // QA hook: a device test sets globalThis.__videoOpened = [] to record the link instead of opening
  // YouTube on the owner's phone (it would land in their YouTube history)
  if (Array.isArray(globalThis.__videoOpened)) { globalThis.__videoOpened.push(url); return }
  return openLink(url, deps)
}
