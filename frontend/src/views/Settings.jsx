import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, DEF, hasData, normalizeState } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { ACCENTS, todayISO, localTZ } from '../lib/format.js'
import { effortOf } from '../lib/history.js'
import { api, webauthnOK, passkeyLogin, passkeyRegister, IS_ANDROID } from '../lib/api.js'
import { pushSupported, enablePush, disablePush, sendTestPush } from '../lib/push.js'
import { wakeLockSupported } from '../lib/wakelock.js'
import { t, LANGS, INSTR_LANGS } from '../lib/i18n.js'
import { DEMO, REPO } from '../lib/demo.js'
import { healthShown, postpartumOn } from '../lib/selfcheck.js'
import { guideState, setConsent, GUIDE_BASE } from '../lib/guide/client.js'
import { MOBILE, shareExport, syncReminder, tooBig, clearExports, notificationsAllowed } from '../lib/mobile.js'
import { convertWeights, hasWeights } from '../lib/units-convert.js'
import { nutritionProfileSheet } from '../nutrition-sheets.jsx'
import { loadStarterPlan, confirmSheet, importFromApp, planCatalogSheet, planUploadSheet, runUpdateCheck, windDownSheet } from '../sheets.jsx'
import { checkinSettingsSheet } from '../checkin-sheets.jsx'
import { selfChecksSheet } from '../selfcheck-sheets.jsx'
import { VisionSettings } from '../vision-sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Section, Row, SelectRow, Switch, Segmented, Button, TextField } from '../components/ui.jsx'

