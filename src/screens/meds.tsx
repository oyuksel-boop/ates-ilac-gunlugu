import { useState } from 'react'
import { save } from '../db/repo'
import { isPositive, parseDecimal } from '../domain/decimal'
import { parseIngredients } from '../domain/ingredients'
import { canLeaveUnspecified, ingredientTotals, medStatus, missingRules, RULE_FIELDS, scheduleTooClose, sharedIngredients } from '../domain/rules'
import { deviceTz, localDate } from '../domain/time'
import type * as T from '../domain/types'
import { EYES, FORMS, TOOLS, UNITS, alertText, ago, dateStr, dur, num, pick, tx, unitName, doseWord } from '../i18n'
import { endFor, medSchedule, shareFile } from '../services/share'
import { useApp, useNow } from '../ui/ctx'
import { COLORS, Icon } from '../ui/icons'
import { AlertBox, Btn, Card, Choice, Demo, Empty, Field, Input, Sheet, Toggle } from '../ui/kit'
import { History } from './forms'

const UNIT_FOR: Record<T.MedForm, T.DoseUnit[]> = { syrup: ['ml'], tablet: ['tablet', 'mg'], suppository: ['suppository', 'mg'], eyedrop: ['drop'], supplement: ['ml', 'drop', 'tablet', 'mg', 'other'], other: ['ml', 'mg', 'drop', 'tablet', 'other'] }
const FROM_LABEL = () => tx('Bu değerleri doktor veya eczacı talimatından ya da ilaç kutusundan girin.', 'Enter these from your doctor’s or pharmacist’s instructions, or from the medicine box.')
export const intervalText = (m?: number) => (m ? dur(m * 60_000) : '–')

/** Reads the rules back as a sentence so a mistyped number is easy to spot. */
export function RuleSummary({ med }: { med: T.MedRule }) {
  const v = (f: T.RuleField, text: string) => med.unspecified?.includes(f) && canLeaveUnspecified(med.form) ? tx('talimatta belirtilmemiş', 'not stated') : med[f] ? text : tx('eksik', 'missing')
  const u = unitName(med.doseUnit)
  return <ul className="text-[0.9375rem]">
    <li>{tx('Tek doz', 'Single dose')}: <b>{v('doseAmount', `${num(med.doseAmount)} ${unitName(med.doseUnit, med.doseAmount)}`)}</b></li>
    <li>{tx('En az aralık', 'Minimum interval')}: <b>{v('minIntervalMinutes', intervalText(med.minIntervalMinutes))}</b></li>
    <li>{tx('24 saatte en fazla', 'Maximum in 24 hours')}: <b>{v('maxDoses24h', `${med.maxDoses24h} ${doseWord(med.maxDoses24h)}`)}</b>, {tx('toplam', 'total')} <b>{v('maxAmount24h', `${num(med.maxAmount24h)} ${u}`)}</b></li>
    {(med.startDate || med.endDate) && <li>{dateStr(med.startDate) || '…'} – {dateStr(med.endDate) || '…'}</li>}
  </ul>
}

