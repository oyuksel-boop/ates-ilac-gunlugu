import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { DISCLAIMER, LEVELS, alertText, day, getLang, pick, tx, when } from '../i18n'
import { FUTURE_TOLERANCE } from '../domain/rules'
import { MIN, deviceTz, formatHm, localInput, localToUtc } from '../domain/time'
import type { Warning } from '../domain/types'
import { Avatar, Icon, useBlobUrl } from './icons'
import { useApp } from './ctx'

export const Disclaimer = () => <p className="disclaimer">{DISCLAIMER[getLang() === 'tr' ? 0 : 1]}</p>

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'plain' | 'outline'; small?: boolean; icon?: string }
export const Btn = ({ kind = 'primary', small, icon, children, className = '', ...p }: BtnProps) =>
  <button type="button" {...p} className={`btn btn-${kind} ${small ? 'btn-small' : ''} ${className}`}>{icon && <Icon name={icon} size={small ? 20 : 24} />}{children}</button>

export const Card = ({ title, icon, children, action, className = '' }: { title?: string; icon?: string; children: ReactNode; action?: ReactNode; className?: string }) =>
  <section className={`card ${className}`}>
    {title && <div className="mb-2 flex items-center gap-2">{icon && <Icon name={icon} className="text-primary" />}<h2 className="flex-1">{title}</h2>{action}</div>}
    {children}
  </section>

export const Field = ({ label, hint, children, error }: { label: string; hint?: ReactNode; children: ReactNode; error?: string }) =>
  <div className="mt-4"><div className="mb-1.5 font-semibold">{label}</div>{children}
    {hint && <div className="mt-1 text-sm text-muted">{hint}</div>}
    {error && <div role="alert" className="mt-1 flex items-center gap-1 text-sm text-critical"><Icon name="caution" size={18} />{error}</div>}
  </div>

