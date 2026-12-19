// Shared code for the library's Pages Functions: the D1 table is the list, these turn it into
// the library.json the app reads (same shape build.py used to write), the public page, and
// the checks every new video must pass.
// a video's id: YouTube's own 11 characters, vimeo-<number>, file-<12 hex of the link's SHA-256> or magnet-<12 hex of the info hash's> (sources.js)
export const ID = /^(?:[A-Za-z0-9_-]{11}|vimeo-\d{1,12}|(?:file|magnet)-[a-f0-9]{12})$/
const YT_ID = /^[A-Za-z0-9_-]{11}$/
export const MAX_VIDEOS = 200   // the app rejects the whole list above this (frontend/src/lib/library.js MAX)
export const MAX_SECTIONS = 20   // and SECTION_ID / 40-character names: the same limits as the app's parseLibrary
export const SECTION_ID = /^[a-z][a-z0-9-]{1,23}$/
const LANGS = ['en', 'hi']
const COLS = 'id, title, creator, channel, seconds, section, lang, approved, featured, url, licence, draft'
const ARTICLE_COLS = 'id, title, summary, section, lang, minutes, featured, approved, updated, thumb_v, draft, url, author'
export const MAX_THUMB = 500 * 1024   // a picture after the admin crops it to 16:9 (1280x720) and resizes it (usually 60-200 KB)
export const MAX_ARTICLES = 200, MAX_FEATURED = 10
export const ARTICLE_ID = /^[a-z0-9][a-z0-9-]{2,63}$/
export const LIMITS = { title: 120, summary: 200, body: 20000, question: 200, choice: 120, explain: 200, name: 40, author: 60, url: 500 }

