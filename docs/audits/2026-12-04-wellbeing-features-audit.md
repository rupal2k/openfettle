# Audit: wellbeing checks, region visibility, first-run setup, Big Five, thought record, ASRS

Date: 2026-12-04 · Branch `feat/wellbeing-checks` (HEAD 11bf915, diffed against d78eaae) · Read and test only. No source changes.

## Summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 4 |
| Low | 15 |

Scoring and bands match the code comments for every new instrument (ONS4, loneliness, CFPB, Mini-IPIP, ASRS). The submit fix works. The first-run sheet shows once and never when data exists. Sync never brings back a deleted record (up to 300 deletions). Unit tests: 784/784 on two of three runs (see L15). The existing web e2e passes in full.

The main problems:
1. With health screeners hidden, a hidden PHQ-9 result still drives low-mood suggestions and still shows "Due" in My Stats.
2. A half-written thought record is lost when its sheet closes.
3. Import can silently merge separate thought records into one.

## Findings

| ID | Sev | Area | File:line | What's wrong | Repro | Suggested fix |
|---|---|---|---|---|---|---|
| M1 | Medium | B state / A UX | `lib/move.js:33`, `selfcheck-sheets.jsx:210,227` | Hiding health screeners does not stop their results from driving "Suggested for you". The hub reads "No health questions" and "Hidden until you choose to show them", yet it shows cards that say "Walking and jogging lower low-mood symptoms…", worked out from a hidden PHQ-9. | Verified. State: region `eu`, `showHealth:false`, PHQ-9 18/27 taken 20 days ago. Open Self-checks: the "Suggested for you" cards cite low mood (`hidden-health-hub-390-0.png`). | In the hub, pass only the visible results to `tipsFor`/`flagsOf` (filter `selfchecks` by `visibleChecks(prefs)`), or skip the hub tips while `!healthShown`. Decide whether the result screen of an old hidden result should still show tips. |
| M2 | Medium | B state | `selfcheck-sheets.jsx:422` | `StatsResults` marks "Due" with `dueOn` over every instrument and ignores `visibleChecks`. A hidden PHQ-9/GAD-7, or CFPB after the user moves away from `na`, still says "Due" in My Stats while the Home card doesn't count it. | Verified with the M1 state. My Stats shows "PHQ-9 · Due · Last: 14 Nov · 18 out of 27". | Compute `const vis = visibleChecks(S.selfcheckPrefs)` and show "Due" only when `vis.includes(e.inst)`. Keep listing the results themselves. |
| M3 | Medium | A UX / B state | `thought-sheets.jsx:42` | A thought record is held only in component state. Closing the sheet (Escape, back, swipe-down) throws away everything typed. The 5-minute exercise is the longest free-text form in the app, while Self-checks keep drafts (`drafts{}` in selfcheck-sheets.jsx). | Verified. Type a situation and a thought, press Escape, reopen Thought record: the fields are empty (`draft_kept_after_close: ""`). | Keep a module-level draft like `drafts[inst]`. Restore it on open and clear it on Save. Or ask "Discard this thought record?" on close when any field is filled. |
| M4 | Medium | B state | `lib/thoughts.js:17` | `cleanThought` builds the fallback id from the raw `r.at` (`'tr-' + (+r.at \|\| 0)`), not the `at` it computes. Every record with no id and no `at` gets id `tr-0`, and `cleanThoughts` keeps only the last one. The rest are silently dropped on backup import or sync. (`cleanEntry` in selfcheck.js builds the id from the computed `at`.) | Verified. `normalizeState({thoughts:[{d:'2026-12-01',thought:'x'},{d:'2026-12-03',thought:'z',id:{a:1}}]})` returns one record, `tr-0`. | Build the id from the computed `at` (`'tr-' + out.at`). Better still, add a short hash of `d` and `thought` so that two id-less records from the same day stay separate. Add a unit test. Our own app always writes ids, so this only hits hand-edited or foreign files. That is why it is Medium and not High. |
| L1 | Low | B state | `lib/thoughts.js:29`, `lib/sync.js:25` | `cleanDeleted` keeps only the last 300 deleted ids. After more than 300 deletions, the oldest ids are dropped, and a stale device can bring those records back. | Verified. 301 deletions on A, record `tr-0` still on B: `mergeState(A,B)` contains `tr-0`. | Keep deletions longer than records (e.g. 2000), or store a `clearedBefore` timestamp as `selfcheckPrefs.cleared` does. |
| L2 | Low | B state | `store/useStore.js:50-90` (no `setup` line) | `normalizeState` never cleans `setup`. A backup or server copy can carry any value (`"yes"`, `[]`, a large object), and `mergeState` copies it unchecked. Any truthy value silences the first-run sheet. | Verified. `normalizeState({setup:'yes'}).setup === 'yes'`. | `s.setup = plain(s.setup) && Number.isFinite(+s.setup.at) ? { at: +s.setup.at } : null`. |
| L3 | Low | A copy | `selfcheck-sheets.jsx:373` | ONS4 "Change since last time: +2 (higher is better)" sits above four rows (one of them anxiety, where lower is better) but only measures life satisfaction (`shown` = `a[0]`). It doesn't say which number changed. | Code-verified. With two ONS4 results the line shows with no label. | For ONS4 use "Life satisfaction since last time: {0}", or show the change on each row. |
| L4 | Low | A design | `selfcheck-sheets.jsx:312-316`, `thought-sheets.jsx:29-33` | The 0-10 scales (ONS4 ×4, thought record ×2) wrap as 0-6 / 7-10 at both 360 and 390 px, so they don't read as one line of numbers. The chips are 37-41 × 35 px: above WCAG 2.5.8 (24 px) but under the 48 dp Android target. The same chips are used across the app. | Verified (`take-ons4-360-0.png`, `thought-en-360-0.png`). | A scale variant: 11 equal cells in one row (`display:grid; grid-template-columns:repeat(11,1fr)`), 44 px tall, with "Not at all" / "Completely" under the ends. |
| L5 | Low | A a11y | `selfcheck-sheets.jsx:229` | The hub's region `RegionChips` has no `labelledBy`, so the screen reader hears a `role="group"` with no name. The first-run sheet passes `su-where`. | Verified. The metrics probe lists one unnamed group on every hub screen. | Give the "Where you live" section an id and pass it, or drop `role="group"` when there's no label. |
| L6 | Low | A copy | `views/Settings.jsx:142`, `selfcheck-sheets.jsx:407,432` | The Settings row always says "Wellbeing, mood, anxiety, ADHD, alcohol and diabetes risk questionnaires", even with health screeners hidden. Home and Stats switch to "Wellbeing and loneliness questionnaires", which leaves out personality (Big Five) and money (CFPB). | Code-verified, and seen on the Home card. | Use the `healthShown` switch in Settings too. Reword the hidden case, e.g. "Wellbeing, loneliness and personality questionnaires". |
| L7 | Low | B state | `selfcheck-sheets.jsx:449` | First-run "Continue" always saves `region` (the auto-detected value if the user never touched the chips). From then on the region no longer follows the time zone, and the hub footer ("Found from your phone's time zone until you choose") is wrong. | Verified. Type a year only and press Continue: `selfcheckPrefs.region` becomes `'in'`. | Save `region` only if it differs from `regionOf(prefs)` at open, or only if a chip was tapped. |
| L8 | Low | A contrast | `selfcheck-sheets.jsx:296` | The "Woman or man?" warning colour `var(--orange)` in the light theme (#ea580c on #F7FBFA) is about 3.4:1. That fails 4.5:1 for 13-14 px text. Dark theme is fine. | Calculated from the tokens in `index.css:102`. | Use `--red-ink` or a darker orange token for text, or add an icon so colour isn't the only signal. |
| L9 | Low | A locale | `thought-sheets.jsx:59` | The German feeling placeholder "Zum Beispiel: ängstlich, traurig, wütend" is cut off ("wüten") in the single-line field at 360 px. | Verified (`thought-de-360-0.png`). | Shorter copy ("z. B. ängstlich, traurig") or a 2-row TextArea. |
| L10 | Low | A UX | `thought-sheets.jsx:99-104` | `ThoughtTools` lists every saved record (up to 300) in the hub, above Talk to someone, Where you live and Your results. A frequent user would scroll far to reach the helpline. | Code-verified. | Show the latest 3 plus "All thought records (n)", which opens a list sheet. |
| L11 | Low | A consistency | `thought-sheets.jsx:72` | Thought record Save uses native `disabled`. The submit fix in the same release moved "See my result" to `aria-disabled` + "go to what's missing" for this reason (a disabled button can't be focused or explained). The 0-10 strength scales have no anchor text either. | Code-verified. | Same pattern: `aria-disabled`, and on tap focus the step-2 textarea. Add "0 = not at all · 10 = the strongest". |
| L12 | Low | A UX | `selfcheck-sheets.jsx:376` | In the ONS4 result, "High" looks the same for Worthwhile (good) and Anxiety (bad). The amber `mid` band has no visual cue. | Verified (`result-ons4-360-0.png`: Life satisfaction Low, Anxiety High, all plain). | Tint the band text when it is in the flagged range (`v<=4`, or anxiety `>=6`), or write "High anxiety". |
| L13 | Low | B state | `App.jsx:87-92` | First-run waits a fixed 1.2 s for an account's data. On a slow network a returning signed-in user is asked again. If they press Continue, their local `region` then wins the merge (`...lsp`) over the one chosen on another device. | **Unverified** (needs a real server with latency). | Run the check after the first `pullState` settles (or use its result), not on a timer. |
| L14 | Low | C region | `lib/selfcheck.js:256` | US territories (`America/Puerto_Rico`, `Pacific/Guam`) come out as `intl`. They get no 988 line, no US drink sizes and no CFPB, though they are US. Minor, by design of the zone list. | Verified. `detectRegion('America/Puerto_Rico') === 'intl'`. | Add `America/Puerto_Rico`, `America/St_Thomas`, `Pacific/Guam` and `Pacific/Saipan` to `NA_ZONE` if wanted. |
| L15 | Low | Test | `frontend/` vitest | The first full run reported 1 failed / 783 passed. The next two runs passed 784/784, and I couldn't capture which test failed (output was cut). | **Unverified** flake. | Run `npx vitest run --reporter=verbose` a few times cold, then find the test and fix its timing. |

Also noted, not counted:
- CFPB question stems (`pre`, "How well does this statement describe you…") are not part of the group's accessible name, so a screen reader hears only "I am just getting by financially". Adding `aria-describedby` to the stem would fix it.
- A loneliness score of 9 opens "Talk to someone" with the 988 crisis line in `na`. That is defensible, but the user may find a crisis line heavy for loneliness. It's a copy decision.

## What passed

- **Unit tests:** `npx vitest run` gave 784/784 (2 of 3 runs, see L15).
- **Existing e2e:** `e2e/web/selfchecks-complete.mjs` passed in full. That covers first-run, thought record save/list/open/delete, every instrument completing, and the sex-missing hint and jump for AUDIT-C and IDRS.
- **Translations:** every literal `t()` key in selfcheck-sheets.jsx, thought-sheets.jsx and Settings.jsx, plus the ONS band words, exists in all 11 locales (scripted check).
- **Scoring against the code comments:**
  - **ONS bands:** 0-4 Low, 5-6 Medium, 7-8 High, 9-10 Very high. Anxiety: 0-1 Very low, 2-3 Low, 4-5 Medium, 6-10 High. The amber band triggers on any low item or anxiety ≥6.
  - **Loneliness:** range 3-9.
  - **CFPB:** item 4 "Always" = 4, item 5 "Always" = 0. Raw score 20 gives 82 (18-61) and 90 (62+). Both tables have 21 strictly rising values.
  - **Mini-IPIP:** keys match the item list. All-"Very Accurate" gives E 12, A 12, C 12, S 12, I 8, as expected from the reverse keys. Stability = 24 − N.
  - **ASRS:** shaded from Sometimes on items 1-3 and from Often on items 4-6. 3 marks = "under", 4 = "consistent".
  - **`missing()`:** `'sex'` before items. AUDIT-C items 2-3 are skipped after "Never". The CFPB age item is required.
- **Region detection:**
  - Kolkata → `in`; New York and Honolulu → `na`; London, Dublin and Kyiv → `eu`.
  - Istanbul and Moscow → `intl`; Mexico City → `intl`.
  - UTC with `en-CA` → `na`; UTC with `hi-IN` → `in`; UTC with `zh-Hans-CN` → `intl`.
- **Visible checks:** `eu` and `na` hide health by default, and CFPB shows only in `na`.
- **normalizeState with malformed data:**
  - Out-of-range ONS4/CFPB answers are dropped.
  - `showHealth:'yes'` becomes `null`, and an unknown region becomes `null`.
  - Bogus traps are removed, and a `before` of 11 or 3.5 becomes `null`.
  - Text is cut to 1000 characters; whitespace-only thoughts and bad dates are dropped.
  - Non-string deleted ids are dropped.
- **Sync merge:**
  - A thought deleted on either side stays deleted.
  - `setup` from either side is kept.
  - A `showHealth` boolean set locally wins, otherwise the remote one is used.
- **First-run sheet:**
  - Shows on a fresh guest start. After Skip it is not shown again on reload (`setup.at` is set first).
  - Not shown when data exists.
  - DEMO is guarded in code (`App.jsx:89`; not run, since it's a separate build).
  - A partly typed year ("19") shows the range error and disables Continue.
  - Birth year goes to `nutrition.profile.birthYear` only, with no sex or targets.
- **Results:**
  - Big Five, ASRS, ONS4, loneliness and CFPB results show no "Things that can help".
  - `flagsOf` gives every flag false for ASRS 6/6, Big Five and ONS4.
  - `dueOn` is false for `everyDays: 0` (Big Five, ASRS) and true for ONS4 after 30 days.
  - The Big Five result shows five trait rows with "x of 20" and a neutral explanation.
  - An ASRS result of 4 or more is orange, with no helpline (not `mental`).
  - Emergency numbers are 911 for `na` and 112 for `in`/`eu`; `na` shows the 988 row.
- **Thought record:** Save stays disabled for a whitespace-only thought. After a delete, the hub list updates through the store subscription (e2e).
- **Layout:** no element runs past the viewport on the first-run sheet, the hub, any take form or the thought record at 360 px in en, de and hi. The only element in the probe under 44 px is the existing chip and segmented style (35 / 31 px).
- **ARIA:** chips use `aria-pressed`. "See my result" carries `aria-disabled="true"` until everything is answered. Every question group has `aria-labelledby` pointing at an existing id, except L5.

## Screenshots

Screenshots and probe scripts were kept in a local scratch folder, outside the repo.

- **First-run:** `setup-en-390-dark-0.png`, `setup-en-360-dark-0.png`, `setup-de-360-dark-0.png`, `setup-hi-360-dark-0.png`, `setup-en-390-light-0.png`
- **Hub:** `hub-in-en-390-{0..2}.png`, `hub-eu-en-390-{0,1}.png`, `hub-na-en-360-{0..2}.png`, `hub-in-de-360-{0..3}.png`, `hub-in-hi-360-{0..3}.png`
- **Take forms (360 px):** `take-ons4-360-{0,1}.png`, `take-cfpb-360-{0,1}.png`, `take-asrs-360-{0..2}.png`, `take-bigfive-360-{0..7}.png`, `take-auditc-360-{0,1}.png`
- **Results:** `result-ons4-360-{0,1}.png`, `result-bigfive-360-{0,1}.png`, `result-asrs-360-0.png`, `result-lonely-360-0.png`, `result-cfpb-360-0.png`
- **Hidden health (M1/M2):** `hidden-health-hub-390-{0..3}.png`, `hidden-health-stats.png`
- **Thought record:** `thought-en-360-{0..2}.png`, `thought-de-360-{0..2}.png`, `thought-hi-360-{0..2}.png`

## Fixes (2026-12-04)

All 19 findings are addressed on `feat/wellbeing-checks`.

| ID | Fix | Checked by |
|---|---|---|
| M1 | Hub and result suggestions only use checks the user can see (`visibleChecks`) | Web test: hidden PHQ-9 gives no suggestion cards; shown again, it does |
| M2 | My Stats still lists a hidden check but never marks it "Due" | Web test |
| M3 | A thought record draft is kept while the app runs; Save clears it | Web test |
| M4 | An id-less record gets `tr-<time>-<hash of the thought>` | Unit test |
| L1 | Deleted thought ids kept up to 3000 (records up to 300) | Unit test |
| L2 | `normalizeState` keeps `setup` only as `{ at }` | Unit test |
| L3 | ONS change line reads "Life satisfaction since last time" | Screenshot |
| L4 | 0-10 scales: one row of 11 cells, 44 px tall (ONS and thought record) | Screenshot at 360 px |
| L5 | Hub region chips are named "Where you live" for screen readers | Code |
| L6 | Settings row follows the health-screener setting; hidden wording now names personality | Web test (Home card) |
| L7 | First-run Continue saves the region only if a chip was tapped | Web test |
| L8 | New `--orange-ink` token (light #b93d07) for orange text: "Woman or man?" warning and flagged rows | Code |
| L9 | German placeholder shortened to "z. B. ängstlich, traurig, wütend" | Code |
| L10 | Hub shows the latest 3 thought records plus "All thought records (n)" | Web test |
| L11 | Save uses `aria-disabled` and focuses step 2 when the thought is empty; scales say "0 = not at all · 10 = the strongest" | Web test |
| L12 | ONS rows in the flagged range (≤4, anxiety ≥6) are tinted | Screenshot |
| L13 | First-run waits for the store's `pulling` flag (set during a sign-in pull), not a fixed timer alone | Code; not tested against a slow server |
| L14 | Puerto Rico, US Virgin Islands, Guam, Northern Marianas and American Samoa count as US/Canada | Unit test |
| L15 | Not reproduced: 3 further full runs gave 787/787 | Test runs |

Also fixed: CFPB statements now point at their stem with `aria-describedby`. A loneliness score of 9 now shows everyday steps ("If you often feel lonely") instead of the crisis line; helplines stay in the hub's Talk to someone (decided 2026-12-04).
