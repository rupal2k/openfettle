// Exercises → Videos: the list comes from openfettle-library.pages.dev through the app's real
// fetch path (CSP + CapacitorHttp), with thumbnails from the same origin, and nothing is requested
// from YouTube or Google before a tap. The tap is checked at the link openVideo would open (its QA
// hook records it): playing YouTube on the owner's phone would add the video to their YouTube
// history. Playing it in the in-app browser window stays a manual check.
import { waitFor } from '../lib/device.mjs'

export default {
  id: '17-videos', title: 'Video library', fixture: 'trained',
  async run({ app, check, manual }) {
    const p = app.page
    // Expected counts come from the live list itself, so the section keeps working as videos are added in the admin
    const lib = await (await fetch('https://openfettle-library.pages.dev/library.json')).json()
    const used = lib.sections.filter(s => lib.videos.some(v => v.section === s.id))
    const calm = lib.videos.filter(v => v.section === 'calm').length
    await p.evaluate(() => {
      window.__videoOpened = []   // openVideo records the link instead of opening the in-app browser
      window.__res = () => performance.getEntriesByType('resource').map(e => e.name)
    })
    await app.go('library')
    await app.tap(p.getByRole('button', { name: 'Videos', exact: true }), { after: 300 })
    const loaded = await waitFor(async () => await p.locator('.wtiles button.wtile').count() > 0, { timeout: 20000, label: 'the video list' }).then(() => true).catch(() => false)
    check('the video list loads from the library site', loaded)
    const cards = await p.locator('.wtiles button.wtile').count()
    check('it shows every video in the library', cards === lib.videos.length, `${cards} of ${lib.videos.length}`)
    const chips = await p.locator('[aria-label="Video topics"] button').allInnerTexts()
    check("the library's topics are offered", chips.length === used.length + 1, chips.join(' | '))
    await app.tap(p.getByRole('button', { name: 'Breathing and calm', exact: true }), { after: 400 })
    check('a topic chip filters the list', await p.locator('.wtiles button.wtile').count() === calm)
    await app.tap(p.getByRole('button', { name: 'All', exact: true }), { after: 400 })
    const thumbs = await waitFor(() => p.evaluate(() => [...document.querySelectorAll('.list img')].slice(0, 4).every(i => i.complete && i.naturalWidth > 0)), { timeout: 15000, label: 'thumbnails' }).then(() => true).catch(() => false)
    check('thumbnails load', thumbs)
    const res = await p.evaluate(() => window.__res())
    const google = res.filter(u => /youtube\.com|ytimg\.com|googlevideo|google\.com/.test(u))
    check('nothing is requested from YouTube or Google before a tap', google.length === 0, google.slice(0, 2).join(', ') || `${res.filter(u => /pages\.dev/.test(u)).length} requests to the library site`)
    await app.tap(p.locator('.wtiles button.wtile').first(), { after: 300 })
    const opened = await p.evaluate(() => window.__videoOpened)
    check("a tap opens that video's YouTube link", opened.length === 1 && /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(opened[0]), opened[0])
    manual('the video plays in the in-app browser window', 'Library → Videos → tap any video: it opens in a browser window over the app; the close button and Back both return to Videos')
  },
}