export default function Settings() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const { update, replaceState, setUser, pullState, pushState, signOut, signOutAll, resetDemo } = useStore()
  const toast = useUI(s => s.toast)
  const fileRef = useRef(null)
  const importRef = useRef(null)
  const wakeOK = wakeLockSupported()
  const [guideAI, setGuideAI] = useState(() => guideState().consent === 'ai')   // kept on the phone, not in synced state

  const doExport = async () => {
    const json = JSON.stringify(S, null, 2)
    const name = 'openfettle-backup-' + todayISO() + '.json'
    // WKWebView can't download blob URLs — the native build hands the file to the share sheet.
    if (MOBILE) {
      try { await shareExport(json, name); toast(t('Backup exported')) } catch (e) { /* share sheet dismissed */ }
      return
    }
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
    toast(t('Backup exported'))
  }
  // kg <-> lb: with logged weights, ask whether to convert them or only relabel
  const switchUnit = to => {
    const from = S.unit
    if (to === from) return
    if (!hasWeights(S)) { update(s => { s.unit = to }); return }
    confirmSheet({
      title: t('Convert your logged weights?'),
      message: t('Your workouts, weigh-ins and working weights are in {0}. Convert them to {1}, or only change the label?', from, to),
      confirmText: t('Convert to {0}', to), cancelText: t('Only change the label'),
      onConfirm: () => { update(s => { convertWeights(s, from, to) }); toast(t('Weights converted to {0}', to)) },
      onCancel: () => update(s => { s.unit = to })
    })
  }
  const doImport = ev => {
    const f = ev.target.files[0]; if (!f) return
    if (tooBig(f)) { toast(t('This file is too large to import.')); return }
    const input = ev.target
    const rd = new FileReader()
    rd.onloadend = () => { input.value = '' }   // after the read: clearing first revokes an Android pick
    rd.onerror = () => toast(t('Could not read that file'))
    rd.onload = () => {
      try {
        const data = JSON.parse(rd.result)
        if (!data || (!data.workouts && !data.routines && !data.nutrition && !data.checkins && !data.selfchecks && !data.fasts)) throw new Error('not an OpenFettle backup')
        confirmSheet({ title: t('Restore from a backup file?'), message: t('This replaces all current data with the backup file.'), confirmText: t('Import'), danger: true, onConfirm: () => { replaceState(normalizeState(data), true); toast(t('Backup restored')) } })
      } catch { toast(t('Import failed: {0}', t('That file isn’t an OpenFettle backup.'))) }   // not the parser's message: it quotes the file
    }
    rd.readAsText(f)
  }
  const signInHere = async () => {
    try { const u = await passkeyLogin(); setUser(u); await pullState(); toast(t('Welcome back, {0}', u.name)) }
    catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast(e.message || t('Sign-in failed')) }
  }
  const registerHere = () => useUI.getState().openSheet(close => <RegisterInline close={close} setUser={setUser} pushState={pushState} pullState={pullState} toast={toast} />)
  // Ends the profile's sessions on every device — this one included, so on success it lands in
  // the same place as the plain sign-out above (home, local data cleared). On failure nothing
  // local is touched: still signed in here, and say so rather than leaving a half-signed-out app.
  const signOutEverywhere = () => confirmSheet({
    title: t('Sign out everywhere?'),
    message: t('Signs this profile out on every device, including this one. Your passkeys keep working — sign in with them again anytime.'),
    confirmText: t('Sign out everywhere'), danger: true,
    onConfirm: async () => {
      try { await signOutAll(); nav('/home'); toast(t('Signed out on all devices')) }
      catch (e) { toast(t('Could not sign out everywhere — you are still signed in.')) }
    },
  })

  return <div className="narrow">
    <div className="hdr">
      <button className="iconbtn" onClick={() => nav('/home')} aria-label={t('Home')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, marginLeft: 10 }}><h1>{t('Settings')}</h1></div>
    </div>

    {/* ---------- account (demo and mobile builds have nothing to sign in to) ---------- */}
    <Section title={MOBILE ? t('Your data') : DEMO ? t('Demo') : t('Account')}>
      {MOBILE ? <>
        <Row icon="lock" iconTint="var(--acc)" title={t('All data stays on this phone')} subtitle={t('No account, no cloud. Back it up anytime with “Save a backup file” below.')} />
        <Row icon="rocket" iconTint="var(--indigo)" title={t('Self-host OpenFettle')} subtitle={t('Passkey sign-in, sync across your devices, your own data.')} accessory="chevron"
          onClick={() => window.open(REPO, '_blank', 'noopener')} />
      </> : DEMO ? <>
        <Row icon="sparkles" iconTint="var(--acc)" title={t('You’re in the demo')} subtitle={t('Example data, stored only in this browser — change anything you like.')} />
        <Row icon="reset" iconTint="var(--blue)" title={t('Reset demo data')} accessory="chevron"
          onClick={() => confirmSheet({ title: t('Reset demo data?'), message: t('Puts the example plan, workouts and weigh-ins back the way they started.'), confirmText: t('Reset'), onConfirm: () => { resetDemo(); nav('/home'); toast(t('Demo data reset')) } })} />
        <Row icon="rocket" iconTint="var(--indigo)" title={t('Self-host OpenFettle')} subtitle={t('Passkey sign-in, sync across your devices, your own data.')} accessory="chevron"
          onClick={() => window.open(REPO, '_blank', 'noopener')} />
      </> : user ? <>
        <Row icon="personCircle" iconTint="var(--grey)" title={user.name} subtitle={t('Signed in with passkey — data syncs to this profile.')} />
        {user.admin && <Row icon="wrench" iconTint="var(--indigo)" title={t('Admin dashboard')} accessory="chevron" onClick={() => nav('/admin')} />}
        <Row icon="signOut" iconTint="var(--red)" title={t('Sign out')} danger onClick={() => confirmSheet({ title: t('Sign out?'), message: t('Your data is synced to your profile first, then cleared from this device.'), confirmText: t('Sign out'), danger: true, onConfirm: () => { signOut(); nav('/home') } })} />
        <Row icon="shield" iconTint="var(--red)" title={t('Sign out everywhere')} subtitle={t('Ends this profile’s sessions on all your devices.')} danger onClick={signOutEverywhere} />
      </> : webauthnOK() ? <>
        <Row icon="sparkles" iconTint="var(--acc)" title={t('Create a profile')} subtitle={t('Keeps your data safe and separate per person.')} accessory="chevron" onClick={registerHere} />
        <Row icon="person" iconTint="var(--blue)" title={t('Sign in with fingerprint or face')} subtitle={t('Uses a passkey saved on your device. No password.')} accessory="chevron" onClick={signInHere} />
      </> : (
        <Row icon="lock" iconTint="var(--grey)" title={t('Passkeys not supported in this browser.')} />
      )}
    </Section>
    {!user && !DEMO && !MOBILE && <p className="sect-f" style={{ marginTop: -18, marginBottom: 22 }}>{t('No profile: your data is only in this browser.')}</p>}

    {/* ---------- general ---------- */}
    <Section title={t('General')} footer={t('Switching units offers to convert the weights you have logged.')}>
      <SelectRow
        icon="globe" iconTint="var(--blue)" title={t('Language')}
        value={S.lang || 'en'} onChange={v => update(s => { s.lang = v })}
        options={Object.entries(LANGS).map(([k, name]) => ({
          value: k, label: name,
          subtitle: INSTR_LANGS.includes(k) ? null : t("Exercise instructions aren't available in this language yet — they stay in English."),
        }))}
      />
      <Row icon="scale" iconTint="var(--teal)" title={t('Weight unit')}>
        <Segmented className="seg-inline"
          options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
          value={S.unit} onChange={switchUnit} />
      </Row>
      {(S.lang || 'en') !== 'en' && <Row icon="globe" iconTint="var(--grey)" title={t('Report a translation error')} subtitle={t('Translations are new and not yet checked by native speakers.')} accessory="chevron"
        onClick={() => window.open(REPO + '/issues/new?labels=translation&title=' + encodeURIComponent('Translation (' + S.lang + '): '), '_blank', 'noopener')} />}
      <Row icon="moon" iconTint="var(--indigo)" title={t('Wind down')} subtitle={t('Mix noise, fire, water and night sounds to help you rest')} accessory="chevron" onClick={windDownSheet} />
      <Row icon="checkCircle" iconTint="var(--indigo)" title={t('End-of-day check-in')} subtitle={t('A few minutes to close your workday')} accessory="chevron" onClick={checkinSettingsSheet} />
      <Row icon="clipboard" iconTint="var(--indigo)" title={t('Self-checks')} subtitle={healthShown(S.selfcheckPrefs) ? t('Wellbeing, mood, anxiety, ADHD, alcohol and diabetes risk questionnaires') : t('Wellbeing, loneliness and personality questionnaires')} accessory="chevron" onClick={selfChecksSheet} />
      <Row icon="heart" iconTint="var(--indigo)" title={t('Postpartum support')} subtitle={t('A mood check and calming tools for after having a baby, in Self-checks')}>
        <Switch aria-label={t('Postpartum support')} checked={postpartumOn(S.selfcheckPrefs)}
          onChange={v => update(s => { s.selfcheckPrefs = { ...s.selfcheckPrefs, postpartum: v } })} />
      </Row>
      <Row icon="person" iconTint="var(--indigo)" title={t('Your profile')} subtitle={t('Sex, birth year and height, for calorie targets and blood test scores')} accessory="chevron" onClick={nutritionProfileSheet} />
      <Row icon="timer" iconTint="var(--indigo)" title={t('Fasting timer')} subtitle={t('On My Meals. Needs your birth year; not offered under 18 or while breastfeeding.')}>
        <Switch aria-label={t('Fasting timer')} checked={S.nutrition.fasting === true} onChange={v => update(s => { s.nutrition.fasting = v })} />
      </Row>
      {/* a build with no guide server answers from keywords only, so there is nothing to switch */}
      {GUIDE_BASE && <Row icon="magnifier" iconTint="var(--teal)" title={t('Ask OpenFettle uses AI')} subtitle={t("What you type here is sent to Cloudflare's AI to answer you; your words are not stored.")}>
        <Switch aria-label={t('Ask OpenFettle uses AI')} checked={guideAI} onChange={v => { setConsent(v ? 'ai' : 'keywords'); setGuideAI(v) }} />
      </Row>}
    </Section>
    <VisionSettings />

    {/* ---------- during a workout ---------- */}
    <Section title={t('During a workout')} footer={wakeOK ? t('The screen stays on while a workout is running, so you don’t have to unlock your phone between sets.') : null}>
      <SelectRow icon="timer" iconTint="var(--orange)" title={t('Rest timer')}
        value={S.restSec} onChange={v => update(s => { s.restSec = v })}
        options={[60, 90, 120, 150, 180].map(v => ({ value: v, label: v + 's' }))} />
      {(wakeOK || !MOBILE) && (
        <Row icon="sun" iconTint="var(--yellow)" title={t('Keep screen awake')}
          subtitle={wakeOK ? null : t('Not supported in this browser.')}>
          <Switch aria-label={t('Keep screen awake')} checked={wakeOK && S.keepAwake !== false} disabled={!wakeOK}
            onChange={v => update(s => { s.keepAwake = v })} />
        </Row>
      )}
      <Row icon="scale" iconTint="var(--teal)" title={t('Weigh in before workouts')}>
        <Switch aria-label={t('Weigh in before workouts')} checked={S.askWeight !== false} onChange={v => update(s => { s.askWeight = v })} />
      </Row>
      <Row icon="bell" iconTint="var(--pink)" title={t('Sounds')}>
        <Switch aria-label={t('Sounds')} checked={!!S.sound} onChange={v => update(s => { s.sound = v })} />
      </Row>
      {/* Two names for the same judgement, so the column asks in the scale you already think in.
          The (i) sits before the control — you read it on the way to the choice, not after it. */}
      {/* the three choices sit under the title: their plain labels need the full width */}
      <div className="lrow" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, paddingTop: 13, paddingBottom: 14 }}>
        <div className="row between" style={{ gap: 8 }}>
          <span className="lrow-t">{t('Rate effort after each set')}</span>
          <button className="helpbtn" aria-label={t('What are RIR and RPE?')} onClick={effortHelpSheet}><Icon name="info" /></button>
        </div>
        <Segmented
          options={[{ value: 'none', label: t('Off') }, { value: 'rir', label: t('Reps left (RIR)') }, { value: 'rpe', label: t('Effort 1 to 10 (RPE)') }]}
          value={effortOf(S)} onChange={v => update(s => { s.effort = v; delete s.showRir })} />
      </div>
    </Section>

    {(user || MOBILE) && <NotificationsCard S={S} update={update} toast={toast} />}

    {/* ---------- appearance ---------- */}
    <Section title={t('Appearance')} footer={DEMO || MOBILE ? undefined : t('synced with your profile')}>
      <Row icon="moon" iconTint="var(--indigo)" title={t('Theme')}>
        <Segmented
          className="seg-inline"
          options={[{ value: 'dark', icon: 'moon', label: t('Dark') }, { value: 'light', icon: 'sun', label: t('Light') }]}
          value={S.theme === 'light' ? 'light' : 'dark'}
          onChange={v => update(s => { s.theme = v })}
        />
      </Row>
      {/* Purely how the muscle map is drawn — nothing else in the app reads this. */}
      <Row icon="figureStrength" iconTint="var(--teal)" title={t('Body diagram')}>
        <Segmented
          className="seg-inline"
          options={[{ value: 'male', label: t('Male') }, { value: 'female', label: t('Female') }]}
          value={S.body === 'female' ? 'female' : 'male'}
          onChange={v => update(s => { s.body = v })}
        />
      </Row>
      <Row icon="play" iconTint="var(--acc)" title={t('Moving tiles')} subtitle={t('Library tiles flip now and then to show what is inside')}>
        <Switch aria-label={t('Moving tiles')} checked={S.liveTiles !== false} onChange={v => update(s => { s.liveTiles = v })} />
      </Row>
      <div className="lrow" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12, paddingTop: 13, paddingBottom: 14 }}>
        <span className="lrow-t">{t('Accent color')}</span>
        <div className="swatches">
          {Object.entries(ACCENTS).map(([k, c]) => (
            <button key={k} className={'swatch' + ((S.accent || 'openfit') === k ? ' on' : '')}
              style={{ background: c }} onClick={() => update(s => { s.accent = k })} aria-label={t('Theme color: {0}', k === 'openfit' ? 'OpenFettle' : k)} aria-pressed={(S.accent || 'openfit') === k} />
          ))}
        </div>
      </div>
    </Section>

    {/* ---------- data: fill it, bring things over, back it up, wipe it ---------- */}
    <Section title={t('Data')}>
      <Row icon="sparkles" iconTint="var(--acc)" title={t('Workout plan templates')} accessory="chevron" onClick={planCatalogSheet} />
      <Row icon="upload" iconTint="var(--teal)" title={t('Upload workout plan')} subtitle={t('Import from Excel (CSV) or JSON')} accessory="chevron" onClick={planUploadSheet} />
      <Row icon="shuffle" iconTint="var(--teal)" title={t('Import from another app')}
        subtitle={t('FitNotes, Strong, Hevy — or body weight from Apple Health')}
        accessory="chevron" onClick={() => importRef.current.click()} />
      <Row icon="upload" iconTint="var(--blue)" title={t('Restore from a backup file')} accessory="chevron" onClick={() => fileRef.current.click()} />
      <Row icon="download" iconTint="var(--blue)" title={t('Save a backup file')} subtitle={t('Includes your blood test results, check-ins and self-check results. Keep the file private.')} accessory="chevron" onClick={doExport} />
      {MOBILE && <>
        <Row icon="download" iconTint="var(--teal)" title={t('Check for updates')} subtitle={t('Asks GitHub for the latest version. Nothing about you is sent.')} accessory="chevron" onClick={() => runUpdateCheck(true)} />
        <Row icon="bell" iconTint="var(--teal)" title={t('Tell me about new versions')}>
          <Switch aria-label={t('Tell me about new versions')} checked={!!S.updateCheck} onChange={v => update(s => { s.updateCheck = v })} />
        </Row>
      </>}
      <Row icon="trash" iconTint="var(--red)" title={t('Reset everything')} danger onClick={() => confirmSheet({ title: t('Reset everything?'), message: t('Deletes everything on this device: plan, workouts, body weight, meals and foods, blood tests, check-ins, self-check results, thought records and settings. This cannot be undone.'), confirmText: t('Delete everything'), danger: true, onConfirm: () => { replaceState(JSON.parse(JSON.stringify(DEF)), true); clearExports(); nav('/home'); toast(t('All data reset')) } })} />
    </Section>
    <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} aria-label={t('Import backup file')} onChange={doImport} />
    {/* Reset after reading so picking the same file twice still fires onChange. */}
    <input ref={importRef} type="file" accept=".csv,.xml,text/csv,text/xml" style={{ display: 'none' }} aria-label={t('Import from another app')}
      onChange={ev => { const input = ev.target, f = input.files[0]; if (f) importFromApp(f, null, () => { input.value = '' }) }} />

    {/* "Add to Home screen" makes no sense inside the native app */}
    {!MOBILE && <Section title={t('Tip')}>
      <Row icon="lightbulb" iconTint="var(--yellow)"
        title={IS_ANDROID ? t('In Chrome: ⋮ menu → Add to Home screen') : t('In Safari: Share → Add to Home Screen')}
        subtitle={t('to install OpenFettle as a full-screen app.') + ' ' + (user ? t('Your data syncs with your profile — sign in anywhere to see it.') : t('Without a profile, your data stays on this device. Save a backup file now and then!'))} />
    </Section>}

    <div className="dim small" style={{ textAlign: 'center', marginTop: 4, lineHeight: 1.6 }}>
      <span className="wordmark">OpenFettle</span> {__APP_VERSION__} · {t('free & open source (AGPL v3)')}<br />
      <a href="https://github.com/rupal2k/openfettle" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>source code</a> · exercise data: hasaneyldrm/exercises-dataset (CC)
    </div>
  </div>
}

