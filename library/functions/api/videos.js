import { listVideos, listSections, listArticles, getMeta, validate, youtubeId, today, touch, MAX_VIDEOS } from '../../src/lib.js'
import { lookup, thumbnail } from '../../src/youtube.js'

const json = (body, status = 200) => Response.json(body, { status })

export async function onRequestGet({ env }) {
  const quizzes = (await env.DB.prepare('SELECT kind, item_id FROM quizzes').all()).results.map(r => r.kind + ':' + r.item_id)
  return json({ max: MAX_VIDEOS, name: (await getMeta(env.DB)).name ?? '', sections: await listSections(env.DB), videos: await listVideos(env.DB), articles: await listArticles(env.DB), quizzes })
}

// Add one video: { link, title, seconds, section, lang }. Creator and channel always come from YouTube.
export async function onRequestPost({ request, env }) {
  let body
  try { body = await request.json() } catch { return json({ error: 'Send JSON' }, 400) }
  const id = youtubeId(body.link)
  if (!id) return json({ error: 'That is not a YouTube video link' }, 400)
  if (await env.DB.prepare('SELECT 1 FROM videos WHERE id = ?').bind(id).first()) return json({ error: 'Already in the library' }, 409)
  if (await env.DB.prepare('SELECT count(*) AS n FROM videos').first('n') >= MAX_VIDEOS)
    return json({ error: `The library is full (${MAX_VIDEOS} videos, the most the app accepts). Delete one first.` }, 409)
  const yt = await lookup(id)
  if (!yt) return json({ error: 'YouTube does not know this video, or it cannot be shared' }, 400)
  const v = { id, title: String(body.title || yt.title).trim(), creator: yt.creator.slice(0, 60), channel: yt.channel,
    seconds: Number(body.seconds) || yt.seconds, section: body.section, lang: body.lang, approved: today() }
  const errs = validate(v, (await listSections(env.DB)).map(s => s.id))
  if (errs.length) return json({ error: errs.join('; ') }, 400)
  const img = await thumbnail(id)
  if (!img) return json({ error: 'Could not fetch the thumbnail from YouTube; try again' }, 502)
  await env.DB.batch([
    env.DB.prepare('INSERT INTO videos (id, title, creator, channel, seconds, section, lang, approved, thumb, thumb_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(v.id, v.title, v.creator, v.channel, v.seconds, v.section, v.lang, v.approved, img, 'image/jpeg'),
    touch(env.DB)])
  return json(v, 201)
}
