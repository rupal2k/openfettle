import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseLibrary, loadLibrary, watchUrl, thumbUrl, SECTIONS, LIB_BASE, parseQuiz, parseArticleFile, mergeLibraries, sources, quizKey, loadAll, openLink, articleThumbUrl } from './library.js'

// the catalogue the Pages build writes, built from the approved list
const entries = JSON.parse(readFileSync(new URL('./library.fixture.json', import.meta.url), 'utf8'))   // the first approved list (26)
const catalogue = (videos = entries) => ({ v: 1, updated: '2026-11-30', sections: SECTIONS.map(([id, name]) => ({ id, name })), videos })
const one = over => ({ ...entries[0], ...over })

// in-memory Cache API
let store
beforeEach(() => {
  store = new Map()
  globalThis.caches = { open: async () => ({ match: async k => (store.has(k) ? new Response(store.get(k)) : undefined), put: async (k, r) => store.set(k, await r.text()) }) }
})
const HOUR = 3600e3
const ok = body => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body))
const fail = async () => { throw new TypeError('offline') }

describe('parseLibrary', () => {
  it('keeps Vimeo, file and magnet videos with their links, and drops ones without a usable link', () => {
    const magnet = 'magnet:?xt=urn:btih:' + 'a'.repeat(40) + '&dn=yoga.mp4'
    const lib = parseLibrary(catalogue([entries[0],
      one({ id: 'vimeo-76979871', url: 'https://vimeo.com/76979871' }),
      one({ id: 'file-0123456789ab', url: 'https://pub-x.r2.dev/squat.mp4' }),
      one({ id: 'magnet-0123456789ab', url: magnet, licence: 'CC BY 4.0' }),
      one({ id: 'vimeo-1', url: 'http://vimeo.com/1' }), one({ id: 'file-aaaaaaaaaaaa' }),
      one({ id: 'magnet-aaaaaaaaaaaa', url: 'https://x.example/a' }), one({ id: 'file-bbbbbbbbbbbb', url: 'magnet:?xt=urn:btih:' + 'b'.repeat(40) })]))
    expect(lib.videos.map(v => v.id)).toEqual([entries[0].id, 'vimeo-76979871', 'file-0123456789ab', 'magnet-0123456789ab'])
    expect(lib.videos[0].url).toBeUndefined()
    expect(lib.videos[3]).toMatchObject({ url: magnet, licence: 'CC BY 4.0' })
  })
  it('reads the catalogue the Pages build writes', () => {
    const lib = parseLibrary(catalogue())
    expect(lib.updated).toBe('2026-11-30')
    expect(lib.videos).toHaveLength(26)
    expect(Object.keys(lib.videos[0]).sort()).toEqual(['creator', 'featured', 'id', 'lang', 'quiz', 'seconds', 'section', 'title'])   // no channel link
    expect(lib.articles).toEqual([]); expect(lib.name).toBe('')
  })
  it('refuses shapes it cannot trust', () => {
    expect(parseLibrary({ ...catalogue(), v: 2 })).toBe(null)
    expect(parseLibrary('<!doctype html><title>404</title>')).toBe(null)
    expect(parseLibrary({ ...catalogue(), videos: 'x' })).toBe(null)
    expect(parseLibrary(catalogue(Array.from({ length: 201 }, (_, i) => one({ id: String(i).padStart(11, 'a') }))))).toBe(null)
    expect(parseLibrary(null)).toBe(null)
  })
  it('drops single bad videos and keeps the rest', () => {
    const bad = [one({ id: 'https://evil.example/x' }), one({ id: 'abc' }), one({ id: 'bbbbbbbbbbb', seconds: -1 }),
      one({ id: 'ccccccccccc', section: 'dance' }), one({ id: 'ddddddddddd', title: 'x'.repeat(141) }), one({ id: 'eeeeeeeeeee', creator: '' })]
    const lib = parseLibrary(catalogue([...bad, entries[1]]))
    expect(lib.videos.map(v => v.id)).toEqual([entries[1].id])
  })
  it('takes its sections from the list, so new ones need no app release', () => {
    const sections = [{ id: 'recipes', name: 'Healthy recipes' }, { id: 'form', name: 'Technique' }]
    const lib = parseLibrary({ ...catalogue([one({ id: 'aaaaaaaaaaa', section: 'recipes' }), one({ id: 'bbbbbbbbbbb', section: 'food' }), entries[0]]), sections })
    expect(lib.sections).toEqual([['recipes', 'Healthy recipes'], ['form', 'Technique']])
    expect(lib.videos.map(v => v.section)).toEqual(['recipes', entries[0].section].filter(s => s !== 'food'))
  })
  it('falls back to the built-in sections when the list has none it can trust', () => {
    for (const sections of [undefined, [], 'x', [{ id: 'Bad Id', name: 'x' }], [{ id: 'ok', name: 'x'.repeat(41) }],
      [{ id: 'dup', name: 'A' }, { id: 'dup', name: 'B' }], Array.from({ length: 21 }, (_, i) => ({ id: 's' + i, name: 'S' + i }))])
      expect(parseLibrary({ ...catalogue(), sections }).sections, JSON.stringify(sections)?.slice(0, 40)).toBe(SECTIONS)
  })
})

