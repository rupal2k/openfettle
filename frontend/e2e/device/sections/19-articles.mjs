// Library → Articles (1.14): the list comes from the library site's library.json, an article's text
// from articles/<id>.json when it is opened. Reading is offline-safe once opened; quizzes are
// checked only when the live list has one (the public library starts without quizzes).
import { waitFor, back, sleep } from '../lib/device.mjs'

export default {
  id: '19-articles', title: 'Articles', fixture: 'trained',
  async run({ app, check }) {
    const p = app.page
    const lib = await (await fetch('https://openfettle-library.pages.dev/library.json')).json()
    const articles = lib.articles || []
    const used = lib.sections.filter(s => articles.some(a => a.section === s.id))
    await app.go('library')
    await app.tap(p.getByRole('button', { name: 'Articles', exact: true }), { after: 300 })
    const loaded = await waitFor(async () => await p.locator('.wtiles button.wtile').count() > 0, { timeout: 20000, label: 'the article list' }).then(() => true).catch(() => false)
    check('the article list loads from the library site', loaded)
    const rows = await p.locator('.wtiles button.wtile').count()
    // Featured articles also get a tile in the Featured row on top, so they count twice
    const want = articles.length + articles.filter(a => a.featured).length
    check('it shows every article in the library', rows === want, `${rows} of ${want} (${articles.length} articles, featured ones twice)`)
    const wide = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('.wtiles button.wtile')].filter(e => e.getBoundingClientRect().right > W + 1).length })
    check('every article tile fits the screen', wide === 0, `${wide} tiles wider than the screen`)
    const chips = await p.locator('[aria-label="Article topics"] button').allInnerTexts()
    check("the articles' topics are offered", chips.length === used.length + 1, chips.join(' | '))
    const first = used[used.length - 1]
    await app.tap(p.getByRole('button', { name: first.name, exact: true }), { after: 400 })
    const inSec = articles.filter(a => a.section === first.id).length
    check('a topic chip filters the list', await p.locator('.wtiles button.wtile').count() === inSec, `${first.name}: ${inSec}`)
    await app.tap(p.getByRole('button', { name: 'All', exact: true }), { after: 400 })
    // A recipe with numbered steps shows them as a list; the source link is the article's own
    const target = articles.find(a => /rajma/i.test(a.title)) || articles[0]
    await app.tap(p.locator('.wtiles button.wtile', { hasText: target.title }).first(), { after: 500 })
    const opened = await waitFor(async () => await p.locator('#modal-root h2, #modal-root h3').filter({ hasText: target.title }).count() > 0, { timeout: 15000, label: 'the reader' }).then(() => true).catch(() => false)
    check('an article opens in the reader', opened, target.title)
    // the text arrives after the reader opens (articles/<id>.json)
    await waitFor(async () => await p.locator('#modal-root li').count() > 0, { timeout: 15000, label: 'the article text' }).catch(() => {})
    await p.screenshot({ path: 'reports/19-reader.png' }).catch(() => {})
    const blocks = await p.evaluate(() => ({ ol: document.querySelectorAll('#modal-root ol li').length, ul: document.querySelectorAll('#modal-root ul li').length, links: [...document.querySelectorAll('#modal-root a')].map(a => a.getAttribute('href')) }))
    check('the reader shows its lists and steps', blocks.ul > 0 && (!/rajma/i.test(target.title) || blocks.ol > 0), `ul ${blocks.ul}, ol ${blocks.ol}`)
    check('its links are https only', blocks.links.length > 0 && blocks.links.every(h => /^https:\/\//.test(h)), blocks.links.slice(-1).join(''))
    back(); await sleep(800)   // the phone's own Back key
    await waitFor(async () => await p.locator('#modal-root ol li, #modal-root ul li').count() === 0, { timeout: 5000, label: 'the reader to close' }).catch(() => {})
    check('Back closes the reader', await p.locator('#modal-root ul li').count() === 0)
    const quiz = articles.find(a => a.quiz) || lib.videos.find(v => v.quiz)
    if (quiz) check('an item with a quiz offers it', await p.getByRole('button', { name: `Quiz on ${quiz.title}` }).count() > 0, quiz.title)
  },
}
