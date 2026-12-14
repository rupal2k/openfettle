import { create } from 'zustand'
import { api } from '../lib/api.js'
import { localTZ } from '../lib/format.js'
import { registerCustom } from '../lib/exercises.js'
import { DEMO, DEMO_SEEDED } from '../lib/demo.js'
import { MOBILE, nativeLoad, nativeSave, syncReminder, syncCheckinReminder, syncFastReminder, clearCaptures } from '../lib/mobile.js'
import { mergeState } from '../lib/sync.js'
import { clearDrafts } from '../lib/drafts.js'
import { cleanReports } from '../lib/labs/reports.js'
import { cleanRoutine, cleanWeek } from '../lib/clean.js'
import { cleanRest } from '../lib/workout.js'
import { cleanWindDown } from '../lib/noise.js'
import { cleanCheckins, cleanCheckinPrefs, PREFS_DEF } from '../lib/checkin.js'
import { cleanSelfchecks, cleanSelfcheckPrefs } from '../lib/selfcheck.js'
import { MAX_FAVS, MAX_MARKS } from '../lib/nutrition.js'
import { isRule } from '../lib/mealnotes.js'
import { cleanFasts } from '../lib/fasting.js'
import { cleanThoughts, cleanDeleted } from '../lib/thoughts.js'

const KEY = 'gym_state_v1'
const BASE_KEY = 'gym_base'
export const DEF = {
  unit: 'kg', restSec: 90, sound: true, keepAwake: true, lang: 'en',
  theme: 'dark', accent: 'openfit', body: 'male', targetW: null,
  bodyweight: [], routines: [], week: {}, dayPlan: {},
  exWeights: {}, workouts: [], active: null, customEx: [], gifSize: 'full',
  quizBest: {}, liveTiles: true,
  // effort: which per-set effort scale is logged — 'none' | 'rir' | 'rpe'. null, not 'none', so
  // that a profile which never chose (loaded state is overlaid on DEF, on every path: local,
  // server pull, backup import) still falls back to the `showRir` boolean this replaced and
  // keeps the column it had. See effortOf.
  reminder: { on: false, time: '08:00', tz: null }, effort: null,
  // ask for a weigh-in before each workout (Settings → During a workout)
  askWeight: true,
  // opt-in daily check for a newer release on GitHub (Settings → Data)
  updateCheck: false,
  // food diary — see lib/nutrition.js for the shapes
  nutrition: { profile: null, days: {}, foods: [], favs: [], done: [], hideNotes: {} },
  fasts: [],
  // blood test reports — see lib/labs/reports.js for the shapes; units: 'si' | 'us' | null (not chosen yet)
  labs: { reports: [], units: null },
  // Wind down: the last sound mix and volume, and up to 5 saved mixes - see lib/noise.js cleanWindDown
  winddown: { mix: null, volume: 0.5, mixes: [] },
  // End-of-day check-ins and their settings - see lib/checkin.js (cleanCheckins, PREFS_DEF)
  checkins: [], checkinPrefs: { ...PREFS_DEF, days: [...PREFS_DEF.days], deleted: [] },
  // Self-checks (questionnaire results) and their settings - see lib/selfcheck.js
  selfchecks: [], selfcheckPrefs: { region: null, showHealth: null, deleted: [], cleared: null, hiddenTips: [], tipsShown: 0, tipsAsked: false, tipsUseful: null },
  // first-run setup (where you live, birth year): when it was shown, so it is asked once
  setup: null,
  // thought records (CBT exercise) and the ids deleted, so sync doesn't bring them back - see lib/thoughts.js
  thoughts: [], thoughtsDeleted: [],
  // camera rep counter: how often "did the count match?" was answered, and how (never sent)
  repcam: { asked: 0, match: 0, off: 0 }
}
const clone = o => JSON.parse(JSON.stringify(o))

// gone/back removal times (lib/nutrition.js mark): own string keys, positive times, the newest MAX_MARKS
const cleanMarks = v => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).filter(([k, t]) => k.length <= 200 && Number.isFinite(t) && t > 0).sort((a, b) => b[1] - a[1]).slice(0, MAX_MARKS))
  : {})