describe('links', () => {
  it('builds the YouTube link and the thumbnail from the id', () => {
    expect(watchUrl('j_5du-KhOu4')).toBe('https://www.youtube.com/watch?v=j_5du-KhOu4')
    expect(thumbUrl('j_5du-KhOu4')).toBe(LIB_BASE + 'thumbs/j_5du-KhOu4.webp')
    expect(LIB_BASE).toBe('https://openfettle-library.pages.dev/')
  })
})

describe('loadLibrary', () => {
  const now = Date.parse('2026-12-01T10:00:00Z')
  it('fetches, caches, and uses the cache within the hour', async () => {
    let calls = 0
    const fetchFn = async () => { calls++; return new Response(JSON.stringify(catalogue())) }
    expect((await loadLibrary({ fetchFn, now })).videos).toHaveLength(26)
    const again = await loadLibrary({ fetchFn, now: now + HOUR - 1 })
    expect(calls).toBe(1)
    expect(again.stale).toBe(false)
  })
  it('offline with an old cache shows the cached copy, marked stale', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const lib = await loadLibrary({ fetchFn: fail, now: now + 5 * 24 * HOUR })
    expect(lib.videos).toHaveLength(26)
    expect(lib.stale).toBe(true)
  })
  it('offline with nothing cached returns null', async () => {
    expect(await loadLibrary({ fetchFn: fail, now })).toBe(null)
  })
  it('a broken response keeps the cached copy and does not overwrite it', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const lib = await loadLibrary({ fetchFn: ok('<html>oops</html>'), now: now + 2 * HOUR })
    expect(lib.videos).toHaveLength(26)
    expect(lib.stale).toBe(true)
    const later = await loadLibrary({ fetchFn: fail, now: now + 3 * HOUR })
    expect(later.videos).toHaveLength(26)
  })
  it('an HTTP error keeps the cached copy', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const lib = await loadLibrary({ fetchFn: async () => new Response('nope', { status: 404 }), now: now + 2 * HOUR })
    expect(lib.stale).toBe(true)
  })
})

describe('audit fixes', () => {
  const now = Date.parse('2026-12-01T10:00:00Z')
  it('a response over 512 KB is refused and the cached copy kept', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const huge = JSON.stringify(catalogue()) + ' '.repeat(600 * 1024)
    const lib = await loadLibrary({ fetchFn: ok(huge), now: now + 2 * HOUR })
    expect(lib.stale).toBe(true)
  })
  it('an updated value that is not a date becomes empty (no "Invalid Date" on screen)', () => {
    expect(parseLibrary({ ...catalogue(), updated: 'yesterday' }).updated).toBe('')
    expect(parseLibrary({ ...catalogue(), updated: '2026-11-30T09:00:00Z' }).updated).toBe('2026-11-30')
  })
})

