# Changelog

## 1.16.1

A steadier chat, a page that fits the iPhone screen, and food lookups that don't hang.

- 💬 **Chat stays put:** sending a message in Ask OpenFettle no longer makes the page jump, and the bottom menu hides while you type, on Android and iPhone.
- 📱 **Fits the iPhone screen:** tapping a text box no longer zooms the page and leaves it too big, and chat text no longer shows behind the clock.
- 🍌 **Food search and barcode lookup:** if Open Food Facts doesn't answer, the app tries once more, then says so. Food search has a Try again button.
- 🔠 **Large text:** all seven days fit on Home, and day numbers stay inside their circles.
- 👆 **Easier to tap:** small buttons, chips and switches have a bigger tap area.

## 1.16.0

Ask OpenFettle: a guide that points you to the right place in the app.

- 🧭 **Ask OpenFettle:** type what you want to do ("where are my blood tests", "log a meal") and it points you to the right section of the app, with a button to open it. It only points; it never changes or reads your data.
- 🔒 **Your choice, off by default:** the first time you send a question you pick AI answers or keyword-only. Keyword-only works on the phone and sends nothing. With AI answers, what you type goes to Cloudflare's AI and is not kept. Change it any time under Settings → "Ask OpenFettle uses AI". Details in PRIVACY.md.
- 🆘 **Crisis words stay on the phone:** a message about harming yourself is answered on the phone with helplines and is never sent.
- 📴 **Works offline:** with no connection, or when the daily limit (30 messages) is reached, it falls back to keyword matching.
- 🏢 **Your own guide:** an organisation can host its own guide service and build the app with `VITE_GUIDE_BASE`, or switch the guide off. See guide/README.md.

## 1.15.0

Plainer words across the app, and a faster, safer base.

- 🗣️ **Health checks in plain words:** each self-check is named for what it checks ("Low mood check"), with its official name underneath. Scores say whether lower or higher is better, and results say what the band means. The questions themselves are unchanged.
- 🩸 **Blood tests, explained:** every test has a one-line plain description, scores have plain names (insulin resistance, liver scarring risk, biological age), and units switch between mmol/L and mg/dL.
- 🧭 **Easier to find your way:** a Health card on Home, a calmer first start, the Library opens on ready-made plans, and gym shorthand is spelled out (reps left in the tank, best single lift).
- 🩹 **Fix:** a result screen could show a tip meant for a different result; each result now shows only its own tips.
- 📱 **Better on iPhone:** larger text, bigger tap targets, and sheets that focus their title for VoiceOver.
- 🔒 **Under the hood:** Capacitor 9 and up-to-date dependencies with no known vulnerabilities. OpenFettle now needs **Android 8 or later** (was 6) and **iOS 16 or later** (was 15).

## 1.14.0

Articles and quizzes in the Library, featured picks, and healthy recipes.

