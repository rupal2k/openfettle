import { ARTICLE_ID, MAX_THUMB, imageType, touch } from '../../../../src/lib.js'
import { bad } from '../../../../src/http.js'

// PUT the picture's bytes (WebP or JPEG, at most 500 KB; the admin crops it to 16:9 and resizes it first). DELETE removes it.
export async function onRequestPut({ request, env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const bytes = await request.arrayBuffer()
  if (!bytes.byteLength) return bad('Send the picture')
  if (bytes.byteLength > MAX_THUMB) return bad('The picture is too big (at most 500 KB after resizing)', 413)
  const type = imageType(bytes)
  if (!type) return bad('Use a WebP or JPEG picture')
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE articles SET thumb = ?, thumb_type = ?, thumb_v = ? WHERE id = ?')
    .bind(bytes, type, Date.now(), params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}

export async function onRequestDelete({ env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE articles SET thumb = NULL, thumb_type = NULL, thumb_v = NULL WHERE id = ?').bind(params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}