describe('size check before reading', () => {
  it('a declared Content-Length over the cap is refused without reading the body', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    let read = false
    const res = { ok: true, headers: new Headers({ 'content-length': String(5 * 1024 * 1024) }), text: async () => { read = true; return '{}' } }
    expect(await loadLibrary({ fetchFn: async () => res, now })).toBe(null)
    expect(read).toBe(false)
  })
})

describe('final review fixes', () => {
  const now = Date.parse('2026-12-01T10:00:00Z')
  it('a list where every entry is bad does not replace the good copy', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const allBad = catalogue(entries.map(e => ({ ...e, id: 'https://evil.example/' + e.id })))
    const lib = await loadLibrary({ fetchFn: ok(allBad), now: now + 2 * HOUR })
    expect(lib.videos).toHaveLength(26)
    expect(lib.stale).toBe(true)
    expect(parseLibrary(allBad)).toBe(null)
  })
  it('a stalled fetch gives up and shows the saved copy', async () => {
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const hang = (_, opts) => new Promise((_, reject) => opts?.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'AbortError'))))
    const t0 = Date.now()
    const lib = await loadLibrary({ fetchFn: hang, now: now + 2 * HOUR, timeoutMs: 50 })
    expect(lib.stale).toBe(true)
    expect(Date.now() - t0).toBeLessThan(2000)
  })
})

describe('stalled body', () => {
  it('a body that stalls after the headers also gives up', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    await loadLibrary({ fetchFn: ok(catalogue()), now })
    const res = { ok: true, headers: new Headers(), text: () => new Promise(() => {}) }
    const lib = await loadLibrary({ fetchFn: async () => res, now: now + 2 * HOUR, timeoutMs: 50 })
    expect(lib.stale).toBe(true)
  })
})

describe('openVideo', async () => {
  const { openVideo } = await import('./library.js')
  it('in the app: opens the in-app browser window over OpenFettle', async () => {
    const calls = []
    await openVideo('j_5du-KhOu4', { native: true, browser: { open: async o => calls.push(o) }, open: () => calls.push('window') })
    expect(calls).toEqual([{ url: 'https://www.youtube.com/watch?v=j_5du-KhOu4' }])
  })
  it('in a browser (self-hosted web app): a new tab', async () => {
    const calls = []
    await openVideo('j_5du-KhOu4', { native: false, open: (u, t, f) => calls.push([u, t, f]) })
    expect(calls).toEqual([['https://www.youtube.com/watch?v=j_5du-KhOu4', '_blank', 'noopener']])
  })
  it('opens a Vimeo or file video at its own https link, and nothing else', async () => {
    const calls = [], deps = { native: true, browser: { open: async o => calls.push(o.url) } }
    await openVideo('vimeo-76979871', deps, 'https://vimeo.com/76979871')
    await openVideo('file-0123456789ab', deps, 'https://pub-x.r2.dev/squat.mp4')
    await openVideo('file-0123456789ab', deps, 'javascript:alert(1)')
    await openVideo('file-0123456789ab', deps)
    expect(calls).toEqual(['https://vimeo.com/76979871', 'https://pub-x.r2.dev/squat.mp4'])
  })
  it('refuses an id that is not a YouTube id', async () => {
    const calls = []
    await openVideo('https://evil.example/x', { native: true, browser: { open: async o => calls.push(o) }, open: () => calls.push('window') })
    expect(calls).toEqual([])
  })
  it('falls back to a new tab if the in-app browser fails', async () => {
    const calls = []
    await openVideo('j_5du-KhOu4', { native: true, browser: { open: async () => { throw new Error('no plugin') } }, open: u => calls.push(u) })
    expect(calls).toEqual(['https://www.youtube.com/watch?v=j_5du-KhOu4'])
  })
})

