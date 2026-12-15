import { useRef, useState, type ReactNode } from 'react'
import { deleteDemo, remove, restore, save, setSettings, wipeAll } from '../db/repo'
import { loadDemo } from '../db/demo'
import { isPositive, parseDecimal } from '../domain/decimal'
import { findTwins, possibleDuplicates, remap, ruleConflicts, type Dump, type RuleConflict, type Twin } from '../domain/merge'
import { deviceTz, localDate } from '../domain/time'
import type * as T from '../domain/types'
import { ago, dateStr, deg, num, stampDate, tx } from '../i18n'
import { applyMerge, createBackup, openBackup, readDump, type Opened } from '../services/backup'
import { BackupError, checkSecret, makePin } from '../services/crypto'
import { routineReminder, shareFile } from '../services/share'
import { useApp, type Screen } from '../ui/ctx'
import { AVATARS, Avatar, Icon } from '../ui/icons'
import { AlertBox, Btn, Card, Choice, ConfirmDialog, Demo, Field, Input, LinkRow, Sheet, Toggle, stamp } from '../ui/kit'
import { ageText } from './forms'
import { ColorPick, RuleSummary, TimeList } from './meds'

export const LANGS = { tr: ['Türkçe', 'Türkçe'], en: ['English', 'English'] } as const
export const COUNTRIES = { GB: ['Birleşik Krallık (999, NHS 111)', 'United Kingdom (999, NHS 111)'], TR: ['Türkiye (112)', 'Türkiye (112)'] } as const

export function SettingsHome() {
  const { s, d, go } = useApp()
  const row = (icon: string, label: string, to: Screen, sub?: string) => <LinkRow icon={icon} label={label} sub={sub} onClick={() => go(to)} />
  return <div className="space-y-3 pt-1">
    <div className="card divide py-1">{row('user', tx('Çocuklar', 'Children'), 'children', d.children.map(c => c.name).join(', '))}{row('user', tx('Bakıcılar', 'Caregivers'), 'caregivers', d.caregivers.map(c => c.name).join(', '))}{row('syrup', tx('İlaçlar', 'Medicines'), 'meds', d.meds.filter(m => m.active).map(m => m.name).join(', '))}</div>
    <div className="card divide py-1">{row('caution', tx('Uyarı eşikleri', 'Alert settings'), 'thresholds', `${tx('Ateş', 'Fever')}: ${deg(s.feverThresholdC, s.tempUnit)}`)}{row('bell', tx('Hatırlatıcılar ve sesler', 'Reminders and sounds'), 'reminders')}{row('moon', tx('Gece modu', 'Night mode'), 'display')}{row('settings', tx('Dil, ülke, birimler', 'Language, country, units'), 'units')}</div>
    <div className="card divide py-1">{row('share', tx('Yedek al ve geri yükle', 'Back up and restore'), 'backup', s.lastBackupAt ? `${tx('Son yedek', 'Last backup')}: ${ago(Date.now() - s.lastBackupAt)}` : tx('Henüz yedek yok', 'No backup yet'))}{row('lock', tx('PIN kilidi', 'PIN lock'), 'pin', s.pin ? tx('Açık', 'On') : tx('Kapalı', 'Off'))}{row('trash', tx('Demo ve veri silme', 'Demo and deleting data'), 'data')}{row('info', tx('Hakkında', 'About'), 'about')}</div>
  </div>
}

