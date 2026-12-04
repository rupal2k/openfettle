# OpenFettle iOS: QA and UI/UX audit (1.12.0, build 29)

Date: 2026-12-04. Build: `main` 44b204c, Debug simulator build. Devices: simulator "OF iPhone 11" (414 x 896 pt,
Face ID, home indicator) and "OF iPhone SE" (3rd generation, 375 x 667 pt, home button), both iOS 27.2.
Not tested on the real iPhone 11: it still has 1.11.0 (28), and taps on the user's phone are not done by Claude.

## How it was tested

- **Unit tests** (Windows, vitest): 56 files, 790 tests, all pass. Includes `mobile.ios.test.js`.
- **iOS simulator suite** (`frontend/e2e/ios`), extended for 1.12 in this audit:
  - phase F: fresh install with no data (first-run setup);
  - phase 1: the earlier 67 checks, plus Self-checks hub, ONS4, Big Five, thought record, and a UI sweep of
    every tab, Settings, Labs and the main sheets in dark and light;
  - phase 2: relaunch (persistence);
  - phase 3: the largest accessibility text size (`simctl ui content_size accessibility-extra-extra-extra-large`).
- **UI probe** on every screen: tap targets under Apple's 44 x 44 pt, anything past the screen edge, clipped
  text, sideways scrolling, body font size. Plus a manual review of 77 (iPhone 11) and 84 (iPhone SE) screenshots.

## Results

| Run | iPhone 11 | iPhone SE |
|---|---|---|
| First run | 2 fail / 92 pass | 2 fail / 92 pass |
| After fixing the two test faults | **94 pass / 0 fail** | **94 pass / 0 fail** |

The two first-run failures were faults in the test, not the app:
1. "Home has the Self-checks card" ran while Library was open. The next check opened the card from Home and passed.
2. On a fresh install the app reads `openfit-state.json` and the pre-rename `opengym-state.json` before either
   exists. Capacitor logs that as `[error]`; the app handles it and starts empty. Now expected in phase F only.

What passed on both devices: first-run setup (asks region and birth year, refuses a year under 18, saves only the
birth year, never a sex or targets, never shows again for a user with data); Self-checks hub; ONS4 (four 0-10
scales, result with bands, saved); Big Five (20 items, five traits "of 20"); thought record (empty Save focuses
step 2; save with feeling 7 → 4 and a trap; listed in the hub; opens with Delete; survives a relaunch); all the
earlier checks (workout, rest timer, wake lock, weigh-in, Wind down, barcode, Labs, Library, backup exclusion,
tmp cleanup, native plugins). No screen scrolls sideways, no text is clipped, nothing sits past the screen edge
(apart from the deliberate scrolling chip row in Wind down). Safe areas are right on both phones: the tab bar sits
above the home indicator on the iPhone 11 and against the bottom edge on the SE. Light and dark both read well.

## Findings

| ID | Severity | Area | Where | Finding | Evidence | Fix |
|---|---|---|---|---|---|---|
| H1 | High | UX, a11y | `components/Modals.jsx:69` | Every sheet focuses the first `input` or `button` when it opens. `textarea` is not in the selector, so the **thought record** focuses step 3's feeling field: the keyboard opens and the sheet scrolls past steps 1 and 2, which the user never sees. The same rule puts focus on the "0" answer in ONS4 (it looks pre-selected), on **Delete** in a saved thought record, on "−" in Log body weight, on "Log today's day end" in Wind down and on the first row of the Self-checks hub. Same code on Android. | Screenshots: thought record opens on step 3 with the keyboard up (both phones; the probe saw the viewport at 481 pt). Rings on "0", Delete, "−". The rings on buttons may partly come from the test's synthetic clicks (WebKit's `:focus-visible` rule); the text field focus and scroll do not. | Focus the sheet's heading (`tabindex="-1"`) on open, as the close path already does for the page heading. Sheets that want a field focused already say so with `autoFocus` (food search, barcode without a detector, mix name). |
| M1 | Medium | a11y | `index.css` (709 `px` values, no `rem`) | The app ignores iOS **Larger Text**. At the largest accessibility size the body font is still 16 px, and every screen looks the same as at the default size. | Phase 3 probe: `fontPx` 16 px on Home and Settings at `accessibility-extra-extra-extra-large`; screenshots identical to the default. | Smallest change: in the iOS shell, set `webView.pageZoom` from `UIApplication.preferredContentSizeCategory` (for example 1.0 up to 1.35) and update it on `UIContentSizeCategory.didChangeNotification`. Check the iPhone SE at the top step. Moving the CSS to `rem` with `font: -apple-system-body` is the thorough route, but it is much bigger. |
| M2 | Medium | UX, a11y | Workout, Home, Nutrition, Settings, weigh-in | Several tap targets on frequent actions are under 44 x 44 pt: **Set done** 30 x 30 (tapped every set, often with sweaty hands); previous/next week and day 30 x 30; weigh-in Delete 32 x 30; "What are RIR and RPE?" 24 x 38; Settings segmented controls 28 tall; workout weight/reps fields 26 tall; Minimize 92 x 26. Chips (35) and header icon buttons (40 x 40) are close. | UI probe, both phones (lists in `audit.json` of each report). | Grow the hit area, not the drawing: padding, or a transparent `::after` of at least 44 x 44 around the control. Start with Set done and the arrows. |
| L1 | Low | UX | `#startfab` (TabBar) | The floating Start button covers content while a page is at the top: on the SE it covers "Su 6" in the week strip; on Settings it covers part of the "End-of-day check-in" subtitle and the units footnote; it sits on row chevrons in Library and My Stats. It tucks away once the page scrolls. | Screenshots: SE Home and Settings; iPhone 11 Settings, Library, My Stats. | Give pages enough bottom padding for the button, or leave it off Settings (no workout starts there). |
| L2 | Low | UX | Wind down, "Try a mix" | The mix row is cut at the right edge ("Deep focus") with no fade or other hint that it scrolls. | Screenshots, both phones; probe: "Deep focus" past the edge. | Edge fade, or wrap the chips as the sound chips above do. |
| L3 | Low | QA gap | `ios/App/App/Info.plist` | The app allows landscape left and right on iPhone, but it is laid out for portrait and landscape was not tested (the simulator can't be rotated from the command line). | Info.plist `UISupportedInterfaceOrientations`. | Allow portrait only, or test landscape safe areas (notch side) on the iPhone 11. |
| L4 | Low | UX copy | My Stats, "Weight 30d" | With no change it says "0 kg", which reads as a weight of zero. | Screenshot: two weigh-ins of 70 kg → "0 kg". | "±0 kg" or "No change". |
| I1 | Info | Privacy | iOS platform | On iOS, screenshots of My Stats self-check scores and the hub are not blocked (Android uses `FLAG_SECURE`); the app-switcher cover (A2) is the iOS protection. | Screenshots of scores taken in the simulator. | None in code; worth one line in the privacy notes for iPhone. |

## Screenshots and data

Reports on the Mac under `frontend/e2e/ios/reports/` (one folder per run, each with `report.md`, `results.json`,
`audit.json`, console logs and screenshots). Contact sheets were kept in a local scratch folder, outside the repo.

## Status

All findings except the remaining Low tap-target items are fixed on `fix/ios-audit-1.12`; regression results in [`docs/audits/2026-12-04-ios-android-regression-audit.md`](../audits/2026-12-04-ios-android-regression-audit.md).
