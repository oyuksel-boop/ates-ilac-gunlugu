import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { doseEffects } from '../screens/records'
import { ageText } from '../screens/forms'
import { feverInfo, inIllness } from '../domain/fever'
import { fluidTotal, isUrine, mealSummary, nearbySymptoms } from '../domain/intake'
import { OVERRIDE_CODES } from '../domain/rules'
import { addDays, dayStart, deviceTz, formatHm, localDate } from '../domain/time'
import type * as T from '../domain/types'
import { DISCLAIMER, EYES, METHODS, TOOLS, dateStr, deg, getLang, num, pick, symptomName, tx, unitName } from '../i18n'
import { ChartSvg, LIGHT } from '../ui/chart'
import { caregiverName, type Data } from '../ui/ctx'
import { describe } from '../ui/describe'
import { stamp } from '../ui/kit'
import { ruleLine } from './ruleline'

export interface Section { title: string; head?: string[]; rows: string[][]; note?: string; widths?: (number | string)[] }
export interface Report { file: File; chart: string; info: [string, string][]; sections: Section[] }

async function toPng(svg: string, width: number): Promise<{ url: string; w: number; h: number }> {
  const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!
  const w = Number(box[1])
  const h = Number(box[2])
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('width="100%"', `width="${w}" height="${h}"`))
  await img.decode()
  const k = width / w
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 0, 0, c.width, c.height)
  return { url: c.toDataURL('image/png'), w, h }
}

