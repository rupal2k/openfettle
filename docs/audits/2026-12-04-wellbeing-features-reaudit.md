# Re-audit: wellbeing features after the fixes (7881d16, 264709b)

Date: 2026-12-04 · Branch `feat/wellbeing-checks` (HEAD 264709b, diffed against d78eaae) · Read and test only. No source or test changes.

## Summary

| | Count |
|---|---|
| Earlier findings checked (M1-M4, L1-L15, CFPB stem, loneliness card) | 21 |
| Verified fixed | 18 |
| Partly fixed | 3 (M1, M3, L15) |
| New: Critical | 0 |
| New: High | 1 |
| New: Medium | 1 |
| New: Low | 8 |

The fixes hold. The main problem: the M1 fix hides a hidden check's result from "Things that can help", and that includes the result's own screen. A hidden PHQ-9 of 16/27 now opens with "Moderately severe… please see a doctor" and, under it, "Your results look fine. Keep doing what you do." (N1).

The second problem: the new thought-record draft lives in a module variable that nothing clears except Save. After "Reset everything" (and, from the code, after sign-out), the next person who opens Thought record sees the previous text (N2).

Tests:
- Unit: `npx vitest run` passed 787/787 on 2 of 3 runs. The third run had 1 failure in `noise.test.js` (Wind down, not this feature; see N8).
- Web e2e: `e2e/web/selfchecks-complete.mjs` passed: all 48 checks, "all passed".

## Fix verification

| ID | Verified | Evidence |
|---|---|---|
| M1 | Partial | Hub: a hidden PHQ-9 gives no suggestion cards (e2e pass). But the same filter also runs on the hidden check's own result screen, which now shows "Your results look fine" under a flagged score. See N1 (`G-hidden-phq9-result-390-0.png`). |
| M2 | Yes | e2e pass. Probe: My Stats lists "PHQ-9 · Last: 14 Nov · 16 out of 27" with no "Due". A CFPB result 100 days old, after moving `na`→`eu`: no "Due" in Stats, and the Home card shows no due count. |
| M3 | Partial | e2e: the draft comes back after Escape, and Save clears it. New problems: the draft survives "Reset everything" (N2), and it comes back silently with no way to start again (N3). |
| M4 | Yes | `cleanThoughts` of two id-less records from the same day gives `tr-1796106600000-3c` and `…-3d`. Ids are stable across imports. App ids such as `tr-123` are kept. A narrow gap remains (N9). |
| L1 | Yes | 301 deletions on A: `mergeThoughts` no longer brings `tr-0` back. `normalizeState` keeps the newest 3000 of 3500 (starts at `tr-500`). `mergeState` output is not capped, but `adoptMerged` normalises it. |
| L2 | Yes | `'yes'`, `[]` and `'abc'` all become `null`; `{at:7,x:1}` becomes `{at:7}`. `{at:null}` becomes `{at:0}` and `{at:-5}` is kept. Both are harmless (any `{at}` only means "asked"). `mergeState` can carry `'yes'`, but `adoptMerged` normalises it. |
| L3 | Yes | ONS4 result reads "Life satisfaction since last time: -3 (higher is better)" (`E-ons4-result-360-light-0.png`). |
| L4 | Yes | ONS4 and thought-record scales sit in one row of 11 cells. At 360 px each cell is 26×44 px; at 390 px, 29×44. Same in hi. No horizontal overflow (`C-ons4-take-*`, `D-thought-*`). |
| L5 | Yes | The hub region group has `aria-label="Where you live"`. The first-run group has `aria-labelledby="su-where"`, and that id exists. |
| L6 | Yes | With health hidden (eu), the Settings row reads "Wellbeing, loneliness and personality questionnaires". |
| L7 | Yes | e2e "an untouched region is not pinned" passes. Code: `picked` is set only by a chip tap. |
| L8 | Yes | `--orange-ink` measured in the page: light #b93d07 on #fff is 5.62:1 (5.39 on #F7FBFA); dark #FF9D57 on #18201C is 8.09:1. The 28 px score line still uses `--orange` (3.4:1). That passes as large text. |
| L9 | Yes | German placeholder "z. B. ängstlich, traurig, wütend" is 235 px wide in a 292 px field at 360 px (`D-thought-de-360-dark-0.png`). |
| L10 | Yes | The hub shows the latest 3 plus "All thought records (5)". Deleting a record from inside the full list updates both lists, and the list sheet stays open (`I-allrecords-360.png`, `I-after-delete-360.png`). |
| L11 | Yes | Save has `aria-disabled="true"` and no native `disabled`. Tapping it focuses `#tr-thought-input` (en, de, hi). "0 = not at all · 10 = the strongest" sits under both scales. |
| L12 | Yes | ONS rows Life satisfaction 3 ("Low") and Anxiety 7 ("High") have `sc-high` and the orange-ink colour. Worthwhile 8 and Happiness 9 stay plain, in both themes. |
| L13 | Yes (code) | `pullState` sets `pulling` synchronously, right after `setUser`, on every sign-in path (Login, passkey, Settings, RegisterInline, boot). `ready` waits for the boot pull. The effect cancels its timer when `pulling` turns true. **Not run against a slow server.** If `/api/data` never answers, the sheet never shows. That is acceptable. |
| L14 | Yes | Puerto_Rico, St_Thomas, Guam, Saipan and Pago_Pago now give `na`. The legacy alias `America/Virgin` and `Pacific/Midway`/`Wake` still give `intl`. Those are minor and not counted. |
| L15 | Partial | A flake is reproduced, in `noise.test.js`, not in feature code. See N8. |
| CFPB stem | Yes | Items 1-3 have `aria-describedby="sc-pre0"`; items 4-5 have `sc-pre3`. Both ids exist and hold the stem text. The age item has none. |
| Loneliness 9 | Yes | In `na` and `in`: the "If you often feel lonely" card shows, with no 988 or 14416. Its three rows are non-interactive `DIV`s (`F-lonely9-na-360-0.png`). The hub still has Talk to someone. |