// The whole point is that the two scales are one judgement counted from opposite ends, and a
// paragraph is a bad way to say that — the conversion table shows it in one look. Reading down
// a column is the answer to "what do I put here", so the numbers get their own aligned columns.
const EFFORT_ROWS = [
  ['0', '10', 'Nothing left, could not do one more'],
  ['1', '9', 'Could do 1 more rep'],
  ['2', '8', 'Could do 2 more reps'],
  ['3', '7', 'Could do 3 more reps'],
  ['4+', '≤6', 'Easy, like a warm-up'],
]
// RIR 2 / RPE 8: the row a working set usually lands on — the anchor the others are read
// against. Not where the stepper starts; + walks up from the bottom of the scale.
const EFFORT_TYPICAL = 2

function effortHelpSheet() {
  useUI.getState().openSheet(close => <>
    <h3>{t('Rate effort after each set')}</h3>
    <div className="muted small" style={{ lineHeight: 1.5 }}>
      {t('After each set, note how hard it felt. Count it as the reps you could still have done (RIR), or as effort from 1 to 10 (RPE).')}
    </div>
    <div className="efftbl">
      <div className="r hd"><span className="n">{t('RIR')}</span><span className="n">{t('RPE')}</span><span className="f">{t('How it felt')}</span></div>
      {EFFORT_ROWS.map(([rir, rpe, feel], i) => (
        <div key={rir} className={'r' + (i === EFFORT_TYPICAL ? ' on' : '')}>
          <span className="n">{rir}</span><span className="n">{rpe}</span><span className="f">{t(feel)}</span>
        </div>
      ))}
    </div>
    <div className="dim small" style={{ lineHeight: 1.5, display: 'grid', gap: 8 }}>
      <div>{t('Both say the same thing: effort is about 10 minus the reps left. Pick whichever feels easier.')}</div>
      <div>{t('The highlighted row is where most working sets should end. It is a note for you only: it does not change your plan or your weights.')}</div>
    </div>
    <div style={{ height: 8 }} />
  </>)
}

