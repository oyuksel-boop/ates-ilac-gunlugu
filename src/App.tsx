import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './db/db'
import { ackAlert, getSettings, setSettings } from './db/repo'
import { medStatus } from './domain/rules'
import { deviceTz, formatHm, inRange } from './domain/time'
import type * as T from './domain/types'
import { alertText, setLang, tx } from './i18n'
import { About, Backup, Caregivers, Children, DataScreen, Display, Pin, Reminders, SettingsHome, Thresholds, Units } from './screens/settings'
import { SheetHost, ageText } from './screens/forms'
import { Home, alertBody, alertsFor, isQuiet } from './screens/home'
import { Meds } from './screens/meds'
import { Onboarding } from './screens/onboarding'
import { Diapers, Feeding, Fever, Reports, Symptoms, Timeline } from './screens/records'
import { checkSecret } from './services/crypto'
import { AppProvider, pendingCount, useData, useNow, type Ctx, type Data, type Screen, type Sheet } from './ui/ctx'
import { Avatar, Icon } from './ui/icons'
import { AlertBox, Btn, ConfirmDialog, Demo, Disclaimer, Input } from './ui/kit'

const SCREENS: Record<Screen, { title: () => string; tab: Screen; el: () => React.ReactNode }> = {
  home: { title: () => '', tab: 'home', el: () => <Home /> },
  timeline: { title: () => tx('Zaman çizelgesi', 'Timeline'), tab: 'timeline', el: () => <Timeline /> },
  reports: { title: () => tx('Raporlar', 'Reports'), tab: 'reports', el: () => <Reports /> },
  settings: { title: () => tx('Ayarlar', 'Settings'), tab: 'settings', el: () => <SettingsHome /> },
  fever: { title: () => tx('Ateş', 'Temperature'), tab: 'home', el: () => <Fever /> },
  symptoms: { title: () => tx('Semptomlar', 'Symptoms'), tab: 'home', el: () => <Symptoms /> },
  feeding: { title: () => tx('Beslenme ve sıvı', 'Feeding and fluids'), tab: 'home', el: () => <Feeding /> },
  diapers: { title: () => tx('Bez ve idrar', 'Nappies and urine'), tab: 'home', el: () => <Diapers /> },
  meds: { title: () => tx('İlaçlar', 'Medicines'), tab: 'settings', el: () => <Meds /> },
  children: { title: () => tx('Çocuklar', 'Children'), tab: 'settings', el: () => <Children /> },
  caregivers: { title: () => tx('Bakıcılar', 'Caregivers'), tab: 'settings', el: () => <Caregivers /> },
  thresholds: { title: () => tx('Uyarı eşikleri', 'Alert settings'), tab: 'settings', el: () => <Thresholds /> },
  reminders: { title: () => tx('Hatırlatıcılar ve sesler', 'Reminders and sounds'), tab: 'settings', el: () => <Reminders /> },
  display: { title: () => tx('Gece modu', 'Night mode'), tab: 'settings', el: () => <Display /> },
  units: { title: () => tx('Dil, ülke, birimler', 'Language, country, units'), tab: 'settings', el: () => <Units /> },
  pin: { title: () => tx('PIN kilidi', 'PIN lock'), tab: 'settings', el: () => <Pin /> },
  backup: { title: () => tx('Yedek', 'Backup'), tab: 'settings', el: () => <Backup /> },
  data: { title: () => tx('Demo ve veri silme', 'Demo and deleting data'), tab: 'settings', el: () => <DataScreen /> },
  about: { title: () => tx('Hakkında', 'About'), tab: 'settings', el: () => <About /> },
}
const TABS: [Screen, string, () => string][] = [['home', 'home', () => tx('Ana sayfa', 'Home')], ['timeline', 'timeline', () => tx('Çizelge', 'Timeline')], ['reports', 'report', () => tx('Raporlar', 'Reports')], ['settings', 'settings', () => tx('Ayarlar', 'Settings')]]
const hash = (): Screen => { const h = location.hash.slice(2) as Screen; return h in SCREENS ? h : 'home' }