const art = over => ({ id: 'protein-basics-ab12', title: 'Protein basics', summary: 'How much', minutes: 3, section: 'food', lang: 'en', featured: null, quiz: true, ...over })
const quiz = () => [0, 1, 2, 3].map(i => ({ q: 'Q' + i, choices: ['a', 'b', 'c', 'd'], answer: i, explain: i ? '' : 'because' }))

describe('articles, quizzes, featured', () => {
  it('reads articles, featured order and quiz flags, and drops bad ones', () => {
    const lib = parseLibrary({ ...catalogue([one({ featured: 2, quiz: true })]), name: 'Acme Wellness',
      articles: [art({ featured: 1 }), art({ id: 'Bad Id' }), art({ id: 'xyz-1', section: 'dance' }), art({ id: 'xyz-2', minutes: 0 }), art({ id: 'xyz-3', title: '' })] })
    expect(lib.name).toBe('Acme Wellness')
    expect(lib.articles.map(a => a.id)).toEqual(['protein-basics-ab12'])
    expect(lib.articles[0]).toMatchObject({ featured: 1, quiz: true })
    expect(lib.videos[0]).toMatchObject({ featured: 2, quiz: true })
    expect(parseLibrary({ ...catalogue([one({ featured: 11, quiz: 'yes' })]) }).videos[0]).toMatchObject({ featured: null, quiz: false })
  })
  it('keeps a link item\'s https url and a byline, and drops anything else in them', () => {
    const lib = parseLibrary({ ...catalogue([]), articles: [art({ url: 'https://pod.example/ep-1', author: 'Dr A. Sen' }),
      art({ id: 'xyz-4', url: 'http://pod.example/x', author: 'x'.repeat(61) }), art({ id: 'xyz-5', url: 'javascript:alert(1)' }), art({ id: 'xyz-6', url: 'https://a b' })] })
    expect(lib.articles.map(a => [a.id, a.url, a.author])).toEqual([['protein-basics-ab12', 'https://pod.example/ep-1', 'Dr A. Sen'],
      ['xyz-4', undefined, undefined], ['xyz-5', undefined, undefined], ['xyz-6', undefined, undefined]])
  })
  it('keeps a library that has only articles', () => {
    expect(parseLibrary({ ...catalogue([]), articles: [art()] }).articles).toHaveLength(1)
    expect(parseLibrary({ ...catalogue([]), articles: [] })).toBe(null)
  })
  it('checks quizzes question by question', () => {
    expect(parseQuiz(quiz())).toHaveLength(4)
    expect(parseQuiz([...quiz(), quiz()[0]])).toHaveLength(5)
    for (const bad of [quiz().slice(0, 3), [...quiz(), ...quiz()], 'x', null,
      [{ ...quiz()[0], choices: ['a', 'b', 'c'] }, ...quiz().slice(1)], [{ ...quiz()[0], answer: 4 }, ...quiz().slice(1)],
      [{ ...quiz()[0], q: '' }, ...quiz().slice(1)], [{ ...quiz()[0], choices: ['a', 'b', 'c', 1] }, ...quiz().slice(1)]])
      expect(parseQuiz(bad)).toBe(null)
  })
  it('reads an article file', () => {
    const a = parseArticleFile({ id: 'protein-basics-ab12', title: 'Protein basics', summary: 'How much', body: '## Hi', minutes: 2, quiz: quiz() })
    expect(a).toMatchObject({ minutes: 2, body: '## Hi' }); expect(a.quiz).toHaveLength(4)
    expect(parseArticleFile({ id: 'protein-basics-ab12', title: 'x', body: 'y', quiz: null }).quiz).toBe(null)
    expect(parseArticleFile({ id: '../etc', title: 'x', body: 'y' })).toBe(null)
    expect(parseArticleFile({ id: 'abc', title: 'x', body: 'y'.repeat(20001) })).toBe(null)
  })
})

