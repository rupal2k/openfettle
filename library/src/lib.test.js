import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validate, validateSections, youtubeId, page, length, verifyAccess } from './lib.js'
import { parseLink } from './sources.js'

const good = { id: 'vEeUxE4txs8', title: 'A', creator: 'B', channel: 'https://www.youtube.com/@b', seconds: 60, section: 'food', lang: 'en', approved: '2026-12-11' }

const ids = ['form', 'food']
test('validate', () => {
  assert.deepEqual(validate(good, ids), [])
  assert.equal(validate({ ...good, section: 'x', seconds: 0, channel: 'http://evil.example' }, ids).length, 3)
  assert.equal(validate({ ...good, title: 'x'.repeat(141) }, ids).length, 1)
  assert.equal(validate(good, ['form']).length, 1, 'section that no longer exists')
})

test('validateSections', () => {
  const ok = [{ id: 'food', name: 'Food basics' }, { id: 'recipes', name: 'Healthy recipes' }]
  assert.deepEqual(validateSections(ok), [])
  assert.ok(validateSections([]).length, 'empty')
  assert.ok(validateSections('x').length, 'not a list')
  assert.ok(validateSections([...ok, { id: 'recipes', name: 'Other' }]).length, 'duplicate id')
  assert.ok(validateSections([...ok, { id: 'other', name: 'healthy RECIPES' }]).length, 'duplicate name')
  assert.ok(validateSections([{ id: 'Bad Id', name: 'x' }]).length, 'bad id')
  assert.ok(validateSections([{ id: 'ok', name: ' ' }]).length, 'blank name')
  assert.ok(validateSections([{ id: 'ok', name: 'x'.repeat(41) }]).length, 'long name')
  assert.ok(validateSections(Array.from({ length: 21 }, (_, i) => ({ id: 's' + i, name: 'S' + i }))).length, 'too many')
})

test('youtubeId', () => {
  for (const s of ['vEeUxE4txs8', 'https://www.youtube.com/watch?v=vEeUxE4txs8&t=3', 'https://youtu.be/vEeUxE4txs8',
    'https://m.youtube.com/shorts/vEeUxE4txs8', 'https://www.youtube.com/embed/vEeUxE4txs8'])
    assert.equal(youtubeId(s), 'vEeUxE4txs8', s)
  for (const s of ['', 'https://evil.com/watch?v=vEeUxE4txs8', 'https://www.youtube.com/watch?v=short', 'javascript:alert(1)'])
    assert.equal(youtubeId(s), null, s)
})

test('page escapes titles and lengths format', () => {
  const html = page({ updated: '2026-12-11', sections: [{ id: 'food', name: 'Food basics' }], videos: [{ ...good, title: '<script>x</script>' }] })
  assert.ok(!html.includes('<script>x'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.equal(length(573), '9:33'); assert.equal(length(3725), '1:02:05')
})

// Signs tokens with a fresh key, the way Cloudflare Access does
const enc = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const { publicKey, privateKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])
const jwk = { ...await crypto.subtle.exportKey('jwk', publicKey), kid: 'k1' }
const env = { ACCESS_TEAM: 'team', ACCESS_AUD: 'aud1', ADMIN_EMAILS: 'Owner@example.com, other@example.com' }
const certs = async url => { assert.equal(url, 'https://team.cloudflareaccess.com/cdn-cgi/access/certs'); return { json: async () => ({ keys: [jwk] }) } }
async function token(claims, head = { alg: 'RS256', kid: 'k1' }) {
  const data = enc(head) + '.' + enc({ iss: 'https://team.cloudflareaccess.com', aud: ['aud1'], exp: 2e9, email: 'owner@example.com', ...claims })
  return data + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(data))).toString('base64url')
}

test('verifyAccess accepts a valid admin token', async () => {
  assert.equal(await verifyAccess(await token({}), env, certs, 1e9), 'owner@example.com')
})

test('verifyAccess refuses everything else', async () => {
  const cases = {
    'no token': null, 'garbage': 'a.b.c',
    'other email': await token({ email: 'stranger@example.com' }),
    'wrong audience': await token({ aud: ['other'] }),
    'wrong issuer': await token({ iss: 'https://evil.cloudflareaccess.com' }),
    'expired': await token({ exp: 1e9 - 1 }),
    'unknown key': await token({}, { alg: 'RS256', kid: 'k2' }),
    'alg none': await token({}, { alg: 'none', kid: 'k1' }),
  }
  const t = await token({}); const [h, p, s] = t.split('.')
  cases['tampered claims'] = h + '.' + enc({ ...JSON.parse(Buffer.from(p, 'base64url')), email: 'other@example.com', aud: ['aud1'] }).replace(/^/, '') + '.' + s
  for (const [name, tok] of Object.entries(cases)) assert.equal(await verifyAccess(tok, env, certs, 1e9), null, name)
  assert.equal(await verifyAccess(t, { ...env, ADMIN_EMAILS: '' }, certs, 1e9), null, 'no admins configured')
})