/** Both countries' numbers appear if the phone's time zone does not match the chosen country. */
function CallButtons({ s }: { s: T.Settings }) {
  const tz = deviceTz()
  const here = tz === 'Europe/Istanbul' ? 'TR' : tz === 'Europe/London' ? 'GB' : s.country
  const list = [...new Set([s.country || 'GB', here || 'TR'])]
  const all = { GB: [['999', tx('Acil', 'Emergency')], ['111', tx('NHS danışma', 'NHS advice')]], TR: [['112', tx('Acil', 'Emergency')]] } as Record<string, string[][]>
  return <div className="space-y-2">{list.length > 1 && <p className="text-center text-sm">{tx('Ülke ayarı telefonun saat dilimiyle uyuşmuyor. Bulunduğunuz ülkenin numarasını arayın.', 'The country setting does not match the phone’s time zone. Call the number for the country you are in.')}</p>}
    {list.flatMap(c => all[c].map(([n, l], i) => <a key={c + n} href={`tel:${n}`} className={`btn ${i ? 'btn-outline' : ''}`} style={i ? undefined : { background: 'var(--critical)', color: 'var(--bg)' }}><Icon name="phone" /><span>{list.length > 1 ? `${c === 'TR' ? 'Türkiye' : 'UK'} ` : ''}{l}: <b className="num text-xl">{n}</b></span></a>))}</div>
}
function Emergency({ s, d, child }: { s: T.Settings; d: Data; child: T.Child }) {
  const now = useNow(15_000)
  const alerts = alertsFor(d, s, child, now).filter(a => a.fullscreen && !d.acked.has(a.key))
  if (!alerts.length) return null
  return <div className="fixed inset-0 z-[60] bg-bg"><div role="alertdialog" aria-modal="true" aria-labelledby="em-title" className="shell" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
    <div className="scroll flex flex-col"><div className="my-auto py-4 text-center"><Icon name="emergency" size={88} className="mx-auto" color="var(--critical)" /><p className="mt-2 font-bold uppercase tracking-wide text-critical">{tx('Acil', 'Emergency').toLocaleUpperCase(s.language)}</p>
      <h1 id="em-title" className="mt-2 text-[1.75rem]">{alertText('EMERGENCY_TITLE')}</h1><p className="mt-2 font-semibold">{child.name}{child.isDemo && <> <Demo /></>}</p>
      <ul className="mt-4 space-y-2 text-left">{alerts.map(a => <li key={a.key} className="alert alert-critical">{alertBody(a, s.tempUnit)}</li>)}</ul></div></div>
    <div className="space-y-2 px-4 pb-2"><CallButtons s={s} /><Btn kind="plain" onClick={async () => { for (const a of alerts) await ackAlert(a.key, child.id) }}>{tx('Gördüm', 'I have seen this')}</Btn></div>
    <div style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}><p className="px-4 pb-1 text-center text-sm text-muted">{alertText('EMERGENCY_NOTE')}</p><Disclaimer /></div></div></div>
}

let audio: AudioContext | undefined
/** iOS only allows sound after a tap, so the context is opened on the first one. */
const unlockAudio = () => { try { audio ??= new AudioContext(); void audio.resume() } catch { /* sound is optional */ } }
function chime() {
  if (!audio) return
  for (const [i, f] of [523, 659].entries()) {
    const o = audio.createOscillator()
    const g = audio.createGain()
    const t = audio.currentTime + i * 0.28
    o.frequency.value = f
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.2, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + 0.65)
  }
}
/** Announces an interval ending while the app is open, and keeps the icon badge current. */
function Watcher({ s, d, toast }: { s: T.Settings; d: Data; toast: Ctx['toast'] }) {
  const now = useNow(1000)
  const prev = useRef(now)
  useEffect(() => {
    const from = prev.current
    prev.current = now
    if (now - from > 120_000) return
    for (const m of d.meds.filter(x => x.active)) {
      const n = medStatus(m, d.doses, now).nextAt
      if (n && n > from && n <= now && !isQuiet(s, now)) { toast(alertText('INTERVAL_DONE', { med: m.name })); if (s.soundsOn) chime() }
    }
  }, [now, d, s, toast])
  const n = s.badgeOn ? pendingCount(d, now) : 0
  useEffect(() => { if (s.badgeOn) void (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}) }, [n, s.badgeOn])
  return null
}

