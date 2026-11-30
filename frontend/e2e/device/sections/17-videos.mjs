// Exercises → Videos: the list comes from openfettle-library.pages.dev through the app's real
// fetch path (CSP + CapacitorHttp), with thumbnails from the same origin, and nothing is requested
// from YouTube or Google before a tap. The tap is checked at the link the app hands to Android
// (window.open is recorded, not followed): launching YouTube on the owner's phone would add the
// video to their YouTube history. Opening the YouTube app stays a manual check.
import { waitFor } from '../lib/device.mjs'

export default {
  id: '17-videos', title: 'Video library', fixture: 'trained',
  async run({ app, check, manual }) {
    const p = app.page
    await p.evaluate(() => {
      window.__opened = []
      window.open = (u) => { window.__opened.push(String(u)); return null }
      window.__res = () => performance.getEntriesByType('resource').map(e => e.name)
    })
    await app.go('library')
    await app.tap(p.getByRole('button', { name: 'Videos', exact: true }), { after: 300 })
    const loaded = await waitFor(async () => await p.locator('.list button.item').count() > 0, { timeout: 20000, label: 'the video list' }).then(() => true).catch(() => false)
    check('the video list loads from the library site', loaded)
    const cards = await p.locator('.list button.item').count()
    check('it shows the 26 approved videos', cards === 26, `${cards} cards`)
    const chips = await p.locator('[aria-label="Video topics"] button').allInnerTexts()
    check('the five topics are offered', chips.length === 6, chips.join(' | '))
    await app.tap(p.getByRole('button', { name: 'Breathing and calm', exact: true }), { after: 400 })
    check('a topic chip filters the list', await p.locator('.list button.item').count() === 5)
    await app.tap(p.getByRole('button', { name: 'All', exact: true }), { after: 400 })
    const thumbs = await waitFor(() => p.evaluate(() => [...document.querySelectorAll('.list img')].slice(0, 4).every(i => i.complete && i.naturalWidth > 0)), { timeout: 15000, label: 'thumbnails' }).then(() => true).catch(() => false)
    check('thumbnails load', thumbs)
    const res = await p.evaluate(() => window.__res())
    const google = res.filter(u => /youtube\.com|ytimg\.com|googlevideo|google\.com/.test(u))
    check('nothing is requested from YouTube or Google before a tap', google.length === 0, google.slice(0, 2).join(', ') || `${res.filter(u => /pages\.dev/.test(u)).length} requests to the library site`)
    await app.tap(p.locator('.list button.item').first(), { after: 300 })
    const opened = await p.evaluate(() => window.__opened)
    check('a tap hands Android the YouTube link for that video', opened.length === 1 && /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(opened[0]), opened[0])
    manual('the tap opens the YouTube app', 'Exercises → Videos → tap any video: the YouTube app (or the browser) opens it; Back returns to Videos')
  },
}
