// Is the on-screen keyboard up? iOS lays the page out behind it and, once the page is scrolled to its end,
// lifts everything position:fixed above it; Android resizes the WebView. Both shrink the visual viewport.
// `full` is the height seen without a keyboard, not screen.height: a split-screen window on Android is short too.
// So it only opens while a text field has focus, but stays open when Send takes the focus away for a moment.
// shortcut: a window made short while the keyboard is up counts as open until its width changes or it grows back;
// use a native keyboard event if that ever matters.
export function nextKeyboard(s, { w, h, editing }) {
  if (!s || Math.abs(w - s.w) > 2) return { w, full: h, open: false }   // first look, or rotated
  const full = s.open || editing ? s.full : h
  return { w, full, open: (s.open || editing) && h < full * 0.75 }
}

// Keeps <html class="kb"> on while the keyboard is up (index.css hides the tab bar then), and --vvt at how far
// iOS has pushed the page up, so the strip behind the clock stays behind the clock.
export function watchKeyboard() {
  const vv = window.visualViewport, root = document.documentElement
  if (!vv) return () => {}
  let s = null
  const run = () => {
    s = nextKeyboard(s, { w: vv.width * vv.scale, h: vv.height * vv.scale, editing: !!document.activeElement?.matches('input,textarea,[contenteditable]') })
    root.classList.toggle('kb', s.open)
    root.style.setProperty('--vvt', (s.open ? vv.offsetTop : 0) + 'px')
  }
  vv.addEventListener('resize', run); vv.addEventListener('scroll', run)
  run()
  return () => { vv.removeEventListener('resize', run); vv.removeEventListener('scroll', run); root.classList.remove('kb'); root.style.removeProperty('--vvt') }
}

// How far to scroll down so an element ends above whatever covers the bottom of the screen: 0 when it
// already does, so a short conversation doesn't move at all. barTop is null when there is no tab bar.
export const scrollNeeded = (bottom, viewHeight, barTop, gap = 12) =>
  Math.max(0, bottom + gap - (barTop === null ? viewHeight : Math.min(viewHeight, barTop)))
