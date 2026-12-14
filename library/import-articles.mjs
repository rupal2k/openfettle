#!/usr/bin/env node
// Bulk-add articles written outside the admin (any library: OpenFettle's or a host's).
//
//   node import-articles.mjs <articles.mjs|.json> [--sources list.json] [--section id:Name ...] > articles.sql
//   npx wrangler d1 execute <database> --local|--remote --file articles.sql
//
// articles: [{ title, summary, body, section, lang?, from? }]. With --sources, an article's `from`
// (a row number in that list of { title, url, source }) adds a "Further reading" link to the original.
// --section adds a section if missing (at the end). Ids come from the title, so running the same file
// again adds nothing twice (INSERT OR IGNORE). Every article is checked like the admin checks it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { validateArticle, ARTICLE_ID, SECTION_ID } from './src/lib.js'
import { readingMinutes } from './public/admin/articletext.js'

const BUILT_IN = ['form', 'workouts', 'mobility', 'calm', 'food']
const q = s => "'" + String(s).replaceAll("'", "''") + "'"

// Same title, same id: a slug plus 4 characters of the title's hash
export const stableId = title => {
  const base = String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'article'
  return base + '-' + createHash('sha256').update(String(title)).digest('hex').slice(0, 4)
}

export function toSql(articles, { sources = null, sections = [], today = new Date().toISOString().slice(0, 10) } = {}) {
  const sectionIds = [...BUILT_IN, ...sections.map(s => s.id)]
  const out = sections.map((s, i) => `INSERT OR IGNORE INTO sections (id, name, pos) VALUES (${q(s.id)}, ${q(s.name)}, (SELECT COALESCE(MAX(pos), 0) + 1 FROM sections));`)
  const errors = [], ids = new Set()
  articles.forEach((a, i) => {
    let body = String(a.body ?? '').trim()
    if (sources && a.from != null) {
      const s = sources[a.from]
      // shortcut: drops the whole query string (feeds add tracking and newsletter templates); fine for article pages, not for links that need one
      const url = s && String(s.url).split(/[?#]/)[0]
      if (!s || !/^https:\/\/[^\s()<>"'{}]+$/.test(url)) errors.push(`#${i} "${a.title}": no usable source for from=${a.from}`)
      else body += `\n\n## Further reading\n\n- [${s.title.replace(/[\[\]]/g, '')}](${url}) (${s.source})`
    }
    const row = { title: String(a.title ?? '').trim(), summary: String(a.summary ?? '').trim(), body, section: a.section, lang: a.lang || 'en' }
    const errs = validateArticle(row, sectionIds)
    const id = stableId(row.title)
    if (!ARTICLE_ID.test(id)) errs.push('title gives no usable id')
    if (ids.has(id)) errs.push('same title as another article')
    ids.add(id)
    if (errs.length) return errors.push(`#${i} "${row.title}": ${errs.join('; ')}`)
    out.push(`INSERT OR IGNORE INTO articles (id, title, summary, body, section, lang, minutes, approved, updated) VALUES (${[id, row.title, row.summary, row.body, row.section, row.lang].map(q).join(', ')}, ${readingMinutes(row.body)}, ${q(today)}, ${q(today)});`)
  })
  if (errors.length) throw new Error('Not imported:\n' + errors.join('\n'))
  out.push(`INSERT INTO meta (k, v) VALUES ('updated', ${q(today)}) ON CONFLICT(k) DO UPDATE SET v = excluded.v;`)
  return out.join('\n') + '\n'
}

async function main() {
  const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'))
  if (!file) throw new Error('usage: node import-articles.mjs <articles.mjs|.json> [--sources list.json] [--section id:Name]')
  const val = flag => args.flatMap((a, i) => a === flag ? [args[i + 1]] : [])
  const articles = file.endsWith('.json') ? JSON.parse(readFileSync(file, 'utf8')) : (await import(pathToFileURL(resolve(file)))).default
  const src = val('--sources')[0], sources = src ? JSON.parse(readFileSync(src, 'utf8')) : null
  const sections = val('--section').map(s => { const [id, ...name] = s.split(':'); if (!SECTION_ID.test(id) || !name.join(':').trim()) throw new Error('bad --section ' + s); return { id, name: name.join(':').trim().slice(0, 40) } })
  process.stdout.write(toSql(articles, { sources, sections }))
  console.error(`${articles.length} articles checked`)
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exit(1) })
