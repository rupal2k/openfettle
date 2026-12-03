// In-memory form drafts (self-check answers, a half-written thought record). They hold what the last person
// typed, so they must go whenever the data does: Reset everything, sign-out, backup import (re-audit N2).
const clearers = new Set()
export const onClearDrafts = fn => { clearers.add(fn); return fn }
export const clearDrafts = () => { for (const fn of clearers) fn() }
