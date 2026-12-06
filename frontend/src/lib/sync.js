import { mergeCheckins } from './checkin.js'
import { mergeSelfchecks } from './selfcheck.js'
import { mergeThoughts } from './thoughts.js'
import { foodKey, MAX_FAVS } from './nutrition.js'
import { mergeFasts } from './fasting.js'
// Two-way merge of this device's state with a newer server copy saved by another device.
// Records are unioned so neither side's workouts, meals or weigh-ins are lost; settings and the
// weekly plan come from this device, the one the user is acting on.
// Check-ins and self-checks are the exception to the shortcut below: deletes are recorded (checkinPrefs.deleted,
// .cleared) and honoured from either device, so a deleted private note never comes back.
// shortcut: no common ancestor, so a record deleted on one device comes back if the other still
// has it — upgrade to a three-way merge (keep the last-synced copy) if that proves annoying.

const byId = (mine = [], theirs = []) => {
  const seen = new Set(mine.map(x => x?.id))
  return [...mine, ...theirs.filter(x => x?.id == null || !seen.has(x.id))]
}

export function mergeState(local, remote) {
  if (!remote) return local
  const out = { ...local }
  const lp = local.checkinPrefs || {}, rp = remote.checkinPrefs || {}
  out.checkins = mergeCheckins(local.checkins, remote.checkins, lp, rp)
  out.checkinPrefs = { ...lp, deleted: [...new Set([...(lp.deleted || []), ...(rp.deleted || [])])], cleared: Math.max(lp.cleared || 0, rp.cleared || 0) || null }
  const lsp = local.selfcheckPrefs || {}, rsp = remote.selfcheckPrefs || {}
  out.thoughts = mergeThoughts(local.thoughts, remote.thoughts, local.thoughtsDeleted, remote.thoughtsDeleted)
  out.thoughtsDeleted = [...new Set([...(local.thoughtsDeleted || []), ...(remote.thoughtsDeleted || [])])]
  out.setup = local.setup || remote.setup || null   // first-run setup asked on either device
  out.selfchecks = mergeSelfchecks(local.selfchecks, remote.selfchecks, lsp, rsp)
  out.selfcheckPrefs = { ...lsp, region: lsp.region || rsp.region || null, deleted: [...new Set([...(lsp.deleted || []), ...(rsp.deleted || [])])], cleared: Math.max(lsp.cleared || 0, rsp.cleared || 0) || null, showHealth: typeof lsp.showHealth === 'boolean' ? lsp.showHealth : typeof rsp.showHealth === 'boolean' ? rsp.showHealth : null, postpartum: typeof lsp.postpartum === 'boolean' ? lsp.postpartum : typeof rsp.postpartum === 'boolean' ? rsp.postpartum : null, hiddenTips: [...new Set([...(lsp.hiddenTips || []), ...(rsp.hiddenTips || [])])], tipsShown: Math.max(lsp.tipsShown || 0, rsp.tipsShown || 0), tipsAsked: !!(lsp.tipsAsked || rsp.tipsAsked), tipsUseful: lsp.tipsUseful || rsp.tipsUseful || null }
  out.workouts = byId(local.workouts, remote.workouts).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
  out.routines = byId(local.routines, remote.routines)
  out.customEx = byId(local.customEx, remote.customEx)

  // one weigh-in per day: keep whichever was entered last
  const bw = new Map()
  for (const b of [...(remote.bodyweight || []), ...(local.bodyweight || [])]) {
    const prev = bw.get(b.d)
    if (!prev || (b.t || 0) >= (prev.t || 0)) bw.set(b.d, b)
  }
  out.bodyweight = [...bw.values()].sort((a, b) => (a.d < b.d ? -1 : 1))

  const ln = local.nutrition || {}, rn = remote.nutrition || {}
  const days = { ...(rn.days || {}) }
  for (const [iso, list] of Object.entries(ln.days || {})) days[iso] = byId(list, rn.days?.[iso])
  // favourites by food key (this device's first, so the cap drops the other device's oldest), complete days
  // as a union, a hidden note kept to the newest report date. normalizeState cleans the result.
  // shortcut: a union can't carry un-favouriting or un-marking a day across devices; add tombstones if asked for.
  const arr = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object')
  const favs = new Map()
  for (const f of [...arr(ln.favs), ...arr(rn.favs)]) { const k = foodKey(f); if (!favs.has(k)) favs.set(k, f) }
  const strs = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string')
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  const hideNotes = { ...obj(rn.hideNotes) }
  for (const [k, d] of Object.entries(obj(ln.hideNotes))) if (!(hideNotes[k] > d)) hideNotes[k] = d
  out.nutrition = { ...ln, profile: ln.profile || rn.profile || null, fasting: typeof ln.fasting === 'boolean' ? ln.fasting : rn.fasting === true, days, foods: byId(ln.foods, rn.foods),
    favs: [...favs.values()].slice(0, MAX_FAVS), done: [...new Set([...strs(rn.done), ...strs(ln.done)])].sort().slice(-1000),
    hideNotes }
  out.fasts = mergeFasts(local.fasts, remote.fasts)

  const ll = local.labs || {}, rl = remote.labs || {}
  out.labs = {
    ...ll,
    units: ll.units ?? rl.units ?? null,
    reports: byId(Array.isArray(ll.reports) ? ll.reports : [], Array.isArray(rl.reports) ? rl.reports : [])
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
  }
  return out
}
