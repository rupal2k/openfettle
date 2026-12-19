import { listVideos, listSections, listArticles, getMeta, validate, today, touch, imageType, MAX_VIDEOS, MAX_THUMB } from '../../src/lib.js'
import { parseLink, lookup, thumbnail } from '../../src/sources.js'

const json = (body, status = 200) => Response.json(body, { status })

export async function onRequestGet({ env }) {
  const quizzes = (await env.DB.prepare('SELECT kind, item_id FROM quizzes').all()).results.map(r => r.kind + ':' + r.item_id)
  return json({ max: MAX_VIDEOS, name: (await getMeta(env.DB)).name ?? '', sections: await listSections(env.DB), videos: await listVideos(env.DB), articles: await listArticles(env.DB), quizzes })
}

// Add one video: { link, title, seconds, section, lang } and, for a file or magnet link, { creator, thumb } (thumb: a data:
// URL of the picture the admin shrank), plus { licence } for a magnet. YouTube and Vimeo supply the creator, channel and thumbnail themselves.
export async function onRequestPost({ request, env }) {
  let body
  try { body = await request.json() } catch { return json({ error: 'Send JSON' }, 400) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Send a JSON object' }, 400)
  if (!body || typeof body !== 'object') return json({ error: 'Send JSON' }, 400)
  const src = await parseLink(body.link)
  if (!src) return json({ error: 'That is not a video link: use a YouTube, Vimeo or other https link' }, 400)
  if (await env.DB.prepare('SELECT 1 FROM videos WHERE id = ?').bind(src.id).first()) return json({ error: 'Already in the library' }, 409)
  if (await env.DB.prepare('SELECT count(*) AS n FROM videos').first('n') >= MAX_VIDEOS)
    return json({ error: `The library is full (${MAX_VIDEOS} videos, the most the app accepts). Delete one first.` }, 409)
  const info = await lookup(src)
  if (!info) return json({ error: src.kind === 'vimeo' ? 'Vimeo does not know this video, or it cannot be shared' : 'YouTube does not know this video, or it cannot be shared' }, 400)
  const own = src.kind === 'file' || src.kind === 'magnet'   // details typed in the admin, not looked up
  const creator = own ? String(body.creator ?? '').trim() : info.creator
  const v = { id: src.id, url: src.url, title: String(body.title || info.title).trim(), creator: creator.slice(0, 60), channel: info.channel,
    seconds: Number(body.seconds) || info.seconds, section: body.section, lang: body.lang, approved: today(), draft: body.draft === true ? 1 : 0,
    ...(src.kind === 'magnet' ? { licence: String(body.licence ?? '').trim() } : {}) }
  const errs = validate(v, (await listSections(env.DB)).map(s => s.id))
  if (errs.length) return json({ error: errs.join('; ') }, 400)
  let img = null, type = 'image/jpeg'
  if (typeof body.thumb === 'string' && body.thumb && src.kind !== 'youtube') {
    const m = body.thumb.match(/^data:image\/(?:webp|jpeg);base64,([A-Za-z0-9+/=]+)$/)
    if (!m) return json({ error: 'The picture must be a WebP or JPEG' }, 400)
    img = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))
    type = imageType(img)
    if (!type) return json({ error: 'The picture must be a WebP or JPEG' }, 400)
    if (img.length > MAX_THUMB) return json({ error: 'The picture is too big (500 KB at most)' }, 400)
  } else img = await thumbnail(src, info)
  if (!img) return json({ error: own ? 'Add a picture for this video' : 'Could not fetch the thumbnail; try again' }, own ? 400 : 502)
  await env.DB.batch([
    env.DB.prepare('INSERT INTO videos (id, title, creator, channel, seconds, section, lang, approved, thumb, thumb_type, url, licence, draft) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(v.id, v.title, v.creator, v.channel, v.seconds, v.section, v.lang, v.approved, img, type, v.url, v.licence ?? null, v.draft),
    touch(env.DB)])
  return json(v, 201)
}
