import { useEffect, useRef } from 'react'
import { useUI } from '../store/useUI.js'

// One bottom sheet (or centered dialog) with swipe-to-dismiss.
function Sheet({ sheet }) {
  const closeSheet = useUI(s => s.closeSheet)   // not the whole store: the rest timer ticks it every second
  const ref = useRef(null)
  const drag = useRef({ startY: null, delta: 0 })

  const onTouchStart = e => {
    const el = ref.current
    // a gesture that begins on a slider (or opted-out control) belongs to that control,
    // not to the sheet's swipe-to-dismiss — so it keeps working while you drag
    if (e.target.closest && e.target.closest('input[type=range], [data-nodrag]')) {
      drag.current = { startY: null, delta: 0 }
      return
    }
    drag.current = { startY: el.scrollTop <= 0 ? e.touches[0].clientY : null, delta: 0 }
  }
  const onTouchMove = e => {
    const el = ref.current, d = drag.current
    if (d.startY === null) return
    d.delta = e.touches[0].clientY - d.startY
    if (d.delta > 0 && el.scrollTop <= 0) {
      e.preventDefault()
      el.style.transition = 'none'
      el.style.transform = `translateY(${d.delta}px)`
    } else d.delta = 0
  }
  const onTouchEnd = () => {
    const el = ref.current, d = drag.current
    if (d.startY === null) return
    el.style.transition = 'transform .2s'
    if (d.delta > 90 && !sheet.locked) { el.style.transform = 'translateY(110%)'; setTimeout(() => closeSheet(sheet.id), 180) }
    else el.style.transform = ''
    d.startY = null
  }

  // non-passive touchmove so preventDefault works (bottom sheets only; centered dialogs have no ref)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  }, [])

  const close = () => closeSheet(sheet.id)

  // Accessible dialog: handle Escape key (unless locked)
  useEffect(() => {
    const onKeyDown = e => {
      if (e.key === 'Escape' && !sheet.locked && useUI.getState().sheets.at(-1)?.id === sheet.id) {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sheet.locked])

  // Focus management: focus the sheet's heading on mount and restore on unmount. Not the first control: that
  // opened the keyboard on a form's first field (or skipped textareas to a later one) and put focus on answers
  // or Delete. A sheet that wants a field focused says so with autoFocus, which has already run by now.
  useEffect(() => {
    const prevActive = document.activeElement
    const el = ref.current
    if (el) {
      // the dialog is named by its own heading (axe: aria-dialog-name)
      const h = el.querySelector('h1, h2, h3')
      if (h) { h.id = h.id || 'sheet-h-' + sheet.id; el.setAttribute('aria-labelledby', h.id) }
      if (!el.contains(document.activeElement)) {
        const target = h || el
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      }
    }
    return () => {
      // after the sheet's DOM is gone: back to the opener, or to the page heading when it is gone/hidden
      setTimeout(() => {
        if (prevActive?.isConnected && prevActive.offsetParent !== null) prevActive.focus?.()
        if (document.activeElement && document.activeElement !== document.body) return
        const h = document.querySelector('main h1, h1')
        if (h) { h.setAttribute('tabindex', '-1'); h.focus() }
      })
    }
  }, [])

  if (sheet.kind === 'center') {
    return (
      <div>
        <div className="mback" onClick={() => { if (!sheet.locked) close() }} />
        <div className="center" role="dialog" aria-modal="true" ref={ref}>{sheet.render(close)}</div>
      </div>
    )
  }
  return (
    <div>
      <div className="mback" onClick={() => { if (!sheet.locked) close() }} />
      <div className="sheet" role="dialog" aria-modal="true" ref={ref} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="grab" />
        {sheet.render(close)}
      </div>
    </div>
  )
}

export default function Modals() {
  const sheets = useUI(s => s.sheets)

  // lock the page behind any open sheet (iOS-safe) and mark background inert (H3)
  useEffect(() => {
    if (!sheets.length) return
    const appEl = document.getElementById('app')
    const tabEl = document.getElementById('tabbar')
    if (appEl) appEl.setAttribute('inert', '')
    if (tabEl) tabEl.setAttribute('inert', '')
    const y = window.scrollY || 0
    const b = document.body.style
    b.position = 'fixed'; b.top = -y + 'px'; b.left = '0'; b.right = '0'; b.width = '100%'
    return () => {
      if (appEl) appEl.removeAttribute('inert')
      if (tabEl) tabEl.removeAttribute('inert')
      b.position = b.top = b.left = b.right = b.width = ''
      window.scrollTo(0, y)
    }
  }, [sheets.length > 0])

  if (!sheets.length) return null
  return (
    <div id="modal-root" className="open">
      {sheets.map(s => <Sheet key={s.id} sheet={s} />)}
    </div>
  )
}
