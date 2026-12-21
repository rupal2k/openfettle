# OpenFettle privacy policy

Applies to the OpenFettle Android app and the OpenFettle web app (version 1.8.0 and later).
OpenFettle is open source (AGPL v3); everything below can be checked in the code.

## The short version

- **Your data stays on your phone.** Workouts, body weight, meals, blood test results,
  end-of-day check-ins, self-check results and settings are stored only on the device. There is no account and no OpenFettle cloud.
- **No analytics, no ads, no tracking.** The app contains no analytics or advertising SDK and
  sends no usage data anywhere.
- **One optional exception: Ask OpenFettle.** If you choose AI answers in Ask OpenFettle, the
  questions you type are sent to Cloudflare's AI to be answered, and are not kept. Keyword-only
  mode sends nothing. See "Ask OpenFettle" below.
- **Photos and lab reports are read on the device.** Food photos and blood test reports (PDF,
  scan or photo) are processed by on-device models and never uploaded.

## What is stored, and where

| Data | Where | Leaves the device? |
|---|---|---|
| Workouts, routines, body weight, meals, custom foods, blood test results, settings | App storage on the phone | No (see "Sync" for self-hosted servers) |
| End-of-day check-ins: how you rated your energy and mood, what weighed on you, your notes and plans | App storage on the phone | No (see "Sync") |
| Self-check results (WHO-5, PHQ-9, GAD-7, AUDIT-C, Indian Diabetes Risk Score): which answer you picked for each question, the date, and for the alcohol and diabetes checks whether you answered as a woman or a man. Your waist and age are turned into an answer band; the numbers you type are not kept | App storage on the phone | No (see "Sync") |
| Which "Things that can help" suggestions you hid, and your answer to "Were these suggestions useful?" if you gave one. The suggestions themselves are worked out on the phone each time from your latest results and workouts, and are not stored | App storage on the phone | No (see "Sync") |
| Blood test reports | Only the values you confirm, plus the sample date and your birth year (never the file name or full date of birth) | No |
| Camera photos (food, lab reports) | Copied into memory to be read, then the photo file is deleted | No |
| Downloaded food-recognition model and exercise pictures | App cache, to work offline | No |
| Camera rep counter: the downloaded pose model, and how often you answered "Did the count match?" and how. The camera video is analysed frame by frame on the phone and never recorded or kept | App cache (model), app storage (answers) | No |

Android cloud backup (Google) is turned off for OpenFettle's data. Moving to a new phone with
Android's device-to-device transfer copies it.

## When the app uses the network

The app connects only to these services, and only for the purpose shown. None of them receive
your health data. (Ask OpenFettle receives only what you type into it.)

| Service | When | What is sent |
|---|---|---|
| Open Food Facts | You search for a food or look up a barcode | The search words or the barcode number |
| jsDelivr (CDN) | Exercise pictures and animations; the food-model runtime; the camera rep counter's pose model and runtime, when you first use it | The file being downloaded |
| Hugging Face | You download the on-device food-recognition model | The file being downloaded |
| Cloudflare Pages (openfettle-library.pages.dev) | You open Library → Videos (at most once an hour) | A request for the video list and its thumbnails; nothing about you |
| Cloudflare Workers AI (openfettle.dpdns.org/guide) | Only if you chose AI answers in Ask OpenFettle, each time you send a message | The text you typed, the app language, a random code, the app version, and whether it came from the app or the website (see "Ask OpenFettle") |
| GitHub | Only if you tap "Check for updates" or turn on "Tell me about new versions" | A request for the latest version number |

Tapping a video in Library → Videos plays it from YouTube in a browser window over the app (close it to come back), under YouTube's own terms and privacy policy. Nothing is sent to YouTube before you tap.

These services see your IP address, like any website you visit; their own privacy policies
apply.