async function shrink(file: File): Promise<Blob> {
  const b = await createImageBitmap(file)
  const n = Math.min(b.width, b.height)
  const c = document.createElement('canvas')
  c.width = c.height = 320
  c.getContext('2d')!.drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 320, 320)
  return new Promise((ok, no) => c.toBlob(x => (x ? ok(x) : no(new Error('image'))), 'image/jpeg', 0.85))
}
/** Shared by first-time setup and settings. Redrawing the photo also removes its metadata. */
export function ChildFields({ edit, onSaved, label }: { edit?: T.Child; onSaved: (c: T.Child) => void; label?: string }) {
  const [c, set] = useState({ name: edit?.name ?? '', birthDate: edit?.birthDate ?? '', color: edit?.color ?? 'teal', avatar: edit?.avatar ?? 'bear', photo: edit?.photo, allergies: edit?.allergies ?? '', conditions: edit?.conditions ?? '', specialDiet: edit?.specialDiet ?? '' })
  const [kg, setKg] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const today = localDate(Date.now(), deviceTz())
  const p = (x: Partial<typeof c>) => set(v => ({ ...v, ...x }))
  const submit = async () => {
    const e: Record<string, string> = {}
    if (!c.name.trim()) e.name = tx('Adı yazın.', 'Enter a name.')
    if (!c.birthDate || c.birthDate > today || c.birthDate < '1950') e.birth = tx('Doğum tarihini girin.', 'Enter the date of birth.')
    if (kg && !isPositive(kg)) e.kg = tx('Kiloyu rakamla girin.', 'Enter the weight as a number.')
    setErr(e)
    if (Object.keys(e).length) return
    const t = (x: string) => x.trim() || undefined
    const r = await save<T.Child>('children', { ...edit, ...c, name: c.name.trim(), allergies: t(c.allergies), conditions: t(c.conditions), specialDiet: t(c.specialDiet) })
    if (kg) await save<T.Weight>('weights', { childId: r.id, date: today, kg: parseDecimal(kg)! })
    onSaved(r)
  }
  return <div>
    <div className="flex justify-center pt-2"><Avatar child={c} size={88} /></div>
    <Input label={tx('Ad', 'Name')} value={c.name} onChange={v => p({ name: v })} maxLength={40} error={err.name} />
    <Input label={tx('Doğum tarihi', 'Date of birth')} type="date" max={today} value={c.birthDate} onChange={v => p({ birthDate: v })} error={err.birth} />
    <Field label={tx('Renk', 'Colour')}><ColorPick value={c.color} onChange={v => p({ color: v })} icon="user" /></Field>
    <Field label={tx('Avatar', 'Avatar')}><div className="flex flex-wrap gap-2">{AVATARS.map((a, i) => <button type="button" key={a} aria-label={`Avatar ${i + 1}`} aria-pressed={!c.photo && c.avatar === a} className="chip p-1.5" onClick={() => p({ avatar: a, photo: undefined })}><Avatar child={{ avatar: a, color: c.color }} size={40} /></button>)}
      <label className="chip cursor-pointer">{tx('Fotoğraf seç', 'Choose photo')}<input type="file" accept="image/*" className="sr-only" onChange={async e => { const f = e.target.files?.[0]; if (f) try { p({ photo: await shrink(f) }) } catch { setErr({ photo: tx('Fotoğraf açılamadı.', 'The photo could not be opened.') }) } }} /></label></div>{err.photo && <p role="alert" className="text-sm text-critical">{err.photo}</p>}</Field>
    <Input label={tx('Güncel kilo, kg (isteğe bağlı)', 'Current weight, kg (optional)')} inputMode="decimal" value={kg} onChange={setKg} error={err.kg} hint={tx('Yalnızca profil bilgisidir. Hiçbir doz hesabında kullanılmaz.', 'Profile information only. It is never used for any dose.')} />
    <Input label={tx('Alerji', 'Allergies')} value={c.allergies} onChange={v => p({ allergies: v })} maxLength={300} />
    <Input label={tx('Kronik hastalık', 'Long-term conditions')} value={c.conditions} onChange={v => p({ conditions: v })} maxLength={300} />
    <Input label={tx('Özel beslenme düzeni', 'Special diet')} value={c.specialDiet} onChange={v => p({ specialDiet: v })} maxLength={300} />
    <Btn className="mt-5" onClick={submit}>{label ?? tx('Kaydet', 'Save')}</Btn>
  </div>
}
export function Children() {
  const { d, s, toast } = useApp()
  const [edit, setEdit] = useState<T.Child | 'new'>()
  const [arch, setArch] = useState<T.Child>()
  if (edit) return <Sheet title={edit === 'new' ? tx('Yeni çocuk', 'New child') : edit.name} onClose={() => setEdit(undefined)}>
    <ChildFields edit={edit === 'new' ? undefined : edit} onSaved={async c => { if (edit === 'new') { const { templateMeds } = await import('../db/repo'); for (const m of templateMeds(c.id, s.language)) await save('medications', m) } setEdit(undefined); toast(tx('Kaydedildi', 'Saved')) }} />
    {edit !== 'new' && edit.id === s.activeChildId && d.weights.length > 0 && <Field label={tx('Kilo geçmişi', 'Weight history')}><ul className="divide">{[...d.weights].reverse().map(w => <li key={w.id} className="flex items-center py-2"><span className="flex-1">{dateStr(w.date)}: <b>{num(w.kg)} kg</b></span><button type="button" aria-label={tx('Kilo kaydını sil', 'Delete weight')} className="flex h-11 w-11 items-center justify-center" onClick={async () => { await remove('weights', w.id); toast(tx('Silindi', 'Deleted'), () => restore('weights', w.id)) }}><Icon name="trash" size={20} /></button></li>)}</ul></Field>}
    {edit !== 'new' && d.children.length > 1 && <Btn kind="outline" className="mt-4" onClick={() => setArch(edit)}>{tx('Profili arşivle', 'Archive profile')}</Btn>}
    {arch && <ConfirmDialog title={tx('Profil arşivlensin mi?', 'Archive this profile?')} text={tx('Kayıtlar silinmez, çocuk listeden kalkar.', 'Records are kept. The child leaves the list.')} yes={tx('Arşivle', 'Archive')} onNo={() => setArch(undefined)} onYes={async () => { await save<T.Child>('children', { ...arch, archived: true }); if (s.activeChildId === arch.id) await setSettings({ activeChildId: d.children.find(c => c.id !== arch.id)?.id }); setArch(undefined); setEdit(undefined) }} />}
  </Sheet>
  return <div className="space-y-3 pt-1"><div className="card divide py-1">{d.children.map(c => <button type="button" key={c.id} className="row py-2" onClick={() => setEdit(c)}><Avatar child={c} /><span className="flex-1"><b>{c.name}</b><span className="block text-sm text-muted">{ageText(c.birthDate)}</span></span>{c.isDemo && <Demo />}<Icon name="next" size={20} /></button>)}</div><Btn icon="plus" onClick={() => setEdit('new')}>{tx('Çocuk ekle', 'Add a child')}</Btn></div>
}
export function Caregivers() {
  const { d, s, toast } = useApp()
  const [name, setName] = useState('')
  const [color, setColor] = useState('blue')
  const add = async () => { if (!name.trim()) return; const c = await save<T.Caregiver>('caregivers', { name: name.trim(), color }); if (!d.caregivers.length) await setSettings({ activeCaregiverId: c.id }); setName('') }
  return <div className="space-y-3 pt-1"><div className="card divide py-1">{d.caregivers.map(c => <div key={c.id} className="row"><span aria-hidden className="h-4 w-4 rounded-full" style={{ background: `var(--c-${c.color})` }} /><span className="flex-1">{c.name}{c.id === s.activeCaregiverId && <span className="block text-sm text-muted">{tx('Şu an kullanan', 'Using now')}</span>}</span>
    {d.caregivers.length > 1 && <button type="button" aria-label={`${c.name}: ${tx('listeden kaldır', 'remove')}`} className="flex h-11 w-11 items-center justify-center" onClick={async () => { await save<T.Caregiver>('caregivers', { ...c, archived: true }); if (c.id === s.activeCaregiverId) await setSettings({ activeCaregiverId: d.caregivers.find(x => x.id !== c.id)!.id }); toast(tx('Listeden kaldırıldı. Eski kayıtlarda adı durur.', 'Removed from the list. Old records keep the name.'), () => save('caregivers', c)) }}><Icon name="trash" size={20} /></button>}</div>)}</div>
    <Card title={tx('Bakıcı ekle', 'Add a caregiver')}><Input label={tx('Ad', 'Name')} value={name} onChange={setName} maxLength={30} /><Field label={tx('Renk', 'Colour')}><ColorPick value={color} onChange={setColor} icon="user" /></Field><Btn className="mt-4" disabled={!name.trim()} onClick={add}>{tx('Ekle', 'Add')}</Btn></Card></div>
}