describe('host libraries', () => {
  const host = 'https://lib.acme.example/', main = 'https://openfettle-library.pages.dev/'
  it('lists the host first, and the public library unless turned off', () => {
    expect(sources(host, main).map(s => s.key)).toEqual(['host', 'main'])
    expect(sources('', main).map(s => s.key)).toEqual(['main'])
    expect(sources(host, '').map(s => s.key)).toEqual(['host'])
    expect(sources(main, main).map(s => s.key)).toEqual(['host'])
    // no own library and the public one turned off: still the public one, never nothing
    expect(sources('', '')).toEqual([{ key: 'main', base: main }])
  })
  it('merges: host items and sections first, featured per library, sources kept', () => {
    const h = { ...parseLibrary({ ...catalogue([one({ id: 'hhhhhhhhhhh', section: 'team', featured: 1 })]), name: 'Acme',
      sections: [{ id: 'team', name: 'Team picks' }, { id: 'food', name: 'Food' }], articles: [art({ section: 'team' })] }), stale: false }
    const m = { ...parseLibrary(catalogue([one({ id: 'mmmmmmmmmmm', featured: 1 }), one({ id: 'nnnnnnnnnnn' })])), stale: true }
    const all = mergeLibraries([{ key: 'host', base: host, lib: h }, { key: 'main', base: main, lib: m }])
    expect(all.sections.map(s => s[0])).toEqual(['team', 'food', 'form', 'workouts', 'mobility', 'calm'])
    expect(all.videos.map(v => v.id)).toEqual(['hhhhhhhhhhh', 'mmmmmmmmmmm', 'nnnnnnnnnnn'])
    expect(all.videos[0].src).toEqual({ key: 'host', base: host, name: 'Acme' })
    expect(all.videos[1].src).toEqual({ key: 'main', base: main, name: '' })
    expect(all.featured.map(i => i.id)).toEqual(['hhhhhhhhhhh', 'mmmmmmmmmmm'])
    expect(all.stale).toBe(true)
    expect(quizKey(all.articles[0])).toBe('host:article:protein-basics-ab12')
  })
  it('a library that fails to load never hides the other', async () => {
    const fetchFn = async url => url.startsWith(host) ? new Response('nope', { status: 500 }) : new Response(JSON.stringify(catalogue()))
    const all = await loadAll({ host, main, fetchFn })
    expect(all.videos).toHaveLength(26); expect(all.videos.every(v => v.src.key === 'main')).toBe(true)
    expect(await loadAll({ host: 'https://a.example/', main: 'https://b.example/', fetchFn: fail })).toBe(null)   // nothing saved for these
  })
  it('opens only https links', async () => {
    const opened = []; const open = u => opened.push(u)
    for (const u of ['javascript:alert(1)', 'http://x.y', 'data:text/html,x', 'https://www.nhs.uk/']) await openLink(u, { native: false, open })
    expect(opened).toEqual(['https://www.nhs.uk/'])
  })
})

describe('article pictures', () => {
  it('keeps a positive whole version and drops anything else', () => {
    const base = { v: 1, sections: [{ id: 'food', name: 'Food' }], videos: [] }
    const art = thumb => ({ id: 'abc-1234', title: 'T', summary: 'S', minutes: 2, section: 'food', lang: 'en', thumb })
    const lib = parseLibrary({ ...base, articles: [art(1765500000000), art(-1), art('x'), art(1.5)].map((a, i) => ({ ...a, id: 'abc-123' + i })) })
    expect(lib.articles.map(a => a.thumb)).toEqual([1765500000000, 0, 0, 0])
    expect(articleThumbUrl('abc-1230', 5, 'https://l/')).toBe('https://l/athumbs/abc-1230-5.webp')
  })
})