function NotificationsCard({ S, update, toast }) {
  if (MOBILE) return <MobileReminderCard S={S} update={update} toast={toast} />
  return <PushCard S={S} update={update} toast={toast} />
}

// Mobile build: the reminder is a native local notification scheduled on planned weekdays —
// no push server involved. The schedule itself is (re)synced by the store on every persist;
// this card only owns the OS permission prompt when the switch turns on.
function MobileReminderCard({ S, update, toast }) {
  const setReminder = patch => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), ...patch, tz: localTZ() } })
  // the switch can say 'on' while Android has notifications off: check on open and on return
  const [allowed, setAllowed] = useState(true)
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible') notificationsAllowed().then(setAllowed) }
    check(); document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  const toggle = async () => {
    const on = !S.reminder?.on
    if (on) {
      const ok = await syncReminder({ ...S, reminder: { ...(S.reminder || DEF.reminder), on: true } }, true)
      if (!ok) { toast(t('Could not change notification settings')); return }
    }
    setReminder({ on })
  }
  return (
    <Section title={t('Notifications')}
      footer={S.reminder?.on ? t('Reminds you at this time on days that have a routine planned.') : null}>
      <Row icon="calendar" iconTint="var(--orange)" title={t('Workout day reminder')}>
        <Switch aria-label={t('Workout day reminder')} checked={!!S.reminder?.on} onChange={toggle} />
      </Row>
      {S.reminder?.on && !allowed && (
        <Row icon="bell" iconTint="var(--red)" title={t('Notifications are off for OpenFettle')} subtitle={t('Allow them in Android settings, or no reminder will arrive.')} />
      )}
      <Row icon="checkCircle" iconTint="var(--indigo)" title={t('End-of-day check-in')} subtitle={S.checkinPrefs?.remind ? t('On') : t('Off')} accessory="chevron" onClick={checkinSettingsSheet} />
      {S.reminder?.on && (
        <Row icon="clock" iconTint="var(--purple)" title={t('Reminder time')}>
          <input type="time" className="timef" aria-label={t('Reminder time')} value={S.reminder?.time || DEF.reminder.time}
            onChange={e => setReminder({ time: e.target.value })} />
        </Row>
      )}
    </Section>
  )
}

