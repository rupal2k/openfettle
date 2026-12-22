// iOS lays the page out behind the keyboard and, once the page is scrolled to its end, lifts everything
// that is position:fixed above it. Android resizes the WebView instead, so this is only used on iOS.
export const keyboardOpen = (vv, screenHeight) => vv.height * vv.scale < screenHeight * 0.75

// Keeps <html class="kb"> on while the keyboard is up (index.css hides the tab bar then).
export function watchKeyboard() {
  const vv = window.visualViewport
  if (!vv) return () => {}
  const run = () => document.documentElement.classList.toggle('kb', keyboardOpen(vv, screen.height))
  vv.addEventListener('resize', run)
  run()
  return () => { vv.removeEventListener('resize', run); document.documentElement.classList.remove('kb') }
}

// How far to scroll down so an element ends above whatever covers the bottom of the screen: 0 when it
// already does, so a short conversation doesn't move at all. barTop is null when there is no tab bar.
export const scrollNeeded = (bottom, viewHeight, barTop, gap = 12) =>
  Math.max(0, bottom + gap - (barTop === null ? viewHeight : Math.min(viewHeight, barTop)))
