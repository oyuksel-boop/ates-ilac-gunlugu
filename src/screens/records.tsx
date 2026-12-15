import { useMemo, useState } from 'react'
import { save } from '../db/repo'
import { EVENT_TABLES, type EventTable } from '../db/db'
import { feverInfo, inIllness } from '../domain/fever'
import { between, fluidTotal, isUrine, mealSummary, nearbySymptoms } from '../domain/intake'
import { DAY, HOUR, dayStart, deviceTz, formatHm, localDate } from '../domain/time'
import type * as T from '../domain/types'
import { METHODS, RED_FLAGS, day, deg, dur, num, pick, symptomName, tx } from '../i18n'
import { useApp, useNow, type Data, type Sheet } from '../ui/ctx'
import { Chart, LIGHT, NIGHT } from '../ui/chart'
import { describe, doseAmount } from '../ui/describe'
import { Icon } from '../ui/icons'
import { Btn, Card, ConfirmDialog, Empty, Input, stamp, useWhen } from '../ui/kit'
import type { Report } from '../services/report'

export interface Entry { table: EventTable; r: T.EventBase }
export const entries = (d: Data, from: number, to: number, tables: readonly EventTable[] = EVENT_TABLES): Entry[] =>
  tables.flatMap(table => (d[table] as T.EventBase[]).filter(r => r.at >= from && r.at <= to).map(r => ({ table, r }))).sort((a, b) => b.r.at - a.r.at)

export function EntryList({ list, limit = 60 }: { list: Entry[]; limit?: number }) {
  const { d, s, open } = useApp()
  const [max, setMax] = useState(limit)
  let prev: Entry | undefined
  const rows = list.slice(0, max).map(e => {
    const l = describe(e.table, e.r, d.meds, s.tempUnit)
    const dayKey = localDate(e.r.at, e.r.tz)
    const head = !prev || localDate(prev.r.at, prev.r.tz) !== dayKey
    const zone = prev && prev.r.tz !== e.r.tz ? `${tx('Saat dilimi değişti', 'Time zone changed')}: ${e.r.tz.split('/').pop()} → ${prev.r.tz.split('/').pop()}` : undefined
    const audio = d.audio.some(a => a.parentId === e.r.id)
    prev = e
    return <div key={e.r.id}>{zone && <p className="py-2 text-center text-sm text-muted">{zone}</p>}{head && <h2 className="pb-1 pt-3">{day(e.r.at, e.r.tz, true)}</h2>}
      <button type="button" className="row border-t border-line py-2" onClick={() => open({ kind: e.table, edit: e.r } as Sheet)}><span className="num w-12 shrink-0 text-[0.9375rem]">{formatHm(e.r.at, e.r.tz)}</span><Icon name={l.icon} color={l.color ? `var(--c-${l.color})` : 'var(--muted)'} /><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{l.title}</span>{l.detail && <span className="block break-words text-sm text-muted">{l.detail}</span>}</span>{audio && <Icon name="mic" size={20} className="text-muted" />}</button></div>
  })
  return <div>{rows}{list.length > max && <Btn kind="plain" className="mt-3" onClick={() => setMax(max + 60)}>{tx('Daha fazla göster', 'Show more')}</Btn>}</div>
}

