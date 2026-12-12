import { itemExists, touch, MAX_FEATURED } from '../../src/lib.js'
import { json, bad, body } from '../../src/http.js'

// The whole Featured row, in order: [{ kind: 'video' | 'article', id }] (at most 10; empty clears it)
export async function onRequestPut({ request, env }) {
  const list = await body(request)
  if (!Array.isArray(list)) return bad('Send a list')
  if (list.length > MAX_FEATURED) return bad(`At most ${MAX_FEATURED} featured items`)
  const seen = new Set()
  for (const f of list) {
    const key = f?.kind + ':' + f?.id
    if (seen.has(key)) return bad('An item is featured twice')
    seen.add(key)
    if (!await itemExists(env.DB, f?.kind, f?.id)) return bad(`Not in the library: ${f?.id}`, 404)
  }
  await env.DB.batch([env.DB.prepare('UPDATE videos SET featured = NULL'), env.DB.prepare('UPDATE articles SET featured = NULL'),
    ...list.map((f, i) => env.DB.prepare(`UPDATE ${f.kind === 'video' ? 'videos' : 'articles'} SET featured = ? WHERE id = ?`).bind(i + 1, f.id)),
    touch(env.DB)])
  return json(list.map(f => ({ kind: f.kind, id: f.id })))
}
