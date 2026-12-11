import { ID } from '../../src/lib.js'

// /thumbs/<id>.webp: the path the app asks for. The stored image may be WebP (imported) or JPEG (added later).
export async function onRequestGet({ env, params }) {
  const id = String(params.file).replace(/\.webp$/, '')
  const row = ID.test(id) && await env.DB.prepare('SELECT thumb, thumb_type FROM videos WHERE id = ?').bind(id).first()
  if (!row) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(row.thumb), { headers: {
    'Content-Type': row.thumb_type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } })
}