// Error messages for one video; empty means it can be saved. sectionIds: the sections that exist now.
export function validate(v, sectionIds) {
  const errs = []
  if (!ID.test(v.id ?? '')) errs.push('bad video id')
  // YouTube videos have no url (the app builds the watch link); every other kind must carry its https link
  const magnet = /^magnet-/.test(v.id ?? '')
  if (YT_ID.test(v.id ?? '') ? v.url != null : magnet ? !(typeof v.url === 'string' && v.url.length <= 2000 && /^magnet:\?xt=urn:btih:/i.test(v.url))
    : !(typeof v.url === 'string' && v.url.length <= 500 && /^https:\/\//.test(v.url))) errs.push('bad video link')
  // a magnet item says what lets us share it (a CC licence, "our own video"): P2P copies can't be taken back
  if (magnet && !(typeof v.licence === 'string' && v.licence.trim().length >= 2 && v.licence.length <= 80)) errs.push('a magnet link needs its licence (2-80 characters)')
  if (!(typeof v.title === 'string' && v.title.length > 0 && v.title.length <= 140)) errs.push('title must be 1-140 characters')
  if (!(typeof v.creator === 'string' && v.creator.length > 0 && v.creator.length <= 60)) errs.push('creator must be 1-60 characters')
  if (!(typeof v.channel === 'string' && v.channel.length <= 500 && (/^https:\/\//.test(v.channel) || (magnet && v.channel === '')))) errs.push('channel must be an https URL')
  if (!(Number.isInteger(v.seconds) && v.seconds >= 1 && v.seconds <= 14400)) errs.push('length must be 1 second to 4 hours')
  if (!sectionIds.includes(v.section)) errs.push('unknown section')
  if (!LANGS.includes(v.lang)) errs.push('language must be en or hi')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.approved ?? '')) errs.push('approved date missing')
  return errs
}

// YouTube id from a watch, youtu.be, shorts or embed link, or a bare id
export function youtubeId(s) {
  s = String(s ?? '').trim()
  if (YT_ID.test(s)) return s
  try {
    const u = new URL(s), host = u.hostname.replace(/^(www|m|music)\./, '')
    if (host === 'youtu.be') return YT_ID.test(u.pathname.slice(1)) ? u.pathname.slice(1) : null
    if (host !== 'youtube.com') return null
    const id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]
    return YT_ID.test(id ?? '') ? id : null
  } catch { return null }
}

export const today = () => new Date().toISOString().slice(0, 10)

// live: only published items (what the app and the public pages see); the admin sees drafts too
export async function listVideos(db, live = false) {
  return (await db.prepare(`SELECT ${COLS} FROM videos${live ? ' WHERE draft = 0' : ''} ORDER BY rowid`).all()).results
}

export async function listSections(db) {
  return (await db.prepare('SELECT id, name FROM sections ORDER BY pos').all()).results
}

export async function listArticles(db, live = false) {
  return (await db.prepare(`SELECT ${ARTICLE_COLS} FROM articles${live ? ' WHERE draft = 0' : ''} ORDER BY rowid`).all()).results
}

export async function getMeta(db) {
  return Object.fromEntries((await db.prepare('SELECT k, v FROM meta').all()).results.map(r => [r.k, r.v]))
}

// library.json: what the app downloads. Article text and quizzes are separate files (/articles/<id>.json,
// /quizzes/<videoId>.json); the list only says which items have a quiz.
export async function catalogue(db) {
  const meta = await getMeta(db)
  const quizzes = new Set((await db.prepare('SELECT kind, item_id FROM quizzes').all()).results.map(r => r.kind + ':' + r.item_id))
  return { v: 1, name: meta.name ?? '', updated: meta.updated ?? today(), sections: await listSections(db),
    videos: (await listVideos(db, true)).map(({ url, licence, draft, ...v }) => ({ ...v, ...(url ? { url } : {}), ...(licence ? { licence } : {}), quiz: quizzes.has('video:' + v.id) })),
    articles: (await listArticles(db, true)).map(({ thumb_v, draft, url, author, ...a }) => ({ ...a, ...(url ? { url } : {}), ...(author ? { author } : {}),
      quiz: quizzes.has('article:' + a.id), ...(thumb_v ? { thumb: thumb_v } : {}) })) }
}

const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max

// An article is a link item when it carries an https url: it opens that page (an article elsewhere, a podcast) and has no text
export const isLink = a => typeof a.url === 'string' && a.url !== ''

// Error messages for an article { title, summary, body, section, lang, author?, draft? } or a link item
// { title, summary, url, minutes, section, lang, author?, draft? }; empty means it can be saved
export function validateArticle(a, sectionIds) {
  const errs = []
  if (!text(a.title, LIMITS.title)) errs.push(`title must be 1-${LIMITS.title} characters`)
  if (!text(a.summary, LIMITS.summary)) errs.push(`summary must be 1-${LIMITS.summary} characters`)
  if (isLink(a)) {
    if (!(a.url.length <= LIMITS.url && /^https:\/\/[^\s]+$/.test(a.url))) errs.push('the link must be an https address')
    if (!(Number.isInteger(a.minutes) && a.minutes >= 1 && a.minutes <= 600)) errs.push('minutes must be 1-600')
  } else if (!text(a.body, LIMITS.body)) errs.push(`text must be 1-${LIMITS.body} characters`)
  if (a.author != null && a.author !== '' && !text(a.author, LIMITS.author)) errs.push(`the byline must be at most ${LIMITS.author} characters`)
  if (a.draft != null && typeof a.draft !== 'boolean') errs.push('draft must be true or false')
  if (!sectionIds.includes(a.section)) errs.push('unknown section')
  if (!LANGS.includes(a.lang)) errs.push('language must be en or hi')
  return errs
}

// A new article's id from its title, plus a few random letters so two titles never collide
export function articleId(title) {
  const base = String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50)
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')
  return (base.length >= 2 ? base + '-' : 'article-') + tail
}

// Error messages for a quiz: 4-5 questions, each { q, choices: [4 strings], answer: 0-3, explain? }
export function validateQuiz(questions) {
  if (!Array.isArray(questions) || questions.length < 4 || questions.length > 5) return ['a quiz has 4 or 5 questions']
  const errs = []
  questions.forEach((x, i) => {
    const n = `question ${i + 1}`
    if (!x || typeof x !== 'object') return errs.push(`${n} is empty`)
    if (!text(x.q, LIMITS.question)) errs.push(`${n}: the question must be 1-${LIMITS.question} characters`)
    if (!Array.isArray(x.choices) || x.choices.length !== 4 || !x.choices.every(c => text(c, LIMITS.choice)))
      errs.push(`${n}: needs 4 answer choices, each 1-${LIMITS.choice} characters`)
    else if (new Set(x.choices.map(c => c.trim().toLowerCase())).size !== 4) errs.push(`${n}: two choices are the same`)
    if (!(Number.isInteger(x.answer) && x.answer >= 0 && x.answer <= 3)) errs.push(`${n}: mark the right answer`)
    if (x.explain != null && x.explain !== '' && !text(x.explain, LIMITS.explain)) errs.push(`${n}: explanation must be at most ${LIMITS.explain} characters`)
    const extra = Object.keys(x).filter(k => !['q', 'choices', 'answer', 'explain'].includes(k))
    if (extra.length) errs.push(`${n}: unexpected ${extra.join(', ')}`)
  })
  return errs
}

// Trimmed copy of a valid quiz, as stored and served
export const cleanQuiz = questions => questions.map(x => ({ q: x.q.trim(), choices: x.choices.map(c => c.trim()), answer: x.answer,
  ...(x.explain?.trim() ? { explain: x.explain.trim() } : {}) }))

// The trimmed fields an article or link item is stored with (validateArticle has passed); minutesOf counts a text's reading time
export function articleRow(a, minutesOf) {
  const link = isLink(a)
  return { title: a.title.trim(), summary: a.summary.trim(), body: link ? '' : a.body.trim(), section: a.section, lang: a.lang,
    minutes: link ? a.minutes : minutesOf(a.body), url: link ? a.url : null, author: a.author?.trim() || null, draft: a.draft ? 1 : 0 }
}

// Item ids exist? kind is 'video' or 'article'
export async function itemExists(db, kind, id) {
  if (kind === 'video') return ID.test(id) && !!await db.prepare('SELECT 1 FROM videos WHERE id = ?').bind(id).first()
  if (kind === 'article') return ARTICLE_ID.test(id) && !!await db.prepare('SELECT 1 FROM articles WHERE id = ?').bind(id).first()
  return false
}

// Error messages for a full, ordered section list [{ id, name }]; empty means it can be saved
export function validateSections(list) {
  if (!Array.isArray(list) || !list.length) return ['keep at least one section']
  const errs = []
  if (list.length > MAX_SECTIONS) errs.push(`at most ${MAX_SECTIONS} sections`)
  const ids = new Set(), names = new Set()
  for (const s of list) {
    const name = typeof s?.name === 'string' ? s.name.trim() : ''
    if (!SECTION_ID.test(s?.id ?? '')) errs.push(`bad section id ${JSON.stringify(s?.id)}`)
    if (!name || name.length > 40) errs.push('section names must be 1-40 characters')
    if (ids.has(s?.id) || names.has(name.toLowerCase())) errs.push(`"${name}" appears twice`)
    ids.add(s?.id); names.add(name.toLowerCase())
  }
  return errs
}

export const touch = db => db.prepare("INSERT INTO meta (k, v) VALUES ('updated', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(today())

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[c])
export const length = s => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const STYLE = '<style>:root{color-scheme:dark}body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;background:#0c0e12;color:#e8eaed}' +
  'a{color:inherit;text-decoration:none}li{list-style:none;margin:0 0 12px}ul{padding:0}' +
  '.v{display:flex;gap:12px;align-items:center}img{width:160px;height:90px;border-radius:8px;object-fit:cover;flex:none}' +
  '.c{color:#9aa0a6;font-size:14px}h2{margin-top:28px}' +
  '.brand{display:flex;gap:12px;align-items:center}.brand img{width:56px;height:56px;border-radius:14px}.brand h1{margin:0}' +
  'article a{color:#8ab4f8;text-decoration:underline}article ul,article ol{padding-left:24px}article ul li{list-style:disc;margin:0 0 6px}article ol li{list-style:decimal;margin:0 0 8px}</style>'
const head = title => '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.png" type="image/png">' +
  `<title>${title}</title>${STYLE}</head><body>`

// One article as a web page: the same blocks the app shows (articletext.js), every piece escaped
export function articlePage(a, parseArticle, libName = '') {
  const parts = ps => ps.map(p => p.t === 'b' ? `<strong>${esc(p.v)}</strong>` : p.t === 'i' ? `<em>${esc(p.v)}</em>`
    : p.t === 'a' ? `<a href="${esc(p.href)}" rel="noopener noreferrer">${esc(p.v)}</a>` : esc(p.v)).join('')
  const body = parseArticle(a.body).map(b => b.t === 'h' ? `<h2>${parts(b.parts)}</h2>`
    : b.t === 'ul' || b.t === 'ol' ? `<${b.t}>${b.items.map(i => `<li>${parts(i)}</li>`).join('')}</${b.t}>` : `<p>${parts(b.parts)}</p>`).join('\n')
  return head(esc(a.title)) + `<main><p class="c"><a href="/">&larr; ${esc(libName ? libName + ' library' : 'OpenFettle Librarybox')}</a></p>` +
    `<article><h1>${esc(a.title)}</h1><p class="c">${a.author ? 'By ' + esc(a.author) + ' · ' : ''}${a.minutes} min read · updated ${esc(a.updated)}</p>\n${body}</article>` +
    '<p class="c">General information, not medical advice. Ask a doctor about your own health.</p></main></body></html>'
}

export function page(cat) {
  // a host's library shows its own name; OpenFettle's public one keeps its title
  const title = esc(cat.name ? cat.name + ' library' : 'OpenFettle Librarybox')
  const parts = [head(title), '<main><div class="brand"><img src="/logo.png" alt="" width="56" height="56"><h1>' + title + '</h1></div>',
    "<p class=\"c\">Videos by independent creators. This library isn't affiliated with them and doesn't check every claim.</p>"]
  for (const s of cat.sections) {
    const vids = cat.videos.filter(v => v.section === s.id)
    if (!vids.length) continue
    parts.push(`<h2>${esc(s.name)}</h2><ul>`)
    for (const v of vids) parts.push(`<li><a class="v" href="${esc(v.url || 'https://www.youtube.com/watch?v=' + v.id)}" rel="noopener noreferrer">` +
      `<img src="thumbs/${v.id}.webp" alt="" loading="lazy" width="160" height="90">` +
      `<span><b>${esc(v.title)}</b><br><span class="c">${esc(v.creator)} · ${length(v.seconds)}${v.licence ? ' · ' + esc(v.licence) + ' · peer-to-peer' : ''}</span></span></a></li>`)
    parts.push('</ul>')
  }
  const arts = cat.articles || []
  if (arts.length) {
    parts.push('<h2>Articles</h2><ul>')
    for (const a of arts) parts.push(`<li><a href="${a.url ? esc(a.url) + '" rel="noopener noreferrer' : 'articles/' + a.id}"><b>${esc(a.title)}</b><br><span class="c">` +
      `${a.author ? 'By ' + esc(a.author) + ' · ' : ''}${esc(a.summary)} · ${a.minutes} min${a.url ? ' · ' + esc(new URL(a.url).hostname) : ' read'}</span></a></li>`)
    parts.push('</ul>')
  }
  parts.push(`<p class="c">Updated ${esc(cat.updated)}</p></main></body></html>`)
  return parts.join('\n')
}

// --- Admin sign-in: Cloudflare Access puts a signed JWT on every request it lets through.
// Checking it here as well means the API stays shut if Access is ever misconfigured or bypassed.
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0))
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64url(s)))

// The signed-in admin's email, or null
export async function verifyAccess(token, env, fetchFn = fetch, now = Date.now() / 1000) {
  try {
    const [h, p, sig] = String(token ?? '').split('.')
    if (!sig) return null
    const head = jsonPart(h), claims = jsonPart(p), issuer = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`
    if (head.alg !== 'RS256') return null
    const { keys } = await (await fetchFn(issuer + '/cdn-cgi/access/certs')).json()
    const jwk = keys.find(k => k.kid === head.kid)
    if (!jwk) return null
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(h + '.' + p))) return null
    if (claims.iss !== issuer || ![].concat(claims.aud).includes(env.ACCESS_AUD) || !(claims.exp > now)) return null
    const allowed = String(env.ADMIN_EMAILS).split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
    const email = String(claims.email ?? '').toLowerCase()
    return allowed.includes(email) ? email : null
  } catch { return null }
}

// An uploaded article picture: WebP or JPEG by its first bytes (the Content-Type header is the sender's claim)
export function imageType(bytes) {
  const b = new Uint8Array(bytes.slice(0, 12))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  const ascii = (i, n) => String.fromCharCode(...b.slice(i, i + n))
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp'
  return null
}