/** Empty alert values mean the alert stays off. */
export function ThresholdFields({ s, onSaved, label }: { s: T.Settings; onSaved: () => void; label?: string }) {
  const toU = (c: number) => (s.tempUnit === 'C' ? c : Math.round((c * 9 / 5 + 32) * 10) / 10)
  const [f, setF] = useState(num(toU(s.feverThresholdC)))
  const [u, setU] = useState(num(s.urineGapHours))
  const [p, setP] = useState(num(s.fluidDropPercent))
  const [n, setN] = useState(num(s.newFoodWindowHours))
  const [err, setErr] = useState<Record<string, string>>({})
  const submit = async () => {
    const e: Record<string, string> = {}
    const N = (x: string) => Number(parseDecimal(x) ?? NaN)
    const c = s.tempUnit === 'C' ? N(f) : Math.round(((N(f) - 32) * 5 / 9) * 10) / 10
    if (!(c >= 37 && c <= 39)) e.f = `${num(toU(37))}–${num(toU(39))}°${s.tempUnit}`
    if (u && !(N(u) > 0 && N(u) <= 72)) e.u = tx('0 ile 72 arasında bir sayı girin veya boş bırakın.', 'Enter a number between 0 and 72, or leave it empty.')
    if (p && !(N(p) > 0 && N(p) < 100)) e.p = tx('0 ile 100 arasında bir sayı girin veya boş bırakın.', 'Enter a number between 0 and 100, or leave it empty.')
    if (!(N(n) > 0 && N(n) <= 336)) e.n = tx('1 ile 336 arasında bir saat girin.', 'Enter hours between 1 and 336.')
    setErr(e)
    if (Object.keys(e).length) return
    const gap = u ? N(u) : undefined
    await setSettings({ feverThresholdC: c, urineGapHours: gap, urineGapSetAt: gap !== s.urineGapHours ? Date.now() : s.urineGapSetAt, fluidDropPercent: p ? N(p) : undefined, newFoodWindowHours: N(n) })
    onSaved()
  }
  return <div><AlertBox level="info" text={tx('Bu değerleri doktorunuzla belirleyebilirsiniz. Boş bırakılan uyarı çalışmaz.', 'You can decide these values with your doctor. An alert left empty does not run.')} />
    <Input label={tx('Ateş sayılacak sıcaklık', 'Temperature counted as fever')} inputMode="decimal" suffix={`°${s.tempUnit}`} value={f} onChange={setF} error={err.f} hint={tx('39°C ve üzeri uyarısı ile 3 aydan küçük bebek uyarısı bu ayardan zayıflamaz.', 'The alerts for 39°C and above, and for babies under 3 months, are not weakened by this setting.')} />
    <Input label={tx('Kaç saat idrar kaydı olmazsa uyarılsın?', 'Alert after how many hours without a urine record?')} inputMode="decimal" suffix={tx('saat', 'hours')} placeholder={tx('Kapalı', 'Off')} value={u} onChange={setU} error={err.u} hint={tx('Yalnızca uygulama açıkken denetlenir.', 'Checked only while the app is open.')} />
    <Input label={tx('Sıvı, önceki 3 güne göre yüzde kaç azalırsa uyarılsın?', 'Alert when fluids fall by what percentage compared with the 3 days before?')} inputMode="decimal" suffix="%" placeholder={tx('Kapalı', 'Off')} value={p} onChange={setP} error={err.p} />
    <Input label={tx('Yeni gıdadan sonra kaç saatlik kayıtlar birlikte gösterilsin?', 'Show records together for how many hours after a new food?')} inputMode="numeric" suffix={tx('saat', 'hours')} value={n} onChange={setN} error={err.n} />
    <Btn className="mt-5" onClick={submit}>{label ?? tx('Kaydet', 'Save')}</Btn></div>
}
export function Thresholds() { const { s, toast } = useApp(); return <ThresholdFields s={s} onSaved={() => toast(tx('Kaydedildi', 'Saved'))} /> }

