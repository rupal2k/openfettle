import { youtubeId } from '../../src/lib.js'
import { lookup } from '../../src/youtube.js'

// Fill the add form from a link: title, creator, length (when YouTube shows it), and whether it is already listed
export async function onRequestGet({ request, env }) {
  const id = youtubeId(new URL(request.url).searchParams.get('link'))
  if (!id) return Response.json({ error: 'That is not a YouTube video link' }, { status: 400 })
  const yt = await lookup(id)
  if (!yt) return Response.json({ error: 'YouTube does not know this video, or it cannot be shared' }, { status: 404 })
  const exists = !!await env.DB.prepare('SELECT 1 FROM videos WHERE id = ?').bind(id).first()
  return Response.json({ id, ...yt, exists })
}
