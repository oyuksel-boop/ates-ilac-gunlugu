import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type EventTable } from '../db/db'
import { remove, restore, save, saveAudio, saveDose, saveTemperature, toRule, uid, WarningsChanged } from '../db/repo'
import { parseDecimal, isPositive } from '../domain/decimal'
import { fromCelsius, isFever, toCelsius } from '../domain/fever'
import { nearbySymptoms } from '../domain/intake'
import { evaluate, medStatus, missingRules } from '../domain/rules'
import type * as T from '../domain/types'
import { AMOUNTS, CONTEXTS, DAILY, DIAPERS, EATEN, EYES, FLUIDS, FORMS, MEALS, METHODS, RED_FLAGS, SCALED, SIDES, TOOLS, URINE, WETNESS, alertText, num, pick, symptomName, tx, unitName } from '../i18n'
import { doseReminder, download, shareFile } from '../services/share'
import { caregiverName, useApp, useNow, type Sheet as SheetT } from '../ui/ctx'
import { doseAmount } from '../ui/describe'
import { Avatar, Icon } from '../ui/icons'
import { DAY, ageMonths, deviceTz, localDate } from '../domain/time'
import { AlertBox, AudioPlayer, Btn, Choice, ConfirmDialog, Field, Input, Sheet, TextArea, WarningBox, stamp, useRecorder, useWhen, useWho } from '../ui/kit'
import { MedForm } from './meds'

export const ageText = (birth: string) => {
  const m = ageMonths(birth, localDate(Date.now(), deviceTz()))
  return m < 24 ? tx(`${m} aylık`, `${m} months`) : tx(`${Math.floor(m / 12)} yaş${m % 12 ? ` ${m % 12} ay` : ''}`, `${Math.floor(m / 12)} yr${m % 12 ? ` ${m % 12} mo` : ''}`)
}

/** Who changed what and when, with previous and new values. */
export function History({ id }: { id: string }) {
  const { d } = useApp()
  const rows = useLiveQuery(() => db.audit.where('recordId').equals(id).sortBy('at'), [id]) ?? []
  const skip = ['updatedAt', 'createdAt', 'deviceId', 'id', 'childId', 'createdBy', 'isDemo', 'ruleSnapshot', 'warningsAtSave', 'tz', 'ruleVersion', 'isTemplate']
  const names: Record<string, [string, string]> = { at: ['Saat', 'Time'], amount: ['Miktar', 'Amount'], note: ['Not', 'Note'], caregiverId: ['Kişi', 'Person'], celsius: ['Sıcaklık °C', 'Temperature °C'], method: ['Yöntem', 'Method'], endAt: ['Bitiş', 'End'], deletedAt: ['Silinme', 'Deleted'], eaten: ['Yenen', 'Eaten'], foods: ['Yiyecekler', 'Foods'], text: ['Metin', 'Text'], tool: ['Ölçü aracı', 'Measuring tool'], overrideNote: ['Uyarı notu', 'Warning note'], overridden: ['Uyarıya rağmen', 'Despite warning'], doseAmount: ['Tek doz', 'Single dose'], minIntervalMinutes: ['Aralık (dk)', 'Interval (min)'], maxDoses24h: ['24 sa doz', '24 h doses'], maxAmount24h: ['24 sa miktar', '24 h amount'] }
  const enums = { ...METHODS, ...EATEN, ...TOOLS, ...DIAPERS, ...WETNESS, ...URINE, ...FLUIDS }
  const show = (k: string, v: unknown): string => v === undefined || v === null || v === '' ? '–' : typeof v === 'number' && /At$|^at$/.test(k) ? stamp(v, deviceTz()) : k === 'caregiverId' ? caregiverName(d, String(v)) : typeof v === 'boolean' ? (v ? tx('evet', 'yes') : tx('hayır', 'no')) : typeof v === 'object' ? JSON.stringify(v).replace(/[{}"]/g, '') : k in names && typeof v === 'string' && v in enums ? pick(enums, v) : num(String(v))
  const acts = { create: tx('Eklendi', 'Added'), update: tx('Değiştirildi', 'Changed'), delete: tx('Silindi', 'Deleted'), restore: tx('Geri alındı', 'Restored') }
  if (!rows.length) return null
  return <details className="mt-6"><summary className="min-h-11 py-2 font-semibold">{tx('Değişiklik geçmişi', 'Change history')} ({rows.length})</summary>
    <ul className="divide text-sm">{rows.map(r => {
      const a = (r.before ?? {}) as Record<string, unknown>
      const b = (r.after ?? {}) as Record<string, unknown>
      const diff = r.action === 'update' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !skip.includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])) : []
      return <li key={r.id} className="py-2"><b>{acts[r.action]}</b> · {stamp(r.at, deviceTz())} · {caregiverName(d, r.caregiverId)}
        {diff.map(k => <div key={k} className="text-muted">{names[k] ? tx(...names[k]) : k}: {show(k, a[k])} → {show(k, b[k])}</div>)}</li>
    })}</ul></details>
}