import { validateArticle, validateQuiz, cleanQuiz, articleId, ARTICLE_ID } from './lib.js'
import { readFileSync } from 'node:fs'

test('the admin preview uses exactly the app formatter', () => {
  const read = p => readFileSync(new URL(p, import.meta.url), 'utf8')
  assert.equal(read('../public/admin/articletext.js'), read('../../frontend/src/lib/articleText.js'), 'copy frontend/src/lib/articleText.js to library/public/admin/articletext.js')
})

test('validateArticle', () => {
  const a = { title: 'Protein basics', summary: 'How much and where from', body: 'Text', section: 'food', lang: 'en' }
  assert.deepEqual(validateArticle(a, ['food']), [])
  assert.equal(validateArticle({ ...a, title: ' ', body: 'x'.repeat(20001), section: 'nope', lang: 'fr' }, ['food']).length, 4)
})

test('articleId', () => {
  const id = articleId('Protein: how much do you need?')
  assert.match(id, /^protein-how-much-do-you-need-[a-z0-9]{4}$/); assert.ok(ARTICLE_ID.test(id))
  assert.ok(ARTICLE_ID.test(articleId('प्रोटीन')), 'non-latin title still gets a valid id')
  assert.notEqual(articleId('Same'), articleId('Same'))
})

const q = n => ({ q: 'Question ' + n, choices: ['a', 'b', 'c', 'd'], answer: n % 4, explain: '' })
test('validateQuiz', () => {
  assert.deepEqual(validateQuiz([q(1), q(2), q(3), q(4)]), [])
  assert.deepEqual(validateQuiz([q(1), q(2), q(3), q(4), q(5)]), [])
  for (const [name, quiz] of Object.entries({
    'three questions': [q(1), q(2), q(3)], 'six questions': [1, 2, 3, 4, 5, 6].map(q), 'not a list': 'x',
    'three choices': [{ ...q(1), choices: ['a', 'b', 'c'] }, q(2), q(3), q(4)],
    'same choice twice': [{ ...q(1), choices: ['a', 'A', 'c', 'd'] }, q(2), q(3), q(4)],
    'no answer': [{ ...q(1), answer: 4 }, q(2), q(3), q(4)], 'blank question': [{ ...q(1), q: ' ' }, q(2), q(3), q(4)],
    'extra field': [{ ...q(1), html: '<b>' }, q(2), q(3), q(4)], 'long explanation': [{ ...q(1), explain: 'x'.repeat(201) }, q(2), q(3), q(4)],
  })) assert.ok(validateQuiz(quiz).length, name)
  assert.deepEqual(cleanQuiz([{ q: ' Q ', choices: [' a', 'b ', 'c', 'd'], answer: 1, explain: ' ' }]), [{ q: 'Q', choices: ['a', 'b', 'c', 'd'], answer: 1 }])
})

