# Postpartum support (2026-12-06)

Inspired by the feature list of BekahHW/postpartum-wellness-app (MIT). Ideas only; no code or text copied unless credited in NOTICE.md. Its mentor connection needs a server and accounts, so it is out of scope.

## Who sees it
- Opt-in (changed after the clinical review: asking "you have recently had a baby" of every female profile hurt after a pregnancy loss). Stored as `prefs.postpartum`: `null` = not asked, `true`/`false` = the user chose.
- A female nutrition profile with `null` sees one invitation in Self-checks ("Had a baby in the last year?" → Turn on / Not for me). Anyone can turn it on or off in Settings → "Postpartum support".
- Nothing appears on Home. Like the other self-checks, it lives in Self-checks and Tools.

## Built
1. **EPDS (Edinburgh Postnatal Depression Scale)** in Self-checks, health screeners group, only while postpartum support is on. Turning support on is the opt-in, so the EPDS then shows in every region, even where the other screeners are hidden by default (PM review: the Settings text and changelog promise a mood check).
   - 10 items, 0-3 each, items 3 and 5-10 reverse-scored; total 0-30. Wording verbatim in English (validated, not passed through `t()`), as WHO-5 and AUDIT-C.
   - Bands: 0-9 below the usual cut-off; 10-12 possible depression, worth talking to a doctor, midwife or health visitor; 13+ likely depression, see someone soon.
   - Item 10 ("The thought of harming myself has occurred to me") above "Never": support card first, same rule as PHQ-9 item 9 (`selfHarm`).
   - Offered again 14 days after the last one. Not used for activity suggestions.
   - Terms: "Users may reproduce the scale without further permission providing they respect copyright by quoting the names of the authors, the title and the source of the paper in all reproduced copies." Citation shown on the result: Cox JL, Holden JM, Sagovsky R. Detection of postnatal depression. Development of the 10-item Edinburgh Postnatal Depression Scale. Br J Psychiatry. 1987;150:782-786. © 1987 The Royal College of Psychiatrists.
2. **Support lines** on the EPDS result (the US/Canada postpartum block shows on every EPDS result in that region, any score) from a score of 10 (and with any item-10 answer above Never), in every region, through the existing "Talk to someone" lines: India Tele-MANAS 14416, US/Canada 988, elsewhere findahelpline.com. US/Canada also get a "Support after having a baby" block on the result and the Tools card: HRSA's National Maternal Mental Health Hotline (1-833-852-6262, call or text, 24 hours, US) and the Postpartum Support International HelpLine (1-800-944-4773; Spanish texts 971-203-7773; replies in business hours). Checked on hrsa.gov and postpartum.net on 2026-12-06; re-checked before every release (RELEASE-CHECKLIST).
   - The item-10 safety card uses EPDS wording ("the thought of harming yourself"), not PHQ-9's.
3. **Tools** (our own wording), in Self-checks → Tools, while postpartum support is on:
   - Affirmations: a short set for new parents, one per day, a Next button for more.
   - 5-4-3-2-1 grounding: guided steps (5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste).
   - Guided visualizations: three short scripts (beach, garden, mountain), read at your own pace. (The optional timer was dropped in the build: reading at your own pace needs none.)
4. **Breastfeeding targets** (meal log): a "Breastfeeding" Yes/No in the nutrition profile (not shown for male), then the baby's birth month (`profile.bf = 'YYYY-MM'`). Yes alone stores `'yes'` and asks for the month; no allowance until it is entered, but the fasting timer and calorie estimate already treat it as breastfeeding. A calorie override under 1,800 kcal gets a note. The band (0-6, 7-12 months) follows from it and the allowance stops after 12 months. Older builds stored the band itself; it is still read.
   - Energy: +330 kcal/day (0-6 months), +400 kcal/day (7-12 months) on top of the IOM 2005 estimate (IOM DRI lactation increments).
   - Protein: the existing 1.6 g/kg target already exceeds the lactation RDA (71 g/day, about 1.3 g/kg), so it is unchanged; when weight is unknown the fallback gets +25 g.
   - Water: shown as a note, 3.8 L/day total water from food and drinks (IOM AI for lactation). No water tracking is added.
   - With the "lose weight" goal the deficit is at most 250 kcal/day and the target at least 1,800 kcal (the IOM increment already assumes some loss from body fat, so a full -500 would count it twice), with a note to talk to a doctor.
   - A typed calorie override is used as typed; a note says breastfeeding adds nothing to it.

## Not built
- Mentor connection (needs a server and accounts). Laughter content. Gentle postpartum movement (needs a cited clinical source and a "cleared by your doctor" step; later).

## Translations
New interface strings go into all 11 packs (i18n tests). EPDS stays English (verbatim). Affirmation and visualization text in our own wording: English first; other languages follow the 1.9.0 precedent (shown in English until each translation is reviewed) if a reviewed translation is not ready.

## Storage, backup, sync
- EPDS entries use the existing self-check entry shape (`cleanEntry`), so backup, import and sync work unchanged.
- `prefs.postpartum` added to `cleanSelfcheckPrefs` and merged in sync (an explicit true/false from either device beats `null`). `profile.bf` cleaned in `normalizeState` (a birth month or an old band, else `null`).

## Tests
- Unit: EPDS scoring (reverse items), bands at 9/10/12/13, item-10 self-harm, visibility rules (opt-in, invitation only for a female profile not yet asked, region health default), citation, backup cleaning, lactation targets (+330/+400, protein unchanged with weight, +25 g fallback, deficit cap and floor, band from the birth month).
- Device: the full pre-build phone regression of all modules before any build (release rule).