function PushCard({ S, update, toast }) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const supported = pushSupported()

  useEffect(() => {
    if (!supported) return
    navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => setOn(!!sub)).catch(() => {})
  }, [supported])

  const toggle = async v => {
    setBusy(true)
    try {
      if (!v) { await disablePush(); setOn(false); toast(t('Notifications off')) }
      else { await enablePush(); setOn(true); toast(t('Notifications on')) }
    } catch (e) { toast(e.message || t('Could not change notification settings')) }
    setBusy(false)
  }
  const test = async () => {
    try { await sendTestPush(); toast(t('Test sent — should arrive any second')) }
    catch (e) { toast(e.message || t('Test failed')) }
  }

  if (!supported) return (
    <Section title={t('Notifications')}>
      <Row icon="bellSlash" iconTint="var(--grey)" title={t('Not supported in this browser.')} />
    </Section>
  )

  return <>
    <Section
      title={t('Notifications')}
      footer={on && S.reminder?.on
        ? t("Only sent on days you have a routine planned and haven't logged a workout yet.") +
          (S.reminder?.tz ? ' ' + t('Timezone: {0} (auto-detected, updates if you travel).', S.reminder.tz) : '')
        : null}
    >
      <Row icon="bell" iconTint="var(--red)" title={t('Push notifications')} subtitle={t('Rest-timer alerts, even if OpenFettle is closed.')}>
        <Switch aria-label={t('Push notifications')} checked={on} disabled={busy} onChange={toggle} />
      </Row>
      {on && (
        <Row icon="calendar" iconTint="var(--orange)" title={t('Workout day reminder')}>
          <Switch aria-label={t('Workout day reminder')} checked={!!S.reminder?.on} onChange={() => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), on: !s.reminder?.on, tz: localTZ() } })} />
        </Row>
      )}
      {on && S.reminder?.on && (
        <Row icon="clock" iconTint="var(--purple)" title={t('Reminder time')}>
          <input type="time" className="timef" aria-label={t('Reminder time')} value={S.reminder?.time || DEF.reminder.time}
            onChange={e => update(s => { s.reminder = { ...(s.reminder || DEF.reminder), time: e.target.value, tz: localTZ() } })} />
        </Row>
      )}
    </Section>
    {on && <div style={{ marginTop: -12, marginBottom: 22 }}><Button size="sm" icon="bell" onClick={test}>{t('Send test notification')}</Button></div>}
  </>
}