test('setup helpers: names, emails, database id, config', async () => {
  const { validName, validEmails, parseDbId, tomlFor } = await import('../setup.mjs')
  assert.ok(validName('acme-library')); assert.ok(!validName('Acme')); assert.ok(!validName('a')); assert.ok(!validName('x"; echo hi'))
  assert.ok(validEmails('a@b.org, c@d.co')); assert.ok(!validEmails('a@b.org; echo')); assert.ok(!validEmails(''))
  const id = '12345678-1234-1234-1234-123456789abc'
  assert.equal(parseDbId(`[[d1_databases]]\nbinding = "DB"\ndatabase_id = "${id}"`), id)
  assert.equal(parseDbId(`{ "database_id": "${id}" }`), id)
  assert.equal(parseDbId('error'), null)
  assert.match(tomlFor('acme-library', id), /name = "acme-library"[\s\S]*database_id = "12345678/)
})

test('a host library page shows the host name, escaped', () => {
  const html = page({ name: 'Acme <Wellness>', sections: [], videos: [], articles: [] })
  assert.match(html, /<title>Acme &lt;Wellness&gt; library<\/title>/)
  assert.match(page({ name: '', sections: [], videos: [], articles: [] }), /<title>OpenFettle Librarybox<\/title>/)
})

test('an article page escapes everything and keeps only safe links', async () => {
  const { parseArticle } = await import('../public/admin/articletext.js')
  const { articlePage } = await import('./lib.js')
  const html = articlePage({ title: 'A <b>title</b>', minutes: 2, updated: '2026-12-11',
    body: '## Head <i>\n\nSee [NHS](https://www.nhs.uk/) and [bad](javascript:alert(1)) <script>alert(1)</script>\n\n- **one**\n- two' }, parseArticle)
  assert.ok(!/<script>/i.test(html)); assert.ok(!/href="javascript/i.test(html)); assert.ok(!/<b>title/.test(html))
  assert.match(html, /<h2>Head &lt;i&gt;<\/h2>/); assert.match(html, /<a href="https:\/\/www.nhs.uk\/" rel="noopener noreferrer">NHS<\/a>/)
  assert.match(html, /<li><strong>one<\/strong><\/li>/)
})

test('import-articles: stable ids, sources, checks, SQL quoting', async () => {
  const { toSql, stableId } = await import('../import-articles.mjs')
  assert.equal(stableId("Mindful eating vs mindless"), stableId("Mindful eating vs mindless"))
  const sql = toSql([{ title: "Dal's best friend", summary: 's', body: 'b', section: 'recipes', from: 0 }],
    { sources: [{ title: 'Orig [x]', url: 'https://ex.org/a', source: 'Ex' }], sections: [{ id: 'recipes', name: 'Healthy recipes' }], today: '2026-12-11' })
  assert.match(sql, /'Dal''s best friend'/); assert.match(sql, /\[Orig x\]\(https:\/\/ex.org\/a\) \(Ex\)/); assert.match(sql, /INSERT OR IGNORE INTO sections/)
  assert.throws(() => toSql([{ title: 'x', summary: 's', body: 'b', section: 'nope' }]), /unknown section/)
  assert.throws(() => toSql([{ title: 't', summary: 's', body: 'b', section: 'food', from: 0 }], { sources: [{ title: 'a', url: 'javascript:x', source: 'e' }] }), /no usable source/)
  assert.match(toSql([{ title: 't', summary: 's', body: 'b', section: 'food', from: 0 }], { sources: [{ title: 'a', url: 'https://ex.org/p/?adt_ei={{ subscriber.email_address }}', source: 'e' }] }), /\(https:\/\/ex.org\/p\/\) \(e\)/)
})

test('imageType knows WebP and JPEG by their bytes, nothing else', async () => {
  const { imageType } = await import('./lib.js')
  const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ').buffer
  assert.equal(imageType(webp), 'image/webp')
  assert.equal(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]).buffer), 'image/jpeg')
  assert.equal(imageType(new TextEncoder().encode('<svg onload=x>').buffer), null)
  assert.equal(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer), null)
})

test('parseLink: YouTube, Vimeo, files and magnets', async () => {
  assert.deepEqual(await parseLink('https://youtu.be/vEeUxE4txs8'), { kind: 'youtube', id: 'vEeUxE4txs8', url: null })
  assert.deepEqual(await parseLink('https://vimeo.com/76979871'), { kind: 'vimeo', id: 'vimeo-76979871', url: 'https://vimeo.com/76979871' })
  assert.equal((await parseLink('https://player.vimeo.com/video/123?h=abc123ef')).url, 'https://vimeo.com/123/abc123ef')
  const f = await parseLink('https://pub-x.r2.dev/squat.mp4')
  assert.equal(f.kind, 'file'); assert.match(f.id, /^file-[a-f0-9]{12}$/)
  assert.equal((await parseLink('https://pub-x.r2.dev/squat.mp4')).id, f.id, 'same link, same id')
  const m = await parseLink('magnet:?xt=urn:btih:' + 'A'.repeat(40) + '&dn=yoga.mp4')
  assert.equal(m.kind, 'magnet'); assert.match(m.id, /^magnet-[a-f0-9]{12}$/); assert.equal(m.name, 'yoga.mp4')
  assert.equal((await parseLink('magnet:?xt=urn:btih:' + 'a'.repeat(40))).id, m.id, 'hash case does not matter')
  for (const s of ['http://pub-x.r2.dev/a.mp4', 'javascript:alert(1)', 'magnet:?dn=x', 'magnet:?xt=urn:btih:zz', 'https://www.youtube.com/feed', 'https://user:pw@x.example/a.mp4', 'nope'])
    assert.equal(await parseLink(s), null, s)
})