export function Reminders() {
  const { d, s, child, toast, go } = useApp()
  const kinds: ['water' | 'meal', string, string][] = [['water', tx('Su', 'Water'), 'cup'], ['meal', tx('Öğün', 'Meal'), 'bowl']]
  return <div className="space-y-3 pt-1">
    <AlertBox level="info" text={tx('Uygulama kapalıyken uyarıyı iPhone Takvimi verir. Takvime eklenen saati buradan değiştirirseniz eskisini Takvim’den silin.', 'When the app is closed, the iPhone Calendar gives the alert. If you change a time here, delete the old one in Calendar.')} />
    <Card title={tx('İlaçlar', 'Medicines')} icon="syrup"><p className="text-[0.9375rem]">{tx('Her doz kaydından sonra “Takvime hatırlatıcı ekle” çıkar. Belirli saatlerde verilen ilaçların günlük saatlerini ilacın sayfasından ekleyin.', 'After each dose record you can choose “Add a calendar reminder”. For medicines given at set times, add the daily times on the medicine’s page.')}</p><Btn small kind="outline" className="mt-2" onClick={() => go('meds')}>{tx('İlaçlara git', 'Go to medicines')}</Btn></Card>
    {kinds.map(([k, l, icon]) => <Routine key={k + child.id} kind={k} label={l} icon={icon} edit={d.reminders.find(r => r.kind === k)} />)}
    <Card title={tx('Takvimde görünen başlık', 'Title shown in the calendar')}><Choice label="" options={{ neutral: ['Günlük hatırlatması', 'Diary reminder'], withName: ['İlaç adıyla', 'With medicine name'] }} value={s.calendarTitle} onChange={v => setSettings({ calendarTitle: v as T.Settings['calendarTitle'] })} hint={tx('Takviminiz iCloud, Google veya iş hesabıyla eşitleniyorsa ilaç adı oraya da gider. Çocuğun adı hiçbir zaman yazılmaz.', 'If your calendar syncs with iCloud, Google or a work account, the medicine name goes there too. The child’s name is never included.')} /></Card>
    <Card title={tx('Uygulama içi', 'In the app')}><div className="divide"><Toggle label={tx('Aralık dolunca ses', 'Sound when an interval ends')} hint={tx('Yalnızca uygulama açıkken', 'Only while the app is open')} on={s.soundsOn} onChange={v => setSettings({ soundsOn: v })} />
      <Toggle label={tx('Sessiz saatler', 'Quiet hours')} hint={tx('Acil ve kritik uyarılar yine görünür', 'Emergency and critical alerts still appear')} on={s.quietEnabled} onChange={v => setSettings({ quietEnabled: v })} />
      {s.quietEnabled && <div className="grid grid-cols-2 gap-3 pb-3"><Input label={tx('Başlangıç', 'From')} type="time" value={s.quietStart} onChange={v => v && setSettings({ quietStart: v })} /><Input label={tx('Bitiş', 'To')} type="time" value={s.quietEnd} onChange={v => v && setSettings({ quietEnd: v })} /></div>}
      {'setAppBadge' in navigator && <Toggle label={tx('İkonda sayı göster', 'Show a number on the icon')} hint={tx('Aralığı dolan ilaç sayısı. Yalnızca uygulama açılınca güncellenir. iPhone bunun için bildirim izni ister, uygulama bildirim göndermez.', 'Number of medicines whose interval has ended. Updated only when the app is opened. iPhone asks for notification permission for this. The app sends no notifications.')} on={s.badgeOn} onChange={async v => {
        if (v && 'Notification' in window && (await Notification.requestPermission()) !== 'granted') { toast(tx('İzin verilmedi', 'Permission was not given')); return }
        await setSettings({ badgeOn: v })
        if (!v) await navigator.clearAppBadge?.()
      }} />}</div></Card></div>
}
function Routine({ kind, label, icon, edit }: { kind: 'water' | 'meal'; label: string; icon: string; edit?: T.Reminder }) {
  const { s, child, toast } = useApp()
  const [times, setTimes] = useState(edit?.localTimes ?? [])
  const add = async () => {
    const localTimes = [...new Set(times.filter(Boolean))].sort()
    const r = await save<T.Reminder>('reminders', { ...edit, childId: child.id, kind, localTimes, tz: deviceTz() })
    if (localTimes.length && (await shareFile(routineReminder(s, r))) !== 'cancelled') toast(tx('Takvim’de göründüğünü kontrol edin.', 'Check that it appears in Calendar.'))
  }
  return <Card title={label} icon={icon}><TimeList times={times} onChange={setTimes} />{(times.some(Boolean) || !!edit?.localTimes.length) && <Btn className="mt-3" icon="calendar" onClick={add}>{times.some(Boolean) ? tx('Kaydet ve takvime ekle', 'Save and add to calendar') : tx('Kaydet', 'Save')}</Btn>}</Card>
}
export function Display() {
  const { s } = useApp()
  return <Card><Choice label={tx('Gece modu', 'Night mode')} options={{ auto: ['Saate göre', 'By time'], on: ['Açık', 'On'], off: ['Kapalı', 'Off'] }} value={s.nightMode} onChange={v => setSettings({ nightMode: v as T.Settings['nightMode'] })} hint={tx('Sıcak tonlu koyu ekran ve büyük yazı.', 'A warm dark screen with larger text.')} />
    {s.nightMode === 'auto' && <div className="grid grid-cols-2 gap-3"><Input label={tx('Başlangıç', 'From')} type="time" value={s.nightStart} onChange={v => v && setSettings({ nightStart: v })} /><Input label={tx('Bitiş', 'To')} type="time" value={s.nightEnd} onChange={v => v && setSettings({ nightEnd: v })} /></div>}</Card>
}
export function Units() {
  const { s } = useApp()
  const [ml, setMl] = useState(num(s.scoopMl))
  const bad = !!ml && !isPositive(ml)
  return <Card><Choice label={tx('Dil', 'Language')} options={LANGS} value={s.language} onChange={v => setSettings({ language: v as 'tr' })} />
    <Choice label={tx('Ülke (acil numaralar)', 'Country (emergency numbers)')} options={COUNTRIES} value={s.country} onChange={v => setSettings({ country: v as 'GB' })} />
    <Choice label={tx('Sıcaklık', 'Temperature')} options={{ C: ['°C', '°C'], F: ['°F', '°F'] }} value={s.tempUnit} onChange={v => setSettings({ tempUnit: v as 'C' })} />
    <Input label={tx('1 mama ölçeği kaç ml?', 'How many ml is 1 scoop of formula?')} inputMode="decimal" suffix="ml" value={ml} onChange={v => { setMl(v); if (!v || isPositive(v)) void setSettings({ scoopMl: v ? parseDecimal(v)! : undefined }) }} error={bad ? tx('Sıfırdan büyük bir sayı girin.', 'Enter a number above zero.') : undefined} hint={tx('Boşsa ölçek kayıtları ml toplamına katılmaz. İlaç ölçüsü değildir.', 'If empty, scoops are not added to the ml total. This is not a medicine measure.')} /></Card>
}
export function Pin() {
  const { s, toast } = useApp()
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [code, setCode] = useState<string>()
  const [err, setErr] = useState<string>()
  const pinInput = (label: string, v: string, set: (x: string) => void) => <Input label={label} type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={v} onChange={x => set(x.replace(/\D/g, ''))} />
  if (code) return <Card title={tx('Kurtarma kodunuz', 'Your recovery code')}><p className="num select-text py-3 text-center text-3xl tracking-widest">{code}</p><p>{tx('Bu kodu telefon dışında bir yere yazın. PIN unutulursa tek çıkış yolu budur ve bir daha gösterilmez.', 'Write this code somewhere outside the phone. It is the only way in if the PIN is forgotten, and it will not be shown again.')}</p><Btn className="mt-4" onClick={() => setCode(undefined)}>{tx('Yazdım', 'I have written it down')}</Btn></Card>
  return <Card title={s.pin ? tx('PIN açık', 'PIN is on') : tx('PIN belirle', 'Set a PIN')}><p className="text-[0.9375rem]">{tx('PIN yalnızca ekranı kilitler, kayıtları şifrelemez. Telefonunuzun kendi parolası da açık olsun. Acil arama düğmeleri kilit ekranında da görünür.', 'The PIN only locks the screen. It does not encrypt the records. Keep your phone passcode on too. Emergency call buttons stay visible on the lock screen.')}</p>
    {s.pin ? <>{pinInput(tx('Şu anki PIN', 'Current PIN'), a, setA)}{err && <p role="alert" className="mt-1 text-critical">{err}</p>}<Btn kind="outline" className="mt-4" onClick={async () => { if (await checkSecret(a, s.pin!.salt, s.pin!.hash)) { await setSettings({ pin: undefined }); setA(''); setErr(undefined); toast(tx('PIN kapatıldı', 'PIN turned off')) } else setErr(tx('PIN yanlış.', 'Wrong PIN.')) }}>{tx('PIN’i kapat', 'Turn off the PIN')}</Btn></>
      : <>{pinInput(tx('Yeni PIN (4–8 rakam)', 'New PIN (4–8 digits)'), a, setA)}{pinInput(tx('PIN’i tekrar girin', 'Enter it again'), b, setB)}{err && <p role="alert" className="mt-1 text-critical">{err}</p>}<Btn className="mt-4" onClick={async () => { if (a.length < 4 || a !== b) { setErr(a.length < 4 ? tx('En az 4 rakam girin.', 'Enter at least 4 digits.') : tx('PIN’ler aynı değil.', 'The PINs do not match.')); return } const r = await makePin(a); await setSettings({ pin: r.pin }); setA(''); setB(''); setErr(undefined); setCode(r.recovery) }}>{tx('PIN’i aç', 'Turn on the PIN')}</Btn></>}</Card>
}