// The same registration as the sign-in screen's, reached from Settings instead. It asks for
// the invite code on the same terms: an invite-only instance rejects a registration without
// one, so a form that cannot collect it is a form that cannot succeed.
function RegisterInline({ close, setUser, pushState, pullState, toast }) {
  const nameRef = useRef(null)
  const [code, setCode] = useState('')
  const [inviteOnly, setInviteOnly] = useState(false)
  useEffect(() => { api('/api/config').then(c => setInviteOnly(!!c.invite_only)).catch(() => {}) }, [])
  const go = async () => {
    const n = (nameRef.current.value || '').trim()
    if (!n) { toast(t('Enter a name')); return }
    if (inviteOnly && !code.trim()) { toast(t('An invite code is required')); return }
    try {
      const u = await passkeyRegister(n, code.trim()); setUser(u); close()
      if (hasData(useStore.getState().S)) { await pushState(); toast(t('Profile created — data moved into it')) }
      else { await pullState(); toast(t('Welcome, {0}', u.name)) }
    } catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast(e.message || t('Registration failed')) }
  }
  return <>
    <h3>{t('Create your profile')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>{t('Pick a name, then confirm with your device.')}</div>
    <TextField ref={nameRef} placeholder={t('Your name')} maxLength={40} />
    {inviteOnly && <>
      <div style={{ height: 10 }} />
      <input className="input" placeholder={t('Invite code')} maxLength={40} value={code}
        onChange={e => setCode(e.target.value.toUpperCase())} style={{ letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' }} />
      <div className="dim small" style={{ marginTop: 6 }}>{t('This app is invite-only — enter the code you were given.')}</div>
    </>}
    <div style={{ height: 12 }} /><Button variant="primary" onClick={go}>{t('Create passkey')}</Button>
  </>
}