test('validate: links and licences for the new kinds', () => {
  const base = { title: 'T', creator: 'C', channel: 'https://x.example/', seconds: 60, section: 'form', lang: 'en', approved: '2026-12-12' }
  assert.deepEqual(validate({ ...base, id: 'vimeo-1', url: 'https://vimeo.com/1' }, ['form']), [])
  assert.equal(validate({ ...base, id: 'vimeo-1' }, ['form']).length, 1, 'Vimeo needs its link')
  assert.equal(validate({ ...base, id: 'vEeUxE4txs8', url: 'https://x' }, ['form']).length, 1, 'YouTube keeps no url')
  const mag = { ...base, id: 'magnet-0123456789ab', url: 'magnet:?xt=urn:btih:' + 'a'.repeat(40), channel: '' }
  assert.deepEqual(validate({ ...mag, licence: 'CC BY 4.0' }, ['form']), [])
  assert.equal(validate(mag, ['form']).length, 1, 'magnet needs a licence')
})

test('drafts, link items and bylines', async () => {
  const { validateArticle, articleRow, catalogue, page, isLink } = await import('./lib.js')
  const base = { title: 'T', summary: 'S', section: 'food', lang: 'en' }
  // a link item needs an https url and minutes, not text
  assert.deepEqual(validateArticle({ ...base, url: 'https://example.org/ep-1', minutes: 30 }, ids), [])
  assert.equal(validateArticle({ ...base, url: 'http://example.org', minutes: 30 }, ids).length, 1, 'plain http')
  assert.equal(validateArticle({ ...base, url: 'javascript:alert(1)', minutes: 30 }, ids).length, 1)
  assert.equal(validateArticle({ ...base, url: 'https://example.org' }, ids).length, 1, 'no minutes')
  assert.equal(validateArticle({ ...base, body: '' }, ids).length, 1, 'a text article still needs text')
  assert.equal(validateArticle({ ...base, body: 'x', author: 'y'.repeat(61) }, ids).length, 1, 'long byline')
  assert.equal(validateArticle({ ...base, body: 'x', draft: 'yes' }, ids).length, 1, 'draft must be a boolean')
  const row = articleRow({ ...base, title: ' T ', url: 'https://example.org', minutes: 30, body: 'ignored', author: '  Dr A ', draft: true }, () => 99)
  assert.deepEqual([row.title, row.body, row.minutes, row.url, row.author, row.draft], ['T', '', 30, 'https://example.org', 'Dr A', 1])
  assert.deepEqual([articleRow({ ...base, body: 'words', author: '' }, () => 3)].map(r => [r.minutes, r.url, r.author, r.draft])[0], [3, null, null, 0])
  assert.ok(isLink({ url: 'https://x.org' }) && !isLink({ url: '' }) && !isLink({ url: null }))
  // the app's list and the public page never carry drafts; link items carry url and author, text ones don't
  const rows = {
    videos: [{ id: 'vEeUxE4txs8', title: 'Live', creator: 'C', channel: 'https://c', seconds: 60, section: 'food', lang: 'en', approved: 'd', featured: null, url: null, licence: null, draft: 0 },
      { id: 'aaaaaaaaaaa', title: 'Hidden video', creator: 'C', channel: 'https://c', seconds: 60, section: 'food', lang: 'en', approved: 'd', featured: 1, url: null, licence: null, draft: 1 }],
    articles: [{ id: 'pod-abcd', title: 'Pod', summary: 'S', section: 'food', lang: 'en', minutes: 30, featured: null, approved: 'd', updated: 'd', thumb_v: null, draft: 0, url: 'https://pod.example/1', author: 'Host' },
      { id: 'draft-abcd', title: 'Hidden article', summary: 'S', section: 'food', lang: 'en', minutes: 2, featured: null, approved: 'd', updated: 'd', thumb_v: null, draft: 1, url: null, author: null }],
  }
  const db = { prepare: sql => ({ bind: () => this, all: async () => ({ results:
    /FROM videos/.test(sql) ? rows.videos.filter(r => !/draft = 0/.test(sql) || !r.draft) : /FROM articles/.test(sql) ? rows.articles.filter(r => !/draft = 0/.test(sql) || !r.draft)
      : /FROM sections/.test(sql) ? [{ id: 'food', name: 'Food' }] : [] }) }) }
  const cat = await catalogue(db)
  assert.deepEqual(cat.videos.map(v => v.id), ['vEeUxE4txs8'])
  assert.deepEqual(cat.articles.map(a => [a.id, a.url, a.author, 'draft' in a]), [['pod-abcd', 'https://pod.example/1', 'Host', false]])
  const html = page(cat)
  assert.ok(!html.includes('Hidden') && html.includes('href="https://pod.example/1"') && html.includes('By Host') && html.includes('pod.example'))
})