function Lock({ s, onOpen }: { s: T.Settings; onOpen: () => void }) {
  const [v, setV] = useState('')
  const [err, setErr] = useState<string>()
  const [forgot, setForgot] = useState(false)
  const [wait, setWait] = useState(false)
  const tries = useRef(0)
  const check = async (e: React.FormEvent) => {
    e.preventDefault()
    if (wait) return
    const p = s.pin!
    if (forgot) {
      if (await checkSecret(v.trim().toUpperCase(), p.recoverySalt, p.recoveryHash)) { await setSettings({ pin: undefined }); onOpen(); return }
      setErr(tx('Kurtarma kodu yanlış.', 'Wrong recovery code.'))
    } else {
      if (await checkSecret(v, p.salt, p.hash)) { onOpen(); return }
      setErr(tx('PIN yanlış.', 'Wrong PIN.'))
    }
    setV('')
    if (++tries.current % 5 === 0) { setWait(true); setErr(tx('30 saniye bekleyin.', 'Wait 30 seconds.')); setTimeout(() => { setWait(false); setErr(undefined) }, 30_000) }
  }
  return <div className="shell" style={{ paddingTop: 'env(safe-area-inset-top)' }}><form className="scroll flex flex-col justify-center" onSubmit={check}><Icon name="lock" size={56} className="mx-auto text-primary" />
    <Input key={String(forgot)} label={forgot ? tx('Kurtarma kodu', 'Recovery code') : 'PIN'} className="input big" type={forgot ? 'text' : 'password'} inputMode={forgot ? 'text' : 'numeric'} autoFocus value={v} onChange={setV} error={err} /><Btn type="submit" className="mt-4" disabled={wait || !v}>{tx('Aç', 'Unlock')}</Btn>
    <button type="button" className="mt-3 min-h-11 underline" onClick={() => { setForgot(!forgot); setV(''); setErr(undefined) }}>{forgot ? tx('PIN ile aç', 'Use the PIN') : tx('PIN’i unuttum', 'I forgot the PIN')}</button></form>
    <div className="px-4 pb-2"><CallButtons s={s} /></div><div style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}><Disclaimer /></div></div>
}