export function normalizeState(raw) {
  const s = Object.assign(clone(DEF), raw || {})
  const plain = o => o && typeof o === 'object' && !Array.isArray(o)
  s.nutrition = {
    profile: plain(s.nutrition?.profile) ? { ...s.nutrition.profile, bf: typeof s.nutrition.profile.bf === 'string' && /^(\d{4}-(0[1-9]|1[0-2])|yes)$/.test(s.nutrition.profile.bf) ? s.nutrition.profile.bf : /^(0-6|7-12)$/.test(s.nutrition.profile.bf) ? 'yes' : null } : null,
    days: plain(s.nutrition?.days) ? s.nutrition.days : {},
    foods: (Array.isArray(s.nutrition?.foods) ? s.nutrition.foods : []).filter(plain),
    // 1.13: favourite foods, days marked complete, meal notes hidden until a newer report (lib/mealnotes.js)
    favs: (Array.isArray(s.nutrition?.favs) ? s.nutrition.favs : [])
      .filter(f => plain(f) && plain(f.per100) && typeof f.name === 'string' && f.name.trim() && ['kcal', 'p', 'c', 'f'].every(k => Number.isFinite(f.per100[k]) && f.per100[k] >= 0))
      .map(f => ({ ...f, name: f.name.slice(0, 120), ...(typeof f.brand === 'string' ? { brand: f.brand.slice(0, 80) } : {}), per100: Object.fromEntries(Object.entries(f.per100).filter(([, v]) => Number.isFinite(v) && v >= 0)) }))
      .slice(0, MAX_FAVS),
    // 1.13: the fasting timer is opt-in (PM review): off unless turned on in Settings
    fasting: s.nutrition?.fasting === true,
    gone: cleanMarks(s.nutrition?.gone), back: cleanMarks(s.nutrition?.back),
    done: [...new Set((Array.isArray(s.nutrition?.done) ? s.nutrition.done : []).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(-1000),
    hideNotes: Object.fromEntries(Object.entries(plain(s.nutrition?.hideNotes) ? s.nutrition.hideNotes : {}).filter(([k, d]) => isRule(k) && typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))
  }
  s.fasts = cleanFasts(s.fasts)
  // A backup is untrusted input like a plan file (security audit 1.6.2): only shapes the
  // screens can render are kept. Custom exercise ids key EXIDX, so prototype names are refused.
  const BAD_ID = new Set(['__proto__', 'constructor', 'prototype'])
  s.customEx = (Array.isArray(s.customEx) ? s.customEx : [])
    .filter(c => plain(c) && typeof c.id === 'string' && c.id && !BAD_ID.has(c.id) && typeof c.n === 'string' && c.n.trim())
    .map(c => ({ ...c, n: c.n.slice(0, 80), bp: typeof c.bp === 'string' ? c.bp.slice(0, 40) : '', ...(typeof c.desc === 'string' ? { desc: c.desc.slice(0, 1000) } : { desc: undefined }) }))
  s.workouts = (Array.isArray(s.workouts) ? s.workouts : []).filter(w => plain(w) && Array.isArray(w.entries))
  s.bodyweight = (Array.isArray(s.bodyweight) ? s.bodyweight : []).filter(b => plain(b) && typeof b.d === 'string' && Number.isFinite(+b.w))
  if (!plain(s.exWeights)) s.exWeights = {}
  // routines and the week reach every screen: a bad value from a backup or an old build must
  // not crash one on open (no other fields are dropped)
  s.routines = (Array.isArray(s.routines) ? s.routines : []).map(r => cleanRoutine(r, { unit: s.unit })).filter(Boolean)
  const rids = new Set(s.routines.map(r => r.id))
  s.week = cleanWeek(s.week, id => rids.has(id))
  if (s.active && (typeof s.active !== 'object' || !Array.isArray(s.active.entries))) s.active = null
  if (s.active) { s.active.rest = cleanRest(s.active.rest) || undefined; if (!s.active.rest) delete s.active.rest }
  s.winddown = cleanWindDown(s.winddown)
  s.checkins = cleanCheckins(s.checkins)
  s.checkinPrefs = cleanCheckinPrefs(s.checkinPrefs)
  s.selfchecks = cleanSelfchecks(s.selfchecks)
  s.selfcheckPrefs = cleanSelfcheckPrefs(s.selfcheckPrefs)
  s.thoughts = cleanThoughts(s.thoughts)
  // any truthy value silences the first-run sheet, so only { at: <time> } survives a backup or server copy
  s.setup = s.setup && typeof s.setup === 'object' && Number.isFinite(+s.setup.at) ? { at: +s.setup.at } : null
  s.thoughtsDeleted = cleanDeleted(s.thoughtsDeleted)
  const n = v => (Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0)
  s.repcam = { asked: n(s.repcam?.asked), match: n(s.repcam?.match), off: n(s.repcam?.off) }
  // library quizzes: best score per quiz, on this phone only ('<library>:<kind>:<id>' -> { best, of })
  s.quizBest = Object.fromEntries(Object.entries(s.quizBest && typeof s.quizBest === 'object' ? s.quizBest : {})
    .filter(([k, v]) => /^(host|main):(video|article):[A-Za-z0-9_-]{3,64}$/.test(k) && Number.isInteger(v?.of) && v.of >= 4 && v.of <= 5 && Number.isInteger(v.best) && v.best >= 0 && v.best <= v.of)
    .slice(-500).map(([k, v]) => [k, { best: v.best, of: v.of }]))
  s.labs = {
    reports: cleanReports(s.labs?.reports),
    units: s.labs?.units === 'us' || s.labs?.units === 'si' ? s.labs.units : null
  }
  return s
}

function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const old = JSON.parse(raw), s = normalizeState(old)
      // reports saved before the privacy fix (full birth date, file name): store the cleaned copy now
      // and send it on the next sync, instead of keeping the old one until the next edit
      if (JSON.stringify(s.labs) !== JSON.stringify(old.labs ?? DEF.labs)) {
        localStorage.setItem(KEY, JSON.stringify(s))
        localStorage.setItem('gym_dirty', '1')
      }
      return s
    }
  } catch (e) { /* ignore */ }
  return clone(DEF)
}