/** Shared frame: title, footer button, delete and history. */
function FormSheet({ table, edit, title, onSave, children, saveLabel }: { table: EventTable; edit?: T.EventBase; title: string; onSave: () => Promise<void> | void; children: ReactNode; saveLabel?: string }) {
  const { open, toast, d } = useApp()
  const [ask, setAsk] = useState(false)
  const [fail, setFail] = useState(false)
  const busy = useRef(false)
  const run = async () => {
    if (busy.current) return
    busy.current = true
    try { await onSave() } catch { setFail(true) } finally { busy.current = false }
  }
  const audio = edit ? d.audio.filter(a => a.parentId === edit.id) : []
  return <Sheet title={title} childStrip onClose={() => open(null)} footer={<>{fail && <AlertBox level="critical" strong text={tx('Kayıt yapılamadı. Bu bilgiyi başka bir yere not edin.', 'The record could not be saved. Write this down somewhere else.')} />}<Btn className={fail ? 'mt-2' : ''} onClick={run}>{saveLabel ?? tx('Kaydet', 'Save')}</Btn></>}>
    {children}
    {audio.map(a => <AudioPlayer key={a.id} blob={a.blob} />)}
    {edit && <><History id={edit.id} /><Btn kind="outline" icon="trash" className="mt-4" onClick={() => setAsk(true)}>{tx('Kaydı sil', 'Delete record')}</Btn></>}
    {ask && <ConfirmDialog title={tx('Bu kayıt silinsin mi?', 'Delete this record?')} text={tx('Değişiklik geçmişinde kalır ve 10 saniye içinde geri alınabilir.', 'It stays in the change history and can be undone for 10 seconds.')} yes={tx('Sil', 'Delete')} onNo={() => setAsk(false)}
      onYes={async () => { await remove(table, edit!.id); open(null); toast(tx('Kayıt silindi', 'Record deleted'), () => restore(table, edit!.id)) }} />}
  </Sheet>
}
/** Saves, closes, and offers undo (removing a new record or restoring the previous values). */
function useFinish(table: EventTable) {
  const { open, toast } = useApp()
  return (ids: string[], before?: T.EventBase, msg = tx('Kaydedildi', 'Saved')) => {
    open(null)
    toast(msg, async () => { if (before) await save(table, before); else for (const id of ids) await remove(table, id) })
  }
}
const eventBase = (childId: string, w: ReturnType<typeof useWhen>, who: string, note: string, edit?: T.EventBase) =>
  ({ ...edit, childId, at: w.get(), tz: edit && edit.at === w.get() ? edit.tz : w.tz, caregiverId: who, note: note.trim() || undefined })

// ---------------------------------------------------------------- dose

