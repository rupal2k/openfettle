# Wellbeing checks (2026-12-03)

Feedback: the app reads as health and fitness, which feels intrusive and personal in North America. Self-checks gets non-clinical, science-backed wellbeing questionnaires, and the hub shows them first.

## What changed
- The hub has two groups: **Wellbeing** ("About how life is going. No health questions.") and **Health screeners** (PHQ-9, GAD-7, AUDIT-C, IDRS, unchanged).
- Three new questionnaires join WHO-5 under Wellbeing. All are verbatim English, like WHO-5.

| id | Questionnaire | Licence | Scoring | Offered again |
|---|---|---|---|---|
| `ons4` | ONS personal well-being (4 questions, 0-10) | Open Government Licence v3.0 | Each answer gets its own ONS band (anxiety has separate bands). Amber note if any answer is low, or anxiety is high. Never the orange "see someone" level. | 30 days |
| `lonely` | Three-Item Loneliness Scale (Hughes 2004, ELSA wording via ONS) | ONS page, OGL v3.0. No separate licence stated for the items. | 1-3 per item, total 3-9. No cut-off (ONS: no accepted score). Helplines show only when every answer is "Often". | 30 days |
| `cfpb` | CFPB Financial Well-Being Scale, 5 items | US government work (public domain) | Raw 0-20 converts to 0-100 using the CFPB self-administered table, by age group (18-61 / 62+, prefilled from birth year when certain). No cut-off. | 90 days |

- Results from these three never drive "Things that can help" (`noTips`). A money or loneliness result is not a reason to suggest training.
- Storage, backup cleaning and sync are unchanged: entries are answer indices. The CFPB age group is stored as the 6th answer.

## Considered and left out
- Satisfaction With Life Scale and Flourishing Scale (Diener): eddiener.com limits use to research and non-commercial purposes. Other uses need permission.
- Perceived Stress Scale: permission is requested through MAPI Research Trust (ePROVIDE).
- Copenhagen Burnout Inventory and the Harvard flourishing measure: the official wording couldn't be retrieved to check it verbatim.

## Open
- The new result texts are machine-translated in 11 languages. A native speaker should review them (as for the mood texts).
- The ONS self-completion preamble starts at "There are no right or wrong answers", leaving out the interviewer's opening line.

## Region and first-run setup (2026-12-04)
- **Region detection** (`detectRegion`) uses the phone's time zone first (Indian phones often run `en-US`, so the language can mislead), then the language region (`fr-CA`, `de-DE`...) when the zone is UTC. Possible values: India (`in`), US/Canada (`na`), Europe/UK (`eu`; not Russia, Belarus or Turkey), elsewhere (`intl`). A region the user chooses always wins.
- **Which checks show** (`visibleChecks`):

| Region | Wellbeing (WHO-5, ONS4, loneliness) | CFPB money scale | Health screeners (PHQ-9, GAD-7, AUDIT-C, IDRS) and "More checks" |
|---|---|---|---|
| India | yes | no (US norms) | shown |
| US/Canada | yes | yes | hidden until "Show health screeners" |
| Europe/UK | yes | no | hidden until "Show health screeners" |
| Elsewhere | yes | no | shown |

  "Show" / "Hide" is stored as `selfcheckPrefs.showHealth` (null = the region's default). It syncs and survives backup cleaning. Results already taken always stay in Your results and My Stats.
- **Region-specific content.** US/Canada: helpline 988 (Suicide and Crisis Lifeline), emergency 911, US/Canadian standard drinks (14 g / 13.5 g) on AUDIT-C. Europe/UK: emergency 112.
- **First-run setup.** On a fresh start with no saved data, a sheet asks "Where do you live?" (preselected from detection) and "What year were you born?" (optional; 18+, as nutrition requires). It is asked once: `S.setup` is set when it opens, so Skip or closing it also counts. The birth year goes into the nutrition profile (birth year only, no sex or targets). It prefills the IDRS age band and the CFPB age group (18-61 / 62+). It waits 1.2 s after start, so a signed-in account's data arrives first.
- **Completion fix.** AUDIT-C and IDRS asked Woman/Man as a small grey note above the questions, so "See my result" stayed off with no visible reason. Now it is a bold question, turning orange once other answers are given. The hint says "Choose Woman or Man above". Tapping the button goes to whatever is unanswered (`missing()`).
- **Tests.** Unit tests cover detection, visibility and `missing`. `e2e/web/selfchecks-complete.mjs` runs against the dev server (47 checks): first-run setup, US/Canada and India visibility, and completing every questionnaire from a fresh profile. The device suite's 03-home now expects the first-run sheet.
