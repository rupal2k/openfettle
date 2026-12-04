# OpenFettle 1.12.0 + iOS audit fixes: full regression on iOS and Android

Date: 2026-12-04. Branch `fix/ios-audit-1.12` (3e81cb6) on top of `main` 44b204c (1.12.0, versionCode 29).
Fixes for the findings in [`docs/ios/2026-12-04-ios-qa-uiux-audit.md`](../ios/2026-12-04-ios-qa-uiux-audit.md).

## Verdict

**Both platforms pass.** No failures on any device after the fixes. One fix (iOS Larger Text) failed its first
regression, was redone, and passed on the second run. One Android check stays manual, as before.

| Suite | Device | Build | Result |
|---|---|---|---|
| Unit tests (vitest) | Windows | branch | **790 / 790 pass** (56 files) |
| iOS simulator suite | iPhone 11 simulator, iOS 27.2 (414 x 896 pt) | Debug, branch 3e81cb6 | **103 / 103 pass** |
| iOS simulator suite | iPhone SE 3rd gen simulator, iOS 27.2 (375 x 667 pt) | Debug, branch 3e81cb6 | **103 / 103 pass** |
| Android device suite | Samsung Galaxy S21 FE (SM-G990B2), debug app `com.rupal2k.openfit.dbg` | debug APK, branch 4eab566 (web code identical to 3e81cb6; that commit changed iOS native code only) | **202 pass, 0 fail, 1 manual** |

## What each suite covered

**iOS** (four launches per device): fresh install and first-run setup; capabilities and the app's own native
plugins (Vibrate, PrivacyScreen, WindDown); barcode decoding; the five tabs; seeded workouts, plan and stats; a
workout with the rest timer, wake lock and beep; weigh-in saved to the file; Settings; Wind down; barcode scanner
and Open Food Facts; Blood tests; Library videos; Self-checks hub, ONS4, Big Five and thought record (1.12);
a UI sweep of every screen in dark and light; persistence after a relaunch; backup exclusion and tmp cleanup;
the largest accessibility text size. Plus one check for each audit fix (below).

**Android** (S21 FE, 18 sections): storage and cold start, navigation and back, home and first run, plan,
workout, intervals, library, stats, meals, food-model download (93 MB), blood tests, settings, backup/import/reset,
privacy, self-checks, Wind down, tips, video library.

Not run on Android, on purpose: `01b-offline` (switches the whole phone to airplane mode), `08c-camera` and
`16-repcam` (tap the system camera dialog and take real photos on the user's phone). Manual: a video playing in
the in-app browser window. Teardown restored the debug app's data and deleted the test files; phone settings
were unchanged.

## The fixes and how they were checked

| Finding | Fix | Check | iOS 11 | iOS SE | Android |
|---|---|---|---|---|---|
| H1 sheets focused their first input or button: the thought record opened on step 3 with the keyboard up; focus sat on an answer or on Delete | `Modals.jsx`: focus the sheet's heading on open (unless a field has `autoFocus`); no focus ring on script-focused headings | ONS4 opens with focus on its heading; thought record opens at step 1, no keyboard (viewport 896 pt); Delete not focused | ✅ | ✅ | ✅ no regression (sheets, back, self-checks, tips) |
| M1 iOS Larger Text ignored | iOS shell sets the viewport to screen width ÷ zoom and scales it up (up to 1.3x). First try (`WKWebView.pageZoom`) cut pages off on the right and failed the regression; replaced | at the largest text size the layout is 318 of 414 pt (288 of 375 on the SE) and nothing scrolls sideways; screenshots checked | ✅ | ✅ | n/a (Android already follows font size: section 02 at 1.3) |
| M2 small tap targets | invisible 44 pt hit areas on inline segmented controls, the RIR/RPE help button and Minimize | probe now counts `::before` hit areas: small targets on Settings 34 → 21, workout 32 → 20, Home 11 → 3 | ✅ | ✅ | ✅ |
| L1 floating Start covered content | hidden on Settings and while Home is near the top (Home's card has Start) | no button on Settings; tucked at the top of Home | ✅ | ✅ | ✅ (plan Start sections pass) |
| L2 Wind down mixes cut off | the mix chips wrap | every chip inside the screen | ✅ | ✅ | ✅ |
| L3 landscape untested | iPhone is portrait only (Info.plist) | config | ✅ | ✅ | n/a |
| L4 "0 kg" for no weight change | shows "±0 kg" | My Stats text | ✅ | ✅ | ✅ |
| I1 iOS can't block screenshots | README iPhone section says so, plus Larger Text and portrait | doc | | | |

The earlier probe over-counted Set done, the week/day arrows and the header icon buttons: they already had 44 pt
invisible hit areas (`.iconbtn::before`, `.chk::before`). The probe now measures those.

## Still open (Low, not fixed)

- Chips are 35 pt tall, the 0-10 scale chips 31 pt wide (eleven must fit across a 375 pt screen), theme
  swatches 32 x 32, workout weight/reps fields 26 pt tall (the − and + beside them are 44 pt). Switches are
  51 x 31, the iOS system switch size.
- At the largest text size on the iPhone SE, "Hi there" and the routine name shorten with "…" and "My Meals"
  wraps to two lines in the tab bar. Everything stays usable.
- A text-size change while the app is open applies at once; a WebView reload after that uses the size from launch
  (reloads only follow a WebView crash).
- Not tested on a real iPhone: the iPhone 11 still has 1.11.0 (28). The live camera, the rep counter and
  the camera sections on Android remain manual.

## Reports

- iOS: on the Mac, `frontend/e2e/ios/reports/2026-12-04T10-04-00` (iPhone 11) and `2026-12-04T10-11-07` (SE).
- Android: `frontend/e2e/device/reports/2026-12-04-15-16/report.md`.
