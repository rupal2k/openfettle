# iOS simulator regression

The Android device suite (`../device`) drives the WebView over adb/CDP, which iOS doesn't have. This
suite injects `oftest.js` into a **test copy** of the simulator build (never the source or a phone
build), seeds the `trained` fixture from `../device/lib/fixtures.mjs` into the app's data folder, and
reads results from the app console (`simctl launch --console-pty`). 67 checks: plugins and web APIs,
barcode decoding, tabs, fixture data, workout + rest timer + wake lock + beep, weigh-in saved to the
state file, Settings, Wind down playing, barcode scanner + Open Food Facts lookup, Blood tests,
Library videos, persistence after a relaunch, and from outside the app: backup exclusion, tmp/
cleanup, the app's own Vibrate / PrivacyScreen / WindDown calls, no unexpected console errors.

## Run (on the Mac)

```sh
# build for the simulator (iPhone 11, iOS 27.2)
cd frontend && npx vite build --mode mobile && npx cap sync ios
cd ios/App && xcodebuild -workspace App.xcworkspace -scheme App -configuration Debug \
  -destination id=<SIM> -derivedDataPath ~/ios-dd-sim build
# run (~3 min); reports/<time>/report.md + screenshots
cd ../../e2e/ios && SIM=<SIM> APP=~/ios-dd-sim/Build/Products/Debug-iphonesimulator/App.app REPO=<repo root> node run.mjs
```

Uninstalls and reinstalls the app on that simulator each run. The simulator has no camera, so the
live camera preview and the rep counter stay manual checks on the iPhone. A notification-permission
prompt left open by an earlier run can stay on screen: erase the simulator (`simctl erase`) to clear it.