function Main({ s, d, child, night }: { s: T.Settings; d: Data; child: T.Child; night: boolean }) {
  const [screen, setScreen] = useState<Screen>(hash)
  const [sheet, setSheet] = useState<{ v: Sheet; n: number } | null>(null)
  const [msg, setMsg] = useState<{ text: string; undo?: () => void; n: number }>()
  const [who, setWho] = useState<'child' | 'care'>()
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => { const f = () => { setScreen(hash()); setSheet(null) }; addEventListener('popstate', f); return () => removeEventListener('popstate', f) }, [])
  useLayoutEffect(() => { scroll.current?.scrollTo(0, 0) }, [screen])
  const go = useCallback((x: Screen) => { history.pushState(null, '', '#/' + x); setScreen(x) }, [])
  const open = useCallback((v: Sheet | null) => setSheet(v && { v, n: Date.now() }), [])
  const toast = useCallback((text: string, undo?: () => void) => setMsg({ text, undo, n: Date.now() + Math.random() }), [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(undefined), msg.undo ? 10_000 : 5_000); return () => clearTimeout(t) }, [msg])
  const sc = SCREENS[screen]
  const ctx: Ctx = { s, d, child, caregiver: d.caregivers.find(c => c.id === s.activeCaregiverId), night, screen, go, back: () => go(sc.tab), open, toast }
  const tab = ([k, icon, label]: (typeof TABS)[0]) => <button type="button" key={k} aria-current={sc.tab === k ? 'page' : undefined} onClick={() => go(k)} className={`flex min-h-12 flex-1 flex-col items-center justify-center text-[0.6875rem] ${sc.tab === k ? 'font-bold text-primary' : 'text-muted'}`}><Icon name={icon} size={25} />{label()}</button>
  return <AppProvider value={ctx}><div inert={!!sheet || !!who} className="shell" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
    <header className="mx-4 mb-1 mt-1 flex items-center gap-2 pl-3" style={{ borderLeft: `6px solid var(--c-${child.color})` }}>
      {sc.tab !== screen && <button type="button" aria-label={tx('Geri', 'Back')} className="-ml-2 flex h-11 w-9 items-center justify-center" onClick={ctx.back}><Icon name="back" /></button>}
      <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left" aria-label={tx(`Çocuk: ${child.name}. Değiştir`, `Child: ${child.name}. Change`)} onClick={() => setWho('child')}><Avatar child={child} size={40} /><span className="min-w-0"><span className="block truncate font-bold leading-tight">{child.name}</span><span className="flex items-center gap-1.5 text-sm leading-tight text-muted">{ageText(child.birthDate)}{child.isDemo && <Demo />}</span></span></button>
      <button type="button" className="chip max-w-36 shrink-0 text-[0.9375rem]" aria-label={tx(`Şu an kullanan: ${ctx.caregiver?.name ?? '–'}. Değiştir`, `Using now: ${ctx.caregiver?.name ?? '–'}. Change`)} onClick={() => setWho('care')}><span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: `var(--c-${ctx.caregiver?.color ?? 'teal'})` }} /><span className="truncate">{ctx.caregiver?.name ?? '–'}</span></button>
    </header>
    <main ref={scroll} className="scroll" key={child.id}>{sc.title() && <h1 className="py-2">{sc.title()}</h1>}{sc.el()}</main>
    <Disclaimer />
    <nav aria-label={tx('Ana menü', 'Main menu')} className="flex items-center bg-card px-1" style={{ paddingBottom: 'max(0.25rem, calc(env(safe-area-inset-bottom) - 10px))' }}>{TABS.slice(0, 2).map(tab)}
      <button type="button" aria-label={tx('Kayıt ekle', 'Add a record')} onClick={() => open({ kind: 'quick' })} className="mx-1 my-1 flex h-15 w-15 items-center justify-center rounded-full bg-primary text-onprimary"><Icon name="plus" size={34} /></button>{TABS.slice(2).map(tab)}</nav>
  </div>
  {sheet && <SheetHost key={sheet.n} sheet={sheet.v} />}
  {who && <Switcher kind={who} onClose={() => setWho(undefined)} />}
  {msg && <div key={msg.n} role="status" className="fade fixed inset-x-0 z-50 mx-auto flex w-[calc(100%-2rem)] max-w-[440px] items-center gap-2 rounded-2xl py-1 pl-4 pr-1.5" style={{ top: 'calc(env(safe-area-inset-top) + 3.75rem)', background: 'var(--text)', color: 'var(--bg)' }}><span className="min-h-11 flex-1 content-center py-1">{msg.text}</span>{msg.undo && <button type="button" className="flex min-h-11 items-center gap-1 rounded-xl px-3 font-bold" onClick={() => { msg.undo!(); setMsg(undefined) }}><Icon name="undo" size={20} />{tx('Geri al', 'Undo')}</button>}</div>}
  <Watcher s={s} d={d} toast={toast} /><Emergency s={s} d={d} child={child} /></AppProvider>
}
function Switcher({ kind, onClose }: { kind: 'child' | 'care'; onClose: () => void }) {
  const { s, d, go } = useAppCtx()
  const title = kind === 'child' ? tx('Hangi çocuk?', 'Which child?') : tx('Şu an kim kullanıyor?', 'Who is using it now?')
  return <div className="fade fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-4" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }} onClick={onClose}><div role="dialog" aria-modal="true" aria-label={title} className="card w-full max-w-[440px]" onClick={e => e.stopPropagation()}><h1 className="mb-2 text-xl">{title}</h1><div className="space-y-2">
    {kind === 'child' ? d.children.map(c => <button type="button" key={c.id} className="chip min-h-16 w-full" aria-pressed={c.id === s.activeChildId} onClick={async () => { await setSettings({ activeChildId: c.id }); onClose() }}><Avatar child={c} size={44} /><span className="flex-1"><b>{c.name}</b><span className="block text-sm text-muted">{ageText(c.birthDate)}</span></span>{c.isDemo && <Demo />}{c.id === s.activeChildId && <Icon name="check" />}</button>)
      : d.caregivers.map(c => <button type="button" key={c.id} className="chip min-h-14 w-full" aria-pressed={c.id === s.activeCaregiverId} onClick={async () => { await setSettings({ activeCaregiverId: c.id }); onClose() }}><span aria-hidden className="h-4 w-4 rounded-full" style={{ background: `var(--c-${c.color})` }} /><span className="flex-1">{c.name}</span>{c.id === s.activeCaregiverId && <Icon name="check" />}</button>)}
    <Btn kind="plain" onClick={() => { onClose(); go(kind === 'child' ? 'children' : 'caregivers') }}>{tx('Düzenle', 'Edit')}</Btn><Btn kind="outline" onClick={onClose}>{tx('Kapat', 'Close')}</Btn></div></div></div>
}
import { useApp as useAppCtx } from './ui/ctx'

