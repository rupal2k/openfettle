import { ARTICLE_ID, articlePage, getMeta } from '../../src/lib.js'
import { publicJson, notFound } from '../../src/http.js'
import { parseArticle } from '../../public/admin/articletext.js'

// /articles/<id>.json: one article's text and its quiz (questions or null), for the app
// /articles/<id>: the same article as a web page
export async function onRequestGet({ env, params }) {
  const json = String(params.file).endsWith('.json'), id = String(params.file).replace(/\.json$/, '')
  if (!ARTICLE_ID.test(id)) return notFound()
  // drafts are the admin's only; a link item has no text here, its url is in library.json
  const a = await env.DB.prepare("SELECT id, title, summary, body, section, lang, minutes, updated, author FROM articles WHERE id = ? AND draft = 0 AND coalesce(url, '') = ''").bind(id).first()
  if (!a) return notFound()
  if (!json) return new Response(articlePage(a, parseArticle, (await getMeta(env.DB)).name || ''), { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer' } })
  const q = await env.DB.prepare("SELECT questions FROM quizzes WHERE kind = 'article' AND item_id = ?").bind(id).first('questions')
  return publicJson({ ...a, quiz: q ? JSON.parse(q) : null })
}