export function MedForm({ edit, onDone, notice, childId }: { edit?: T.Medication; onDone: () => void; notice?: string; childId?: string }) {
  const app = useApp()
  const meds = app?.d.meds ?? []
  const cid = childId ?? edit?.childId ?? app.child.id
  const [name, setName] = useState(edit?.name ?? '')
  const [form, setForm] = useState<T.MedForm | undefined>(edit?.form)
  const [ing, setIng] = useState(edit?.ingredients.map(i => i.label).join(', ') ?? '')
  const [unknown, setUnknown] = useState(edit?.ingredientsUnknown ?? false)
  const [conc, setConc] = useState(num(edit?.mgPerMl))
  const [unit, setUnit] = useState<T.DoseUnit | undefined>(edit?.doseUnit)
  const [f, setF] = useState<Record<T.RuleField, string>>({ doseAmount: num(edit?.doseAmount), minIntervalMinutes: edit?.minIntervalMinutes ? num(String(edit.minIntervalMinutes / 60)) : '', maxDoses24h: edit?.maxDoses24h ? String(edit.maxDoses24h) : '', maxAmount24h: num(edit?.maxAmount24h) })
  const [uns, setUns] = useState<T.RuleField[]>(edit?.unspecified ?? [])
  const [start, setStart] = useState(edit?.startDate ?? '')
  const [end, setEnd] = useState(edit?.endDate ?? '')
  const [eye, setEye] = useState<string | undefined>(edit?.eye)
  const [days, setDays] = useState(edit?.durationDays ? String(edit.durationDays) : '')
  const [times, setTimes] = useState<string[]>(edit?.scheduleTimes ?? [])
  const [color, setColor] = useState(edit?.color ?? COLORS.find(c => !meds.some(m => m.color === c)) ?? 'teal')
  const [tool, setTool] = useState<string>(edit?.tool ?? 'none')
  const [active, setActive] = useState(edit?.active ?? true)
  const [err, setErr] = useState<Record<string, string>>({})
  const [review, setReview] = useState<T.Medication>()
  const locked = !!edit && !!app?.d.doses.some(x => x.medicationId === edit.id)
  const opt = !!form && canLeaveUnspecified(form)
  const u = unit ? unitName(unit) : ''

  const build = (): T.Medication | undefined => {
    const e: Record<string, string> = {}
    const ingredients = parseIngredients(ing)
    if (!name.trim()) e.name = tx('İlacın adını yazın.', 'Enter the name.')
    if (!form) e.form = tx('Türünü seçin.', 'Choose the type.')
    if (!ingredients.length && !unknown) e.ing = tx('Etken maddeyi kutudan yazın veya “Bilmiyorum” seçin.', 'Enter the active ingredient from the box, or choose “I don’t know”.')
    if (!unit) e.unit = tx('Birimi seçin.', 'Choose the unit.')
    const missing = tx('Bu alan gerekli.', 'This is required.')
    const bad = tx('Sıfırdan büyük bir sayı girin.', 'Enter a number above zero.')
    for (const k of RULE_FIELDS) if (!(opt && uns.includes(k))) {
      if (!f[k].trim()) e[k] = missing
      else if (!isPositive(f[k]) || (k === 'maxDoses24h' && !/^\d{1,3}$/.test(f[k].trim()))) e[k] = bad
    }
    if (!e.minIntervalMinutes && f.minIntervalMinutes && Math.round(Number(parseDecimal(f.minIntervalMinutes)) * 60) < 1) e.minIntervalMinutes = bad
    if (conc && !isPositive(conc)) e.conc = bad
    if (form === 'eyedrop' && days && !/^[1-9]\d{0,2}$/.test(days)) e.days = bad
    const last = form === 'eyedrop' && days && !e.days ? endFor(start || undefined, Number(days)) : end
    if (start && last && last < start) e.end = tx('Bitiş, başlangıçtan önce olamaz.', 'The end cannot be before the start.')
    setErr(e)
    if (Object.keys(e).length) return undefined
    const val = (k: T.RuleField) => (opt && uns.includes(k) ? undefined : f[k])
    return {
      ...(edit ?? ({} as T.Medication)), childId: cid, name: name.trim(), form: form!, ingredients, ingredientsUnknown: !ingredients.length, mgPerMl: conc ? parseDecimal(conc)! : undefined,
      doseUnit: unit!, doseAmount: val('doseAmount') ? parseDecimal(f.doseAmount)! : undefined, minIntervalMinutes: val('minIntervalMinutes') ? Math.round(Number(parseDecimal(f.minIntervalMinutes)) * 60) : undefined,
      maxDoses24h: val('maxDoses24h') ? Number(f.maxDoses24h) : undefined, maxAmount24h: val('maxAmount24h') ? parseDecimal(f.maxAmount24h)! : undefined, unspecified: opt ? uns : undefined,
      startDate: start || (last ? localDate(Date.now(), deviceTz()) : undefined), endDate: last || undefined, eye: form === 'eyedrop' ? (eye as T.Eye) : undefined, durationDays: form === 'eyedrop' && days ? Number(days) : undefined,
      scheduleTimes: [...new Set(times.filter(Boolean))].sort(), color, tool: tool as T.Tool, active, isTemplate: undefined, ruleVersion: (edit?.ruleVersion ?? 0) + 1,
    }
  }
  if (review) {
    const twins = meds.filter(m => m.id !== edit?.id && sharedIngredients(review, m).length)
    return <Sheet title={tx('Girdiğiniz kuralları okuyun', 'Read back the rules you entered')} onClose={() => setReview(undefined)} footer={<><Btn onClick={async () => { await save<T.Medication>('medications', review); onDone() }}>{tx('Talimatla aynı, kaydet', 'Matches the instructions, save')}</Btn><Btn kind="plain" onClick={() => setReview(undefined)}>{tx('Düzelt', 'Correct it')}</Btn></>}>
      <div className="card mt-2"><div className="mb-3 flex items-center gap-3"><Icon name={review.form} size={40} color={`var(--c-${review.color})`} /><div><div className="text-xl font-bold">{review.name}</div><div className="text-muted">{review.ingredients.map(i => i.label).join(', ') || tx('Etken madde bilinmiyor', 'Ingredient unknown')}</div></div></div><RuleSummary med={review} />
        {!!review.scheduleTimes?.length && <p className="mt-2">{tx('Hatırlatma saatleri', 'Reminder times')}: <b>{review.scheduleTimes.join(', ')}</b></p>}</div>
      <div className="mt-3 space-y-2">
        {twins.map(m => <AlertBox key={m.id} level="caution" strong text={alertText('SAME_INGREDIENT_SETUP', { medB: m.name, ingredient: sharedIngredients(review, m).map(i => i.label).join(', ') })} />)}
        {review.ingredientsUnknown && <AlertBox level="caution" text={tx('Etken madde girilmedi. Çift doz denetimi bu ilaç için çalışmaz.', 'No active ingredient entered. The double dose check does not work for this medicine.')} />}
        {scheduleTooClose(review.scheduleTimes ?? [], review.minIntervalMinutes) && <AlertBox level="caution" text={alertText('SCHEDULE_TOO_CLOSE')} />}
      </div></Sheet>
  }
  const rule = (k: T.RuleField, label: string, suffix: string) => {
    const off = opt && uns.includes(k)
    return <><Input label={label} inputMode={k === 'maxDoses24h' ? 'numeric' : 'decimal'} suffix={suffix} value={off ? '' : f[k]} disabled={off} onChange={v => setF({ ...f, [k]: v })} error={off ? undefined : err[k]} />
      {opt && <button type="button" className="chip mt-2" aria-pressed={off} onClick={() => setUns(off ? uns.filter(x => x !== k) : [...uns, k])}>{off && <Icon name="check" size={18} />}{tx('Talimatta belirtilmemiş', 'Not stated in the instructions')}</button>}</>
  }
  return <Sheet title={edit ? edit.name : tx('Yeni ilaç', 'New medicine')} onClose={onDone === undefined ? undefined : () => (app ? app.open(null) : onDone())} footer={<Btn onClick={() => { const m = build(); if (m) setReview(m); else setTimeout(() => document.querySelector('[role=alert]')?.scrollIntoView({ block: 'center' }), 50) }}>{tx('Kontrol et', 'Review')}</Btn>}>
    {notice && <AlertBox level="info" text={notice} />}
    <Input label={tx('İlaç adı', 'Name')} value={name} onChange={setName} maxLength={60} error={err.name} />
    <Choice label={tx('Tür', 'Type')} options={locked ? { [form!]: FORMS[form!] } : FORMS} value={form} onChange={v => { const x = v as T.MedForm; setForm(x); if (!unit || !UNIT_FOR[x].includes(unit)) setUnit(UNIT_FOR[x].length === 1 ? UNIT_FOR[x][0] : undefined) }} />
    {err.form && <p role="alert" className="mt-1 text-sm text-critical">{err.form}</p>}
    <Input label={tx('Etken madde', 'Active ingredient')} hint={tx('Birden fazlaysa virgülle ayırın.', 'Separate several with commas.')} value={ing} onChange={v => { setIng(v); if (v) setUnknown(false) }} error={err.ing} />
    {!ing && <button type="button" className="chip mt-2" aria-pressed={unknown} onClick={() => setUnknown(!unknown)}>{unknown && <Icon name="check" size={18} />}{tx('Bilmiyorum', 'I don’t know')}</button>}
    <section className="card mt-5"><h2>{tx('Kullanım kuralları', 'Rules')}</h2><div className="mt-2"><AlertBox level="info" text={FROM_LABEL()} /></div>
      {form && (UNIT_FOR[form].length > 1 || !unit) && <Choice label={tx('Birim', 'Unit')} options={Object.fromEntries((locked ? [unit!] : UNIT_FOR[form]).map(k => [k, UNITS[k]]))} value={unit} onChange={v => setUnit(v as T.DoseUnit)} />}
      {err.unit && form && <p role="alert" className="mt-1 text-sm text-critical">{err.unit}</p>}
      {form === 'eyedrop' && <Choice label={tx('Hangi göz?', 'Which eye?')} options={EYES} value={eye} onChange={setEye} />}
      {rule('doseAmount', form === 'eyedrop' ? tx('Göz başına damla', 'Drops per eye') : tx('Tek doz miktarı', 'Single dose amount'), u)}
      {rule('minIntervalMinutes', tx('Dozlar arası en az süre', 'Minimum time between doses'), tx('saat', 'hours'))}
      {rule('maxDoses24h', tx('24 saatte en fazla doz sayısı', 'Maximum number of doses in 24 hours'), tx('doz', 'doses'))}
      {rule('maxAmount24h', form === 'eyedrop' ? tx('24 saatte göz başına en fazla toplam', 'Maximum total per eye in 24 hours') : tx('24 saatte en fazla toplam miktar', 'Maximum total amount in 24 hours'), u)}
    </section>
    <section className="card mt-4"><h2>{tx('Tarihler ve saatler', 'Dates and times')}</h2>
      <Input label={tx('Başlangıç (isteğe bağlı)', 'Start (optional)')} type="date" value={start} onChange={setStart} />
      {form === 'eyedrop' ? <Input label={tx('Kaç gün kullanılacak? (isteğe bağlı)', 'How many days? (optional)')} inputMode="numeric" value={days} onChange={v => { setDays(v); if (!v) setEnd('') }} error={err.days ?? err.end} hint={!days && end ? `${tx('Bitiş', 'End')}: ${dateStr(end)}` : undefined} /> : <Input label={tx('Bitiş (isteğe bağlı)', 'End (optional)')} type="date" value={end} onChange={setEnd} error={err.end} />}
      <Field label={tx('Günlük hatırlatma saatleri (isteğe bağlı)', 'Daily reminder times (optional)')} hint={tx('Talimatta belirli saatler varsa girin. Uygulama saat önermez.', 'Enter these if the instructions give set times. The app does not suggest times.')}><TimeList times={times} onChange={setTimes} /></Field>
    </section>
    {form === 'syrup' && <Input label={tx('Konsantrasyon (isteğe bağlı)', 'Concentration (optional)')} suffix="mg / ml" inputMode="decimal" value={conc} onChange={setConc} error={err.conc} hint={tx('Kutuda yazan 1 ml içindeki mg. Yalnızca etken madde toplamını göstermek için.', 'The mg in 1 ml as printed on the box. Only used to show ingredient totals.')} />}
    <Choice label={tx('Ölçü aracı', 'Measuring tool')} options={TOOLS} value={tool} onChange={setTool} />
    <Field label={tx('Renk', 'Colour')}><ColorPick value={color} onChange={setColor} icon={form ?? 'syrup'} /></Field>
    {edit && <><div className="mt-3"><Toggle label={tx('Kullanımda', 'In use')} hint={tx('Kapatılınca ana sayfadan kalkar, kayıtları durur.', 'When off it leaves the home screen. Its records stay.')} on={active} onChange={setActive} /></div><History id={edit.id} /></>}
  </Sheet>
}
const COLOR_NAMES: Record<string, [string, string]> = { teal: ['Çam yeşili', 'Teal'], blue: ['Mavi', 'Blue'], orange: ['Turuncu', 'Orange'], green: ['Yeşil', 'Green'], purple: ['Mor', 'Purple'], amber: ['Hardal', 'Amber'] }
export const ColorPick = ({ value, onChange, icon }: { value: string; onChange: (c: string) => void; icon: string }) =>
  <div className="flex flex-wrap gap-2">{COLORS.map(c => <button type="button" key={c} aria-label={tx(...COLOR_NAMES[c])} aria-pressed={value === c} onClick={() => onChange(c)} className="chip h-12 w-12 justify-center p-0"><Icon name={icon} color={`var(--c-${c})`} /></button>)}</div>