## New findings

| ID | Sev | Area | File:line | What's wrong | Repro | Suggested fix |
|---|---|---|---|---|---|---|
| N1 | High | C/A, regression from M1 | `selfcheck-sheets.jsx:156-157`, `:392` | `Tips` drops every hidden check's result before calling `tipsFor`, and `Result` renders `Tips` for the latest result of any check. On the result screen of a hidden PHQ-9, the PHQ-9 is dropped, so the tips come from the other results. The screen then says "Moderately severe (15 to 19). Please see a doctor…" and under it "Things that can help: Your results look fine. Keep doing what you do." The hub's "Suggested for you" shows the same "look fine" card while a flagged hidden PHQ-9 exists. Reached by anyone in eu/na who showed screeners, took one and hid them again, or who changed region. | Verified. State: region `eu`, PHQ-9 `[2,2,2,2,2,2,2,2,0]` (16) from 20 days ago, WHO-5 80 from 3 days ago. Open My Stats → PHQ-9 (`G-hidden-phq9-result-390-0.png`, `-1.png`). The hub shows the same cards (`G2-hub-hidden-phq9-390.png`). | On a result screen, don't filter out the result's own check (`vis.includes(e.inst) \|\| x.inst === e.inst`), or skip `Tips` when `!vis.includes(e.inst)`. In `tipsFor`, never return `keep` ("look fine") while a hidden fresh result is flagged. Simplest: pass a `hiddenFlagged` flag and drop `keep`. Add a web test for this state. |
| N2 | Medium | B state / privacy | `thought-sheets.jsx:39,48-49`; `views/Settings.jsx:223`; `store/useStore.js:211-218` | The thought-record `draft` is a module variable cleared only by Save. "Reset everything", sign-out (`clearLocalSession`) and backup import leave it in memory. The next person in the same app session opens Thought record and sees the previous person's free text. This is the most sensitive text in the app. Self-check `drafts{}` have the same gap (cleared only by "Delete all results"), but they hold answer indices, not text. | Verified for Reset: type "PRIVATE DRAFT TEXT" in step 2, press Escape, Settings → Reset everything → Delete everything. `thoughts` is `[]`, and reopening Thought record shows "PRIVATE DRAFT TEXT". Sign-out: code-verified only (needs a server). | Export a `clearDrafts()` from thought-sheets.jsx and selfcheck-sheets.jsx. Call it from `clearLocalSession`, from Reset everything and from Import backup. Or keep the drafts in the store under a non-persisted key, which `persist(DEF)` resets. |
| N3 | Low | A UX | `thought-sheets.jsx:48` vs `selfcheck-sheets.jsx:294-297` | A kept thought-record draft comes back with no notice and no way to start over. Self-checks show "Your earlier answers are kept until you see your result" and a Start again button. To begin a new record after abandoning one, the user must clear six text fields, two scales and the traps by hand. | Code-verified. The e2e "M3: the half-written record comes back" confirms it restores silently. | Reuse the self-check pattern: when `draft` was restored, show the same card with "Start again" (`draft = null; setR(EMPTY)`). |
| N4 | Low | A a11y | `selfcheck-sheets.jsx:222-223` | "Show health screeners" and "Hide health screeners" are two conditionally rendered rows in different child slots. Activating one unmounts it, and keyboard and screen-reader focus falls to `<body>`. "Show" also carries a navigation chevron, though it toggles in place. | Verified. Focus the row, press Enter: `document.activeElement` is `BODY`, both ways. | Render one Row whose title switches, so the element stays and keeps focus. Drop the chevron, or use a switch (`role="switch"`, `aria-checked`). |
| N5 | Low | A consistency | `selfcheck-sheets.jsx:479` | First-run "Continue" still uses native `disabled` for a bad year. This release moved "See my result" and thought-record Save to `aria-disabled` plus "go to what's missing" for this reason. | Verified. Type "19": the error shows and `Continue.disabled === true`, so it can't be focused. | `aria-disabled={!okYear}`, and on tap focus the year field. |
| N6 | Low | A copy | `selfcheck-sheets.jsx:70` | LonelyCard footer: "If you feel low or unsafe, Talk to someone in Self-checks lists free helplines." It reads as an order ("Talk to someone") followed by a broken clause. From the hub, "in Self-checks" also points at the screen the user is on. | Verified (`F-lonely9-na-360-0.png`). | "If you feel low or unsafe, the Talk to someone section in Self-checks lists free helplines." Update the 11 locales. |
| N7 | Low | B sync | `lib/sync.js:28` (`...lsp`) | `selfcheckPrefs.region: null` means "follow the time zone", yet in a merge it beats the other device's explicit choice. `showHealth` got a fallback for this; `region` did not. A device that has data but never picked a region drops the region chosen on another device. Other devices keep theirs, because local wins there. | Verified. `mergeState({selfcheckPrefs:{region:null}},{selfcheckPrefs:{region:'eu'}}).selfcheckPrefs.region === null`. | `region: REGIONS.includes(lsp.region) ? lsp.region : rsp.region ?? null`, as `showHealth` does. Add a unit test. |
| N8 | Low | Test | `src/lib/noise.test.js:65` | 1 failure in 3 full runs: "fire and night (isolated) never clip, over many seeds". The file took 17.6 s. The seeds are fixed, so the samples are deterministic, which points to the 5 s default timeout under parallel load. Not feature code, but this is the L15 flake. | Seen once (run 3 of 3). The error text wasn't captured: the output was filtered. **Timeout cause unverified.** | Give the two "over many seeds" tests `{ timeout: 30000 }`, or cut the seeds or the 12 s buffers. |
| N9 | Low | B state | `lib/thoughts.js:23` | The M4 id hashes only `thought`. Two id-less records from the same day with the same thought but different situation or balanced text still merge into one on import. Only hand-edited or foreign files can hit this. | Verified. `cleanThoughts([{d,thought:'x',situation:'a'},{d,thought:'x',situation:'b'}]).length === 1`. | Hash all text fields: `hash(FIELDS.map(f => out[f]).join('\u0001'))`. |
| N10 | Low | A copy | `views/Settings.jsx:223` | The "Reset everything?" message lists "plan, workouts, body weight, meals and foods, blood tests, check-ins and settings". It leaves out self-check results and the new thought records, and both are deleted (`replaceState(DEF)`). | Code-verified (`DEF.thoughts = []`, `DEF.selfchecks = []`). | Add "self-check results and thought records" to the message, in all locales. |

