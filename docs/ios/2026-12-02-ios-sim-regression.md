# OpenFettle iOS simulator regression — 2026-12-01T23-02-46

![Screenshots](2026-12-02-ios-sim-regression.png)

Simulator: iPhone 11, iOS 27.2 (`3E1A97E2-0A45-4852-9672-4ECC9511510C`). Build: test copy of the Debug simulator build with `oftest.js` injected. Fixture: `trained` (3 workouts, today = Beginner A).

**67 pass / 0 fail** (67 checks)

## capabilities

| | Check | Detail |
|---|---|---|
| ✅ | runs as the native iOS app | ios |
| ✅ | plugin Filesystem is available |  |
| ✅ | plugin LocalNotifications is available |  |
| ✅ | plugin Share is available |  |
| ✅ | plugin StatusBar is available |  |
| ✅ | plugin Browser is available |  |
| ✅ | plugin PrivacyScreen is available |  |
| ✅ | plugin WindDown is available |  |
| ✅ | plugin Vibrate is available |  |
| ✅ | secure context (camera, crypto, caches need it) |  |
| ✅ | WebAssembly (OCR, food model, barcode decoder) |  |
| ✅ | crypto.subtle |  |
| ✅ | Cache API (food model download) |  |
| ✅ | IndexedDB |  |
| ✅ | storage estimate | 10 GB quota |
| ✅ | getUserMedia exists (barcode scanner, rep counter) |  |
| ✅ | Screen Wake Lock API (Keep screen on) |  |
| ✅ | a screen wake lock is actually granted | granted |
| ✅ | Web Audio (beeps, Wind down) |  |

## barcode-decoder

| | Check | Detail |
|---|---|---|
| ✅ | BarcodeDetector exists (polyfill on iOS) |  |
| ✅ | decodes an EAN-13 drawn on a canvas | [{"boundingBox":{"x":40,"y":20,"width":379,"height":159,"top":20,"right":419,"bottom":179,"left":40},"rawValue":"3017620 |

## native-plugins

| | Check | Detail |
|---|---|---|
| ✅ | Vibrate.play resolves | true |
| ✅ | PrivacyScreen.set(on) resolves | true |
| ✅ | PrivacyScreen.set(off) resolves | true |
| ✅ | WindDown.start resolves (audio session) | true |
| ✅ | WindDown.stop resolves | true |
| ✅ | Filesystem write + read in the data folder | probe |
| ✅ | LocalNotifications.checkPermissions answers | prompt |

## navigation

| | Check | Detail |
|---|---|---|
| ✅ | the tab bar has 5 tabs | Home, My Plan, My Stats, My Meals, Library |
| ✅ | tab "Library" opens and renders | library |
| ✅ | tab "My Meals" opens and renders | nutrition |
| ✅ | tab "My Stats" opens and renders | stats |
| ✅ | tab "My Plan" opens and renders | plan |
| ✅ | tab "Home" opens and renders | home |
| ✅ | the tab bar sits above the home indicator (inside the screen) | bottom 896 / 896, height 92 |
| ✅ | content starts below the status bar |  |

## fixture-data

| | Check | Detail |
|---|---|---|
| ✅ | History shows the 3 seeded workouts | 3 |
| ✅ | My Plan lists the seeded routines | My Plan / Your weekly routine / Week schedule / Monday / Beginner A / Tuesday / Rest / Wednesday / Beginner B / Thursday / Rest / Friday / Begin |
| ✅ | My Stats renders heatmap, body weight and muscle balance |  |

## workout

| | Check | Detail |
|---|---|---|
| ✅ | Home starts today’s routine (Beginner A) | workout |
| ✅ | the screen is kept on during the workout | held 1, requests 2, visible |
| ✅ | a valid set ticks | 1 |
| ✅ | the rest timer starts by itself |  |
| ✅ | +15 adds 15 s | 89 → 104 |
| ✅ | Skip ends the rest |  |
| ✅ | a beep was played for the set (Web Audio) | 1 beeps |
| ✅ | Discard leaves the workout | home |

## weigh-in

| | Check | Detail |
|---|---|---|
| ✅ | the weigh-in sheet opens |  |
| ✅ | the weigh-in is written to the state file (2 weigh-ins) | 70, 70 |

## settings

| | Check | Detail |
|---|---|---|
| ✅ | Keep screen awake can be switched (not greyed out) | enabled |
| ✅ | light theme applies | rgb(247, 251, 250) |

## wind-down

| | Check | Detail |
|---|---|---|
| ✅ | the Wind down sheet opens |  |
| ✅ | Play switches to Pause (sound running) |  |

## meals-barcode

| | Check | Detail |
|---|---|---|
| ✅ | the scanner opens (not the "not supported" fallback) | Scan barcode / Zoom 1× / Look up |
| ✅ | it has a camera view |  |
| ✅ | the code can also be typed |  |
| ✅ | a typed EAN is looked up on Open Food Facts | Nutella / Ferrero / Amount / g / g / ml / oz / kg / Breakfast / Lunch / Dinner / Snacks / 539 kcal / P 6.3 g · C 57.5 g · F 30 |

## labs

| | Check | Detail |
|---|---|---|
| ✅ | Blood tests open from My Stats | labs |

## library

| | Check | Detail |
|---|---|---|
| ✅ | Library → Videos lists the curated videos | 26 images |

## persistence

| | Check | Detail |
|---|---|---|
| ✅ | after a relaunch both weigh-ins are still saved | 2 |
| ✅ | after a relaunch History still has 3 workouts (the discarded one is not saved) | 3 workouts |

## host

| | Check | Detail |
|---|---|---|
| ✅ | Documents and Library are excluded from iCloud/Finder backups (A1) | <data>/Documents true; <data>/Library true |
| ✅ | photos left in tmp/ are removed at launch (A5) | removed |
| ✅ | the app itself calls Vibrate.play on a ticked set / rest (B2) | 2 calls (1 from the probe) |
| ✅ | Blood tests turn the privacy cover on (A2) | 4 calls (2 from the probe) |
| ✅ | Wind down Play starts the native audio session (A3) | 3 calls (1 from the probe) |
| ✅ | no unexpected JavaScript errors in the console |  |

## Native calls seen

- LocalNotifications.addListener × 2
- StatusBar.setStyle × 4
- Filesystem.readFile × 7
- LocalNotifications.cancel × 8
- Filesystem.writeFile × 9
- Vibrate.play × 2
- PrivacyScreen.set × 4
- WindDown.start × 3
- WindDown.stop × 2
- Filesystem.deleteFile × 2
- LocalNotifications.checkPermissions × 2

## Unexpected console errors

none

## Screenshots

- 01-navigation-Library.png
- 02-navigation-My_Meals.png
- 03-navigation-My_Stats.png
- 04-navigation-My_Plan.png
- 05-navigation-Home.png
- 06-fixture-data-stats.png
- 07-workout-rest-timer.png
- 08-settings-light.png
- 09-wind-down-playing.png
- 10-meals-barcode-scanner.png
- 11-meals-barcode-lookup.png
- 12-labs-labs.png
- 13-library-videos.png