export function reportData({ d, child, s, from, to }: { d: Data; child: T.Child; s: T.Settings; from: number; to: number }) {
  const tz = deviceTz()
  const inr = <E extends { at: number }>(xs: E[]) => xs.filter(x => x.at >= from && x.at <= to).sort((a, b) => a.at - b.at)
  const who = (id: string) => caregiverName(d, id)
  const at = (r: T.EventBase) => stamp(r.at, r.tz)
  const weight = d.weights.at(-1)
  const info: [string, string][] = [
    [tx('Çocuk', 'Child'), `${child.name}${child.isDemo ? ' (DEMO)' : ''}`],
    [tx('Doğum tarihi ve yaş', 'Date of birth and age'), `${dateStr(child.birthDate)}, ${ageText(child.birthDate)}`],
    [tx('Kayıtlı kilo', 'Recorded weight'), weight ? `${num(weight.kg)} kg (${dateStr(weight.date)})` : '–'],
    [tx('Alerji', 'Allergies'), child.allergies || '–'], [tx('Kronik hastalık', 'Long-term conditions'), child.conditions || '–'],
    ...(child.specialDiet ? [[tx('Özel beslenme', 'Special diet'), child.specialDiet] as [string, string]] : []),
    [tx('Tarih aralığı', 'Period'), `${stamp(from, tz)} – ${stamp(to, tz)}`], [tx('Rapor tarihi', 'Report date'), stamp(Date.now(), tz)], [tx('Saat dilimi', 'Time zone'), tz],
  ]
  const sections: Section[] = []
  const add = (x: Section) => { if (x.rows.length) sections.push(x) }
  const H = { time: tx('Saat', 'Time'), by: tx('Kişi', 'By'), note: tx('Not', 'Note') }

  add({ title: tx('İlaçlar ve girilen kurallar', 'Medicines and the rules entered'), head: [tx('İlaç', 'Medicine'), tx('Etken madde', 'Ingredient'), tx('Kural', 'Rules')], widths: [100, 100, '*'],
    note: tx('Kurallar bakıcı tarafından girilmiştir.', 'The rules were entered by the caregiver.'),
    rows: d.meds.filter(m => m.active || d.doses.some(x => x.medicationId === m.id && x.at >= from && x.at <= to)).map(m => [m.name, m.ingredients.map(i => i.label).join(', ') || '–', ruleLine(m)]) })

  const ill = d.illnesses.find(i => i.startAt <= to && (i.endAt ?? Infinity) >= from)
  const fi = feverInfo(d.temperatures.filter(t => t.at <= to), ill, s.feverThresholdC, child.birthDate)
  add({ title: tx('Ateş ölçümleri', 'Temperature readings'), head: [H.time, tx('Sıcaklık', 'Temperature'), tx('Yöntem', 'Method'), H.by, H.note], widths: [78, 62, 70, 80, '*'],
    note: fi && ill ? tx(`Hastalık dönemi ${stamp(ill.startAt, ill.tz)} tarihinde başladı. İlk ateşli ölçüm ${stamp(fi.first.at, fi.first.tz)}, son ateşli ölçüm ${fi.day}. günde.`, `Illness period started ${stamp(ill.startAt, ill.tz)}. First fever reading ${stamp(fi.first.at, fi.first.tz)}, latest fever reading on day ${fi.day}.`) : undefined,
    rows: inr(d.temperatures).map(t => [at(t), deg(t.celsius, s.tempUnit), pick(METHODS, t.method), who(t.caregiverId), t.note ?? '']) })

  const isDrop = (x: T.Dose) => x.ruleSnapshot.form === 'eyedrop'
  const med = (x: T.Dose) => d.meds.find(m => m.id === x.medicationId)?.name ?? x.ruleSnapshot.name
  const flag = (x: T.Dose) => x.overridden ? [tx('Uyarıya rağmen kaydedildi', 'Saved despite a warning') + ': ' + x.warningsAtSave.filter(w => OVERRIDE_CODES.includes(w.code)).map(w => WARN()[w.code]).join(', '), x.overrideNote].filter(Boolean).join('. ') : ''
  const notes = (x: T.Dose) => [flag(x), x.note].filter(Boolean).join('. ')
  add({ title: tx('İlaç dozları', 'Medicine doses'), head: [H.time, tx('İlaç', 'Medicine'), tx('Miktar', 'Amount'), tx('Araç', 'Tool'), H.by, tx('Kilo kaydı', 'Weight'), tx('Uyarı ve not', 'Warnings and notes')], widths: [66, 78, 50, 62, 62, 40, '*'],
    note: tx('Kilo yalnızca o günkü kayıttır, hiçbir hesapta kullanılmaz.', 'Weight is the record on that day only. It is not used in any calculation.'),
    rows: inr(d.doses).filter(x => !isDrop(x)).map(x => [at(x), med(x), `${num(x.amount)} ${unitName(x.unit, x.amount)}`, pick(TOOLS, x.tool), who(x.caregiverId), x.referenceWeightKg ? `${num(x.referenceWeightKg)} kg` : '–', notes(x)]) })
  add({ title: tx('Göz damlası', 'Eye drops'), head: [H.time, tx('İlaç', 'Medicine'), tx('Göz', 'Eye'), tx('Göz başına damla', 'Drops per eye'), H.by, tx('Uyarı ve not', 'Warnings and notes')], widths: [70, 90, 55, 60, 70, '*'],
    rows: inr(d.doses).filter(isDrop).map(x => [at(x), med(x), pick(EYES, x.eye), num(x.amount), who(x.caregiverId), notes(x)]) })
  add({ title: tx('Dozların çevresindeki ölçümler', 'Readings around doses'), head: [H.time, tx('İlaç', 'Medicine'), tx('Ölçümler', 'Readings')], widths: [78, 90, '*'], rows: doseEffects(d, from, to, s.tempUnit).reverse().map(e => [at(e.dose), med(e.dose), e.text + (e.mixed ? ` (${tx('yöntemler farklı', 'different methods')})` : '')]) })
  add({ title: tx('Semptomlar', 'Symptoms'), head: [tx('Başlangıç', 'Start'), tx('Bitiş', 'End'), tx('Belirti', 'Symptom'), H.by, H.note], widths: [78, 78, 120, 70, '*'],
    rows: [...d.symptoms].filter(x => x.at <= to && (x.endAt ?? Infinity) >= from).reverse().map(x => [at(x), x.endAt ? stamp(x.endAt, x.tz) : tx('sürüyor', 'ongoing'), describe('symptoms', x, d.meds, 'C').title, who(x.caregiverId), x.note ?? '']) })

  const days: string[][] = []
  for (let k = localDate(from, tz); k <= localDate(to, tz); k = addDays(k, 1)) {
    const a = Math.max(from, dayStart(Date.parse(k + 'T12:00Z'), tz))
    const b = Math.min(to + 1, dayStart(Date.parse(addDays(k, 1) + 'T12:00Z'), tz))
    const of = <E extends { at: number }>(xs: E[]) => xs.filter(x => x.at >= a && x.at < b)
    const f = fluidTotal(of(d.fluids))
    const m = mealSummary(of(d.meals))
    const n = of(d.diapers)
    if (of(d.fluids).length + of(d.meals).length + n.length) days.push([dateStr(k), `${num(f.ml)} ml${f.unconverted.length ? ` + ${f.unconverted.length} ${tx('çevrilemeyen', 'not convertible')}` : ''}`, `${m.meals}`, `${m.snacks}`, `${n.filter(isUrine).length}`, `${of(d.symptoms).filter(x => x.type === 'vomiting').length}`])
  }
  add({ title: tx('Beslenme, sıvı ve bez: günlük özet', 'Feeding, fluids and nappies: daily summary'), head: [tx('Gün', 'Day'), tx('Sıvı', 'Fluids'), tx('Öğün', 'Meals'), tx('Atıştırmalık', 'Snacks'), tx('İdrar', 'Urine'), tx('Kusma', 'Vomiting')], widths: [80, '*', 45, 65, 45, 50], rows: days, note: tx('Yalnızca kaydedilenler. Hedef veya öneri içermez.', 'Recorded entries only. No targets or recommendations.') })
  const list = (title: string, t: 'fluids' | 'meals' | 'diapers', extra?: (r: T.EventBase) => string) => add({ title, head: [H.time, tx('Kayıt', 'Record'), tx('Ayrıntı', 'Detail'), H.by], widths: [78, 150, '*', 80], rows: inr(d[t] as T.EventBase[]).map(r => { const l = describe(t, r, d.meds, 'C'); return [at(r), l.title, [l.detail, extra?.(r)].filter(Boolean).join('. '), who(r.caregiverId)] }) })
  list(tx('Sıvılar', 'Fluids'), 'fluids')
  list(tx('Öğünler', 'Meals'), 'meals', r => {
    const m = r as T.Meal
    const n = m.isNewFood ? nearbySymptoms(m, d.symptoms, s.newFoodWindowHours) : []
    return n.length ? `${tx('Zaman olarak yakın kayıtlar', 'Records close in time')}: ${n.map(x => `${symptomName(x.type)} ${formatHm(x.at, x.tz)}`).join(', ')}` : ''
  })
  list(tx('Bez kayıtları', 'Nappies'), 'diapers')
  add({ title: tx('Notlar', 'Notes'), head: [H.time, H.note, H.by], widths: [78, '*', 80], rows: inr(d.notes).map(n => { const l = describe('notes', n, d.meds, 'C'); return [at(n), [l.detail, l.title].filter(Boolean).join(': '), who(n.caregiverId)] }) })
  const chart = renderToStaticMarkup(createElement(ChartSvg, { from, to, tz, unit: s.tempUnit, threshold: s.feverThresholdC, pal: LIGHT, width: 620, temps: d.temperatures, doses: d.doses, meds: d.meds, symptoms: d.symptoms, fluids: d.fluids, meals: d.meals }))
  return { info, sections, chart, illnessOpen: !!ill && inIllness(to, ill) }
}
const WARN = (): Record<string, string> => ({
  MIN_INTERVAL: tx('minimum aralık dolmadan', 'before the minimum interval'), MIN_INTERVAL_NEXT: tx('sonraki doza tanımlı aralıktan yakın', 'closer to the next dose than the interval'),
  SAME_INGREDIENT: tx('aynı etken maddeli ürünle yakın', 'close to a product with the same ingredient'), INGREDIENT_COUNT: tx('aynı etken maddede toplam doz sayısı', 'combined count for the same ingredient'),
  MAX_EXCEEDED: tx('24 saatlik tanımlı maksimum aşıldı', 'over the 24-hour maximum set'), OUT_OF_DATES: tx('tanımlı tarihlerin dışında', 'outside the dates set'), AMOUNT_DIFFERS: tx('miktar tanımlı dozdan farklı', 'amount differs from the dose set'),
})