function Update() {
  const { needRefresh: [need], updateServiceWorker } = useRegisterSW({ onRegisteredSW(_u, r) { if (r) setInterval(() => void r.update().catch(() => {}), 3_600_000) } })
  const [ask, setAsk] = useState(false)
  if (!need) return null
  const form = () => !!document.querySelector('[role=dialog]')
  return <><button type="button" className="fixed inset-x-0 z-20 mx-auto flex min-h-12 w-[calc(100%-2rem)] max-w-[440px] items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-onprimary" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 8rem)' }} onClick={() => (form() ? setAsk(true) : void updateServiceWorker(true))}><Icon name="refresh" />{tx('Yeni sürüm hazır, yenile', 'A new version is ready. Refresh')}</button>
    {ask && <ConfirmDialog title={tx('Şimdi yenilensin mi?', 'Refresh now?')} text={tx('Kaydetmediğiniz form kaybolur.', 'An unsaved form will be lost.')} yes={tx('Yenile', 'Refresh')} no={tx('Sonra', 'Later')} onNo={() => setAsk(false)} onYes={() => void updateServiceWorker(true)} />}</>
}

export function App() {
  const s = useLiveQuery(() => db.settings.get('main'))
  const d = useData(s?.activeChildId)
  const now = useNow(30_000)
  const [fail, setFail] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const hidden = useRef(0)
  useEffect(() => {
    getSettings().catch(() => setFail(true))
    void navigator.storage?.persist?.().catch(() => {})
    addEventListener('pointerdown', unlockAudio, { passive: true })
    const f = () => { if (document.hidden) hidden.current = Date.now(); else if (hidden.current && Date.now() - hidden.current > 60_000) setUnlocked(false) }
    document.addEventListener('visibilitychange', f)
    return () => { removeEventListener('pointerdown', unlockAudio); document.removeEventListener('visibilitychange', f) }
  }, [])
  // Turning the PIN on must not lock the screen that shows the recovery code.
  useEffect(() => { if (s && !s.pin && !unlocked) setUnlocked(true) }, [s, unlocked])
  const night = !!s && (s.nightMode === 'on' || (s.nightMode === 'auto' && s.onboarded && inRange(formatHm(now, deviceTz()), s.nightStart, s.nightEnd)))
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = night ? 'night' : 'day'
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#1A1412' : '#FBF6F0')
  }, [night])
  if (fail) return <div className="shell justify-center p-6"><AlertBox level="critical" strong text={'Kayıt alanı açılamadı. Gizli gezinmede çalışmaz. Uygulamayı kapatıp yeniden açın. / Storage could not be opened. It does not work in private browsing. Close the app and open it again.'} /></div>
  if (!s || !d) return null
  setLang(s.language)
  document.documentElement.lang = s.language
  document.title = tx('Ateş, İlaç ve Beslenme Günlüğü', 'Fever, Medicine and Feeding Diary')
  const child = d.children.find(c => c.id === s.activeChildId) ?? d.children[0]
  return <>{s.pin && !unlocked ? <Lock s={s} onOpen={() => setUnlocked(true)} /> : !s.onboarded || !child ? <Onboarding key={String(s.onboarded)} s={s.onboarded ? { ...s, onboardingStep: 4 } : s} d={d} /> : child.id !== s.activeChildId ? <Fix id={child.id} /> : <Main s={s} d={d} child={child} night={night} />}<Update /></>
}
/** Selects an existing child if the stored choice no longer exists. */
function Fix({ id }: { id: string }) { useEffect(() => { void setSettings({ activeChildId: id }) }, [id]); return null }