// localStorage refused the write (full): the change is still in memory and, in the app, in the
// state file. Say so once a minute rather than on every keystroke.
let storageWarned = 0
function warnStorageFull() {
  if (Date.now() - storageWarned < 60000) return
  storageWarned = Date.now()
  import('./useUI.js').then(({ useUI }) => useUI.getState().toast(MOBILE
    ? 'Browser storage is full. Your data is kept in the app file; export a backup to be safe.'
    : 'Storage is full: this change may not survive a reload. Export a backup now.', { duration: 6000 })).catch(() => {})
}

const hasData = st => !!((st.workouts || []).length || (st.routines || []).length || (st.bodyweight || []).length
  || Object.keys(st.nutrition?.days || {}).length || (st.labs?.reports || []).length || (st.checkins || []).length || (st.selfchecks || []).length || (st.thoughts || []).length)

export const useStore = create((set, get) => {
  let pushTm = null
  let inflight = null, pushAgain = false   // pushState: one upload at a time
  let saveTm = null

  // Mobile build: mirror the state into a file in the app's data directory (survives WebView
  // storage eviction) and keep the native reminder schedule in step with the weekly plan.
  // the reminder schedule only depends on these; rescheduling 7 native alarms on every set edit
  // was wasted bridge traffic (performance audit 1.6.2)
  let reminderKey = null
  const reminderInputs = S => JSON.stringify([S.reminder, S.week, (S.routines || []).map(r => [r.id, r.name])])
  // the check-in reminder depends on its prefs and on whether today is already done
  let checkinKey = null
  let fastKey = null
  const checkinInputs = S => JSON.stringify([S.checkinPrefs, (S.checkins || []).at(-1)?.d, S.lang])
  const nativePersist = () => {
    clearTimeout(saveTm)
    saveTm = setTimeout(() => {
      saveTm = null
      const S = get().S
      nativeSave(S)
      const k = reminderInputs(S)
      if (k !== reminderKey) { reminderKey = k; syncReminder(S) }
      const c = checkinInputs(S)
      if (c !== checkinKey) { checkinKey = c; syncCheckinReminder(S) }
      // the fasting goal alert follows the open fast, however it got here (this device, sync or a restore)
      const of = (S.fasts || []).find(x => x.end == null), fk = of ? of.id + of.start + '/' + of.goalH : ''
      if (fk !== fastKey) { fastKey = fk; syncFastReminder(S) }
    }, 800)
  }

  // localStorage: one write per 300 ms instead of one per keystroke (a whole-state stringify,
  // 14 ms+ with two years of history on a desktop, more on a phone). Flushed when the app is
  // hidden or the page goes away, so nothing set right before leaving is lost.
  let lsTm = null
  const flushLocal = () => {
    clearTimeout(lsTm); lsTm = null
    try { localStorage.setItem(KEY, JSON.stringify(get().S)) } catch { warnStorageFull() }
  }
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (lsTm) flushLocal() })

  const persist = (S, push = true) => {
    S._ts = Date.now()
    registerCustom(S.customEx)
    set({ S })
    clearTimeout(lsTm)
    lsTm = setTimeout(flushLocal, 300)
    if (MOBILE) nativePersist()
    if (push && get().user) {
      clearTimeout(pushTm)
      pushTm = setTimeout(() => get().pushState(), 1500)
    }
  }

  // A setting changed right before switching away/closing the tab must not get lost mid-debounce
  // (e.g. setting the reminder time then immediately backgrounding to test it). On mobile the
  // same applies to the file mirror — backgrounding is often the last thing before the OS
  // kills the app.
  document.addEventListener('visibilitychange', () => {
    // back in the app: the 14-day window of check-in reminders moves on with the calendar
    if (document.visibilityState === 'visible') { if (MOBILE && get().ready) syncCheckinReminder(get().S); return }
    if (document.visibilityState !== 'hidden') return
    if (lsTm) flushLocal()
    if (MOBILE && saveTm) {
      clearTimeout(saveTm)
      saveTm = null
      nativeSave(get().S)
    }
    if (pushTm) {
      clearTimeout(pushTm)
      pushTm = null
      get().pushState()
    }
  })

  // _ts of the server copy this device last synced with; sent with every save so the server can
  // refuse to overwrite a copy another device saved in between (see PUT /api/data).
  const getBase = () => { const b = localStorage.getItem(BASE_KEY); return b == null ? null : +b }
  const setBase = ts => { if (ts != null) localStorage.setItem(BASE_KEY, String(ts)) }

  // Take a server copy in: merged with local data, or as-is when `merge` is false (nothing local).
  // The in-progress workout is device-local and never on the server, so it is carried over.
  const adoptMerged = (remote, merge = true) => {
    const S = get().S
    const next = normalizeState(merge ? mergeState(S, remote) : remote)
    if (S.active) next.active = S.active
    setBase(remote._ts || 0)
    persist(next, false)
  }

  // Everything a sign-out leaves behind on this device, whichever way it was triggered.
  const clearLocalSession = () => {
    get().setUser(null)
    localStorage.removeItem('gym_guest')
    localStorage.removeItem('gym_dirty')
    localStorage.removeItem(BASE_KEY)
    localStorage.removeItem(KEY)
    clearDrafts()
    persist(clone(DEF), false)
  }

  return {
    S: (() => { const s = loadState(); registerCustom(s.customEx); return s })(),
    user: (() => { try { return JSON.parse(localStorage.getItem('gym_user')) || null } catch { return null } })(),
    ready: false,

    // Mutate a draft of S via producer fn, then persist + schedule sync.
    update(mut, push = true) {
      const S = clone(get().S)
      mut(S)
      persist(S, push)
    },
    replaceState(S, push = false) { clearDrafts(); persist(normalizeState(S), push) },

    isGuest: () => localStorage.getItem('gym_guest') === '1',
    setGuest(v) { if (v) localStorage.setItem('gym_guest', '1'); else localStorage.removeItem('gym_guest'); set({}) },

    setUser(u) {
      if (u) { localStorage.setItem('gym_user', JSON.stringify(u)); localStorage.removeItem('gym_guest') }
      else localStorage.removeItem('gym_user')
      set({ user: u })
    },

    // One upload at a time (correctness audit 1.6.2): two overlapping PUTs both carried the old
    // base, so the second got a 409 whose "other device" copy was this device's own earlier
    // save, and the merge brought back whatever had been deleted in between. A push asked for
    // while one is in flight runs again right after it, on the new base.
    pushState() {
      if (!get().user) return Promise.resolve()
      clearTimeout(pushTm)
      if (inflight) { pushAgain = true; return inflight }
      const put = async () => {
        const r = await api('/api/data', { method: 'PUT', body: JSON.stringify({ state: get().S, base: getBase() }) })
        setBase(r.ts)
      }
      inflight = (async () => {
        do {
          pushAgain = false
          try {
            try { await put() }
            catch (e) {
              if (e.status !== 409) throw e
              // Another device saved since our last sync: fold its copy in, then save on top of it.
              adoptMerged(e.data.state)
              await put()
            }
            localStorage.removeItem('gym_dirty')
          } catch (e) { localStorage.setItem('gym_dirty', '1'); pushAgain = false }
        } while (pushAgain)
      })().finally(() => { inflight = null })
      return inflight
    },
    async pullState() {
      set({ pulling: true })   // the first-run sheet waits for this, so a returning user isn't asked
      try {
        const { state } = await api('/api/data')
        const S = get().S
        if (!state) { if (hasData(S)) await get().pushState(); return }
        if ((state._ts || 0) === getBase()) {
          // server unchanged since our last sync — only our own unsent edits can be newer
          if (localStorage.getItem('gym_dirty') === '1') await get().pushState()
          return
        }
        if (!hasData(S)) { adoptMerged(state, false); return }
        adoptMerged(state)
        await get().pushState()
      } catch (e) { /* offline — keep local */ } finally { set({ pulling: false }) }
    },

    async signOut() {
      try { await get().pushState(); await api('/api/logout', { method: 'POST', body: '{}' }) } catch (e) { /* */ }
      clearLocalSession()
    },

    // "Sign out everywhere": the server bumps this profile's session version, which kills every
    // session it has on any device — this browser included, so the app has to end up exactly
    // where a normal signOut leaves it. Unlike signOut the request is NOT swallowed: if it fails
    // the sessions elsewhere are all still valid, and wiping this device's copy of the data
    // would sign the user out of the one place the bump didn't reach. Caller reports the error.
    async signOutAll() {
      await get().pushState()   // never throws — stores gym_dirty and moves on when offline
      await api('/api/logout/all', { method: 'POST', body: '{}' })
      clearLocalSession()
    },

    // Demo build only: drop the seeded example profile back in (Settings → "Reset demo data").
    // Dynamic import so the generator never ships in a self-hosted bundle.
    async resetDemo() {
      const { buildDemoState } = await import('../lib/demoSeed.js')
      localStorage.removeItem('gym_dirty')
      persist(normalizeState(buildDemoState()), false)
    },

    // Boot: ask the server who we are, then pull.
    async boot() {
      // Mobile build: no backend either — restore from the file mirror (the durable copy;
      // localStorage may have been evicted since the last run) and go straight in.
      if (MOBILE) {
        const saved = await nativeLoad()
        const S = get().S
        if (saved && (!hasData(S) || (saved._ts || 0) >= (S._ts || 0))) {
          persist(normalizeState(saved), false)
        } else if (hasData(S)) {
          nativeSave(S)   // first run after an update from a file-less version: seed the mirror
        }
        get().setGuest(true)
        syncReminder(get().S)
        syncCheckinReminder(get().S)
        syncFastReminder(get().S)
        clearCaptures()   // camera photos left by a cancelled or killed capture
        set({ ready: true })
        return
      }
      // Demo build (GitHub Pages): no backend at all — seed once, stay in guest mode.
      if (DEMO) {
        if (!localStorage.getItem(DEMO_SEEDED)) {
          localStorage.setItem(DEMO_SEEDED, '1')
          await get().resetDemo()
        }
        get().setGuest(true)
        set({ ready: true })
        return
      }
      try {
        const me = await api('/api/me')
        get().setUser(me.user)
        await get().pullState()
        // Re-stamp the reminder's timezone on every load — keeps it correct if you're travelling,
        // without needing to revisit Settings.
        const tz = localTZ()
        if (get().S.reminder?.on && get().S.reminder.tz !== tz) {
          get().update(s => { s.reminder = { ...s.reminder, tz } })
        }
      } catch (e) {
        if (e.status === 401) get().setUser(null)
      }
      set({ ready: true })
    }
  }
})

export { hasData }