- 📰 **Articles:** Library now has Exercises, Videos and Articles. 34 short reads to start (13 food basics, 21 healthy recipes), each with a link to its source. An article you've opened stays readable offline.
- ❓ **Quizzes:** a video or article can have a 4 to 5 question quiz (the library adds them over time). You see the right answer after each question; your best score is kept with your data and never sent to the library.
- ⭐ **Featured:** when the library picks items, they show at the top of Videos and Articles.
- 🥗 **Healthy recipes:** 44 recipe and meal-prep videos in Food basics, and 21 recipe articles in their own section.
- 🪟 **Live tiles and glass:** Library tiles in your theme colour; picture tiles flip now and then (turn off under Settings → Moving tiles). Button text in every theme colour now meets contrast guidelines.
- 🎬 **More video sources:** the library can hold Vimeo videos, video files (on an R2 bucket, say) and magnet links. Magnet videos play inside the app over WebTorrent; before the first one, the app tells you that the people sharing it can see your connection's address.
- 🔗 **Links and bylines:** an article can be a link to a page or podcast elsewhere (it opens in the app's browser window, and nothing is sent to that site before you tap), and an article can name its author.
- 🔤 **New typeface:** the app now uses Anticyclone throughout, with Poppins kept for Hindi and for figures that need to line up.
- 🏢 **Your own library:** an organisation can run its own library and build the app with it; its items show first, OpenFettle's below. See library/HOSTING.md.

## 1.13.0

Faster meal logging, notes from your blood results, and opt-in postpartum support and fasting timer.

- 🍽️ **Meal log:** fibre, sugars, saturated fat and sodium totals with guide lines (from Open Food Facts); favourite foods; copy a meal from any of the last 7 days (with undo); teaspoon, tablespoon and cup; refresh a food from Open Food Facts; search your own foods without accents.
- 🩸 **Notes from your blood results:** a recent HbA1c, LDL or non-HDL, or eGFR past its published line adds a note on My Meals and highlights the related number. Notes only: a lab value never changes a target. Folded by default and kept out of screenshots.
- ✅ **Day complete and a calorie estimate:** mark days that hold everything you ate; after 10 such days and 4 weigh-ins over two weeks, the app estimates what you burn. It applies only when you tap.
- 🤱 **Postpartum support (opt-in):** the Edinburgh Postnatal Depression Scale, affirmations, 5-4-3-2-1 grounding and three guided visualizations, with support lines (postpartum-specific in the US and Canada). A female profile sees an invitation until she answers; anyone can turn it on in Settings. The mood check shows in every region once it's on. English only for now.
- 🍼 **Breastfeeding:** an extra 330 or 400 kcal a day (IOM) from the baby's birth month, a water note, and a gentler weight-loss goal (at most 250 kcal less a day, at least 1,800 kcal).
- ⏱️ **Fasting timer (opt-in):** turn it on in Settings. Presets from 12 to 20 hours, an alert when the goal is reached, editable history, and a standing caution. Needs your birth year; not offered while breastfeeding or under 18.
- ♿ Self-check answers are full-width rows that screen readers read as a choice; units past four open a picker.
- 🔒 A backup can no longer smuggle in data that breaks a screen; a fast ended on one device stays ended after sync.

## 1.12.0

More wellbeing checks, a thought record, and a first-run setup.

- 📋 **New self-checks:** ONS4 personal wellbeing, a 3-question loneliness scale, CFPB financial wellbeing, a 20-question personality profile (Mini-IPIP, Big Five), and the ASRS-V1.1 adult ADHD screener.
- 🌍 **Checks by region:** health screeners show by default only where they fit, based on where you live; you can show or hide them in Self-checks.
- 👋 **First-run setup:** a short welcome asks your region and, optionally, your birth year.
- 📝 **Thought record:** a CBT exercise to write down an upsetting thought, rate it, spot thinking traps and find a balanced view. Records stay on your phone.
- 🤝 **Loneliness support:** a high loneliness score shows everyday steps (reach out to one person, join something regular, talk it through) instead of a crisis line.
- 🔒 Half-written forms are cleared by Reset everything, sign-out and backup import.

## 1.10.0

A video library, and a camera rep counter (beta).

- 📚 **Library:** the Exercises tab is now Library, with Exercises and Videos side by side.
- 🎬 **Videos:** 26 hand-picked teaching videos from independent creators on YouTube, by topic: form and technique for the main lifts, follow-along workouts, warm-up, mobility and yoga, breathing and calm, and food basics. A video plays in a browser window over the app; close it to come back. The list loads from openfettle-library.pages.dev, at most once an hour, and works offline from the last copy. Nothing is sent to YouTube until you tap a video.
- 📷 **Count reps with the camera (beta):** on 27 common exercises (squats, lunges, push-ups and curls), prop the phone up side-on and the front camera counts your reps, says when one was short ("Go a bit lower"), and fills the set's reps for you to tick. It counts only when your body is in the exercise's position. It runs on your phone after a one-time 24 MB download; the video is never recorded or sent. English only for now.
- 🔒 The pose model's runtime tries to send usage logs to Google; OpenFettle blocks them.

## 1.9.0

Things that can help: activity suggestions under your Self-check results.

- 🚶 **Things that can help:** under a result, up to three things to do this week, chosen from what research supports for that result and from what you already log: a brisk walk toward 150 active minutes a week, strength training twice a week, Mobility & Core, box breathing, or an evening routine with Wind down. Each says why, with its source, and one tap starts it. Plans go into My Plan without changing your weekly schedule.
- 🛟 **Support first:** after a severe low-mood result or any answer about self-harm, the support card stays on top and only gentle suggestions appear, folded under "When you feel ready".
- 🌐 Suggestions for mood, anxiety and wellbeing show in English for now, until each translation has been reviewed; the diabetes, alcohol and general ones show in every language.
- 🙈 **Hide this** removes a suggestion you don't want. Nothing new leaves the phone, and nothing appears on Home.
- 📋 **Suggested for you** at the top of Self-checks gathers the suggestions from your latest results in one place.
- 🚶 **Brisk walk:** the walk suggestion starts a 10, 20 or 30-minute Brisk walk session, so walks are logged and count toward your active minutes. It isn't added to your weekly schedule.
- 📈 **Since your last check:** a repeat result shows how many sessions and active minutes you logged since the previous one.
- 💬 Once, the app asks whether the suggestions were useful. The answer stays on your phone.

## 1.8.3

Self-checks on Home and in My Stats.

- 📋 **Self-checks on Home:** a card under Wind down opens Self-checks and says when one is due again. It shows how many, never which ones or their scores, so Home stays safe to show to others.
- 📊 **Results in My Stats:** the latest result of each questionnaire you’ve taken, with results worth a closer look in orange, including any answer about self-harm. Tap one to see it in full. While those results are on screen, My Stats is kept out of screenshots and the recent-apps view, as Blood tests is.

## 1.8.2

Self-checks, and a fix for Wind down sounds in the breathing exercise.

- 📋 **Self-checks** (Settings → Self-checks): short questionnaires that doctors and researchers use — WHO-5 wellbeing, PHQ-9 mood, GAD-7 anxiety, AUDIT-C alcohol and the Indian Diabetes Risk Score — with links to the ADA diabetes test and WHO’s hearWHO and WHOeyes apps. They can point to something worth checking; they can’t diagnose. Answers stay on the phone.
- 📞 **Help where you live:** India shows Tele-MANAS 14416 and 112; other countries show findahelpline.com and the local emergency number. A PHQ-9 answer about self-harm shows support straight away.
- 🌬️ **Fixed:** Wind down sounds started by a breathing exercise kept playing after Stop or after leaving the exercise.
- ⌨️ Escape now closes only the top sheet.

## 1.8.1

Small fixes for the End-of-day check-in and Wind down.

- 🌙 **Log today’s day end:** the Wind down button that starts the check-in now says so.
- 🌃 **Night shifts:** a check-in saved before 4 am counts for the day before, so it no longer uses up the next day’s reminder or shows the wrong “Tomorrow”.
- 😴 **Sleep timer on by default:** Wind down now fades out after 30 minutes unless you choose otherwise, so it can’t play all night by accident.
- 💬 The note that suggests talking to someone after several very low days shows only in English until each translation has been reviewed.
- 📝 New feedback form for the check-in on GitHub (Issues → New issue).
- 🐛 **Fixed:** the app could close by itself when Wind down started while the app wasn’t in front, for example as the screen locked.

## 1.8.0

The End-of-day check-in: a few minutes to close your workday, all on your phone.

- 🌙 **End-of-day check-in:** look away and breathe for a minute (box breathing or just breathing, guided by sound or vibration), say how you feel and how much energy you have left, note what weighed on you most, and pick one thing to do tonight. Then **Finish my workday**. Every step can be skipped, and nothing is saved until you finish.
- 📝 **Leave something for tomorrow:** one concern and a first step, shown at your next check-in. The next check-in also asks whether last night’s plan happened.
- 🏋️ **Tomorrow at a glance:** the check-in shows tomorrow’s planned workout from your week.
- 🔔 **Optional reminder** at your usual end time on the workdays you choose (off until you turn it on). Tap it to start; no reminder once you’ve checked in.
- 🔒 **Private:** check-ins stay on this phone, are kept out of screenshots, are included in your backup and can be deleted one by one or all at once. Your ratings are how you rate yourself, not a measurement.
- 🎚️ Start in Wind down, or under Settings → End-of-day check-in, where your history is.

## 1.7.2

Wind down is now a sound mixer, with calmer fire, water and night sounds.

- 🎚️ **Mix your own sounds:** switch on any of white, pink and brown noise, fire, water and night, and set each one’s volume. One volume and the sleep timer control the whole mix.
- 🔥 **Calmer nature sounds, each on its own:** fire is warm crackles with no hiss, water is a flowing stream with small bubbles (no more waves), and night is crickets only. Add a noise underneath only if you want one.
- 💾 **Mixes you keep:** three mixes to start from, save up to five of your own, and your last mix is remembered (and kept in your backup).
- 🔔 The notification shows which sounds are playing, for example “Fire + Water + Night”.

## 1.7.1

Wind down keeps playing in the background, and shows up on the evenings after training.

- 🌙 **Wind down plays on** when you leave the app or lock the screen. A notification shows the sound and when it fades out, with a **Pause** button. The first time you press Play, OpenFettle asks to show notifications; the sound plays whatever you answer.
- 🏠 **Wind down on Home after training:** the card now also shows on a training day once today's workout is logged, or from 6 pm. It still shows on rest days, never during a workout, and is always in Settings.
- 👆 **The round Start button gets out of the way:** it hides while you scroll down and comes back when you scroll up, so it no longer covers switches, the Download button or the Plan buttons.

## 1.7.0

OPENFIT is now **OpenFettle**. Same app, same data, new name.

- ✏️ **New name everywhere you see it:** the app name on your home screen, the sign-in screen, Settings, notifications, backup and plan file names, and all 11 languages. People who used the app before see a one-time note.
- 💾 **Nothing to do:** update over 1.6.x as usual. Your workouts, plans, meals and lab reports stay; backups and plan files made with OPENFIT still import.
- 🌙 **Wind down:** white, pink or brown noise, or fire, water and night (crickets) sounds, all generated on your phone (nothing downloaded), with volume and a sleep timer that fades out. On Home on rest days, and in Settings. Plays while the app is open; with the screen off Android may pause it.
- 🔗 **New address:** the project lives at github.com/rupal2k/openfettle. The update check follows it; old links redirect.
- 🎨 **New logo** on your home screen and splash screen.
- 🐛 **Fixed:** searching the exercise library or the exercise picker no longer shows "Something went wrong" after you imported a shared plan with your own exercises.

## 1.6.2

Photos work again, every language is complete, and a full accessibility pass.

- 📷 **Take photo opens the camera again** (food photos and blood-test photos). Since 1.6.0 it opened the gallery. It now opens the phone's own camera app on any brand.
- 🖼️ **Choose photo works:** a gallery pick shows its preview and is recognised (it failed with "Couldn't read that photo" or did nothing).
- ↩️ **Back button:** after a photo is recognised, Back closes the result and stays on My Meals (it also jumped to Home).
- 🌍 **All 11 languages complete:** ~600 strings, screens, lab markers, scores, dishes, meals and workout plans were still in English, including three tab names. Tests now fail the build if a string is missing.
- ♿ **Accessibility:** a clean axe-core (WCAG 2.2 AA) run on every screen in dark and light; every control has a name; better contrast for red buttons and secondary text; works at 200% font size.
- 🍎 **Calorie targets** are for adults (18+), never calculated below a safe minimum, and say they are an estimate, not medical advice.
- 🗑️ **Reset everything** lists what it deletes and also removes cached backup files; **Export** warns that the file contains blood test results.
- 🛠️ CI no longer attaches a debug APK to public releases.
- 📈 **Progression fix:** holds ("add time") and bodyweight reps kept the same target after the first step up; they now keep climbing session after session.
- 🧹 **Camera photos are deleted** as soon as the app has read them (they stayed in the app's storage folder, including photos of lab reports).
- 🛡️ Backups and plan files from someone else are checked more strictly, so a broken file can't break a screen.
- ⚡ The workout screen no longer redraws every second while the rest timer runs; the OCR engine is freed after a blood-test import.
- 🧭 Loading or importing a plan now takes you to My Plan; a fast language switch can't load the wrong language.
- 🔔 **Know about updates:** Settings → Check for updates, or turn on "Tell me about new versions" (off by default; it only asks GitHub for the latest version number).
- ⚖️ **kg or lb from the start:** pick it on the welcome card. Switching later offers to convert every weight you've logged.
- 🙋 **Your profile** in Settings (sex, birth year, height). **Weigh-ins before workouts can be turned off.**
- 📵 The reminder card tells you when Android has notifications off for OPENFIT.
- 🐞 After a crash you can share an error report (the error and app version only).
- 🗣️ Report a translation error from Settings; a privacy policy (PRIVACY.md).
- 🚀 Faster start (exercise instructions load when you open an exercise); the food model is checked before it is loaded; sync uploads one at a time.
- 📥 **Strong import fix:** an unfinished set (0 reps) no longer turns into a cardio set as long as the whole workout; it's dropped and counted.
- 🧾 A file that isn't an OPENFIT backup gets a plain message instead of a parser error; "Sled 45°" exercise names display correctly; "Added 1 routine" reads right.
- 🖼️ **PNG photos from the gallery work** (on Samsung, Choose photo with a PNG failed with a "could not be read" error). Picked files are copied into the app first, and the copies are deleted once read.
- ⏱️ **EMOM:** tapping Done before the minute is up now rests out the minute; the next exercise starts on the minute's beep instead of straight away.

## v1.6.1 — 2026-11-11

- 📴 **Planned workouts work offline:** pictures for every exercise in your routines are saved while online.
- 🔒 **Blood tests stay private:** blocked from screenshots, screen recordings and the recent-apps preview.
- ✅ Food recognition's runtime is checked against a hash fixed into the release; a Content-Security-Policy limits what the app loads and talks to.
- 👆 Taller weight and reps buttons in a set.

## v1.6.0 — 2026-11-11

- ⏱️ **Interval workouts:** Tabata, EMOM and AMRAP plans and a Format setting in the routine editor; the timer runs the block.
- 👋 **Easier start:** the welcome card asks where you train and shows plans that fit; a Beginner Full Body plan.
- 🔧 Light-theme contrast, vibration, early holds, offline placeholders, large-text labels; version number in Settings; Capacitor security update.

## v1.5.0 — 2026-11-10

- 🏠 **Train at home:** Gym / Home / Home gym plans, five new home plans.
- 🔁 **Circuits run themselves**, rest timer per routine, one-side moves count both sides.

## v1.4.0 — 2026-11-05

- 🩸 **Blood tests:** import a lab report PDF, scan or photo, read on the phone with no AI service and nothing uploaded; review before saving, charts in SI or US units, published scores (HOMA-IR, FIB-4, PhenoAge and more), for information only.
- 🔐 **Privacy:** data left out of Google cloud backup, bundled fonts, birth year only.

### Also in 1.4.0

- 🎨 **New app icon.** A new OPENFIT logo on the Android launcher (square, round and adaptive), splash screens, iOS icon, PWA and website icons, favicon and the in-app header. The adaptive Android icon now shows the whole logo instead of cropping its edges.
- 🖼️ Fresh screenshots and carousel from the current app.

## v1.3.3 — 2026-10-21

Only real sets get logged.

- ✅ **Sets are checked before they're ticked.** 0 reps, 0 kg on a loaded lift, a 0-second hold or 0 minutes of cardio can't be ticked any more; a popup says what's missing. Partial sets (3 of 8 reps) are logged as normal: a hard set is still real training.
- 🤔 **Likely typos ask first.** A weight far above your best (1000 for 100) or over 100 reps in a set asks "Log anyway?" before it's saved.
- 🏁 **Finish re-checks.** A ticked set you later edit to something invalid stops the workout from finishing until it's fixed ("Go to it").
- ⬇️ **Undo a bad working weight.** Confirming a lower weight after an exercise now offers "Make it my working weight", the way back from a typo that got saved, or a fresh start after time off.
- 🏋️ The "confirm working weight" sheet now starts at today's heaviest set, not your all-time best, so it no longer charts a lift that didn't happen. Its slider goes to 500 kg.
- 📥 **Imports are checked too.** Plan files and the routine editor keep targets within sane bounds (a hand-edited "1,000,000 sets" used to freeze the app). History imports from other apps leave out impossible sets (9999 kg, 0 reps, negative weights) and say how many.
- 🔏 The Android APK is now signed with a release key. **One-time:** export a backup (Settings), uninstall the old OPENFIT, install this one, restore.
- 🧪 CI runs the tests and a production build on every push. 407 tests, including 128 edge cases from an independent audit and code review fixes.

## v1.3.2 — 2026-10-16

- 🏋️ **Fix: discarded workouts no longer change your starting weights.** Confirming a top weight mid-workout used to save it as your working weight straight away, so discarding the workout (or a typo you then corrected) still changed what the next session pre-filled. The weight now only counts once you finish the workout.
- 🧪 Finishing a workout (records, PRs, working weights) moved out of the UI into `lib/workout.js`, with tests. See [ADR-0001](docs/adr/0001-use-cases.md).

## v1.3.1 — 2026-10-16

A visual refresh, plus fixes for two screens that overflowed on phones.

- 🎨 **New look:** green-black theme with a soft lime glow; every text pair meets 4.5:1 contrast.
- 🏠 **Home:** greeting header with avatar and streak, today's workout as a gradient hero card, and week rings (solid = trained, dashed = planned).
- 🍎 **My Meals:** Calories, Protein, Carbs and Fat tiles now fit in one row instead of running off the screen.
- 🏋️ **Exercises:** body-part and equipment filters are now two dropdown pills instead of chip rows that ran off the screen.

## v1.3.0 — 2026-10-15

Nutrition tracking arrives in openfit: a food diary with calorie and macronutrient targets directly in the app alongside your training log.

- 🍎 **Food diary:** Track meals (breakfast, lunch, dinner, snacks) in grams with real-time calorie and macronutrient (P/C/F) breakdowns.
- 🎯 **Targets from body weight:** TDEE, PAL categories, and energy calculations ported from OpenNutriTracker (IOM 2005 equations), customized with a lifter-focused protein target (1.6 g/kg of body weight) and manual calorie override option.
- 🔍 **Open Food Facts search & barcode scanning:** Search foods via an authenticated backend proxy or scan barcodes with the device camera using the native BarcodeDetector API.
- 🥗 **Custom foods & snapshots:** Create your own custom foods with per-100g macros; each diary entry stores an immutable snapshot of the food data.
- ☁️ **Full state sync:** Nutrition days, foods, and targets live in the per-user state, syncing across devices and included in backup exports.

## v1.2.4 — 2026-08-01

The effort ratings you have been recording since v1.2.3 now answer questions, and bodyweight
training stops being treated as barbell training with the weight left at zero. Plus: creating a
profile from Settings works on an invite-only instance, which it never has.

### The effort ratings, read back as statistics

v1.2.3 let you rate how hard a set was. Nothing then read that rating back — it lived in the set
label and nowhere else. Stats now answers the question the number was recorded for.

- 📊 **An Effort card in Stats** over 30d / 90d / 1Y / all time: average effort, the share of sets
  taken close to failure, and — always alongside them — how much of your training was rated at
  all. Rating is optional and off by default, so a partly rated history is normal; an average
  without its denominator would quietly speak for sets you never rated.
- **Week by week.** The weekly average with that week's set count in the tooltip, because the
  pair is the reading: volume up with effort up is fatigue accumulating, volume up with effort
  flat is the adaptation you were training for. Weeks resting on a single rated set are dropped
  rather than drawn.
- **Where the sets land.** The spread across the scale, not just the middle of it. Half your sets
  at failure and half in warm-up territory average out to a healthy-looking number; this is the
  chart that shows it.
- 🔥 **Hard-sets mode on the muscle map.** The same body diagram, counting only sets taken near
  failure — "where did the stimulus go" rather than "where did the volume go". A muscle can lead
  on set count and still never be trained hard.
- **Effort on the exercise curve.** Each session's dot on the top-set chart fills in as less is
  left in the tank, so the same weight moved with more in reserve stops reading as a flat line.
  Exercises with enough ratings also get an Effort curve of their own.
- **One history, whichever scale you use.** Everything aggregates internally in RIR and converts
  back for display, so a history that mixes your own RIR logs with imported RPE averages as one
  series instead of two half-empty ones. RIR charts count downward on the axis, so harder sets
  sit higher.
- Translated into all 12 UI languages.

### Bodyweight training, logged the way it is done

A push-up has no weight to type, and the app asked for one anyway — every set, on a quarter of
the catalogue. Three reports (#31, #32, #33) turned out to be the same gap: the app assumed
progress lived in the load. It doesn't, for the exercises most people actually start with.

- 💪 **Exercises know they are bodyweight.** Seeded from the equipment the dataset already
  records, so push-ups, pull-ups, dips and 300-odd others arrive marked. The weight column is
  not shown, the set row is one stepper instead of two, and the "confirm your working weight"
  prompt at the end of an exercise stops asking about a weight that was never there. (#32)
- **Added weight when there is any.** A dip belt or a weighted vest is entered once in the
  exercise settings and reads as an addition — "+10 × 8", not "10×8" — everywhere it is shown
  back. With load on the belt the normal progression rules take over again, because now there
  is something to add.
- 📈 **Reps and sets are the progression.** Clean session, one more rep. Set a top of the range
  and reaching it adds a set and starts the reps over instead of climbing forever; at six sets
  it says what it should have said all along, which is that it is time for weight or a harder
  variation. No ceiling set keeps the old behaviour exactly. (#33)
- ↔️ **Reps per side.** For lunges, single-arm rows and every other unilateral movement. You
  log what you did — 16, the total — and the app shows the split, "8 per side", so the set in
  front of you is unambiguous without the rep count meaning one thing here and another there.
  The target steps in twos, 16 → 18 → 20, because half of an odd total is a rep one side never
  gets. (#31)
- Both settings travel with a shared plan, and are written to a plan file only when they
  disagree with the catalogue — every existing plan, workout and backup is read unchanged and
  none of it needs migrating.
- Translated into all 12 UI languages.

### Fixed

- **Creating a profile from Settings on an invite-only instance.** The sign-in screen asks for
  the invite code when the server needs one; the same registration reached from Settings never
  did, so it was refused with nothing on screen explaining why. It now asks on the same terms.
- **A long value no longer runs through its own label** in a settings row — "Follow the routine
  (Linear progression)" overlapped "Rule" rather than shortening itself.

## v1.2.3 — 2026-07-31

How hard a set was, in whichever of the two scales you already think in — and the ratings your
old app recorded come across with the rest of your history. Plus: the phone stops locking itself
mid-workout, the rest timer can hand time back as well as take it, and Settings is grouped by
what each thing actually affects.

### The screen stays on while you train

- ☀️ **Keep screen awake — Settings → *During a workout*, on by default.** Locking, unlocking
  and finding your place again between every set was the single most annoying thing about
  logging on a phone. The screen now stays lit for as long as a workout is running and lets go
  the moment you finish it, so nothing is held while you are not training.
- **It survives a tab switch.** Browsers release the lock whenever the page stops being visible,
  which is exactly what happens when you glance at a message. The lock is taken again each time
  the app comes back, rather than dying the first time you look away.
- **It follows the workout, not the screen you are on.** Checking Stats mid-session keeps the
  screen awake.
- **Where it isn't available, it says so.** iOS grants no wake lock in Low Power Mode, and older
  browsers have no Wake Lock API at all — the first is silent, the second shows the row disabled
  rather than offering a switch that does nothing. Needs HTTPS, like every other modern browser
  capability.

### Rest timer: take 15 seconds off, too

- ⏳ **A −15s button next to +15s.** The timer could only ever be extended or skipped outright;
  now it goes both ways. Taking off more than is left finishes the rest rather than counting
  into the negative — the same thing Skip does.
- **Rearranged so three controls fit.** The clock and the progress bar take the top row and the
  controls sit underneath: −15 and +15 together in number-line order, Skip pushed to the far
  edge so the button that ends the rest is not next to the one you tap to buy more time. On a
  wide screen it stays on one line. Tap targets are bigger than they were.
- **The bar is nearly opaque.** The set rows underneath were reading through it and making the
  clock hard to pick out.

### Settings, grouped by what it affects

- **General** (language, units) · **During a workout** (rest timer, keep screen awake, sounds,
  effort per set) · **Notifications** · **Appearance** (theme, body diagram, accent) · **Data**.
- The old grouping mixed axes: "Units & timer" put a display preference next to two workout
  behaviours, language sat under Appearance, and *Load starter plan* was buried between the
  backup actions and the destructive reset. Data now reads in the order you would use it — fill
  the plan, bring history over from another app, restore a backup, export one, wipe everything.
- Nothing was removed and no setting changed its meaning.

### Effort per set: RIR or RPE (#21)

- 🎯 **A third column on a working set, off by default.** Settings → *Effort per set* switches
  it between **Off**, **RIR** and **RPE**. It only appears on weighted rep sets: a plank or a
  treadmill row has nowhere to put it.
- **Two names for the same judgement.** RIR counts the reps you left in the tank; RPE reads the
  same effort off a 10-point scale, so RPE ≈ 10 − RIR. The setting has an (i) that lays the two
  scales side by side in a conversion table rather than explaining them in a paragraph.
- **Each set keeps the scale it was logged with.** Switching the setting changes what new sets
  ask for and nothing else — history is never silently rewritten, and a set logged as RIR 2
  still reads back as RIR 2 years later.
- **An unrated set stays unrated.** Blank and 0 are different things: RIR 0 says the set went to
  failure. So `−` on an untouched cell leaves it empty, `+` starts at the bottom of the scale
  and walks up in even steps, and stepping back off the bottom clears the cell again — a mistap
  is always undoable.
- **Nothing else reads the value.** Progression rules and estimated 1RM are unaffected; the
  rating is yours to look at, not an input to the maths.
- Upgrading keeps the column you had: a profile still carrying the old `showRir` flag — from
  this device, a sync, or a backup restored later — comes across as RIR.

### Import brings your ratings with it

- 📥 **The RPE Hevy and Strong export is no longer dropped.** An `RPE` column is read into the
  set, as is an `RIR` column if a file has one, and the import summary says how many sets
  arrived with a rating — plus where to switch the column on if it's off.
- A blank cell stays unrated rather than becoming 0. A written-out `0` counts as a rating on the
  RIR scale (a set to failure) but not on RPE, which starts at 1 — apps write 0 there to mean
  "nothing here", and reading it as an effort would stamp one on every unrated set in the file.
- Ratings above the scale are capped instead of thrown away, and junk in the column is ignored
  without losing the set.
- Backups already carried both fields and the setting, since a backup is the whole state — there
  are now tests pinning that, so it can't quietly stop being true.

## v1.2.2 — 2026-07-25

Training that moves on its own: an exercise can now be logged by time instead of reps, the
next weight follows a progression rule you choose rather than a single hard-coded hint, and
every lift carries an estimated 1RM. Plus a standalone mobile app, a shareable plan, and an
importer for your history from other apps.

### Timed sets and a timer for the set itself (#16)

- ⏱️ **Reps or time, per exercise.** Planks, hangs, wall sits, dead hangs and loaded
  carries no longer have to be filed under cardio to be timed. Each exercise in a routine
  picks its own mode, and a timed set can still carry weight for a weighted plank or a
  farmer's walk.
- ▶️ **A work timer, separate from the rest timer.** Start a timed set and it counts the
  hold down, beeping and buzzing at zero exactly as the rest timer does, then checks the
  set off itself. The two timers can never run at once — they mean opposite things.
- Finishing a hold early logs **the time you actually held**, not the target. A 38-second
  hold against a 45-second target is recorded as 38 seconds.
- The mode travels everywhere it should: routine editor, workout, history, exercise
  statistics (timed exercises chart their longest hold), the printable plan and the shared
  plan file.
- Plans made before this release are read exactly as they always were — nothing to migrate.

### Progression rules you can read (#17)

- 📈 **Pick a rule per routine, override it per exercise.** Linear progression, **Greyskull
  LP** (two straight sets plus an AMRAP final set, with double jumps and a 10 % reset),
  double progression through a rep range, or adding time for timed work. Or none at all.
- 🧾 **Every target explains itself.** "Every rep last time — 2.5 kg more." "Missed reps
  3 sessions running — reset to 55 kg and work back up." The rule is visible before you
  train, not after.
- The session opens with the right weights already in the rows, instead of suggesting them
  once you are standing at the bar.
- 🚫 **A bad session can't look like a good one.** Short reps count as a miss even when you
  checked the set off; a set you never checked counts as a miss because you did not do it.
  Nothing advances the load on a session that fell apart.
- Stalls and deloads are worked out from your log every time they are needed. Nothing is
  written back into a finished workout and no counters are stored, so fixing a mistyped set
  immediately produces the right next target.
- Lower-body lifts step up in larger jumps than upper-body ones by default, and any
  exercise can set its own step.
- Bodyweight exercises progress in **reps**, because there is no load to add to a push-up
  and no load to take off it either.

### Estimated 1RM (#18)

- 💪 **An estimated one-rep max for every lift**, in the exercise progress card (with its
  own curve you can switch to) and in the exercise detail sheet.
- It always names the set it came from — "from 90 kg × 5 on 15 Jul" — because an estimate
  off a heavy triple and one off a set of ten are very different claims.
- 🧮 **A calculator** for a set you have not done yet, so the number is reachable before
  there is any history.
- Epley by default, and it **refuses to guess above 12 reps**, where the common formulas
  disagree by double digits.
- A new best estimate is reported at the end of a workout separately from a weight PR —
  same weight for more reps is real progress, but it is not a heavier lift.

### Share a plan

- 📤 **Send someone your plan.** Plan → *Share your plan* writes a small file with your
  routines, the week schedule and any custom exercises they use — and nothing else. No
  workouts, no weigh-ins, no settings.
- Importing **merges**: shared routines arrive as new ones with fresh ids, custom exercises
  are matched by name so they are not duplicated, and your own plan is never overwritten.
  Taking the week schedule with it is optional.
- 🖨️ **A printable plan** (Save as PDF) laid out so a single exercise never breaks across
  a page.

### Fixes

- A shared plan file naming an exercise this build doesn't have can no longer take the app
  down. Unknown ids are dropped on import, anything that slips through renders as a
  placeholder you can delete, and an error boundary around the screens means a bad state is
  recoverable by switching tabs instead of reloading.
- Importing from another app converts weights **per row**, not per file. FitNotes writes the
  unit on each set, so a mixed export used to land 185 lb as 185 kg.
- Numbers follow the UI language instead of a hardcoded locale, which was putting Swiss
  apostrophes ("7'535 kg") in front of everyone. Volume stays in your own unit rather than
  switching to tonnes, which was wrong for pound profiles.
- Taking over a week schedule from a shared plan now really replaces Monday–Sunday instead
  of only the days the shared file happened to fill.
- The body-weight slider's ceiling follows your unit (300 kg / 660 lb).
- "Best: 85 Kg" is capitalised correctly again.

### One codebase, two flavors

openGym is also a standalone mobile app — and it ships as a direct APK download, not
through app stores.

- 📱 **Standalone mobile app.** The same frontend now also builds as a native iPhone /
  Android app (Capacitor) — the install-and-done flavor of openGym: no account, no server,
  no sync. Everything stays on the phone.
  - State is mirrored into a file in the app's private storage on every change, so your
    log survives even when the OS evicts WebView storage (iOS does).
  - The workout-day reminder becomes a **native notification** scheduled on the weekdays
    your plan actually has a routine — no push server involved.
  - Backups go out through the OS **share sheet** (Files, AirDrop, mail…).
  - Exercise images/animations load from the same CDN as the live demo.
  - `npm run build:mobile`, then open `android/` in Android Studio or `ios/` in Xcode —
    see **docs/MOBILE.md**. `NOTICE.md` now carries an AGPL §7 app-store exception.
- 🤖 **Android APK, no Play Store.** The official build is a signed, sideloadable APK
  (~4.5 MB) from [opengym.duarte-santos.ch](https://opengym.duarte-santos.ch) — deliberately
  store-free. docs/MOBILE.md covers building and signing your own.
- 🍎 **iOS reality check.** Apple permits no installs outside the App Store, so there is no
  iOS download; the docs explain the free options (self-hosted PWA on the home screen, or
  running the native app onto your own iPhone from Xcode).

- 📥 **Import your history from another app.** Settings → Data → *Import from another app*
  reads an export from **FitNotes** (both the Android and the FitNotes 2 iOS format),
  **Strong** and **Hevy**, and pulls body-weight history out of an **Apple Health** export.
  Anything else with a date, an exercise name and weight/reps columns is read too.
  - Every row becomes a set, grouped into workouts by date, so your history arrives with
    its real dates rather than as one lump. Hevy and Strong also carry session length, so
    the activity heatmap fills in properly.
  - Exercise names are matched against the 1,324-exercise library — parenthetical
    qualifiers like "(Barbell)" and shorthand like BB/DB are normalised, and a curated
    table covers the plain names people actually log ("Bench Press", "Squat", "RDL").
    Where a name is genuinely ambiguous it is *not* guessed at: it becomes one of your own
    exercises instead, because filing years of training under the wrong lift is worse than
    an unmatched name you can see and fix.
  - A summary shows what will happen — workouts, sets, how many exercises matched, which
    ones didn't, and whether weights need converting — before anything is written.
  - Importing is idempotent: days you already have data for are left alone, so running it
    twice, or importing from two apps, never duplicates a workout.

## v1.2.1 — 2026-07-23

A muscle map across the app, and a live demo you can try without installing anything.

- 💪 **Muscle map.** Three places now show which muscles your training actually reaches, drawn on a
  front-and-back body diagram shaded like the activity heatmap — more accent means more work.
  - **Stats → Muscle balance** aggregates a week, 30 days, 90 days or everything, lists your
    hardest-worked muscles with their set counts, and names the ones that got *nothing* in that
    period. That last list is the point of the card: the gaps are what you'd otherwise never notice.
    Tap any muscle to read its name and volume.
  - **Routine editor** previews what a session hits as you build it, so a hole in the plan shows up
    before you train around it for a month.
  - **The finish screen** shows what you just trained.
  - Load is counted in *effective sets* — a set counts fully for the exercise's target muscle and
    partially for its supporting ones — not in kilograms, because 100 kg of leg press and 12 kg of
    lateral raise say nothing about which muscle worked harder. Shading is relative within the
    period you're looking at, so the map always reads as a balance rather than an absolute.
  - Settings → Appearance → **Body diagram** switches between a male and female figure.
  - The exercise dataset spells muscles inconsistently ("delts", "deltoids" and "shoulders" are one
    muscle); all 50 spellings it uses are normalised onto the 18 the diagram can draw. Custom
    exercises, which only carry a body part, fall back to it. The geometry is ~90 kB and loads on
    demand, so the initial bundle is unchanged.
- 🐛 **Fixed: finishing a workout from its last exercise could blank the whole app.** The
  per-exercise weight sheet read the running workout without checking it was still there, and
  finishing clears it while that sheet is still on screen.
- ▶️ **Live demo** at [duartesantos8.github.io/openGym](https://duartesantos8.github.io/openGym/) —
  a browser-only build (`VITE_DEMO=1`) published to GitHub Pages on every push to `main`. It boots
  into guest mode with a seeded example profile (12 weeks of Push/Pull/Legs, weigh-ins, PRs) so
  every screen has something to show, and it never talks to a server. Passkeys, sync and the admin
  dashboard stay exclusive to self-hosted instances, which is where the backend lives.
- 🖼️ Builds can point the exercise media elsewhere via `VITE_IMG_BASE` / `VITE_GIF_BASE` — the demo
  serves the ~140 MB dataset from a CDN instead of shipping it. The default (`img/` and `gif/` next
  to the app) is unchanged.

## v1.2.0 — 2026-07-23

A complete visual redesign. Same app, same data — every screen redrawn.

### A designed interface, not an assembled one

- 🎨 **Rebuilt design system.** One type scale carrying hierarchy through size instead of making
  everything bold, a neutral surface ramp instead of saturated blue-greys, hairline separators
  instead of outlined boxes, and motion that acknowledges a press rather than animating for
  decoration. Light and dark are both first-class, and the eight accent colours now pick their
  label colour by measured contrast — the default green in light mode was failing WCAG AA on
  every primary button before.
- ✏️ **A hand-drawn icon set** (77 icons, single stroke weight, drawn on one 24×24 grid) replaces
  every emoji in the interface. Emoji render differently on each platform, sit on their own
  baseline and can't take a theme colour, which is what made the old UI feel stitched together.
  Icons inherit the surrounding text colour and optical size.
- 🏋️ **Routine icons.** Picking an icon for a routine now offers a grouped set — strength,
  equipment, cardio, recovery — instead of an emoji keyboard. Routines you already made keep
  their look: the old emoji are mapped forward automatically, so nothing to migrate and nothing
  to redo.
- ▶️ **New tab bar** with a raised Start button that turns into a pulsing orange Resume while a
  workout is running.
- 🏠 **Home reads as a plan for today** — week strip, today's session as one tappable row, body
  weight, and your streak.

### Charts

- 📈 **Axis labels, gridlines and the target-weight line are visible again** in dark mode. They
  were painted with colour variables that no longer existed, which silently fell back to black
  on black — and to no stroke at all for the lines.
- 💬 **The hover readout stays on screen.** It used to be positioned with a fixed offset that
  assumed one label width, so the first and last point pushed it under the chart's clip; it's now
  placed from its measured size and kept inside the frame, dropping below the point when the
  point sits high enough that the label would cover the value it reports.
- 🖱️ **It also goes away again** — moving off the chart now clears the readout, crosshair and
  marker, which previously stayed until you hovered somewhere else.

## v1.1.3 — 2026-07-22

Admin dashboard for self-hosters (opt-in — off by default), equipment filtering, and
workout-screen fixes.

### Admin dashboard

- 🛠️ **Admin dashboard** (Settings → Admin dashboard) for whoever runs the instance: a users
  overview with workout counts and last-active times, plus a per-user drill-down into their full
  workout history and body-weight log.
- 🟢 **Live "training now"** — see who's mid-workout in real time, with their current exercise and
  set progress, updated by a lightweight heartbeat while a workout is on screen.
- 🚫 **Disable / enable accounts** — a disabled account is signed out and locked out everywhere
  until you re-enable it.
- 🔑 **Invite-only signup** (optional) — require an invite code to create a profile; generate and
  revoke codes from the dashboard. Existing accounts are unaffected.
- ⚙️ Configured via environment: `ADMIN_UIDS` (comma-separated user ids who are admins) and
  `INVITE_ONLY=1`; both default off, so a fresh instance stays open with no admin. See
  `.env.example`. Admin access is gated by your passkey and enforced server-side.

### Exercises & workout

- 🏋️ **Filter exercises by equipment** (#6). A second filter row under the body parts lets you
  narrow the list to what you actually have — body weight, dumbbell, barbell, cable, band, and so
  on — in both the Exercises library and the exercise picker. The options adapt to what you've
  already selected and are ordered by how many exercises use them, so every combination on screen
  has results behind it and the row stays short. Building a bodyweight-only plan is now two taps
  per body part.
- 🔎 **Minimize the exercise animation during a workout** (#12). A ⤡ Minimize / ⤢ Expand button
  on the animation shrinks it to a thin strip so the set rows sit right under your thumb — no more
  scrolling past a big GIF to tick off a set. Your choice is remembered and applied to every
  exercise and future workout until you change it, so you set it once. Tapping the animation still
  pauses/plays it as before.
- ⏱️ **Fixed: the rest timer froze at 0:01** (#14) instead of counting down to the end. It also
  meant the timer could only be cleared with Skip, and a redundant "rest over" push notification
  could still fire.

## v1.1.2 — 2026-07-22

Custom exercises, full localization, and input fixes.

### Custom exercises (#11)

- ✨ **Create your own exercise** from the exercise picker or the Exercises tab: a name and a
  body part is all it takes. Your search text is pre-filled as the name, so "no match" flows
  straight into "create it".
- 📝 **Optional description** — setup, cues, anything you want to remember. It shows on the
  exercise's detail and config sheets (where a built-in exercise would show its animation),
  and it's searchable, so you can find your own exercises by their cues too.
- 🏋️ Custom exercises behave like built-in ones everywhere — routines, supersets, workout
  logging, weight suggestions, PRs, stats and history. The animation stays blank by design.
- 🏃 Pick the *cardio* body part and it logs time + speed instead of weight × reps, like the
  built-in cardio exercises.
- ✏️ Edit (rename, change body part or description) or delete your custom exercises — from
  their detail sheet in the Exercises tab, or straight from the exercise inside a routine via
  "Edit or delete this exercise". Deleting removes them from your routines; already-logged
  workouts keep their sets and still show the exercise name. (The routine sheet's old "Remove
  exercise" button is now labelled "Remove from routine", so the two are no longer confusable.)

### Localization (#7)

- 🌍 **12 UI languages**: English, Deutsch, Español, Français, Italiano, Português, Polski,
  Türkçe, Русский, 中文, 한국어, हिन्दी. Pick yours under Settings → Appearance → Language;
  the choice syncs with your profile like the theme does.
- 📖 **Localized exercise instructions** for 10 of those languages (all except German and
  Portuguese, which the upstream dataset doesn't cover yet — those fall back to English),
  covering all 1,324 exercises. Body-part filters, equipment and muscle tags are translated
  too; exercise *names* stay English (upstream limitation). Custom exercises are translated too.
- 📅 Dates, weekday and month labels follow the selected language.
- ⚡ Zero cost when unused: the app still ships English-only by default. Each UI language is a
  ~7 kB chunk and each instruction pack ~80–120 kB (gzipped), downloaded only when you switch —
  the initial bundle size is unchanged.
- 🛠️ New `scripts/build-instructions.mjs` regenerates the instruction packs from the upstream
  dataset; translations live in `frontend/src/locales/` (PRs welcome — it's one flat
  English-string → translation map per language).
- Known gaps: push notification texts (sent by the server) and plural forms in some languages
  are approximated; happy to take corrections from native speakers.

### Fixes

- ⌨️ Weight and other numeric fields now accept a comma as decimal separator ("33,5") — iOS
  decimal keyboards in many locales only offer a comma, which previously reset the field to 0.
  Partial input like "33," no longer snaps to 0 while typing. (#13)
- 📱 Fixed the exercise-config sheet (Sets / Reps / Weight, and the cardio variant) overflowing the
  screen edge on narrow phones — the Weight stepper was clipped and could make the whole page pan
  sideways in iOS Safari. Steppers now shrink to fit the viewport. (#10)
- 🛡️ Added a global horizontal-overflow guard so a single too-wide element can no longer knock the
  page layout off-scale.

## v1.1.1 — 2026-07-21

Reliability fixes for the push notifications shipped in v1.1.0, found through live testing:

- 🌍 Workout day reminder now fires by each user's own browser-detected timezone instead of a
  single server-wide one — works correctly regardless of where the server runs, and follows you
  automatically if you travel.
- 💾 Settings changes (like the reminder time) are flushed to the server immediately when the tab
  backgrounds or closes, instead of relying solely on a 1.5s debounce that could get cut short.
- ⏱️ Reminder check tightened from a 60s to a 10s interval, and pushes are now marked
  `urgency: 'high'` — cuts avoidable delay on top of it, though delivery time is ultimately up to
  Apple/Google's push relay.
- 🪵 Push send failures are now logged instead of silently swallowed.

## v1.1.0 — 2026-07-21

- 🐳 Prebuilt Docker images published to `ghcr.io/duartesantos8/opengym-{api,web}` (amd64 + arm64)
  via GitHub Actions, so self-hosting no longer requires building from source. `docker compose pull`
  grabs them; `docker compose up -d --build` still builds locally if you'd rather.
- 🔔 Push notifications: rest-timer-over alert (fires even if the app is closed) and an optional
  daily reminder on days you have a workout planned but haven't logged one yet. Opt in per-profile
  in Settings — requires a signed-in passkey profile. Backend gains one dependency (`web-push`);
  VAPID keys are generated on first run.
- 🐛 Fixed the rest timer stalling when the tab/app is backgrounded — it's now anchored to a real
  timestamp instead of a plain per-second counter, so it stays accurate after you come back.

## v1.0.0 — 2026-07-20

First public release. A complete, self-hostable gym & body-weight tracker.

**Highlights**
- ⚖️ Body-weight tracking with an interactive chart + goal line
- 🏋️ Weekly routine planner over 1,324 exercises with animated demos
- ▶️ Guided workouts: body-weight check-in, pre-filled weights, rest timer, PR detection, per-exercise weight tracking
- 🔗 Supersets and 🏃 cardio (time + speed) logging
- 🗓️ Per-day rescheduling without touching your weekly plan
- 🟩 GitHub-style activity heatmap (by time trained)
- 🔑 Passkey (WebAuthn) login with per-profile data that syncs across devices
- 🎨 Light/dark themes + 8 accent colors, synced to your profile
- 📦 JSON export/import, guest mode, PWA install, no telemetry

**Stack**
- React 19 + Vite (React Router, Zustand)
- Node backend, no framework, single dependency (`@simplewebauthn/server`), JSON-file storage
- nginx + multi-stage Docker so `docker compose up` builds and serves everything

**Notes**
- Exercise media (~140 MB) is fetched from [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) on first run.
- Licensed under GNU AGPL v3.0.
