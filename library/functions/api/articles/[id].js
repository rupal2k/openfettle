import { ARTICLE_ID, listSections, validateArticle, today, touch } from '../../../src/lib.js'
import { readingMinutes } from '../../../public/admin/articletext.js'
import { json, bad, body } from '../../../src/http.js'

export async function onRequestGet({ env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const a = await env.DB.prepare('SELECT id, title, summary, body, section, lang, minutes, featured, approved, updated, thumb_v FROM articles WHERE id = ?').bind(params.id).first()
  return a ? json(a) : bad('Not in the library', 404)
}

// Edit: { title, summary, body, section, lang }
export async function onRequestPut({ request, env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const a = await body(request)
  if (!a || typeof a !== 'object') return bad('Send JSON')
  const errs = validateArticle(a, (await listSections(env.DB)).map(s => s.id))
  if (errs.length) return bad(errs.join('; '))
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE articles SET title = ?, summary = ?, body = ?, section = ?, lang = ?, minutes = ?, updated = ? WHERE id = ?')
    .bind(a.title.trim(), a.summary.trim(), a.body.trim(), a.section, a.lang, readingMinutes(a.body), today(), params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}

export async function onRequestDelete({ env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const [del] = await env.DB.batch([env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(params.id),
    env.DB.prepare("DELETE FROM quizzes WHERE kind = 'article' AND item_id = ?").bind(params.id), touch(env.DB)])
  return del.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}
