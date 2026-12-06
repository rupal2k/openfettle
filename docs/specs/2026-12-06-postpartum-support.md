# Postpartum support (2026-12-06)

Inspired by the feature list of BekahHW/postpartum-wellness-app (MIT). Ideas only; no code or text copied unless credited in NOTICE.md. Its mentor connection needs a server and accounts, so it is out of scope.

## Who sees it
- Default: on when the nutrition profile says `female`, off otherwise.
- Settings → "Postpartum support" switch lets anyone turn it on or off (stored as `prefs.postpartum`: `null` = follow the profile, `true`/`false` = the user chose). Same pattern as `showHealth`.
- Nothing appears on Home. Like the other self-checks, it lives in Self-checks and Tools.

## Built
1. **EPDS (Edinburgh Postnatal Depression Scale)** in Self-checks, health screeners group (so hidden by default in US/Canada and Europe/UK until "Show", like PHQ-9), and only while postpartum support is on.
   - 10 items, 0-3 each, items 3 and 5-10 reverse-scored; total 0-30. Wording verbatim in English (validated, not passed through `t()`), as WHO-5 and AUDIT-C.
   - Bands: 0-9 below the usual cut-off; 10-12 possible depression, worth talking to a doctor, midwife or health visitor; 13+ likely depression, see someone soon.
   - Item 10 ("The thought of harming myself has occurred to me") above "Never": support card first, same rule as PHQ-9 item 9 (`selfHarm`).
   - Offered again 14 days after the last one. Not used for activity suggestions.
   - Terms: "Users may reproduce the scale without further permission providing they respect copyright by quoting the names of the authors, the title and the source of the paper in all reproduced copies." Citation shown on the result: Cox JL, Holden JM, Sagovsky R. Detection of postnatal depression. Development of the 10-item Edinburgh Postnatal Depression Scale. Br J Psychiatry. 1987;150:782-786. © 1987 The Royal College of Psychiatrists.
2. **Postpartum support lines** by region on the EPDS result and the Tools card: India Tele-MANAS 14416 (already in the app), US/Canada Postpartum Support International helpline and 988, UK/Europe and elsewhere: the existing regional lines. Numbers checked against the official sites before release.
3. **Tools** (our own wording), in Self-checks → Tools, while postpartum support is on:
   - Affirmations: a short set for new parents, one per day, swipe for more.
   - 5-4-3-2-1 grounding: guided steps (5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste).
   - Guided visualizations: three short scripts (beach, garden, mountain), read at your own pace. (The optional timer was dropped in the build: reading at your own pace needs none.)
4. **Breastfeeding targets** (meal log): a "Breastfeeding" option in the nutrition profile, with the baby's age band (0-6 months, 7-12 months).
   - Energy: +330 kcal/day (0-6 months), +400 kcal/day (7-12 months) on top of the IOM 2005 estimate (IOM DRI lactation increments).
   - Protein: the existing 1.6 g/kg target already exceeds the lactation RDA (71 g/day, about 1.3 g/kg), so it is unchanged; when weight is unknown the fallback gets +25 g.
   - Water: shown as a note, 3.8 L/day total water from food and drinks (IOM AI for lactation). No water tracking is added.
   - With the "lose weight" goal, a note says to talk to a doctor before cutting calories while breastfeeding.

## Not built
- Mentor connection (needs a server and accounts). Laughter content. Gentle postpartum movement (needs a cited clinical source and a "cleared by your doctor" step; later).

## Translations
New interface strings go into all 11 packs (i18n tests). EPDS stays English (verbatim). Affirmation and visualization text in our own wording: English first; other languages follow the 1.9.0 precedent (shown in English until each translation is reviewed) if a reviewed translation is not ready.

## Storage, backup, sync
- EPDS entries use the existing self-check entry shape (`cleanEntry`), so backup, import and sync work unchanged.
- `prefs.postpartum` added to `cleanSelfcheckPrefs`. Breastfeeding fields added to the nutrition profile cleaner.

## Tests
- Unit: EPDS scoring (reverse items), bands at 9/10/12/13, item-10 self-harm, visibility rules (female default, switch override, region health default), backup cleaning, lactation targets (+330/+400, protein unchanged with weight, +25 g fallback).
- Device: the full pre-build phone regression of all modules before any build (release rule).