export function Backup() {
  const { s, d, toast } = useApp()
  const [p1, set1] = useState('')
  const [p2, set2] = useState('')
  const [file, setFile] = useState<File>()
  const [err, setErr] = useState<string>()
  const [busy, setBusy] = useState(false)
  const dups = possibleDuplicates(d.doses)
  return <div className="space-y-3 pt-1">
    <Card title={tx('Yedek al', 'Back up')} icon="share"><p className="text-[0.9375rem]">{tx('Tüm kayıtlar tek bir parolalı dosyada toplanır. Telefon dışında bir yerde saklayın. Aynı dosyayla kayıtlar başka bir telefona da geçer.', 'All records go into one password-protected file. Keep it somewhere outside the phone. The same file can move records to another phone.')}</p>
      {!file ? <><Input label={tx('Yedek parolası', 'Backup password')} type="password" autoComplete="new-password" value={p1} onChange={set1} hint={tx('En az 8 karakter. Unutulursa dosya açılamaz.', 'At least 8 characters. If forgotten, the file cannot be opened.')} /><Input label={tx('Parolayı tekrar girin', 'Enter the password again')} type="password" autoComplete="new-password" value={p2} onChange={set2} />{err && <p role="alert" className="mt-1 text-critical">{err}</p>}
        <Btn className="mt-4" disabled={busy} onClick={async () => { if (p1.length < 8 || p1 !== p2) { setErr(p1.length < 8 ? tx('En az 8 karakter girin.', 'Enter at least 8 characters.') : tx('Parolalar aynı değil.', 'The passwords do not match.')); return } setErr(undefined); setBusy(true); try { setFile(await createBackup(p1)) } catch { setErr(tx('Yedek hazırlanamadı.', 'The backup could not be made.')) } setBusy(false) }}>{busy ? tx('Hazırlanıyor…', 'Preparing…') : tx('Yedeği hazırla', 'Prepare backup')}</Btn></>
        : <><p className="mt-3 break-words font-semibold">{file.name}</p><Btn className="mt-3" icon="share" onClick={async () => { const r = await shareFile(file); if (r === 'cancelled') return; await setSettings({ lastBackupAt: Date.now(), backupSnoozedUntil: undefined }); setFile(undefined); set1(''); set2(''); toast(tx('Yedek dosyası kaydedildi', 'Backup file saved')) }}>{tx('Dosyayı kaydet veya paylaş', 'Save or share the file')}</Btn></>}
      {s.lastBackupAt && <p className="mt-3 text-sm text-muted">{tx('Son yedek', 'Last backup')}: {stampDate(s.lastBackupAt)}</p>}</Card>
    <Card title={tx('Geri yükle veya birleştir', 'Restore or merge')} icon="refresh"><Restore onDone={m => toast(m)} /></Card>
    {dups.length > 0 && <Card title={tx('Olası tekrar dozlar', 'Possible duplicate doses')} icon="caution"><p className="text-sm text-muted">{tx('İki telefonda birbirine yakın girilmiş kayıtlar. Aynı doz ise birini Zaman Çizelgesi’nden silin.', 'Records entered close together on two phones. If they are the same dose, delete one in the Timeline.')}</p>{dups.map(([a, b]) => <p key={a.id + b.id} className="mt-1">{a.ruleSnapshot.name}: {stamp(a.at, a.tz)} / {stamp(b.at, b.tz)}</p>)}</Card>}
  </div>
}
export function Restore({ onDone, fresh }: { onDone: (msg: string) => void; fresh?: boolean }) {
  const [file, setFile] = useState<File>()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [st, setSt] = useState<{ o: Opened; local: Dump; twins: Twin[]; yes: Set<string> }>()
  const [con, setCon] = useState<{ inc: Dump; list: RuleConflict[]; pick: Record<string, 'local' | 'incoming'>; o: Opened }>()
  const finish = async (inc: Dump, pick: Record<string, 'local' | 'incoming'>, o: Opened) => {
    setBusy(true)
    try {
      const r = await applyMerge(inc, pick, fresh ? o.settings : undefined)
      setSt(undefined); setCon(undefined); setFile(undefined); setPw('')
      onDone(tx(`${r.added} kayıt eklendi, ${r.updated} güncellendi, ${r.unchanged} değişmedi`, `${r.added} added, ${r.updated} updated, ${r.unchanged} unchanged`))
    } catch { setErr(tx('Geri yükleme yapılamadı. Kayıtlarınız değişmedi.', 'Restore failed. Your records were not changed.')) }
    setBusy(false)
  }
  const step2 = async (o: Opened, local: Dump, twins: Twin[]) => {
    const inc = remap(o.tables, twins)
    const list = ruleConflicts(local, inc)
    if (list.length) setCon({ inc, list, pick: {}, o }); else await finish(inc, {}, o)
  }
  const load = async () => {
    if (!file) { setErr(tx('Önce dosyayı seçin.', 'Choose the file first.')); return }
    setBusy(true); setErr(undefined)
    try {
      const o = await openBackup(file, pw)
      const local = await readDump()
      const twins = findTwins(local, o.tables)
      if (twins.length) setSt({ o, local, twins, yes: new Set(twins.map(t => t.incomingId)) }); else await step2(o, local, [])
    } catch (e) {
      const k = e instanceof BackupError ? e.kind : ''
      setErr(k === 'password' ? tx('Parola yanlış veya dosya bozuk. Kayıtlarınız değişmedi.', 'Wrong password or damaged file. Your records were not changed.') : k === 'version' ? tx('Bu yedek daha yeni bir sürümden. Önce uygulamayı güncelleyin.', 'This backup is from a newer version. Update the app first.') : tx('Bu dosya bir yedek dosyası değil.', 'This is not a backup file.'))
    }
    setBusy(false)
  }
  if (con) return <div><p>{tx('Bu ilaçların kuralları iki tarafta farklı. Hangisi geçerli?', 'The rules for these medicines differ. Which is correct?')}</p>{con.list.map(c => <div key={c.id} className="mt-3"><b>{c.local.name}</b>{(['local', 'incoming'] as const).map(k => <button type="button" key={k} className="chip mt-2 block w-full" aria-pressed={con.pick[c.id] === k} onClick={() => setCon({ ...con, pick: { ...con.pick, [c.id]: k } })}><span className="block font-semibold">{k === 'local' ? tx('Bu telefondaki', 'On this phone') : tx('Yedekteki', 'In the backup')}</span><RuleSummary med={c[k]} /></button>)}</div>)}<Btn className="mt-4" disabled={busy || con.list.some(c => !con.pick[c.id])} onClick={() => finish(con.inc, con.pick, con.o)}>{tx('Birleştir', 'Merge')}</Btn></div>
  const kind = { children: tx('çocuk', 'child'), caregivers: tx('bakıcı', 'caregiver'), medications: tx('ilaç', 'medicine') }
  if (st) return <div><p>{tx('Bunlar iki telefonda ayrı oluşturulmuş. Aynı olanları işaretli bırakın, kayıtları tek yerde toplanır.', 'These were created separately on two phones. Keep the ones that are the same ticked, and their records are combined.')}</p><div className="mt-2 space-y-2">{st.twins.map(t => <button type="button" key={t.incomingId} className="chip w-full" aria-pressed={st.yes.has(t.incomingId)} onClick={() => { const yes = new Set(st.yes); if (!yes.delete(t.incomingId)) yes.add(t.incomingId); setSt({ ...st, yes }) }}><Icon name={st.yes.has(t.incomingId) ? 'check' : 'close'} size={20} />{t.name} ({kind[t.table]})</button>)}</div><Btn className="mt-4" disabled={busy} onClick={() => step2(st.o, st.local, st.twins.filter(t => st.yes.has(t.incomingId)))}>{tx('Devam', 'Continue')}</Btn></div>
  return <div><p className="text-[0.9375rem]">{tx('Var olan kayıtlar silinmez. Yeni kayıtlar eklenir, aynı kayıtlar tekrarlanmaz.', 'Existing records are kept. New ones are added and the same records are not repeated.')}</p>
    <label className="btn btn-outline mt-3 cursor-pointer break-all">{file ? file.name : tx('Yedek dosyasını seç', 'Choose backup file')}<input type="file" className="sr-only" data-testid="backup-file" onChange={e => { setFile(e.target.files?.[0]); setErr(undefined) }} /></label>
    <Input label={tx('Dosyanın parolası', 'File password')} type="password" autoComplete="off" value={pw} onChange={setPw} />{err && <p role="alert" className="mt-1 text-critical">{err}</p>}
    <Btn className="mt-4" disabled={busy} onClick={load}>{busy ? tx('Açılıyor…', 'Opening…') : tx('Geri yükle', 'Restore')}</Btn></div>
}
export function DataScreen() {
  const { d, child, toast } = useApp()
  const [ask, setAsk] = useState(false)
  const [typed, setTyped] = useState('')
  const busy = useRef(false)
  const demo = d.children.some(c => c.isDemo)
  const run = (f: () => Promise<void>, m: string) => async () => { if (busy.current) return; busy.current = true; try { await f(); toast(m) } finally { busy.current = false } }
  return <div className="space-y-3 pt-1"><Card title={tx('Demo verisi', 'Demo data')}><p className="mb-3 text-[0.9375rem]">{tx('Tamamen hayali bir çocuk ve kayıtlar ekler. Kendi kayıtlarınıza karışmaz, yedeğe girmez.', 'Adds an entirely fictional child and records. It does not mix with your records or enter backups.')}</p>{demo ? <Btn kind="outline" onClick={run(deleteDemo, tx('Demo verisi silindi', 'Demo data deleted'))}>{tx('Demo verisini sil', 'Delete demo data')}</Btn> : <Btn kind="plain" onClick={run(() => loadDemo(), tx('Demo verisi yüklendi', 'Demo data loaded'))}>{tx('Demo verisi yükle', 'Load demo data')}</Btn>}</Card>
    <Card title={tx('Tüm verileri sil', 'Delete all data')}><p className="mb-3 text-[0.9375rem]">{tx('Bu telefondaki bütün kayıtlar kalıcı olarak silinir. Önce yedek alın.', 'All records on this phone are permanently deleted. Back up first.')}</p><Btn kind="outline" icon="trash" onClick={() => setAsk(true)}>{tx('Tüm verileri sil', 'Delete all data')}</Btn></Card>
    {ask && <ConfirmDialog title={tx('Her şey silinsin mi?', 'Delete everything?')} text={tx(`Geri alınamaz. Onaylamak için “${child.name}” yazın.`, `This cannot be undone. Type “${child.name}” to confirm.`)} yes={tx('Kalıcı olarak sil', 'Delete permanently')} disabled={typed.trim() !== child.name} onNo={() => setAsk(false)} onYes={async () => { await wipeAll(); location.replace(location.pathname) }}><Input label={tx('Çocuğun adı', 'Child’s name')} value={typed} onChange={setTyped} /></ConfirmDialog>}</div>
}
export function About() {
  const items: [string, string][] = [
    [tx('Ne yapar?', 'What it does'), tx('Girdiğiniz kayıtları tutar, girdiğiniz kurallara göre sayaç ve uyarı gösterir.', 'It keeps the records you enter and shows counters and alerts based on the rules you enter.')],
    [tx('Ne yapmaz?', 'What it does not do'), tx('Doz hesaplamaz veya önermez, teşhis koymaz, tedavi önermez, beslenme veya sıvı hedefi belirlemez.', 'It does not calculate or suggest doses, diagnose, recommend treatment, or set feeding or fluid targets.')],
    [tx('Verileriniz', 'Your data'), tx('Yalnızca bu telefonda durur. Uygulama hiçbir kaydı internete göndermez. Ana ekrandaki ikonu silmek kayıtları da siler.', 'It stays on this phone only. The app sends no records over the internet. Deleting the Home Screen icon also deletes the records.')],
    [tx('Kapalıyken', 'When closed'), tx('Uygulama kapalıyken uyarı veremez. Bunun için takvim hatırlatıcılarını kullanın.', 'The app cannot alert you while it is closed. Use calendar reminders for that.')],
  ]
  return <div className="space-y-3 pt-1">{items.map(([a, b]: [string, ReactNode]) => <Card key={String(a)} title={String(a)}><p>{b}</p></Card>)}<p className="text-center text-sm text-muted">{tx('Sürüm', 'Version')} {__APP_VERSION__}</p></div>
}