Also noted, not counted:
- LonelyCard rows look like list rows (icon tile, two lines) but do nothing. The phone icon on "Reach out to one person" can suggest tap-to-call. There is no chevron, so this is acceptable.
- If more than 3 records are deleted from inside "All thought records" until none are left, the open sheet shows only its heading (no empty state).
- `AllRecords` has no close button, but no other sheet has one either (closed by back, Escape or swipe).

## What passed

- **Unit tests:** 787/787 on runs 1 and 2. Run 3 had one Wind down flake (N8).
- **Web e2e:** `selfchecks-complete.mjs` passed all 48 checks. That covers first-run, US/India visibility, the thought record, M1/M2/M3/L7/L10/L11, and every instrument completing.
- **Translations:** a scripted check found all 378 literal `t()` keys in selfcheck-sheets.jsx, thought-sheets.jsx, Settings.jsx and App.jsx, plus the ONS band words, in all 11 locales.
- **Layout:**
  - No element runs past the viewport at 360 px (en, de, hi) or 390 px. Checked: the first-run sheet, the ONS4 take form, the thought record and the hub.
  - Scales stay in one row in hi too.
  - Chip text contrast is 13.9:1 in light and 16.6:1 in dark.
- **Scoring against the code comments:**
  - **CFPB:** raw 0 gives 19; raw 4 (item 4 "Always" = 4) gives 36; raw 20 gives 82 (18-61) and 90 (62+).
  - **Loneliness:** 3-9.
  - **ASRS:** shaded from Sometimes on items 1-3 and from Often on 4-6. 3 marks = "under", 4 = "consistent".
  - **Mini-IPIP:** all "Very Accurate" gives E/A/C/S 12 and I 8; all "Very Inaccurate" gives I 16. Stability = 24 − N.
  - **ONS bands:** 0-4 Low, 5-6 Medium, 7-8 High, 9-10 Very high. Anxiety: 0-1 Very low, 2-3 Low, 4-5 Medium, 6+ High. Amber when anxiety ≥6 or any other item ≤4.