export type Range = 'day' | 'week' | 'illness'
export function rangeOf(r: Range, d: Data, now: number): [number, number] {
  if (r === 'day') return [now - DAY, now]
  if (r === 'week') return [now - 7 * DAY, now]
  const i = d.illnesses[0]
  if (!i) return [now - 7 * DAY, now]
  const end = i.endAt ?? now
  return [Math.min(i.startAt - 6 * HOUR, end - DAY), end]
}
export function RangeTabs({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const { d } = useApp()
  const o: [Range, string][] = [['day', tx('24 saat', '24 hours')], ['week', tx('7 gün', '7 days')], ['illness', tx('Hastalık dönemi', 'Illness')]]
  return <div className="my-2 flex gap-2">{o.map(([k, l]) => <button type="button" key={k} disabled={k === 'illness' && !d.illnesses.length} className="chip flex-1 justify-center px-1 text-center text-[0.9375rem] leading-tight disabled:opacity-50" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>
}
const useChart = (range: Range) => {
  const { d, s, night } = useApp()
  const now = useNow(60_000)
  const [from, to] = rangeOf(range, d, now)
  return { from, to, props: { from, to, tz: deviceTz(), unit: s.tempUnit, threshold: s.feverThresholdC, pal: night ? NIGHT : LIGHT, temps: d.temperatures, doses: d.doses, meds: d.meds, symptoms: d.symptoms, fluids: d.fluids, meals: d.meals } }
}

export function Timeline() {
  const { d, open } = useApp()
  const [range, setRange] = useState<Range>('day')
  const [only, setOnly] = useState<EventTable>()
  const c = useChart(range)
  const list = entries(d, c.from, c.to + HOUR, only ? [only] : undefined)
  const names: Record<EventTable, [string, string]> = { temperatures: ['Ateş', 'Temperature'], doses: ['İlaç', 'Medicine'], symptoms: ['Semptom', 'Symptoms'], fluids: ['Sıvı', 'Fluids'], meals: ['Öğün', 'Meals'], diapers: ['Bez', 'Nappies'], notes: ['Not', 'Notes'] }
  return <div><RangeTabs value={range} onChange={setRange} />
    <div className="card px-2"><Chart {...c.props} /></div>
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">{[undefined, ...Object.keys(names)].map(k => <button type="button" key={k ?? 'all'} className="chip shrink-0" aria-pressed={only === k} onClick={() => setOnly(k as EventTable)}>{k ? tx(...names[k as EventTable]) : tx('Tümü', 'All')}</button>)}</div>
    {list.length ? <EntryList key={range + only} list={list} /> : <Empty scene="diary" text={tx('Bu aralıkta kayıt yok.', 'No records in this range.')} action={<Btn kind="plain" onClick={() => open({ kind: 'quick' })}>{tx('Kayıt ekle', 'Add a record')}</Btn>} />}
  </div>
}

/** Before and after readings side by side. No interpretation. */
export function doseEffects(d: Data, from: number, to: number, unit: 'C' | 'F') {
  const ts = [...d.temperatures].sort((a, b) => a.at - b.at)
  return d.doses.filter(x => x.at >= from && x.at <= to && d.meds.find(m => m.id === x.medicationId)?.form !== 'eyedrop').flatMap(dose => {
    const before = ts.filter(t => t.at <= dose.at && t.at > dose.at - 6 * HOUR).at(-1)
    const later = d.doses.filter(x => x.at > dose.at && x.ruleSnapshot.form !== 'eyedrop').sort((a, b) => a.at - b.at)[0]
    const after = ts.filter(t => t.at > dose.at && t.at <= dose.at + 6 * HOUR && (!later || t.at <= later.at)).slice(0, 4)
    if (!before && !after.length) return []
    const f = (t: T.Temperature) => `${deg(t.celsius, unit)} (${pick(METHODS, t.method)})`
    const text = [before && `${tx('Doz öncesi', 'Before')} ${f(before)}`, ...after.map(t => `${tx(`${dur(t.at - dose.at)} sonra`, `${dur(t.at - dose.at)} after`)} ${f(t)}`)].filter(Boolean).join(', ')
    return [{ dose, text, mixed: new Set([before, ...after].filter(Boolean).map(t => t!.method)).size > 1 }]
  })
}
export function Fever() {
  const { d, s, child, open } = useApp()
  const [range, setRange] = useState<Range>('day')
  const c = useChart(range)
  const ill = d.illnesses[0]
  const info = feverInfo(d.temperatures, ill, s.feverThresholdC, child.birthDate)
  const eff = doseEffects(d, c.from, c.to, s.tempUnit)
  const [edit, setEdit] = useState(false)
  const [end, setEnd] = useState(false)
  const list = entries(d, c.from, c.to + HOUR, ['temperatures'])
  return <div><Btn icon="thermo" className="mt-1" onClick={() => open({ kind: 'temperatures' })}>{tx('Ölçüm ekle', 'Add a reading')}</Btn><RangeTabs value={range} onChange={setRange} />
    <div className="card px-2"><Chart {...c.props} only="fever" /></div>
    {ill && <Card className="mt-3" title={ill.endAt === undefined ? tx('Hastalık dönemi sürüyor', 'Illness period in progress') : tx('Son hastalık dönemi', 'Last illness period')} icon="calendar">
      <p>{stamp(ill.startAt, ill.tz)} – {ill.endAt ? stamp(ill.endAt, ill.tz) : tx('sürüyor', 'now')}</p>
      {info && <p className="mt-1">{tx(`İlk ateşli ölçüm ${stamp(info.first.at, info.first.tz)}. Son ateşli ölçüm ${info.day}. günde.`, `First fever reading ${stamp(info.first.at, info.first.tz)}. Latest fever reading on day ${info.day}.`)}</p>}
      <div className="mt-3 flex flex-wrap gap-2"><Btn small kind="outline" onClick={() => setEdit(true)}>{tx('Başlangıcı düzelt', 'Correct the start')}</Btn>{ill.endAt === undefined ? <Btn small kind="outline" onClick={() => setEnd(true)}>{tx('Dönemi bitir', 'End the period')}</Btn> : <Btn small kind="outline" onClick={() => save<T.Illness>('illnesses', { ...ill, endAt: undefined })}>{tx('Yeniden aç', 'Reopen')}</Btn>}</div></Card>}
    {!ill && <Card className="mt-3" title={tx('Hastalık dönemi', 'Illness period')}><p className="text-muted">{tx('İlk ateşli ölçümde kendiliğinden başlar.', 'It starts automatically with the first fever reading.')}</p><Btn small kind="outline" className="mt-2" onClick={() => save<T.Illness>('illnesses', { childId: child.id, startAt: Date.now(), tz: deviceTz() })}>{tx('Şimdi başlat', 'Start now')}</Btn></Card>}
    {eff.length > 0 && <Card className="mt-3" title={tx('Dozların çevresindeki ölçümler', 'Readings around doses')}><ul className="divide">{eff.map(e => <li key={e.dose.id} className="py-2"><b>{d.meds.find(m => m.id === e.dose.medicationId)?.name ?? e.dose.ruleSnapshot.name}, {doseAmount(e.dose)}</b> · {stamp(e.dose.at, e.dose.tz)}<br />{e.text}{e.mixed && <span className="block text-sm text-muted">{tx('Ölçüm yöntemleri farklı.', 'Different methods were used.')}</span>}</li>)}</ul></Card>}
    {list.length > 0 ? <EntryList key={range} list={list} /> : <Empty scene="diary" text={tx('Bu aralıkta ölçüm yok.', 'No readings in this range.')} />}
    {edit && ill && <StartDialog ill={ill} onClose={() => setEdit(false)} />}
    {end && ill && <ConfirmDialog title={tx('Hastalık dönemi bitirilsin mi?', 'End the illness period?')} text={tx('Ateş uyarı bantları kalkar, kayıtlar durur. Yeni bir ateşli ölçüm yeni dönem başlatır.', 'Fever banners are removed and records stay. A new fever reading starts a new period.')} yes={tx('Bitir', 'End it')} onNo={() => setEnd(false)} onYes={async () => { await save<T.Illness>('illnesses', { ...ill, endAt: Date.now() }); setEnd(false) }} />}
  </div>
}
function StartDialog({ ill, onClose }: { ill: T.Illness; onClose: () => void }) {
  const w = useWhen(ill.startAt)
  return <ConfirmDialog title={tx('Dönemin başlangıcı', 'Start of the period')} yes={tx('Kaydet', 'Save')} onNo={onClose} disabled={!!w.error || w.get() > (ill.endAt ?? Date.now())} onYes={async () => { await save<T.Illness>('illnesses', { ...ill, startAt: w.get() }); onClose() }}>{w.el}</ConfirmDialog>
}

export function Symptoms() {
  const { d, open, toast } = useApp()
  const now = useNow(60_000)
  const ongoing = d.symptoms.filter(x => x.endAt === undefined)
  return <div className="space-y-3 pt-1"><Btn icon="symptom" onClick={() => open({ kind: 'symptoms' })}>{tx('Semptom ekle', 'Add symptoms')}</Btn>
    {ongoing.length > 0 && <Card title={tx('Devam edenler', 'Ongoing')}><ul className="divide">{ongoing.map(x => <li key={x.id} className="flex items-center gap-2 py-2"><Icon name={x.type in RED_FLAGS ? 'emergency' : 'symptom'} color={x.type in RED_FLAGS ? 'var(--critical)' : 'var(--c-purple)'} /><span className="min-w-0 flex-1"><b>{symptomName(x.type)}</b><span className="block text-sm text-muted">{dur(now - x.at)}</span></span><Btn small kind="outline" onClick={async () => { await save<T.Symptom>('symptoms', { ...x, endAt: Date.now() }); toast(tx('Bitti olarak işaretlendi', 'Marked as ended'), () => save('symptoms', x)) }}>{tx('Bitti', 'Ended')}</Btn></li>)}</ul></Card>}
    {d.symptoms.length ? <EntryList list={entries(d, 0, now + HOUR, ['symptoms'])} /> : <Empty scene="night" text={tx('Semptom kaydı yok.', 'No symptoms recorded.')} />}</div>
}

export function Feeding() {
  const { d, s, open } = useApp()
  const now = useNow(60_000)
  const today = dayStart(now, deviceTz())
  const f = fluidTotal(d.fluids.filter(x => x.at >= today))
  const f24 = fluidTotal(between(d.fluids, now - DAY, now + HOUR))
  const m = mealSummary(d.meals.filter(x => x.at >= today))
  const fresh = d.meals.filter(x => x.isNewFood).slice(0, 10)
  return <div className="space-y-3 pt-1"><div className="grid grid-cols-2 gap-3"><Btn icon="cup" onClick={() => open({ kind: 'fluids' })}>{tx('Sıvı', 'Fluids')}</Btn><Btn icon="bowl" onClick={() => open({ kind: 'meals' })}>{tx('Öğün', 'Meal')}</Btn></div>
    <Card title={tx('Bugün', 'Today')}><p className="num text-2xl">{num(f.ml)} ml</p>{f.unconverted.length > 0 && <p className="text-sm text-muted">{tx(`ve ml'ye çevrilemeyen ${f.unconverted.length} kayıt`, `and ${f.unconverted.length} records not convertible to ml`)}</p>}
      <p className="mt-2"><b>{m.meals}</b> {tx('öğün', 'meals')}, <b>{m.snacks}</b> {tx('atıştırmalık', 'snacks')}{m.notEaten > 0 && <>, <b>{m.notEaten}</b> {tx('öğün yenmedi', 'not eaten')}</>}</p>
      {m.totals.length > 0 && <p className="text-sm text-muted">{tx('Tamamı yenen porsiyonlar', 'Portions fully eaten')}: {m.totals.map(x => `${num(x.amount)} ${x.unit}`).join(', ')}</p>}
      <p className="mt-2 border-t border-line pt-2 text-[0.9375rem]">{tx('Son 24 saat', 'Last 24 hours')}: <b>{num(f24.ml)} ml</b></p></Card>
    {fresh.length > 0 && <Card title={tx('Yeni gıdalar', 'New foods')} icon="bowl"><ul className="divide">{fresh.map(x => { const n = nearbySymptoms(x, d.symptoms, s.newFoodWindowHours); return <li key={x.id} className="py-2"><b>{x.newFood ?? x.foods}</b> · {stamp(x.at, x.tz)}<span className="block text-sm text-muted">{tx('Zaman olarak yakın kayıtlar', 'Records close in time')}: {n.length ? n.map(y => `${symptomName(y.type)} (${tx(`${dur(y.at - x.at)} sonra`, `${dur(y.at - x.at)} later`)})`).join(', ') : tx('yok', 'none')}</span></li> })}</ul><p className="text-sm text-muted">{tx('Bu liste yalnızca zamanı gösterir, neden sonuç ilişkisi kurmaz.', 'This list shows timing only. It does not imply a cause.')}</p></Card>}
    {d.fluids.length + d.meals.length ? <EntryList list={entries(d, 0, now + HOUR, ['fluids', 'meals'])} /> : <Empty scene="table" text={tx('Beslenme kaydı yok.', 'No feeding records.')} />}</div>
}
export function Diapers() {
  const { d, open } = useApp()
  const now = useNow(60_000)
  const w = between(d.diapers, now - DAY, now + HOUR)
  const last = d.diapers.find(isUrine)
  return <div className="space-y-3 pt-1"><Btn icon="diaper" onClick={() => open({ kind: 'diapers' })}>{tx('Bez kaydı ekle', 'Add a nappy')}</Btn>
    <Card title={tx('Son 24 saat', 'Last 24 hours')}><div className="grid grid-cols-2 text-center"><div><div className="num text-2xl">{w.filter(isUrine).length}</div><div className="text-sm text-muted">{tx('idrar', 'urine')}</div></div><div><div className="num text-2xl">{w.length}</div><div className="text-sm text-muted">{tx('bez kaydı', 'nappy records')}</div></div></div>
      {last && <p className="mt-2 border-t border-line pt-2 text-[0.9375rem]">{tx('Son idrar kaydı', 'Last urine record')}: {dur(now - last.at)} {tx('önce', 'ago')}</p>}</Card>
    {d.diapers.length ? <EntryList list={entries(d, 0, now + HOUR, ['diapers'])} /> : <Empty scene="night" text={tx('Bez kaydı yok.', 'No nappy records.')} />}</div>
}

export function Reports() {
  const { d, child, s, toast } = useApp()
  const now = useMemo(() => Date.now(), [])
  const tz = deviceTz()
  const [kind, setKind] = useState<Range | 'custom'>('week')
  const [a, setA] = useState(localDate(now - 6 * DAY, tz))
  const [b, setB] = useState(localDate(now, tz))
  const [pdf, setPdf] = useState<Report>()
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState(false)
  const reset = () => setPdf(undefined)
  const bad = kind === 'custom' && (!a || !b || a > b)
  const make = async () => {
    setBusy(true)
    setFail(false)
    try {
      const [from, to] = kind === 'custom' ? [dayStart(Date.parse(a + 'T12:00Z'), tz), dayStart(Date.parse(b + 'T12:00Z') + DAY, tz) - 1] : rangeOf(kind, d, Date.now())
      const { buildReport } = await import('../services/report')
      setPdf(await buildReport({ d, child, s, from, to }))
    } catch (e) { console.error((e as Error).name); setFail(true) }
    setBusy(false)
  }
  const illness = d.illnesses.length > 0 && d.illnesses.some(i => inIllness(now, i) || i.endAt)
  const opts: [Range | 'custom', string][] = [['day', tx('24 saat', '24 hours')], ['week', tx('7 gün', '7 days')], ...(illness ? [['illness', tx('Hastalık dönemi', 'Illness period')] as [Range, string]] : []), ['custom', tx('Tarih seç', 'Choose dates')]]
  return <div className="pt-1"><p className="text-muted">{tx('Doktor randevusuna götürebileceğiniz PDF. Dosya bu telefonda hazırlanır.', 'A PDF to take to a doctor’s appointment. It is made on this phone.')}</p>
    <div className="mt-3 flex flex-wrap gap-2">{opts.map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={kind === k} onClick={() => { setKind(k); reset() }}>{l}</button>)}</div>
    {kind === 'custom' && <div className="grid grid-cols-2 gap-3"><Input label={tx('İlk gün', 'First day')} type="date" value={a} onChange={v => { setA(v); reset() }} /><Input label={tx('Son gün', 'Last day')} type="date" value={b} onChange={v => { setB(v); reset() }} /></div>}
    {bad && <p role="alert" className="mt-2 text-critical">{tx('Son gün, ilk günden önce olamaz.', 'The last day cannot be before the first.')}</p>}
    {!pdf && <Btn className="mt-4" icon="report" disabled={busy || bad} onClick={make}>{busy ? tx('Hazırlanıyor…', 'Preparing…') : tx('Raporu hazırla', 'Make the report')}</Btn>}
    {fail && <p role="alert" className="mt-3 font-semibold text-critical">{tx('Rapor hazırlanamadı. Daha kısa bir aralık deneyin.', 'The report could not be made. Try a shorter range.')}</p>}
    {pdf ? <div className="mt-4 space-y-3"><p className="text-sm">{tx('Bu dosya sağlık bilgisi içerir. Yalnızca siz paylaşırsanız telefondan çıkar.', 'This file contains health information. It leaves the phone only if you share it.')}</p>
      <Btn icon="share" onClick={async () => { const { shareFile } = await import('../services/share'); if (await shareFile(pdf.file) === 'downloaded') toast(tx('PDF indirildi', 'PDF downloaded')) }}>{tx('PDF’i paylaş', 'Share the PDF')}</Btn>
      <h2>{tx('Önizleme', 'Preview')}</h2><div data-testid="preview" className="card text-[0.875rem]"><dl>{pdf.info.map(([k, v]) => <div key={k} className="flex gap-2 py-0.5"><dt className="w-32 shrink-0 text-muted">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}</dl>
        <img alt={tx('Zaman çizelgesi grafiği', 'Timeline chart')} className="my-3 w-full rounded-xl bg-white p-1" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pdf.chart)} />
        {pdf.sections.map(x => <section key={x.title} className="mt-4"><h2>{x.title}</h2>{x.note && <p className="text-sm text-muted">{x.note}</p>}<div className="overflow-x-auto"><table className="mt-1 w-full text-left text-[0.8125rem]"><thead><tr>{x.head!.map(h => <th key={h} className="pr-3 font-semibold text-muted">{h}</th>)}</tr></thead><tbody>{x.rows.map((r, i) => <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="py-1 pr-3">{c}</td>)}</tr>)}</tbody></table></div></section>)}</div></div>
      : <Empty scene="diary" text={tx('Ateş grafiği, dozlar, semptomlar, beslenme, bez ve notlar rapora girer.', 'The report includes the temperature chart, doses, symptoms, feeding, nappies and notes.')} />}
  </div>
}