export async function buildReport(i: { d: Data; child: T.Child; s: T.Settings; from: number; to: number }): Promise<Report> {
  const { info, sections, chart } = reportData(i)
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
  const make = pdfMake as unknown as { addVirtualFileSystem(v: unknown): void; createPdf(d: unknown): { getBlob(): Promise<Blob> } }
  make.addVirtualFileSystem(vfs)
  const png = await toPng(chart, 1860)
  const title = tx('Ateş, ilaç ve beslenme günlüğü', 'Fever, medicine and feeding diary')
  const disclaimer = DISCLAIMER[getLang() === 'tr' ? 0 : 1]
  const line = { hLineWidth: (n: number, node: { table: { body: unknown[] } }) => (n === 0 || n === node.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => '#D8CDBF', paddingLeft: () => 3, paddingRight: () => 5, paddingTop: () => 3, paddingBottom: () => 3 }
  const doc = {
    pageSize: 'A4', pageMargins: [36, 36, 36, 58], info: { title }, defaultStyle: { font: 'Roboto', fontSize: 9, color: '#2E2A27', lineHeight: 1.15 },
    footer: (p: number, n: number) => ({ margin: [36, 8, 36, 0], fontSize: 7.5, color: '#655D56', stack: [{ text: disclaimer }, { text: `${p} / ${n}`, alignment: 'right' }] }),
    content: [
      { text: title, fontSize: 17, bold: true, margin: [0, 0, 0, 6] },
      { text: tx('Bakıcının girdiği kayıtlardan hazırlanmıştır. Teşhis veya tedavi önerisi içermez.', 'Made from records entered by the caregiver. It contains no diagnosis or treatment advice.'), color: '#655D56', margin: [0, 0, 0, 8] },
      { table: { widths: [130, '*'], body: info.map(([k, v]) => [{ text: k, color: '#655D56' }, { text: v, bold: true }]) }, layout: line },
      { text: tx('Zaman çizelgesi', 'Timeline'), fontSize: 12, bold: true, margin: [0, 14, 0, 4] },
      { image: png.url, width: Math.min(523, (523 * 640) / Math.max(640, (png.h * 523) / png.w)) },
      ...sections.flatMap(x => [
        { text: x.title, fontSize: 12, bold: true, margin: [0, 14, 0, 3], headlineLevel: 1 },
        ...(x.note ? [{ text: x.note, color: '#655D56', margin: [0, 0, 0, 3] }] : []),
        { table: { headerRows: 1, dontBreakRows: true, widths: x.widths, body: [x.head!.map(h => ({ text: h, bold: true, color: '#655D56' })), ...x.rows.map(r => r.map(c => ({ text: c })))] }, layout: line },
      ]),
    ],
    pageBreakBefore: (n: { headlineLevel?: number; startPosition: { top: number } }) => n.headlineLevel === 1 && n.startPosition.top > 700,
  }
  const blob = await make.createPdf(doc).getBlob()
  return { file: new File([blob], `${tx('gunluk-rapor', 'diary-report')}-${localDate(Date.now(), deviceTz())}.pdf`, { type: 'application/pdf' }), chart, info, sections }
}