export function TimeList({ times, onChange }: { times: string[]; onChange: (t: string[]) => void }) {
  return <div className="space-y-2">{times.map((t, i) => <div key={i} className="flex gap-2"><input type="time" aria-label={`${tx('Saat', 'Time')} ${i + 1}`} className="input" value={t} onChange={e => onChange(times.map((x, j) => (j === i ? e.target.value : x)))} /><button type="button" aria-label={tx('Saati sil', 'Remove time')} className="chip" onClick={() => onChange(times.filter((_, j) => j !== i))}><Icon name="trash" size={20} /></button></div>)}
    <Btn kind="plain" small icon="plus" onClick={() => onChange([...times, ''])}>{tx('Saat ekle', 'Add a time')}</Btn></div>
}

export function Meds() {
  const { d, s, open, toast, child } = useApp()
  const now = useNow(30_000)
  const today = localDate(now, deviceTz())
  const groups = { on: d.meds.filter(m => m.active && !(m.endDate && m.endDate < today)), ended: d.meds.filter(m => m.active && m.endDate && m.endDate < today), off: d.meds.filter(m => !m.active) }
  const totals = ingredientTotals(d.meds, d.doses, now)
  const card = (m: T.Medication) => {
    const st = medStatus(m, d.doses, now)
    const miss = missingRules(m).length > 0
    return <Card key={m.id}><button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => open({ kind: 'med', edit: m })}><Icon name={m.form} size={38} color={`var(--c-${m.color})`} /><span className="min-w-0 flex-1"><span className="block break-words text-lg font-bold">{m.name}</span><span className="block text-sm text-muted">{[pick(FORMS, m.form), m.ingredients.map(i => i.label).join(', ')].filter(Boolean).join(' · ')}</span></span>{m.isDemo && <Demo />}<Icon name="next" size={20} className="text-muted" /></button>
      <div className="mt-2">{miss ? <><AlertBox level="info" text={tx('Kural eksik. Doz kaydı için önce kuralları girin.', 'Rules missing. Enter them before recording a dose.')} /><Btn className="mt-2" onClick={() => open({ kind: 'med', edit: m })}>{tx('Kuralları gir', 'Enter rules')}</Btn></> : <>
        <RuleSummary med={m} />
        <p className="mt-2 text-[0.9375rem]">{st.last ? `${tx('Son kayıt', 'Last record')}: ${ago(now - st.last.at)} · ${tx('Son 24 saat', 'Last 24 hours')}: ${st.n} ${doseWord(st.n)}` : tx('Henüz doz kaydı yok', 'No doses recorded yet')}</p>
        {!!m.ingredientsUnknown && <p className="mt-1 text-sm text-muted">{tx('Etken madde girilmedi. Çift doz denetimi bu ilaç için çalışmaz.', 'No ingredient entered. The double dose check does not work for this medicine.')}</p>}
        {!!m.scheduleTimes?.length && <Btn kind="plain" className="mt-3" icon="calendar" onClick={async () => { const r = await shareFile(medSchedule(s, m)); if (r !== 'cancelled') toast(tx('Takvim’de göründüğünü kontrol edin.', 'Check that it appears in Calendar.')) }}>{tx('Günlük saatleri takvime ekle', 'Add daily times to calendar')} ({m.scheduleTimes.join(', ')})</Btn>}</>}
      </div></Card>
  }
  return <div className="space-y-3">
    {groups.on.map(card)}
    {!d.meds.length && <Empty scene="diary" text={tx(`${child.name} için kayıtlı ilaç yok.`, `No medicines saved for ${child.name}.`)} />}
    <Btn icon="plus" onClick={() => open({ kind: 'med' })}>{tx('İlaç ekle', 'Add a medicine')}</Btn>
    {totals.map(t => <Card key={t.key} title={`${t.label}: ${tx('son 24 saat', 'last 24 hours')}`}><p>{t.products.join(', ')}</p><p className="num text-xl">{t.n} {doseWord(t.n)}{t.mg !== null && ` · ${num(t.mg)} mg`}</p>{t.mg === null && <p className="text-sm text-muted">{tx('Bazı ürünlerde mg toplamı için gereken konsantrasyon yok. Yalnızca doz sayısı gösteriliyor.', 'Some products lack the concentration needed for an mg total. Only the number of doses is shown.')}</p>}</Card>)}
    <Card title={tx('Doz atladım', 'I missed a dose')}><p>{alertText('MISSED_DOSE')}</p></Card>
    {groups.ended.length > 0 && <><h2 className="pt-2">{tx('Süresi bitenler', 'Period ended')}</h2>{groups.ended.map(card)}</>}
    {groups.off.length > 0 && <><h2 className="pt-2">{tx('Kullanımda olmayanlar', 'Not in use')}</h2>{groups.off.map(card)}</>}
  </div>
}
