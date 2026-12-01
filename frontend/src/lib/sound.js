// WebAudio beeps + haptics (ported from the vanilla app). `enabled` gates sound.
let audioCtx = null
export function beep(enabled, freq, dur, when) {
  if (!enabled) return
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const o = audioCtx.createOscillator(), g = audioCtx.createGain()
    o.connect(g); g.connect(audioCtx.destination)
    o.frequency.value = freq || 880; o.type = 'sine'
    const t0 = audioCtx.currentTime + (when || 0)
    g.gain.setValueAtTime(0.001, t0)
    g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + (dur || 0.18))
    o.start(t0); o.stop(t0 + (dur || 0.18) + 0.05)
  } catch (e) { /* */ }
}
// Stop every beep already scheduled ahead (the check-in schedules a minute of breathing cues at
// once on the audio clock): closing the context drops them; the next beep makes a fresh one.
export function cancelBeeps() {
  try { audioCtx && audioCtx.close() } catch (e) { /* */ }
  audioCtx = null
}
// iOS: the app's Vibrate plugin (ios/App/App/NativePlugins.swift) plays the
// same on/off pattern on the Taptic Engine; 0 cancels, as on Android.
let iosVibrate = null
export function vibrate(p) {
  try {
    // iOS's WebView has no vibration API: iOS always goes through the plugin
    if (globalThis.Capacitor?.getPlatform?.() === 'ios') {
      import('@capacitor/core').then(({ registerPlugin }) => {
        iosVibrate = iosVibrate || registerPlugin('Vibrate')
        return iosVibrate.play({ pattern: [].concat(p) })
      }).catch(() => {})
      return
    }
    navigator.vibrate && navigator.vibrate(p)
  } catch (e) { /* */ }
}
