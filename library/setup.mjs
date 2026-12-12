#!/usr/bin/env node
// Guided setup of your OWN library + admin, in your own Cloudflare account, in a separate folder.
// It never touches this folder's wrangler.toml (that is OpenFettle's own library).
//
//   node setup.mjs              ask, create, deploy
//   node setup.mjs --dry-run    only write the folder and print the commands it would run
//
// Needs Node 20+ and a Cloudflare login (npx wrangler login). See HOSTING.md.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'

const HERE = dirname(fileURLToPath(import.meta.url))
const DRY = process.argv.includes('--dry-run')
const WRANGLER = process.env.WRANGLER || 'npx --yes wrangler@4'
const COPY = ['functions', 'public', 'src', 'migrations', 'schema.sql', 'package.json', 'HOSTING.md']

export const validName = s => /^[a-z0-9][a-z0-9-]{1,56}[a-z0-9]$/.test(s)
export const validEmails = s => s.split(',').map(x => x.trim()).every(x => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x))
export const parseDbId = out => (out.match(/"?database_id"?\s*[=:]\s*"([0-9a-f-]{36})"/) || [])[1] || null
export const tomlFor = (name, dbId) => `# Your library's Cloudflare Pages project (made by setup.mjs). Run wrangler from this folder.
name = "${name}"
pages_build_output_dir = "public"
compatibility_date = "2026-12-01"

[[d1_databases]]
binding = "DB"
database_name = "${name}"
database_id = "${dbId}"
`

function run(cmd, { cwd, input, capture } = {}) {
  console.log('\n$ ' + cmd + (input ? '   (value sent privately)' : ''))
  if (DRY) return 'database_id = "00000000-0000-0000-0000-000000000000"'
  const r = spawnSync(cmd, { cwd, shell: true, input, encoding: 'utf8', stdio: capture || input ? ['pipe', 'pipe', 'inherit'] : 'inherit' })
  if (r.status !== 0) { if (r.stdout) console.log(r.stdout); throw new Error('That step failed. Fix the problem above and run setup again; finished steps are safe to repeat or skip.') }
  if (r.stdout) process.stdout.write(r.stdout)
  return r.stdout || ''
}

async function main() {
  // lines through an iterator, not rl.question(): piped answers arriving early are kept, not dropped
  const rl = createInterface({ input: process.stdin })
  const lines = rl[Symbol.asyncIterator]()
  const ask = async (q, ok, def) => {
    for (;;) {
      process.stdout.write(q + (def ? ` [${def}]` : '') + ': ')
      const { value, done } = await lines.next()
      if (done) throw new Error('\nInput ended before setup finished.')
      if (!process.stdin.isTTY) console.log(value)
      const a = value.trim() || def || ''
      if (ok(a)) return a
      console.log('  That does not look right, try again.')
    }
  }
  console.log('Set up your own library and admin (your Cloudflare account, your content).\n')
  const name = await ask('Project name (lowercase letters, digits, dashes), e.g. acme-library', validName)
  const folder = resolve(await ask('Folder to create it in', a => !!a, resolve(HERE, '..', '..', name)))
  const emails = await ask('Admin email(s), comma-separated', validEmails)
  const account = await ask('Cloudflare account ID (only if your login has several accounts; Enter to skip)', a => a === '' || /^[0-9a-f]{32}$/.test(a), '')
  if (account) process.env.CLOUDFLARE_ACCOUNT_ID = account

  if (existsSync(folder) && readdirSync(folder).length) throw new Error(`${folder} is not empty. Choose a new folder.`)
  mkdirSync(folder, { recursive: true })
  for (const f of COPY) cpSync(join(HERE, f), join(folder, f), { recursive: true })
  writeFileSync(join(folder, '.gitignore'), '.wrangler/\n.dev.vars\nnode_modules/\n')
  console.log(`\nCopied the library code to ${folder}`)

  const dbId = parseDbId(run(`${WRANGLER} d1 create ${name}`, { cwd: folder, capture: true }))
  if (!dbId) throw new Error('Could not read the new database id from wrangler. Put it in wrangler.toml by hand and continue from HOSTING.md step 1.')
  writeFileSync(join(folder, 'wrangler.toml'), tomlFor(name, dbId))
  run(`${WRANGLER} d1 execute ${name} --remote --file schema.sql -y`, { cwd: folder })
  run(`${WRANGLER} pages project create ${name} --production-branch main`, { cwd: folder })
  run(`${WRANGLER} pages secret put ADMIN_EMAILS --project-name ${name}`, { cwd: folder, input: emails })
  run(`${WRANGLER} pages deploy --branch main --commit-dirty=true`, { cwd: folder })

  console.log(`
Your library is live at https://${name}.pages.dev/library.json (empty for now).

Next, put the admin behind sign-in (Cloudflare dashboard, about 5 minutes):
  1. Workers & Pages > ${name} > Custom domains: add a subdomain on a domain you have on
     Cloudflare, e.g. library.example.org. Wait until it says Active.
  2. Zero Trust > Access controls > Applications > Create > Self-hosted. Add two public hostnames:
     subdomain "library" (only that word), your domain, path "admin"; and the same with path "api".
     Policy: Allow, Emails: ${emails}. Save.
  3. Copy the team name (Zero Trust > Settings: <team>.cloudflareaccess.com) and the
     application's AUD tag (Additional settings).
`)
  const team = await ask('Team name (Enter to stop here and finish later with HOSTING.md step 2)', a => a === '' || /^[a-z0-9-]{1,63}$/.test(a), '')
  if (team) {
    const aud = await ask('AUD tag', a => /^[0-9a-f]{64}$/.test(a))
    run(`${WRANGLER} pages secret put ACCESS_TEAM --project-name ${name}`, { cwd: folder, input: team })
    run(`${WRANGLER} pages secret put ACCESS_AUD --project-name ${name}`, { cwd: folder, input: aud })
    run(`${WRANGLER} pages deploy --branch main --commit-dirty=true`, { cwd: folder })
    console.log('\nDone. Open https://<your subdomain>/admin/ , sign in, and set your library name in Settings.')
  }
  console.log(`Build the app with: VITE_HOST_LIBRARY_BASE=https://<your subdomain>/ (see ${join(folder, 'HOSTING.md')} step 4).`)
  rl.close()
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error('\n' + e.message); process.exit(1) })
}