- **missing():**
  - `'sex'` before the items.
  - AUDIT-C items 2-3 are skipped after "Never".
  - The CFPB age item is required.
- **noTips:**
  - ASRS 6/6 gives no flags.
  - Big Five and loneliness 9 give no tips.
  - AUDIT-C still flags alcohol when visible.
- **Visibility:**
  - eu: WHO-5, ONS4, loneliness and Big Five.
  - na: the same plus CFPB.
  - in: everything except CFPB.
  - eu + Show: health screeners added, still no CFPB.
- **normalizeState with malformed data:**
  - An impossible date (2026-02-30) and a whitespace-only thought are dropped.
  - `before: 11` and `after: 3.5` become `null`.
  - Unknown and duplicate traps are removed.
  - A non-string situation becomes `''`.
  - Non-string deleted ids are dropped.
  - Region `mars` and `showHealth: 'yes'` become `null`.
  - An out-of-range ONS answer drops the entry.
  - `null`/`{}` lists don't throw.
- **Sync merge:**
  - Deletions win.
  - `mergeState({}, {})` doesn't throw.
  - `showHealth`: a local boolean wins, else the remote one.
- **First-run sheet:**
  - A partial year ("19") shows the error and blocks Continue.
  - Escape marks it asked and saves nothing.
  - Continue without a chip tap leaves the region on auto (e2e).
  - The DEMO guard is still in `App.jsx:89` (code).
- **Thought record:**
  - Save with an empty thought focuses step 2 (en, de, hi).
  - Delete from the full list updates the hub count.

## Screenshots

Screenshots and probe scripts were kept in a local scratch folder, outside the repo.

- **First-run:** `B-setup-en-390-dark.png`, `B-setup-en-360-light.png`, `B-setup-de-360-dark.png`, `B-setup-hi-360-light.png`
- **ONS4 take:** `C-ons4-take-360-light-en-{0,1}.png`, `C-ons4-take-390-dark-en-{0,1}.png`, `C-ons4-take-360-dark-hi-{0,1}.png`
- **Thought record:** `D-thought-{en,de,hi}-360-*-{0..2}.png`
- **ONS4 result (L3/L12):** `E-ons4-result-360-{light,dark}-{0,1}.png`
- **Loneliness 9:** `F-lonely9-{na,in}-360-{0,1}.png`, `J-lonely-{de,hi}-360-0.png`
- **N1:** `G-hidden-phq9-result-390-{0,1}.png`, `G2-hub-hidden-phq9-390.png`, `G-hub-eu-hidden-390-{0..2}.png`
- **All thought records (L10):** `I-allrecords-360.png`, `I-after-delete-360.png`
- **Hub, long locales:** `J-hub-de-360-{0..2}.png`, `J-hub-hi-360-{0..2}.png`

## Fixes (2026-12-04)

| ID | Fix | Checked by |
|---|---|---|
| N1 | On a result screen, that check's own result always counts for suggestions. "Look fine" tips are dropped while a hidden recent result is flagged | Web test: hub and hidden PHQ-9 result |
| N2 | New `lib/drafts.js` registry. Self-check and thought-record drafts are cleared on Reset everything, backup import (`replaceState`) and sign-out (`clearLocalSession`) | Web test: Reset clears the draft; unit test for the registry |
| N3 | A kept thought-record draft shows "What you wrote is kept until you save it." with Start again | Web test |
| N4 | One Show/Hide row whose title switches; no chevron. Focus stays on it | Web test |
| N5 | First-run Continue uses `aria-disabled` and focuses the year field | Web test |
| N6 | Footer now reads "the Talk to someone section in Self-checks lists free helplines" | Code |
| N7 | Merge: an unset region never overrides one chosen on another device | Unit test |
| N8 | The two "over many seeds" noise tests get a 30 s timeout | 790/790 |
| N9 | Id-less import ids hash every text field | Unit test |
| N10 | The Reset warning lists self-check results and thought records | Code |

M1, M3 and L15 are now complete through N1, N2/N3 and N8.
