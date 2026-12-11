import { ARTICLE_ID } from '../../src/lib.js'
import { publicJson, notFound } from '../../src/http.js'

// /articles/<id>.json: one article's text and its quiz (questions or null)
export async function onRequestGet({ env, params }) {
  const id = String(params.file).replace(/\.json$/, '')
  if (!ARTICLE_ID.test(id)) return notFound()
  const a = await env.DB.prepare('SELECT id, title, summary, body, section, lang, minutes, updated FROM articles WHERE id = ?').bind(id).first()
  if (!a) return notFound()
  const q = await env.DB.prepare("SELECT questions FROM quizzes WHERE kind = 'article' AND item_id = ?").bind(id).first('questions')
  return publicJson({ ...a, quiz: q ? JSON.parse(q) : null })
}
