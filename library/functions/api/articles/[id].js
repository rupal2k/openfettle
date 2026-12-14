import { ARTICLE_ID, listSections, validateArticle, articleRow, today, touch } from '../../../src/lib.js'
import { readingMinutes } from '../../../public/admin/articletext.js'
import { json, bad, body } from '../../../src/http.js'

export async function onRequestGet({ env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const a = await env.DB.prepare('SELECT id, title, summary, body, section, lang, minutes, featured, approved, updated, thumb_v, draft, url, author FROM articles WHERE id = ?').bind(params.id).first()
  return a ? json(a) : bad('Not in the library', 404)
}

// Edit: the same fields as a new article (functions/api/articles.js)
export async function onRequestPut({ request, env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const a = await body(request)
  if (!a || typeof a !== 'object') return bad('Send JSON')
  const errs = validateArticle(a, (await listSections(env.DB)).map(s => s.id))
  if (errs.length) return bad(errs.join('; '))
  const r = articleRow(a, readingMinutes)
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE articles SET title = ?, summary = ?, body = ?, section = ?, lang = ?, minutes = ?, url = ?, author = ?, draft = ?, updated = ? WHERE id = ?')
    .bind(r.title, r.summary, r.body, r.section, r.lang, r.minutes, r.url, r.author, r.draft, today(), params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}

// Publish or take back to draft: { draft: true | false }
export async function onRequestPatch({ request, env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const b = await body(request)
  if (typeof b?.draft !== 'boolean') return bad('Send { draft: true } or { draft: false }')
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE articles SET draft = ? WHERE id = ?').bind(b.draft ? 1 : 0, params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}

export async function onRequestDelete({ env, params }) {
  if (!ARTICLE_ID.test(params.id)) return bad('bad id')
  const [del] = await env.DB.batch([env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(params.id),
    env.DB.prepare("DELETE FROM quizzes WHERE kind = 'article' AND item_id = ?").bind(params.id), touch(env.DB)])
  return del.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}
