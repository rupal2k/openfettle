// Copies the app's places list and crisis check into the Worker, so app and Worker cannot disagree.
// Run before `wrangler dev` / `wrangler deploy` (npm run build); commit the two generated files.
import { copyFileSync, writeFileSync } from 'node:fs'
import { PLACES } from '../frontend/src/lib/guide/places.js'

const here = p => new URL(p, import.meta.url)
const places = PLACES.map(({ id, name, about, since }) => ({ id, name, about, since }))
writeFileSync(here('src/places.json'), JSON.stringify(places, null, 1) + '\n')
copyFileSync(here('../frontend/src/lib/guide/crisis.js'), here('src/crisis.js'))
console.log(`guide: ${places.length} places, crisis.js copied`)
