import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useStore, hasData } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { bindUI } from './components/ui.jsx'
import { ACCENTS } from './lib/format.js'
import { MOBILE, ANDROID } from './lib/mobile.js'
import { watchKeyboard } from './lib/keyboard.js'
import { saveMedia, routineExIds } from './lib/media-cache.js'
import { setLang, useLang, t } from './lib/i18n.js'
import { setNav } from './lib/nav.js'
import { useWakeLock } from './lib/wakelock.js'
import { startFlow, runUpdateCheck } from './sheets.jsx'
import { dueForCheck } from './lib/updates.js'
import { shouldShowRenameNotice } from './lib/rename-notice.js'
import { DEMO } from './lib/demo.js'
import { firstRunSetup } from './selfcheck-sheets.jsx'
import Icon from './components/Icon.jsx'
import TabBar from './components/TabBar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Modals from './components/Modals.jsx'
import Toast from './components/Toast.jsx'
import RestTimer from './components/RestTimer.jsx'
import Login from './views/Login.jsx'
import Home from './views/Home.jsx'
import Plan from './views/Plan.jsx'
import RoutineEdit from './views/RoutineEdit.jsx'
import Workout from './views/Workout.jsx'
import Stats from './views/Stats.jsx'
import History from './views/History.jsx'
import Labs from './views/Labs.jsx'
import Library from './views/Library.jsx'
import Nutrition from './views/Nutrition.jsx'
import Settings from './views/Settings.jsx'
import Ask from './views/Ask.jsx'
import Admin from './views/Admin.jsx'

bindUI(useUI)   // lets the shared controls open sheets without importing the store at module scope

function applyPrefs(theme, accent) {
  const de = document.documentElement
  de.dataset.theme = theme === 'light' ? 'light' : 'dark'
  de.dataset.accent = ACCENTS[accent] ? accent : 'openfit'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = de.dataset.theme === 'light' ? '#F7FBFA' : '#0D1210'
  // Android app: dark clock and icons on the light theme (they were white on white)
  if (MOBILE) import('@capacitor/status-bar').then(({ StatusBar, Style }) =>
    StatusBar.setStyle({ style: de.dataset.theme === 'light' ? Style.Light : Style.Dark })).catch(() => {})
}

function Shell() {
  const navigate = useNavigate()
  const loc = useLocation()
  const { S, user, ready, pulling } = useStore()
  const isGuest = useStore(s => s.isGuest())
  const langV = useLang()   // re-renders the whole shell when the language (pack) changes
  useEffect(() => { setNav(navigate) }, [navigate])
  useEffect(() => { if (MOBILE && !ANDROID) return watchKeyboard() }, [])
  useEffect(() => { applyPrefs(S.theme, S.accent) }, [S.theme, S.accent])
  // keep the planned exercises' pictures for offline use (a few seconds after the plan settles)
  const planIds = routineExIds(S).join(',')
  useEffect(() => {
    const run = () => { if (navigator.onLine !== false) saveMedia(planIds ? planIds.split(',') : []).catch(() => {}) }
    const tm = setTimeout(run, 3000)
    window.addEventListener('online', run)
    return () => { clearTimeout(tm); window.removeEventListener('online', run) }
  }, [planIds])
  useEffect(() => { setLang(S.lang || 'en') }, [S.lang])
  // opt-in: at most once a day, a few seconds after start so it never competes with the first screen
  useEffect(() => {
    if (!MOBILE || !S.updateCheck) return
    let last = 0
    try { last = +localStorage.getItem('openfit_update_check') || 0 } catch { /* private mode */ }
    if (!dueForCheck(last)) return
    const tm = setTimeout(() => runUpdateCheck(false), 5000)
    return () => clearTimeout(tm)
  }, [S.updateCheck])
  useEffect(() => { document.documentElement.lang = S.lang || 'en' }, [langV, S.lang])
  // once, after the stored data has loaded: people who used the app before 1.7.0 knew it as OPENFIT
  useEffect(() => {
    if (!ready || DEMO) return
    let show = false
    try { show = shouldShowRenameNotice(useStore.getState().S, localStorage) } catch { /* no storage */ }
    if (!show) return
    const tm = setTimeout(() => useUI.getState().toast(t('OPENFIT is now OpenFettle. Same app, same data, new name.')), 1500)
    return () => clearTimeout(tm)
  }, [ready])
  // first start (signed in or guest, nothing saved yet): ask where they live and their birth year, once.
  // It waits until a sign-in's server pull has finished, so a returning user isn't asked.
  const authedNow = !!(user || isGuest)
  useEffect(() => {
    if (!ready || !authedNow || DEMO || pulling) return
    const tm = setTimeout(() => { const g = useStore.getState(), st = g.S; if (!g.pulling && !st.setup && !hasData(st)) firstRunSetup() }, 1200)
    return () => clearTimeout(tm)
  }, [ready, authedNow, pulling])
  // every tab/route change starts at the top of the page
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  // bound to the workout, not to the route — checking Stats mid-session keeps the screen on
  useWakeLock(!!S.active && S.keepAwake !== false)

  const authed = user || isGuest
  if (!ready && !authed) return (
    <div id="app">
      <div style={{ paddingTop: '44vh', display: 'flex', justifyContent: 'center', fontSize: 34, color: 'var(--label-3)' }}>
        <Icon name="dumbbell" />
      </div>
    </div>
  )

  return (
    <>
      {/* keyed on the route: a view that throws is contained, and switching tabs
          re-mounts the boundary, so the tab bar is always a way out */}
      <main id="app" className="vfade" key={loc.pathname}>
        <ErrorBoundary>
          {!authed ? <Login /> : (
            <Routes>
              <Route path="/home" element={<Home />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/plan/r/:id" element={<RoutineEdit />} />
              <Route path="/workout" element={<Workout />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/history" element={<History />} />
              <Route path="/labs" element={<Labs />} />
              <Route path="/library" element={<Library />} />
              <Route path="/nutrition" element={<Nutrition />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/ask" element={<Ask />} />
              <Route path="/admin" element={user?.admin ? <Admin /> : <Navigate to="/home" replace />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          )}
        </ErrorBoundary>
      </main>
      <TabBar onStart={startFlow} />
      <RestTimer />
      <Modals />
      <Toast />
    </>
  )
}

export default function App() {
  const boot = useStore(s => s.boot)
  useEffect(() => { boot() }, [boot])
  return <HashRouter><Shell /></HashRouter>
}
