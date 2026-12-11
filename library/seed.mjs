// One-off import: the list and thumbnails from the old static library -> seed.sql for D1.
// node seed.mjs [base-url]   then   npx wrangler d1 execute openfettle-library --local|--remote --file seed.sql
import { writeFileSync } from 'node:fs'
import { validate } from './src/lib.js'

const base = process.argv[2] || 'https://openfettle-library.pages.dev/'
const lib = await (await fetch(base + 'library.json', { cache: 'no-store' })).json()
const q = s => "'" + String(s).replaceAll("'", "''") + "'"
const sql = []
for (const v of lib.videos) {
  const errs = validate(v, lib.sections.map(s => s.id))
  if (errs.length) throw new Error(`${v.id}: ${errs.join('; ')}`)
  const r = await fetch(`${base}thumbs/${v.id}.webp`)
  if (!r.ok) throw new Error(`${v.id}: thumbnail HTTP ${r.status}`)
  const hex = Buffer.from(await r.arrayBuffer()).toString('hex')
  sql.push(`INSERT INTO videos (id, title, creator, channel, seconds, section, lang, approved, thumb, thumb_type) VALUES (${[v.id, v.title, v.creator, v.channel].map(q).join(', ')}, ${v.seconds}, ${[v.section, v.lang, v.approved].map(q).join(', ')}, X'${hex}', 'image/webp');`)
}
sql.push(`INSERT OR REPLACE INTO meta (k, v) VALUES ('updated', ${q(lib.updated)});`)
writeFileSync(new URL('./seed.sql', import.meta.url), sql.join('\n') + '\n')
console.log(`${lib.videos.length} videos -> seed.sql`)