function DoseForm({ medId, edit }: { medId?: string; edit?: T.Dose }) {
  const { d, child, open, toast } = useApp()
  const med = d.meds.find(m => m.id === (medId ?? edit?.medicationId))!
  const id = useRef(edit?.id ?? uid())
  const w = useWhen(edit?.at)
  const { who, el: whoEl } = useWho(edit?.caregiverId)
  const [amount, setAmount] = useState(edit ? num(edit.amount) : '')
  const [tool, setTool] = useState<string>(edit?.tool ?? med.tool)
  const [eye, setEye] = useState<string | undefined>(edit?.eye)
  const [note, setNote] = useState(edit?.note ?? '')
  const [err, setErr] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState<{ draft: Omit<T.Dose, 'ruleSnapshot' | 'warningsAtSave' | 'overridden' | keyof T.Base> & { id: string }; warnings: T.Warning[] }>()
  const [changed, setChanged] = useState(false)
  const [second, setSecond] = useState(false)
  const [overrideNote, setOverrideNote] = useState(edit?.overrideNote ?? '')
  const [fail, setFail] = useState(false)
  const [saved, setSaved] = useState<T.Dose>()
  const [ask, setAsk] = useState(false)
  const busy = useRef(false)
  const drops = med.form === 'eyedrop'

  const next = () => {
    const a = parseDecimal(amount)
    const e: Record<string, string> = {}
    if (!isPositive(amount)) e.amount = alertText('AMOUNT_INVALID')
    if (drops && !eye) e.eye = tx('Hangi göz olduğunu seçin.', 'Choose which eye.')
    if (w.error) e.when = w.error
    setErr(e)
    if (Object.keys(e).length) return
    const { deletedAt: _x, ...keep } = edit ?? ({} as T.Dose)
    const draft = { ...keep, id: id.current, childId: child.id, medicationId: med.id, at: w.get(), tz: edit && edit.at === w.get() ? edit.tz : w.tz, caregiverId: who, amount: a!, unit: med.doseUnit, tool: tool as T.Tool, eye: drops ? (eye as T.Eye) : undefined, note: note.trim() || undefined }
    setConfirm({ draft, warnings: evaluate({ candidate: draft, history: d.doses, medications: d.meds.map(toRule), now: Date.now() }) })
    setSecond(false)
    setChanged(false)
  }
  const commit = async () => {
    if (!confirm || busy.current) return
    busy.current = true
    setFail(false)
    try {
      const critical = confirm.warnings.some(x => x.level === 'critical')
      const r = await saveDose({ ...confirm.draft, overrideNote: critical ? overrideNote.trim() : undefined }, confirm.warnings)
      toast(tx('Doz kaydedildi', 'Dose saved'), async () => { if (edit) await save('doses', edit); else await remove('doses', r.id); open(null) })
      setSaved(r)
    } catch (e) {
      if (e instanceof WarningsChanged) { setConfirm({ ...confirm, warnings: e.warnings }); setChanged(true); setSecond(false) } else setFail(true)
    } finally { busy.current = false }
  }

  if (saved) return <DoseSaved dose={saved} med={med} />
  if (confirm) {
    const { draft, warnings } = confirm
    const critical = warnings.some(x => x.level === 'critical')
    const blocked = warnings.some(x => x.level === 'block')
    const rows: [string, string][] = [[tx('Saat', 'Time'), stamp(draft.at, draft.tz)], [tx('Veren kişi', 'Given by'), caregiverName(d, who)], [tx('Ölçü aracı', 'Measuring tool'), pick(TOOLS, draft.tool)], ...(draft.note ? [[tx('Not', 'Note'), draft.note] as [string, string]] : [])]
    const giveUp = <Btn kind={critical ? 'primary' : 'plain'} onClick={() => setConfirm(undefined)}>{critical ? tx('Vazgeç', 'Cancel') : tx('Geri dön', 'Go back')}</Btn>
    return <Sheet title={tx('Kaydı onaylayın', 'Confirm the record')} onClose={() => open(null)} footer={
      blocked ? giveUp : critical
        ? <>{giveUp}<Btn kind="outline" disabled={second && !overrideNote.trim()} onClick={() => (second ? commit() : setSecond(true))}>{second ? tx('Notla birlikte kaydet', 'Save with the note') : tx('Yine de kaydet', 'Save anyway')}</Btn></>
        : <><Btn onClick={commit} icon="check">{warnings.length ? tx('Uyarıyı gördüm, kaydet', 'I have read this, save') : tx('Onayla', 'Confirm')}</Btn>{giveUp}</>}>
      {fail && <div className="mb-3"><AlertBox level="critical" strong text={tx('Kayıt yapılamadı. Bu bilgiyi başka bir yere not edin.', 'The record could not be saved. Write this down somewhere else.')} /></div>}
      {changed && <p role="alert" className="mb-2 font-semibold">{tx('Bu arada kayıtlar değişti. Uyarıları yeniden okuyun.', 'Records changed in the meantime. Read the warnings again.')}</p>}
      <div className="space-y-2">{warnings.map((x, i) => <WarningBox key={i} w={x} />)}</div>
      {critical && second && <TextArea label={tx('Neden kaydediyorsunuz? (zorunlu)', 'Why are you saving this? (required)')} value={overrideNote} onChange={setOverrideNote} placeholder={tx('Örneğin: doktorla görüşüldü', 'For example: spoke to the doctor')} />}
      <div className="card mt-3" style={{ borderTop: `8px solid var(--c-${child.color})` }}>
        <div className="flex items-center gap-3"><Avatar child={child} size={60} /><div><div className="text-2xl font-bold">{child.name}</div><div className="text-muted">{ageText(child.birthDate)}</div></div></div>
        <div className="mt-4 flex items-center gap-3 border-t border-line pt-4"><Icon name={med.form} size={48} color={`var(--c-${med.color})`} /><div className="min-w-0"><div className="break-words text-2xl font-bold">{med.name}</div><div className="text-muted">{med.ingredients.map(i => i.label).join(', ') || tx('Etken madde girilmedi', 'No ingredient entered')}</div></div></div>
        <div className="num mt-3 text-[2.5rem] leading-tight" data-testid="confirm-amount">{num(draft.amount)} {unitName(draft.unit, draft.amount)}</div>
        {draft.eye && <div className="text-xl font-semibold">{pick(EYES, draft.eye)}</div>}
        <dl className="divide mt-3">{rows.map(([k, v]) => <div key={k} className="flex gap-3 py-2 text-[1.1875rem]"><dt className="w-32 shrink-0 text-muted">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}</dl>
      </div>
    </Sheet>
  }
  return <Sheet title={edit ? tx('Dozu düzenle', 'Edit dose') : tx('Doz kaydı', 'Record a dose')} childStrip onClose={() => open(null)} footer={<Btn onClick={next}>{tx('Kontrol et', 'Review')}</Btn>}>
    <div className="card mt-2 flex items-center gap-3"><Icon name={med.form} size={40} color={`var(--c-${med.color})`} /><div className="min-w-0"><div className="break-words text-xl font-bold">{med.name}</div><div className="text-sm text-muted">{med.ingredients.map(i => i.label).join(', ')}</div></div></div>
    {drops && <><Choice label={tx('Hangi göz?', 'Which eye?')} options={EYES} value={eye} onChange={setEye} hint={med.eye && `${tx('Kuralda girdiğiniz', 'In the rules you entered')}: ${pick(EYES, med.eye)}`} />{err.eye && <p role="alert" className="mt-1 text-sm text-critical">{err.eye}</p>}</>}
    <Input label={drops ? tx('Göz başına damla sayısı', 'Drops per eye') : `${tx('Miktar', 'Amount')} (${unitName(med.doseUnit)})`} className="input big" inputMode="decimal" value={amount} onChange={setAmount} error={err.amount} />
    {med.doseAmount && <Btn kind="outline" className="mt-2" onClick={() => setAmount(num(med.doseAmount))}>{tx('Girdiğiniz tanımlı miktarı yaz', 'Fill in the amount you defined')}: {num(med.doseAmount)} {unitName(med.doseUnit, med.doseAmount)}</Btn>}
    {w.el}
    {whoEl}
    <Choice label={tx('Ölçü aracı', 'Measuring tool')} options={TOOLS} value={tool} onChange={setTool} />
    <TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />
    {edit && <><History id={edit.id} /><Btn kind="outline" icon="trash" className="mt-4" onClick={() => setAsk(true)}>{tx('Kaydı sil', 'Delete record')}</Btn></>}
    {ask && <ConfirmDialog title={tx('Bu doz kaydı silinsin mi?', 'Delete this dose record?')} text={tx('Sayaçlar yeniden hesaplanır. Takvime eklenmiş hatırlatıcı kendiliğinden silinmez.', 'Counters are recalculated. A reminder already in the calendar is not removed.')} yes={tx('Sil', 'Delete')} onNo={() => setAsk(false)}
      onYes={async () => { await remove('doses', edit!.id); open(null); toast(tx('Doz kaydı silindi', 'Dose record deleted'), () => restore('doses', edit!.id)) }} />}
  </Sheet>
}
function DoseSaved({ dose, med }: { dose: T.Dose; med: T.Medication }) {
  const { d, s, open } = useApp()
  const now = useNow(1000)
  const st = medStatus(med, d.doses.some(x => x.id === dose.id) ? d.doses : [dose, ...d.doses], now)
  const future = st.nextAt && st.nextAt > now ? st.nextAt : undefined
  const [done, setDone] = useState(false)
  const file = () => doseReminder(s, med, dose.id, future!)
  return <Sheet title={tx('Doz kaydedildi', 'Dose saved')} footer={<>
    {future && <Btn icon="calendar" onClick={async () => { if (await shareFile(file()) !== 'cancelled') setDone(true) }}>{tx('Takvime hatırlatıcı ekle', 'Add a calendar reminder')}</Btn>}
    <Btn kind={future ? 'plain' : 'primary'} onClick={() => open(null)}>{tx('Tamam', 'Done')}</Btn></>}>
    <div className="pt-8 text-center"><span className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-primarysoft text-primary"><Icon name="check" size={44} /></span>
      <p className="mt-4 text-xl font-semibold">{med.name}, {doseAmount(dose)}</p><p className="text-muted">{stamp(dose.at, dose.tz)}</p>
      {future && <><p className="mt-6 text-lg">{tx('Tanımlı aralığa göre en erken', 'Earliest by the interval you set')}</p><p className="num text-[2.75rem] leading-tight">{stamp(future, deviceTz()).split(' ').at(-1)}</p>
        <p className="mt-4 text-[0.9375rem] text-muted">{tx('Takvime eklerseniz iPhone bu saatte uyarır, uygulama kapalı olsa da. Eski bir hatırlatıcı eklediyseniz Takvim’den silin.', 'If you add it to the calendar, your iPhone alerts you at this time even when the app is closed. Delete any older reminder in Calendar.')}</p>
        <button type="button" className="mt-2 min-h-11 text-[0.9375rem] text-primary underline" onClick={() => { download(file()); setDone(true) }}>{tx('Takvim açılmadı mı? Dosya olarak indir', 'Calendar did not open? Download as a file')}</button>
        {done && <p role="status" className="mt-2 text-[0.9375rem]">{tx('Takvim’de göründüğünü kontrol edin.', 'Check that it appears in Calendar.')}</p>}</>}
    </div></Sheet>
}

// ---------------------------------------------------------------- temperature

function TempForm({ edit }: { edit?: T.Temperature }) {
  const { child, s, d } = useApp()
  const unit = edit?.enteredUnit ?? s.tempUnit
  const [value, setValue] = useState(edit ? num(edit.enteredValue) : '')
  const [method, setMethod] = useState<string | undefined>(edit?.method)
  const [note, setNote] = useState(edit?.note ?? '')
  const [err, setErr] = useState<{ v?: string; m?: string }>({})
  const w = useWhen(edit?.at)
  const { who, el } = useWho(edit?.caregiverId, tx('Ölçen kişi', 'Measured by'))
  const finish = useFinish('temperatures')
  const [ask, setAsk] = useState<{ t: T.Temperature; ill: T.Illness; end: number }>()
  if (ask) return <ConfirmDialog title={tx('Aynı hastalık döneminin devamı mı?', 'Is this the same illness period?')} text={tx('Ölçüm kaydedildi. Önceki dönemin son ölçümünün üzerinden bir haftadan uzun süre geçti.', 'The reading is saved. More than a week has passed since the last reading in that period.')}
    no={tx('Evet, devamı', 'Yes, the same one')} onNo={() => finish([ask.t.id])} yes={tx('Hayır, yeni dönem başlat', 'No, start a new period')} onYes={async () => {
      await save<T.Illness>('illnesses', { ...ask.ill, endAt: ask.end })
      await save<T.Illness>('illnesses', { childId: child.id, startAt: ask.t.at, tz: ask.t.tz, autoStarted: true })
      finish([ask.t.id], undefined, tx('Yeni hastalık dönemi başlatıldı.', 'A new illness period has been started.'))
    }} />
  const submit = async () => {
    const v = parseDecimal(value)
    const c = v === null ? NaN : toCelsius(Number(v), unit)
    const ok = c >= 30 && c <= 45
    const e = { v: ok ? undefined : tx(`Termometredeki değeri girin (${fromCelsius(30, unit)}–${fromCelsius(45, unit)}°${unit}).`, `Enter the thermometer reading (${fromCelsius(30, unit)}–${fromCelsius(45, unit)}°${unit}).`), m: method ? undefined : tx('Ölçüm yöntemini seçin.', 'Choose how it was measured.') }
    setErr(e)
    if (e.v || e.m || w.error) return
    const r = await saveTemperature({ ...eventBase(child.id, w, who, note, edit), enteredValue: v!, enteredUnit: unit, celsius: c, method: method as T.TempMethod }, child, s.feverThresholdC)
    // Asked only after saving, so the question never delays an emergency alert.
    const t = r.temperature
    const ill = d.illnesses.find(i => i.endAt === undefined && i.startAt < t.at)
    const last = d.temperatures.find(x => x.id !== t.id && x.at < t.at)
    if (!edit && ill && isFever(t, s.feverThresholdC, child.birthDate) && t.at - Math.max(last?.at ?? 0, ill.startAt) > 7 * DAY) { setAsk({ t, ill, end: Math.max(last?.at ?? 0, ill.startAt) }); return }
    finish([r.temperature.id], edit, r.started ? tx('Kaydedildi. Hastalık dönemi başlatıldı.', 'Saved. An illness period has been started.') : undefined)
  }
  return <FormSheet table="temperatures" edit={edit} title={tx('Ateş ölçümü', 'Temperature')} onSave={submit}>
    <Input label={`${tx('Sıcaklık', 'Temperature')} (°${unit})`} className="input big" inputMode="decimal" value={value} onChange={setValue} error={err.v} />
    <Choice label={tx('Ölçüm yöntemi', 'Method')} options={METHODS} value={method} onChange={setMethod} />
    {err.m && <p role="alert" className="mt-1 text-sm text-critical">{err.m}</p>}
    {w.el}{el}<TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />
  </FormSheet>
}

// ---------------------------------------------------------------- symptoms

function SymptomForm({ edit }: { edit?: T.Symptom }) {
  const { child, d, open } = useApp()
  const [sel, setSel] = useState<Record<string, string | undefined>>(edit ? { [edit.type]: edit.value ?? '' } : {})
  const [flags, setFlags] = useState<Record<string, string>>({})
  const [note, setNote] = useState(edit?.note ?? '')
  const [ended, setEnded] = useState(edit?.endAt !== undefined)
  const [err, setErr] = useState<string>()
  const w = useWhen(edit?.at)
  const e = useWhen(edit?.endAt)
  const { who, el } = useWho(edit?.caregiverId, tx('Kaydeden kişi', 'Recorded by'))
  const rec = useRecorder()
  const finish = useFinish('symptoms')
  // Red flags are stored the moment they are tapped, which opens the emergency screen.
  const flag = async (type: string) => {
    if (flags[type]) { await remove('symptoms', flags[type]); setFlags(({ [type]: _x, ...f }) => f); return }
    const r = await save<T.Symptom>('symptoms', { ...eventBase(child.id, w, who, ''), type })
    setFlags(f => ({ ...f, [type]: r.id }))
  }
  const submit = async () => {
    const types = Object.keys(sel)
    if (w.error || (ended && e.error)) return
    if (!types.length && !Object.keys(flags).length) { setErr(tx('En az bir belirti seçin.', 'Choose at least one symptom.')); return }
    if (types.some(t => SCALED.includes(t) && !sel[t])) { setErr(tx('Seçtiğiniz alanların derecesini belirtin.', 'Choose an amount for the selected items.')); return }
    if (ended && e.get() < w.get()) { setErr(tx('Bitiş, başlangıçtan önce olamaz.', 'The end cannot be before the start.')); return }
    const ids: string[] = []
    const extra = { endAt: ended ? e.get() : undefined }
    for (const type of types) ids.push((await save<T.Symptom>('symptoms', { ...eventBase(child.id, w, who, note, edit), ...extra, type, value: sel[type] || undefined })).id)
    for (const id of Object.values(flags)) { const r = await db.symptoms.get(id); if (r && (note.trim() || ended)) await save<T.Symptom>('symptoms', { ...r, ...extra, note: note.trim() || undefined }) }
    const first = ids[0] ?? Object.values(flags)[0]
    if (rec.blob && first) await saveAudio(first, rec.blob, rec.ms, child.isDemo)
    if (ids.length) finish(ids, edit); else open(null)
  }
  const toggle = (t: string) => setSel(x => { const { [t]: v, ...r } = x; return v === undefined ? { ...x, [t]: '' } : r })
  const ongoing = d.symptoms.filter(x => x.endAt === undefined)
  return <FormSheet table="symptoms" edit={edit} title={tx('Semptomlar', 'Symptoms')} onSave={submit}>
    {edit ? <p className="mt-2 text-xl font-semibold">{symptomName(edit.type)}</p> : <>
      <section className="card mt-2"><div className="flex items-center gap-2"><Icon name="emergency" color="var(--critical)" /><h2>{tx('Bunlardan biri var mı?', 'Is any of these present?')}</h2></div>
        <p className="mt-1 text-sm text-muted">{tx('Dokunduğunuz anda kaydedilir ve acil durum ekranı açılır.', 'Tapping saves it at once and opens the emergency screen.')}</p>
        <div className="mt-2 flex flex-wrap gap-2">{Object.keys(RED_FLAGS).map(k => <button type="button" key={k} className="chip" aria-pressed={!!flags[k]} onClick={() => flag(k)}>{flags[k] && <Icon name="check" size={18} />}{pick(RED_FLAGS, k)}</button>)}</div></section>
      <Field label={tx('Günlük durum', 'Day to day')}><div className="flex flex-wrap gap-2">{Object.keys(DAILY).map(k => <button type="button" key={k} className="chip" aria-pressed={sel[k] !== undefined} onClick={() => toggle(k)}>{sel[k] !== undefined && <Icon name="check" size={18} />}{pick(DAILY, k)}{ongoing.some(o => o.type === k) && <span className="text-xs text-muted">({tx('sürüyor', 'ongoing')})</span>}</button>)}</div></Field></>}
    {Object.keys(sel).filter(k => SCALED.includes(k)).map(k => <Choice key={k} label={pick(DAILY, k)} options={AMOUNTS} value={sel[k]} onChange={v => setSel(x => ({ ...x, [k]: v }))} />)}
    {w.el}
    <Field label={tx('Bitiş', 'End')}><div className="flex gap-2"><button type="button" className="chip" aria-pressed={!ended} onClick={() => setEnded(false)}>{tx('Devam ediyor', 'Ongoing')}</button><button type="button" className="chip" aria-pressed={ended} onClick={() => setEnded(true)}>{tx('Bitti', 'Ended')}</button></div></Field>
    {ended && e.el}
    {el}<TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />{rec.el}
    {err && <p role="alert" className="mt-3 font-semibold text-critical">{err}</p>}
  </FormSheet>
}

// ---------------------------------------------------------------- fluids, meals, diapers, notes

function FluidForm({ edit }: { edit?: T.Fluid }) {
  const { child, s } = useApp()
  const [type, setType] = useState<string | undefined>(edit?.type)
  const [custom, setCustom] = useState(edit?.customName ?? '')
  const [given, setGiven] = useState(edit?.given ? num(edit.given.amount) : '')
  const [gUnit, setGUnit] = useState<string>(edit?.given?.unit ?? 'ml')
  const [ml, setMl] = useState(edit?.drunk.kind === 'ml' ? num(edit.drunk.ml) : '')
  const [level, setLevel] = useState<string | undefined>(edit?.drunk.kind === 'level' ? edit.drunk.level : undefined)
  const [direct, setDirect] = useState(edit?.drunk.kind === 'breast')
  const [minutes, setMinutes] = useState(edit?.breast?.minutes ? String(edit.breast.minutes) : '')
  const [side, setSide] = useState<string | undefined>(edit?.breast?.side)
  const [note, setNote] = useState(edit?.note ?? '')
  const [err, setErr] = useState<string>()
  const w = useWhen(edit?.at)
  const { who, el } = useWho(edit?.caregiverId)
  const finish = useFinish('fluids')
  const breast = type === 'breastmilk' && direct
  const submit = async () => {
    const g = given ? parseDecimal(given) : undefined
    const m = ml ? parseDecimal(ml) : undefined
    const bad = !type ? tx('Sıvı türünü seçin.', 'Choose the type of fluid.') : type === 'other' && !custom.trim() ? tx('İçeceğin adını yazın.', 'Enter the name of the drink.')
      : breast ? (!side ? tx('Emzirme tarafını seçin.', 'Choose the side.') : minutes && !/^\d{1,3}$/.test(minutes) ? tx('Süreyi dakika olarak girin.', 'Enter the time in minutes.') : undefined)
        : g === null || m === null ? alertText('AMOUNT_INVALID') : m === undefined && !level ? tx('İçilen miktarı ml olarak yazın veya ne kadarını içtiğini seçin.', 'Enter the amount in ml, or choose how much was drunk.')
          : m && g && gUnit === 'ml' && Number(m) > Number(g) ? tx('İçilen miktar verilenden fazla olamaz.', 'The amount drunk cannot be more than the amount offered.') : undefined
    setErr(bad)
    if (bad || w.error) return
    const r = await save<T.Fluid>('fluids', {
      ...eventBase(child.id, w, who, note, edit), type: type as T.FluidType, customName: type === 'other' ? custom.trim() : undefined,
      given: !breast && g ? { amount: g, unit: gUnit as 'ml' | 'scoop', ...(gUnit === 'scoop' ? { scoopMl: edit?.given?.scoopMl ?? s.scoopMl } : {}) } : undefined,
      drunk: breast ? { kind: 'breast' } : m ? { kind: 'ml', ml: m } : { kind: 'level', level: level as T.EatLevel },
      breast: breast ? { minutes: minutes ? Number(minutes) : undefined, side: side as T.Eye } : undefined,
    })
    finish([r.id], edit)
  }
  return <FormSheet table="fluids" edit={edit} title={tx('Sıvı', 'Fluids')} onSave={submit}>
    <Choice label={tx('Tür', 'Type')} options={FLUIDS} value={type} onChange={setType} />
    {type === 'other' && <Input label={tx('İçeceğin adı', 'Name of the drink')} value={custom} onChange={setCustom} maxLength={60} />}
    {type === 'breastmilk' && <Field label={tx('Nasıl verildi?', 'How was it given?')}><div className="flex flex-wrap gap-2"><button type="button" className="chip" aria-pressed={!direct} onClick={() => setDirect(false)}>{tx('Biberon veya bardak', 'Bottle or cup')}</button><button type="button" className="chip" aria-pressed={direct} onClick={() => setDirect(true)}>{tx('Emzirme', 'Breastfeeding')}</button></div></Field>}
    {breast ? <><Choice label={tx('Taraf', 'Side')} options={SIDES} value={side} onChange={setSide} /><Input label={tx('Süre (dakika, isteğe bağlı)', 'Minutes (optional)')} inputMode="numeric" value={minutes} onChange={setMinutes} /></> : <>
      <Input label={tx('İçilen miktar (ml)', 'Amount drunk (ml)')} className="input big" inputMode="decimal" value={ml} onChange={v => { setMl(v); if (v) setLevel(undefined) }} />
      <Choice label={tx('Ml bilinmiyorsa ne kadarını içti?', 'If ml is not known, how much was drunk?')} options={EATEN} value={level} onChange={v => { setLevel(v); setMl('') }} />
      <Input label={tx('Verilen miktar (isteğe bağlı)', 'Amount offered (optional)')} inputMode="decimal" value={given} onChange={setGiven} />
      <div className="mt-2 flex gap-2">{(['ml', 'scoop'] as const).map(u => <button type="button" key={u} className="chip" aria-pressed={gUnit === u} onClick={() => setGUnit(u)}>{unitName(u)}</button>)}</div>
      {gUnit === 'scoop' && !s.scoopMl && <p className="mt-1 text-sm text-muted">{tx("Ayarlar > Birimler'de 1 ölçeğin kaç ml olduğunu girmeden ölçek, ml toplamına katılmaz.", 'Scoops are not added to the ml total until you enter the size of one scoop in Settings > Units.')}</p>}</>}
    {err && <p role="alert" className="mt-3 font-semibold text-critical">{err}</p>}
    {w.el}{el}<TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />
  </FormSheet>
}

function MealForm({ edit }: { edit?: T.Meal }) {
  const { child, d, s } = useApp()
  const [mealType, setType] = useState<string | undefined>(edit?.mealType)
  const [foods, setFoods] = useState(edit?.foods ?? '')
  const [pa, setPa] = useState(edit?.portionAmount ? num(edit.portionAmount) : '')
  const [pu, setPu] = useState(edit?.portionUnit ?? '')
  const [eaten, setEaten] = useState<string | undefined>(edit?.eaten)
  const [isNew, setNew] = useState(edit?.isNewFood ?? false)
  const [newFood, setNewFood] = useState(edit?.newFood ?? '')
  const [note, setNote] = useState(edit?.note ?? '')
  const [err, setErr] = useState<string>()
  const w = useWhen(edit?.at)
  const { who, el } = useWho(edit?.caregiverId)
  const finish = useFinish('meals')
  const recent = [...new Set(d.meals.map(m => m.foods))].filter(Boolean).slice(0, 5)
  const submit = async () => {
    const bad = !mealType ? tx('Öğün tipini seçin.', 'Choose the type of meal.') : !foods.trim() ? tx('Yiyecekleri yazın.', 'Enter the foods.') : !eaten ? tx('Ne kadarının yendiğini seçin.', 'Choose how much was eaten.') : pa && !isPositive(pa) ? alertText('AMOUNT_INVALID') : undefined
    setErr(bad)
    if (bad || w.error) return
    const r = await save<T.Meal>('meals', { ...eventBase(child.id, w, who, note, edit), mealType: mealType as T.Meal['mealType'], foods: foods.trim(), portionAmount: pa ? parseDecimal(pa)! : undefined, portionUnit: pa ? pu.trim() || undefined : undefined, eaten: eaten as T.EatLevel, isNewFood: isNew, newFood: isNew ? newFood.trim() || undefined : undefined })
    finish([r.id], edit)
  }
  const near = edit?.isNewFood ? nearbySymptoms(edit, d.symptoms, s.newFoodWindowHours) : []
  return <FormSheet table="meals" edit={edit} title={tx('Öğün', 'Meal')} onSave={submit}>
    <Choice label={tx('Öğün tipi', 'Type')} options={MEALS} value={mealType} onChange={setType} />
    <Input label={tx('Yiyecekler', 'Foods')} value={foods} onChange={setFoods} maxLength={200} />
    {!edit && !foods && recent.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{recent.map(f => <button type="button" key={f} className="chip" onClick={() => setFoods(f)}>{f}</button>)}</div>}
    <Choice label={tx('Ne kadarını yedi?', 'How much was eaten?')} options={EATEN} value={eaten} onChange={setEaten} />
    <div className="grid grid-cols-2 gap-3"><Input label={tx('Porsiyon', 'Portion')} inputMode="decimal" value={pa} onChange={setPa} /><Input label={tx('Birim', 'Unit')} placeholder={tx('kaşık, kase', 'spoons, bowl')} value={pu} onChange={setPu} maxLength={20} /></div>
    <div className="mt-3"><ToggleRow label={tx('Yeni gıda', 'New food')} hint={tx('İlk kez denenen bir yiyecek', 'A food tried for the first time')} on={isNew} set={setNew} /></div>
    {isNew && <Input label={tx('Yeni olan yiyecek', 'Which food is new?')} value={newFood} onChange={setNewFood} maxLength={60} />}
    {near.length > 0 && <div className="card mt-3"><h2>{tx('Zaman olarak yakın kayıtlar', 'Records close in time')}</h2>{near.map(x => <p key={x.id}>{symptomName(x.type)} · {stamp(x.at, x.tz)}</p>)}<p className="text-sm text-muted">{tx('Bu liste yalnızca zamanı gösterir, neden sonuç ilişkisi kurmaz.', 'This list shows timing only. It does not imply a cause.')}</p></div>}
    {err && <p role="alert" className="mt-3 font-semibold text-critical">{err}</p>}
    {w.el}{el}<TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />
  </FormSheet>
}
import { Toggle } from '../ui/kit'
const ToggleRow = ({ label, hint, on, set }: { label: string; hint: string; on: boolean; set: (v: boolean) => void }) => <Toggle label={label} hint={hint} on={on} onChange={set} />

export const URINE_SWATCH: Record<string, string> = { clear: '#FBF8E6', pale: '#F5EBA6', yellow: '#EFD34F', dark: '#C98A1B', brown: '#7A4A22', red: '#D9696B', other: 'transparent' }
function DiaperForm({ edit }: { edit?: T.Diaper }) {
  const { child } = useApp()
  const [kind, setKind] = useState<string | undefined>(edit?.kind)
  const [color, setColor] = useState<string | undefined>(edit?.urineColor)
  const [wetness, setWet] = useState<string | undefined>(edit?.wetness)
  const [note, setNote] = useState(edit?.note ?? '')
  const [err, setErr] = useState<string>()
  const w = useWhen(edit?.at)
  const { who, el } = useWho(edit?.caregiverId, tx('Kaydeden kişi', 'Recorded by'))
  const finish = useFinish('diapers')
  const wet = kind === 'wet' || kind === 'both'
  return <FormSheet table="diapers" edit={edit} title={tx('Bez', 'Nappy')} onSave={async () => {
    if (!kind) { setErr(tx('Bezin durumunu seçin.', 'Choose the type.')); return }
    if (w.error) return
    const r = await save<T.Diaper>('diapers', { ...eventBase(child.id, w, who, note, edit), kind: kind as T.Diaper['kind'], urineColor: wet ? color : undefined, wetness: wet ? (wetness as T.Diaper['wetness']) : undefined })
    finish([r.id], edit)
  }}>
    <Choice label={tx('Durum', 'Type')} options={DIAPERS} value={kind} onChange={setKind} />
    {err && <p role="alert" className="mt-1 text-sm text-critical">{err}</p>}
    {wet && <><Choice label={tx('Islaklık (isteğe bağlı)', 'Wetness (optional)')} options={WETNESS} value={wetness} onChange={setWet} /><Choice label={tx('İdrar rengi (isteğe bağlı)', 'Urine colour (optional)')} options={URINE} swatch={URINE_SWATCH} value={color} onChange={setColor} /></>}
    {w.el}{el}<TextArea label={tx('Not (isteğe bağlı)', 'Note (optional)')} value={note} onChange={setNote} />
  </FormSheet>
}
function NoteForm({ edit }: { edit?: T.Note }) {
  const { child } = useApp()
  const [text, setText] = useState(edit?.text ?? '')
  const [context, setCtx] = useState<string>(edit?.context ?? 'none')
  const [err, setErr] = useState<string>()
  const w = useWhen(edit?.at)
  const { who, el } = useWho(edit?.caregiverId, tx('Yazan kişi', 'Written by'))
  const rec = useRecorder()
  const finish = useFinish('notes')
  return <FormSheet table="notes" edit={edit} title={tx('Not', 'Note')} onSave={async () => {
    if (rec.recording) { setErr(tx('Önce ses kaydını bitirin.', 'Stop the recording first.')); return }
    if (!text.trim() && !rec.blob && !edit) { setErr(tx('Bir not yazın veya ses kaydedin.', 'Write a note or record one.')); return }
    if (w.error) return
    const r = await save<T.Note>('notes', { ...eventBase(child.id, w, who, '', edit), text: text.trim(), context: context as T.Note['context'] })
    if (rec.blob) await saveAudio(r.id, rec.blob, rec.ms, child.isDemo)
    finish([r.id], edit)
  }}>
    <TextArea label={tx('Not', 'Note')} value={text} onChange={setText} />
    <Choice label={tx('Konu', 'Topic')} options={CONTEXTS} value={context} onChange={setCtx} hint={tx('Yalnızca not olarak saklanır, uyarıları değiştirmez.', 'Kept as a note only. It does not change any alert.')} />
    {rec.el}{err && <p role="alert" className="mt-3 font-semibold text-critical">{err}</p>}{w.el}{el}
  </FormSheet>
}

// ---------------------------------------------------------------- quick panel

function Quick() {
  const { d, open } = useApp()
  const meds = d.meds.filter(m => m.active)
  const tile = (icon: string, label: string, onClick: () => void, color?: string, sub?: string) =>
    <button type="button" key={label + sub} onClick={onClick} className="card flex min-h-20 items-center gap-3 p-3 text-left"><Icon name={icon} size={34} color={color ? `var(--c-${color})` : 'var(--primary)'} /><span className="min-w-0"><span className="block break-words font-semibold leading-tight">{label}</span>{sub && <span className="block text-sm text-muted">{sub}</span>}</span></button>
  return <Sheet title={tx('Ne kaydedelim?', 'What to record?')} childStrip onClose={() => open(null)}>
    <div className="flex min-h-full flex-col justify-end">
      <h2 className="mb-2 mt-2">{tx('Ateş ve ilaç', 'Temperature and medicine')}</h2>
      <div className="grid grid-cols-2 gap-3">
        {tile('thermo', tx('Ateş', 'Temperature'), () => open({ kind: 'temperatures' }), 'orange')}
        {meds.map(m => tile(m.form, m.name, () => open({ kind: 'doses', medId: m.id }), m.color, missingRules(m).length ? tx('Kural eksik', 'Rules missing') : pick(FORMS, m.form)))}
      </div>
      <h2 className="mb-2 mt-5">{tx('Günlük', 'Daily')}</h2>
      <div className="grid grid-cols-2 gap-3">
        {tile('cup', tx('Sıvı', 'Fluids'), () => open({ kind: 'fluids' }), 'blue')}{tile('bowl', tx('Öğün', 'Meal'), () => open({ kind: 'meals' }), 'green')}
        {tile('diaper', tx('Bez', 'Nappy'), () => open({ kind: 'diapers' }), 'teal')}{tile('symptom', tx('Semptom', 'Symptom'), () => open({ kind: 'symptoms' }), 'purple')}
        {tile('note', tx('Not', 'Note'), () => open({ kind: 'notes' }))}
      </div></div>
  </Sheet>
}

export function SheetHost({ sheet }: { sheet: SheetT }) {
  const { d, open } = useApp()
  const medId = sheet.kind === 'doses' ? sheet.medId ?? sheet.edit?.medicationId : undefined
  const med = d.meds.find(m => m.id === medId)
  useEffect(() => { if (sheet.kind === 'doses' && !med) open(null) }, [sheet, med, open])
  switch (sheet.kind) {
    case 'quick': return <Quick />
    case 'doses': return !med ? null : missingRules(med).length ? <MedForm edit={med} notice={alertText('RULES_MISSING')} onDone={() => open({ kind: 'doses', medId: med.id })} /> : <DoseForm medId={sheet.medId} edit={sheet.edit} />
    case 'temperatures': return <TempForm edit={sheet.edit} />
    case 'symptoms': return <SymptomForm edit={sheet.edit} />
    case 'fluids': return <FluidForm edit={sheet.edit} />
    case 'meals': return <MealForm edit={sheet.edit} />
    case 'diapers': return <DiaperForm edit={sheet.edit} />
    case 'notes': return <NoteForm edit={sheet.edit} />
    case 'med': return <MedForm edit={sheet.edit} onDone={() => open(null)} />
  }
}
