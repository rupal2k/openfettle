// Food lookups. Search goes through our API (OFF search has no CORS); barcode lookups hit
// world.openfoodfacts.org directly — it sends Access-Control-Allow-Origin: *, so they also work
// in the mobile and demo builds, which have no backend.
import { api } from './api.js'
import { MOBILE } from './mobile.js'
import { DEMO } from './demo.js'
import { OFF_FIELDS, normalizeOFF } from './off.js'

export const SEARCH_OK = !DEMO

// The APK has no backend, but CapacitorHttp (capacitor.config.json) sends fetch through the
// native stack, where CORS doesn't apply — so it queries Open Food Facts search directly.
const OFF_SEARCH = 'https://search.openfoodfacts.org/search?page_size=25&fields=' + OFF_FIELDS + '&q='

// Open Food Facts often drops connections: give up after 8 s and try once more. A timer, not an
// AbortSignal, because CapacitorHttp's fetch ignores signals. 'network' in the message picks the
// "check your connection" text on the search sheet (navigator.onLine stays true offline on Android).
const TIMEOUT_MS = 8000
async function offJson(url) {
  for (let tries = 2; ;) {
    let timer
    try {
      return await Promise.race([
        fetch(url).then(r => {
          if (!r.ok) throw Object.assign(new Error('food database error ' + r.status), { status: r.status })
          return r.json()
        }),
        new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), TIMEOUT_MS) }),
      ])
    } catch (e) {
      if (e.status < 500) throw e
      if (!--tries) throw e.status ? e : new Error('network error', { cause: e })
    } finally { clearTimeout(timer) }
  }
}

export async function searchFoods(q) {
  let hits
  if (MOBILE) hits = (await offJson(OFF_SEARCH + encodeURIComponent(q))).hits || []
  else hits = (await api('/api/food/search?q=' + encodeURIComponent(q))).hits
  return hits.map(normalizeOFF).filter(Boolean)
}

export async function lookupBarcode(code) {
  const clean = String(code).replace(/\D/g, '')
  if (clean.length < 8) return null
  const d = await offJson(`https://world.openfoodfacts.org/api/v2/product/${clean}?fields=${OFF_FIELDS}`)
    .catch(e => { if (e.status === 404) return {}; throw e })
  return d.status === 1 ? normalizeOFF(d.product) : null   // unknown codes come back 404, or 200 + status 0
}
