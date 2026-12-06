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
  out.selfcheckPrefs = { ...lsp, region: lsp.region || rsp.region || null, deleted: [...new Set([...(lsp.deleted || []), ...(rsp.deleted || [])])], cleared: Math.max(lsp.cleared || 0, rsp.cleared || 0) || null, showHealth: typeof lsp.showHealth === 'boolean' ? lsp.showHealth : typeof rsp.showHealth === 'boolean' ? rsp.showHealth : null, hiddenTips: [...new Set([...(lsp.hiddenTips || []), ...(rsp.hiddenTips || [])])], tipsShown: Math.max(lsp.tipsShown || 0, rsp.tipsShown || 0), tipsAsked: !!(lsp.tipsAsked || rsp.tipsAsked), tipsUseful: lsp.tipsUseful || rsp.tipsUseful || null }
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
  // favourites by food key (this device's copy wins), complete days and hidden notes as a union
  const favs = new Map([...(rn.favs || []), ...(ln.favs || [])].map(f => [foodKey(f), f]))
  out.nutrition = { ...ln, profile: ln.profile || rn.profile || null, days, foods: byId(ln.foods, rn.foods),
    favs: [...favs.values()].slice(0, MAX_FAVS), done: [...new Set([...(rn.done || []), ...(ln.done || [])])].sort(),
    hideNotes: { ...(rn.hideNotes || {}), ...(ln.hideNotes || {}) } }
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
