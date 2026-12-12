import { parseLink, lookup } from '../../src/sources.js'

// Fill the add form from a link: kind, title, creator, length (when the site shows it), and whether it is already listed
export async function onRequestGet({ request, env }) {
  const src = await parseLink(new URL(request.url).searchParams.get('link'))
  if (!src) return Response.json({ error: 'That is not a video link: use a YouTube, Vimeo or other https link' }, { status: 400 })
  const info = await lookup(src)
  if (!info) return Response.json({ error: src.kind === 'vimeo' ? 'Vimeo does not know this video, or it cannot be shared' : 'YouTube does not know this video, or it cannot be shared' }, { status: 404 })
  const exists = !!await env.DB.prepare('SELECT 1 FROM videos WHERE id = ?').bind(src.id).first()
  const { thumb, ...rest } = info
  return Response.json({ id: src.id, kind: src.kind, url: src.url, ...rest, exists })
}