Self-checks also link to other websites and apps (findahelpline.com, the American Diabetes
Association risk test, WHO's hearWHO and WHOeyes pages and the questionnaires' sources), and the
Tele-MANAS row opens your phone's dialer. They open only when you tap them, in your browser or
dialer; OpenFettle sends them none of your answers.

## Ask OpenFettle

Ask OpenFettle is a guide that points you to the right section of the app. It never reads your
workouts, meals, blood tests or any other data. You choose how it works the first time you send a question,
and you can change it at any time with the switch "Ask OpenFettle uses AI" in Settings.

**Keyword-only mode sends nothing.** Your question is matched against the app's sections on the phone.

**AI answers.** When you choose AI answers, each message you send goes to the OpenFettle guide
service, which runs on Cloudflare Workers AI under the OpenFettle operator's Cloudflare account
(model: gpt-oss-20b). Exactly this is sent:

- the latest 12 messages of this chat, your questions and the guide's replies, each cut to 500 characters;
- the app language;
- a random code (32 characters) made on your phone and kept there, used only to count
  your messages per day. It is not linked to you or to any account;
- the app version;
- the mode ("app", or "site" when the question is typed on the OpenFettle website).

**What is not stored.** The service does not store your questions or the answers, and does not store
your IP address. The only thing it keeps is a daily counter: for the app, a number of messages per
random code; for the website, a number of messages per short key (4 characters) made by hashing the
visitor's IP address with a salt that changes every day. The key is too short to be traced back to an
IP address, so several visitors can share one. Earlier days' counters are deleted when the first message of the next day (UTC) arrives. The database provider's backups
(Cloudflare D1 Time Travel) can keep copies of these counters, including the short keys, for up to
30 days, so a deleted counter is not erased from backups at once. Cloudflare, like any service you
connect to, sees your IP address while the request is made, and its own terms and privacy policy
apply to Workers AI.

**Crisis words never leave the phone.** If your message contains wording about harming yourself, the
app answers on the phone with helpline links and does not send that message, or the reply to it,
to the service.

There is a limit of 30 messages a day per person; when it is reached, or the service is unavailable,
Ask OpenFettle answers with keyword matching on the phone instead. A build of the app made by an
organisation for its own people can point at that organisation's own guide service, or have the
guide switched off.

## Sharing

- **Backups and plan files** are created only when you tap Export or Share plan, and go only
  where you send them. A backup contains your blood test results, check-ins and self-check results, so keep it private.
- **Error reports** are created only when you tap "Share error report" after a crash. They
  contain the error message and app version, none of your data, and go only where you send them.

## Sync (self-hosted servers only)

The Android app has no sign-in. If you run your own OpenFettle server and sign in to it from the
web app, your data is copied to **your** server so your devices stay in step. It is never sent
to the OpenFettle project or anyone else.

## Permissions (Android)

- **Camera**: only when you take a food or lab-report photo, scan a barcode, or count reps with the camera (the video stays on the phone and is not recorded).
- **Notifications**: only if you turn on the workout-day reminder or the end-of-day check-in reminder, or play Wind down sounds (the playback notification with Pause).
- **Alarms & reminders**: lets the reminder arrive on time; without it, Android may deliver it
  up to an hour late.

## Deleting your data

Delete check-ins one at a time or all at once under Settings → End-of-day check-in, and self-check
results under Settings → Self-checks. A delete is also honoured by sync, so a deleted result doesn't
come back from your other devices. Check-in and self-check screens are kept out of screenshots and the recent-apps preview, like blood tests; your phone’s screen lock is what protects them on a lost phone. Settings → Reset everything deletes all OpenFettle data on the phone, including cached backup files
and photos. Uninstalling the app also removes it. Delete the food model separately under
Settings → On-device food recognition, and the rep counter's pose model with "Delete the download" on its screen.

## Children

OpenFettle is not designed for children. Calorie targets are calculated only for adults (18+).

## Contact

Questions or concerns: open an issue at https://github.com/rupal2k/openfettle/issues.
