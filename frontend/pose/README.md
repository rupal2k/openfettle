# Pose model

`pose_landmarker_full.task` is MediaPipe's Pose Landmarker (Full), used by the camera rep counter
(`src/lib/pose/`). It is not bundled into the app: on first use the app downloads it from
jsDelivr at the commit that added it (`MODEL_COMMIT` in `src/lib/pose/landmarker.js`) and checks
the size and SHA-256 below before using it. The dev server serves this copy (`vite.config.js`).

- Source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task (fetched 2026-11-30)
- Size: 9,398,198 bytes
- SHA-256: `4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad`
- Licence: Apache-2.0 (model card: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf, which lists fitness and repetition counting as an intended use)

Never change or move this file: shipped apps fetch it by commit and path. A new model goes in a new
file with a new commit pin, and is re-tested on both phones.