export function Input({ label, hint, value, onChange, error, suffix, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { label: string; hint?: ReactNode; value: string; onChange: (v: string) => void; error?: string; suffix?: string }) {
  const id = useId()
  return <div className="mt-4">
    <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
    <div className="flex items-center gap-2"><input id={id} className="input" autoComplete="off" value={value} onChange={e => onChange(e.target.value)} {...p} />{suffix && <span className="text-muted">{suffix}</span>}</div>
    {hint && <div className="mt-1 text-sm text-muted">{hint}</div>}
    {error && <div role="alert" className="mt-1 flex items-center gap-1 text-sm text-critical"><Icon name="caution" size={18} />{error}</div>}
  </div>
}
export function TextArea({ label, value, onChange, placeholder, maxLength = 2000 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  const id = useId()
  return <div className="mt-4"><label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label><textarea id={id} className="input" maxLength={maxLength} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>
}
/** Single choice as large buttons. Nothing is preselected unless the caller passes a value. */
export function Choice({ label, options, value, onChange, hint, swatch }: { label: string; options: Record<string, readonly [string, string]>; value?: string; onChange: (v: string) => void; hint?: string; swatch?: Record<string, string> }) {
  return <div className="mt-4"><div className="mb-1.5 font-semibold" id={label}>{label}</div>
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {Object.keys(options).map(k => <button type="button" key={k} className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
        {swatch && <span aria-hidden className="h-4 w-4 rounded-full border border-field" style={{ background: swatch[k] }} />}{value === k && <Icon name="check" size={18} />}{pick(options, k)}</button>)}
    </div>{hint && <div className="mt-1 text-sm text-muted">{hint}</div>}</div>
}
export function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="row py-2">
    <span className="flex-1"><span className="block">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
    <span aria-hidden className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-all ${on ? 'justify-end bg-primary' : 'border-2 border-field bg-soft'}`}><span className={`h-6 w-6 rounded-full ${on ? 'bg-onprimary' : 'bg-field'}`} /></span>
  </button>
}
/** Level is always shown by icon shape, word and colour together. */
export function AlertBox({ level, text, action, strong }: { level: string; text: ReactNode; action?: ReactNode; strong?: boolean }) {
  return <div className={`alert alert-${level}`} role={level === 'critical' || level === 'emergency' ? 'alert' : 'status'}>
    <Icon name={level} size={28} /><div className="min-w-0 flex-1"><div className="font-bold">{pick(LEVELS, level)}</div><div className={strong ? 'text-[1.0625rem]' : 'text-[0.9375rem]'}>{text}</div>{action}</div></div>
}
export const WarningBox = ({ w }: { w: Warning }) => <AlertBox level={w.level} strong text={alertText(w.code, w.params)} />
export const Empty = ({ text, scene, action }: { text: string; scene: 'night' | 'table' | 'diary'; action?: ReactNode }) =>
  <div className="py-5 text-center"><Scene_ name={scene} /><p className="mb-3 mt-2 text-muted">{text}</p>{action}</div>
import { Scene as Scene_ } from './icons'

export const LinkRow = ({ icon, label, sub, onClick, right, color }: { icon?: string; label: ReactNode; sub?: ReactNode; onClick?: () => void; right?: ReactNode; color?: string }) =>
  <button type="button" className="row py-2" onClick={onClick}>{icon && <Icon name={icon} color={color ? `var(--c-${color})` : 'var(--primary)'} />}
    <span className="min-w-0 flex-1"><span className="block break-words">{label}</span>{sub && <span className="block break-words text-sm text-muted">{sub}</span>}</span>{right}{onClick && <Icon name="next" size={20} className="text-muted" />}</button>

/** Full-height panel with a fixed title, scrolling content and the main action in thumb reach. */
export function Sheet({ title, onClose, children, footer, childStrip }: { title: string; onClose?: () => void; children: ReactNode; footer?: ReactNode; childStrip?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const app = useApp()
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [title])
  return <div className="fixed inset-0 z-30 bg-bg">
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="shell sheet outline-none" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <header className="flex items-center gap-2 py-2 pl-4 pr-2"><h1 className="flex-1 text-[1.375rem]">{title}</h1>
        {onClose && <button type="button" aria-label={tx('Kapat', 'Close')} className="flex h-11 w-11 items-center justify-center" onClick={onClose}><Icon name="close" /></button>}</header>
      {childStrip && app && <div className="mx-4 mb-1 flex items-center gap-2 rounded-2xl px-3 py-1.5 font-semibold" style={{ borderLeft: `6px solid var(--c-${app.child.color})`, background: 'var(--soft)' }}><Avatar child={app.child} size={30} />{app.child.name}{app.child.isDemo && <Demo />}</div>}
      <div className="scroll">{children}</div>
      {footer && <div className="space-y-2 px-4 py-2.5">{footer}</div>}
      <div style={{ paddingBottom: 'env(safe-area-inset-bottom)', background: 'var(--bg)' }}><Disclaimer /></div>
    </div></div>
}
export const Demo = () => <span className="rounded-md border border-field px-1.5 text-xs font-bold tracking-wide">DEMO</span>

export function ConfirmDialog({ title, text, yes, no, onYes, onNo, children, disabled }: { title: string; text?: ReactNode; yes: string; no?: string; onYes: () => void; onNo: () => void; children?: ReactNode; disabled?: boolean }) {
  return <div className="fade fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
    <div role="alertdialog" aria-modal="true" aria-label={title} className="card w-full max-w-[440px]"><h1 className="text-xl">{title}</h1>{text && <div className="mt-2">{text}</div>}{children}
      <div className="mt-4 space-y-2"><Btn onClick={onNo}>{no ?? tx('Vazgeç', 'Cancel')}</Btn><Btn kind="outline" disabled={disabled} onClick={onYes}>{yes}</Btn></div></div></div>
}

/** Time of the record. "Now" stays live until saving. */
export function useWhen(initial?: number) {
  const tz = deviceTz()
  const [at, setAt] = useState<number | undefined>(initial)
  const [text, setText] = useState(() => localInput(initial ?? Date.now(), tz))
  const [two, setTwo] = useState<number[]>()
  const [err, setErr] = useState<string>()
  const set = (t: number | undefined) => { setAt(t); setText(localInput(t ?? Date.now(), tz)); setTwo(undefined); setErr(undefined) }
  const typed = (v: string) => {
    setText(v)
    const c = localToUtc(v, tz)
    setTwo(c.length > 1 ? c : undefined)
    if (!c.length) { setErr(v ? tx('Saatler ileri alındığı için bu saat o gün yok.', 'This time does not exist that day because the clocks go forward.') : tx('Tarih ve saat girin.', 'Enter a date and time.')); return }
    setErr(c[0] > Date.now() + FUTURE_TOLERANCE ? alertText('FUTURE_TIME') : undefined)
    setAt(c[0])
  }
  const quick: [string, number | undefined][] = [[tx('Şimdi', 'Now'), undefined], ...[5, 15, 30, 60].map(m => [m === 60 ? tx('1 sa önce', '1 h ago') : tx(`${m} dk önce`, `${m} min ago`), m] as [string, number])]
  const el = <Field label={tx('Saat', 'Time')} error={err}>
    {initial === undefined && <div className="mb-2 flex flex-wrap gap-2">{quick.map(([l, m]) =>
      <button type="button" key={l} className="chip" aria-pressed={m === undefined ? at === undefined : undefined} onClick={() => set(m === undefined ? undefined : Date.now() - m * MIN)}>{l}</button>)}</div>}
    <input type="datetime-local" aria-label={tx('Tarih ve saat', 'Date and time')} className="input" value={text} max={localInput(Date.now() + FUTURE_TOLERANCE, tz)} onChange={e => typed(e.target.value)} />
    {two && <div className="mt-2"><p className="text-sm">{tx('Saatler geri alındığı için bu saat iki kez yaşanıyor. Hangisi?', 'The clocks go back, so this time happens twice. Which one?')}</p>
      <div className="mt-1 flex gap-2">{two.map((t, i) => <button type="button" key={t} className="chip" aria-pressed={at === t} onClick={() => setAt(t)}>{i ? tx('Değişimden sonra', 'After the change') : tx('Değişimden önce', 'Before the change')}</button>)}</div></div>}
  </Field>
  return { get: () => at ?? Date.now(), tz, error: err, el }
}
export function useWho(initial?: string, label = tx('Veren kişi', 'Given by')) {
  const { d, s } = useApp()
  const [who, setWho] = useState(initial ?? s.activeCaregiverId ?? d.caregivers[0]?.id ?? '')
  const el = <Field label={label}><div role="group" aria-label={label} className="flex flex-wrap gap-2">{d.caregivers.map(c =>
    <button type="button" key={c.id} className="chip" aria-pressed={who === c.id} onClick={() => setWho(c.id)}><span aria-hidden className="h-3 w-3 rounded-full" style={{ background: `var(--c-${c.color})` }} />{c.name}</button>)}</div></Field>
  return { who, el }
}
export const stamp = (at: number, tz: string) => `${day(at, tz)} ${formatHm(at, tz)}`
export const whenIn = (at: number, tz: string) => when(at, tz)

export function AudioPlayer({ blob }: { blob: Blob }) {
  const url = useBlobUrl(blob)
  return url ? <audio controls src={url} className="mt-2 w-full" /> : null
}
export function useRecorder() {
  const [blob, setBlob] = useState<Blob>()
  const [ms, setMs] = useState(0)
  const [rec, setRec] = useState<MediaRecorder>()
  const [err, setErr] = useState(false)
  useEffect(() => () => { rec?.stream.getTracks().forEach(t => t.stop()) }, [rec])
  const start = async () => {
    setErr(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const type = ['audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t))
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
      const parts: Blob[] = []
      const t0 = Date.now()
      r.ondataavailable = e => parts.push(e.data)
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setBlob(new Blob(parts, { type: r.mimeType })); setMs(Date.now() - t0); setRec(undefined) }
      r.start()
      setRec(r)
    } catch { setErr(true) }
  }
  const el = <Field label={tx('Sesli not', 'Voice note')} error={err ? tx('Mikrofon kullanılamadı. iPhone ayarlarından izin verebilirsiniz.', 'The microphone is not available. You can allow it in iPhone settings.') : undefined}>
    {rec ? <Btn kind="outline" icon="stop" onClick={() => rec.stop()}>{tx('Kaydı bitir', 'Stop recording')}</Btn>
      : blob ? <><AudioPlayer blob={blob} /><Btn kind="plain" small className="mt-2" icon="trash" onClick={() => setBlob(undefined)}>{tx('Sil', 'Remove')}</Btn></>
        : <Btn kind="plain" icon="mic" onClick={start}>{tx('Kaydet', 'Record')}</Btn>}
  </Field>
  return { blob, ms, recording: !!rec, el }
}
