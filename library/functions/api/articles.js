import { listArticles, listSections, validateArticle, articleId, articleRow, today, touch, MAX_ARTICLES } from '../../src/lib.js'
import { readingMinutes } from '../../public/admin/articletext.js'
import { json, bad, body } from '../../src/http.js'

export async function onRequestGet({ env }) {
  return json({ max: MAX_ARTICLES, articles: await listArticles(env.DB) })
}

// New article: { title, summary, body, section, lang, author?, draft? }, or a link item with { url, minutes } instead of body
export async function onRequestPost({ request, env }) {
  const a = await body(request)
  if (!a || typeof a !== 'object') return bad('Send JSON')
  const errs = validateArticle(a, (await listSections(env.DB)).map(s => s.id))
  if (errs.length) return bad(errs.join('; '))
  if (await env.DB.prepare('SELECT count(*) AS n FROM articles').first('n') >= MAX_ARTICLES) return bad(`The library already has ${MAX_ARTICLES} articles. Delete one first.`, 409)
  const row = { id: articleId(a.title), ...articleRow(a, readingMinutes), approved: today(), updated: today() }
  await env.DB.batch([env.DB.prepare('INSERT INTO articles (id, title, summary, body, section, lang, minutes, url, author, draft, approved, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(row.id, row.title, row.summary, row.body, row.section, row.lang, row.minutes, row.url, row.author, row.draft, row.approved, row.updated), touch(env.DB)])
  return json(row, 201)
}
