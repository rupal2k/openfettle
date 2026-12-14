import { ARTICLE_ID } from '../../src/lib.js'

// /athumbs/<id>-<v>.webp: an article's picture. v is the picture's version from library.json, so the
// file can be cached for a year; an older version answers 404 instead of the new picture.
export async function onRequestGet({ env, params }) {
  const m = String(params.file).match(/^(.+)-(\d{1,15})\.webp$/)
  if (!m || !ARTICLE_ID.test(m[1])) return new Response('Not found', { status: 404 })
  const row = await env.DB.prepare('SELECT thumb, thumb_type FROM articles WHERE id = ? AND thumb_v = ?').bind(m[1], Number(m[2])).first()
  if (!row?.thumb) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(row.thumb), { headers: {
    'Content-Type': row.thumb_type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*' } })
}
