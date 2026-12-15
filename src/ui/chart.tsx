import { useRef, useState, type ReactNode } from 'react'
import { fluidTotal } from '../domain/intake'
import { DAY, HOUR, addDays, formatHm, localDate, localToUtcForward } from '../domain/time'
import type * as T from '../domain/types'
import { METHODS, day, deg, num, pick, symptomName, tx } from '../i18n'
import { doseAmount } from './describe'
import { stamp } from './kit'

export interface Palette { text: string; muted: string; grid: string; card: string; temp: string; fluid: string; meal: string; symptom: string; med: Record<string, string> }
export const LIGHT: Palette = { text: '#2E2A27', muted: '#655D56', grid: '#E6DCD0', card: '#FFFFFF', temp: '#D55E00', fluid: '#0072B2', meal: '#009E73', symptom: '#CC79A7', med: { teal: '#1F6F6B', blue: '#0072B2', orange: '#C24F00', green: '#007A59', purple: '#8E4B76', amber: '#8A6D00' } }
export const NIGHT: Palette = { text: '#EBD9C6', muted: '#B9A58F', grid: '#43362D', card: '#2A211C', temp: '#DB7A33', fluid: '#3D9BD6', meal: '#009E73', symptom: '#CC79A7', med: { teal: '#5FB0A8', blue: '#4A9FD6', orange: '#E08A4A', green: '#3FB08A', purple: '#CC79A7', amber: '#D6A93A' } }

/** Marker shape carries the measurement method, so it never depends on colour. */
export function Marker({ method, x, y, r = 5, fill, ring }: { method: T.TempMethod; x: number; y: number; r?: number; fill: string; ring: string }) {
  const p = { fill, stroke: ring, strokeWidth: 2 }
  if (method === 'ear') return <circle cx={x} cy={y} r={r} {...p} />
  if (method === 'forehead') return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} {...p} />
  if (method === 'armpit') return <path d={`M${x} ${y - r - 1}l${r + 1} ${2 * r}h${-2 * r - 2}z`} {...p} />
  return <path d={`M${x} ${y - r - 2}l${r + 2} ${r + 2} ${-r - 2} ${r + 2} ${-r - 2} ${-r - 2}z`} {...p} />
}
export interface ChartProps {
  from: number; to: number; tz: string; unit: 'C' | 'F'; threshold: number; pal: Palette; width?: number
  temps: T.Temperature[]; doses: T.Dose[]; meds: T.Medication[]; symptoms: T.Symptom[]; fluids: T.Fluid[]; meals: T.Meal[]
  cursor?: number; only?: 'fever'
}
const GAP = 12 * HOUR
/** One shared time axis, one scale per lane, every lane labelled by name. */
export function ChartSvg({ from, to, tz, unit, threshold, pal, width = 360, temps, doses, meds, symptoms, fluids, meals, cursor, only }: ChartProps) {
  const L = 34
  const R = width - 10
  const X = (t: number) => L + ((Math.min(to, Math.max(from, t)) - from) / (to - from)) * (R - L)
  const within = <E extends { at: number }>(xs: E[]) => xs.filter(x => x.at >= from && x.at <= to).sort((a, b) => a.at - b.at)
  const ts = within(temps)
  const ds = within(doses)
  const out: ReactNode[] = []
  const label = (s: string, y: number, k: string) => <text key={k} x={L} y={y} fill={pal.muted} fontSize={11}>{s}</text>

  // Day bins, or two-hour bins for a single day.
  const long = to - from > 1.5 * DAY
  const days: number[] = []
  for (let d = localDate(from, tz), i = 0; i < 400; i++, d = addDays(d, 1)) { const t = localToUtcForward(d + 'T00:00', tz); if (t > to) break; days.push(t) }
  const bins: [number, number][] = long ? days.map((t, i) => [t, days[i + 1] ?? to]) : Array.from({ length: Math.ceil((to - from) / (2 * HOUR)) }, (_, i) => [from + i * 2 * HOUR, from + (i + 1) * 2 * HOUR])
  const ticks = long ? days.filter(t => t >= from) : Array.from({ length: 4 }, (_, i) => from + (i + 0.5) * ((to - from) / 4))
  const every = Math.ceil(ticks.length / Math.max(3, Math.floor((R - L) / 48)))

  let y = 18
  const top = y
  const H = 140
  const lo = Math.min(36, ...ts.map(t => Math.floor(t.celsius)))
  const hi = Math.max(40, ...ts.map(t => Math.ceil(t.celsius)))
  const Y = (c: number) => top + H - ((c - lo) / (hi - lo)) * H
  out.push(<text key="tl" x={L} y={11} fill={pal.muted} fontSize={11}>{tx('Ateş', 'Temperature')} (°{unit}), {tx('kesikli çizgi: ateş sayılan', 'dashed line: fever setting')} {deg(threshold, unit)}</text>)
  for (let c = lo; c <= hi; c++) out.push(<g key={'g' + c}><line x1={L} x2={R} y1={Y(c)} y2={Y(c)} stroke={pal.grid} /><text x={L - 5} y={Y(c) + 4} textAnchor="end" fill={pal.muted} fontSize={11}>{unit === 'C' ? c : Math.round(c * 9 / 5 + 32)}</text></g>)
  out.push(<line key="th" x1={L} x2={R} y1={Y(threshold)} y2={Y(threshold)} stroke={pal.muted} strokeWidth={1.5} strokeDasharray="6 4" />)
  const color = (id: string) => pal.med[meds.find(m => m.id === id)?.color ?? 'teal']
  ds.forEach(d => out.push(<line key={'dl' + d.id} x1={X(d.at)} x2={X(d.at)} y1={top} y2={top + H} stroke={color(d.medicationId)} strokeWidth={1.25} opacity={0.6} />))
  let path = ''
  ts.forEach((t, i) => { path += `${i && t.at - ts[i - 1].at <= GAP ? 'L' : 'M'}${X(t.at).toFixed(1)} ${Y(t.celsius).toFixed(1)}` })
  if (path) out.push(<path key="line" d={path} fill="none" stroke={pal.temp} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)
  const r = ts.length > 40 ? 3.5 : 5
  ts.forEach(t => out.push(<Marker key={t.id} method={t.method} x={X(t.at)} y={Y(t.celsius)} r={r} fill={pal.temp} ring={pal.card} />))
  if (ts.length) {
    const max = ts.reduce((a, b) => (b.celsius > a.celsius ? b : a))
    const mx = X(max.at)
    out.push(<text key="max" x={Math.min(R - 14, Math.max(L + 14, mx))} y={Math.max(top + 9, Y(max.celsius) - 10)} textAnchor="middle" fontWeight={700} fontSize={12} fill={pal.text} stroke={pal.card} strokeWidth={3} paintOrder="stroke">{deg(max.celsius, unit).slice(0, -2)}</text>)
  } else out.push(<text key="none" x={(L + R) / 2} y={Y((lo + hi) / 2) + 14} textAnchor="middle" fill={pal.muted} fontSize={12}>{tx('Bu aralıkta ölçüm yok', 'No measurements in this range')}</text>)
  y = top + H + 8

  for (const m of meds.filter(m => ds.some(d => d.medicationId === m.id))) {
    out.push(label(m.name, y + 11, 'm' + m.id), <line key={'ml' + m.id} x1={L} x2={R} y1={y + 23} y2={y + 23} stroke={pal.grid} />)
    ds.filter(d => d.medicationId === m.id).forEach(d => out.push(<g key={d.id} transform={`translate(${X(d.at)} ${y + 23})`}><rect x={-4} y={-4} width={8} height={10} rx={2.5} fill={color(m.id)} stroke={pal.card} strokeWidth={1.5} /><rect x={-2} y={-7} width={4} height={3} fill={color(m.id)} /></g>))
    y += 34
  }
  if (only !== 'fever') {
    const ss = symptoms.filter(x => x.at <= to && (x.endAt ?? to) >= from)
    const types = [...new Set(ss.map(x => x.type))]
    types.slice(0, 6).forEach(type => {
      out.push(label(symptomName(type), y + 11, 's' + type))
      ss.filter(x => x.type === type).forEach(x => { const a = X(x.at); out.push(<rect key={x.id} x={a} y={y + 16} width={Math.max(6, X(x.endAt ?? to) - a)} height={8} rx={4} fill={pal.symptom} stroke={pal.card} strokeWidth={1} />) })
      y += 30
    })
    if (types.length > 6) { out.push(label(tx(`ve ${types.length - 6} belirti daha, listede`, `and ${types.length - 6} more in the list`), y + 11, 'more')); y += 18 }
    const lane = (key: string, title: string, values: number[], fill: string, fmt: (n: number) => string) => {
      const max = Math.max(...values)
      if (!(max > 0)) return
      out.push(label(title, y + 11, key))
      const base = y + 58
      out.push(<line key={key + 'b'} x1={L} x2={R} y1={base} y2={base} stroke={pal.grid} />)
      const top1 = values.indexOf(max)
      values.forEach((v, i) => {
        if (!v) return
        const a = X(bins[i][0]) + 1
        const full = X(bins[i][1]) - a - 1
        const w = Math.max(2, Math.min(24, full))
        const x = a + (full - w) / 2
        const h = Math.max(3, (v / max) * 28)
        const q = Math.min(4, w / 2, h)
        out.push(<path key={key + i} d={`M${x} ${base}v${-h + q}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - q}z`} fill={fill} />)
        if (i === top1) out.push(<text key={key + 't'} x={Math.min(R - 12, x + w / 2)} y={base - h - 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={pal.text} stroke={pal.card} strokeWidth={3} paintOrder="stroke">{fmt(v)}</text>)
      })
      y += 68
    }
    const step = long ? tx('gün başına', 'per day') : tx('2 saatte', 'per 2 h')
    const inBin = <E extends { at: number }>(xs: E[], [a, b]: [number, number]) => xs.filter(x => x.at >= Math.max(a, from) && x.at < b && x.at <= to)
    lane('fl', `${tx('Sıvı', 'Fluids')}, ml ${step}`, bins.map(b => fluidTotal(inBin(fluids, b)).ml), pal.fluid, n => num(Math.round(n)))
    lane('me', `${tx('Öğün sayısı', 'Meals')}, ${step}`, bins.map(b => inBin(meals, b).filter(m => m.eaten !== 'none').length), pal.meal, n => String(n))
  }
  ticks.forEach((t, i) => {
    if (i % every) return
    const x = X(t)
    if (x > R - 12) return
    out.push(<g key={'x' + t}>{long && <line x1={x} x2={x} y1={top} y2={y} stroke={pal.grid} />}<text x={long ? x + 2 : x} y={y + 13} textAnchor={long ? 'start' : 'middle'} fill={pal.muted} fontSize={11}>{long ? day(t, tz) : formatHm(t, tz)}</text></g>)
  })
  if (cursor !== undefined) out.push(<line key="cur" x1={X(cursor)} x2={X(cursor)} y1={top} y2={y} stroke={pal.text} strokeWidth={1.5} />)
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${y + 20}`} width="100%" fontFamily="-apple-system, system-ui, 'Segoe UI', sans-serif" role="img" aria-label={tx('Zaman çizelgesi grafiği. Aynı bilgiler aşağıdaki listede yer alır.', 'Timeline chart. The same information is in the list below.')}>{out}</svg>
}

export function Chart(p: ChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [cur, setCur] = useState<number>()
  const points = [...p.temps.map(t => ({ at: t.at, tz: t.tz, text: `${deg(t.celsius, p.unit)} (${pick(METHODS, t.method)})` })), ...p.doses.map(d => ({ at: d.at, tz: d.tz, text: `${p.meds.find(m => m.id === d.medicationId)?.name ?? d.ruleSnapshot.name} ${doseAmount(d)}` }))].filter(x => x.at >= p.from && x.at <= p.to)
  const near = cur === undefined ? undefined : points.reduce<(typeof points)[0] | undefined>((a, x) => (!a || Math.abs(x.at - cur) < Math.abs(a.at - cur) ? x : a), undefined)
  const move = (clientX: number) => {
    const b = ref.current!.getBoundingClientRect()
    const w = p.width ?? 360
    setCur(p.from + ((((clientX - b.left) / b.width) * w - 34) / (w - 44)) * (p.to - p.from))
  }
  const used = [...new Set(p.temps.filter(t => t.at >= p.from && t.at <= p.to).map(t => t.method))]
  return <div>
    <div ref={ref} style={{ touchAction: 'pan-y' }} onPointerDown={e => move(e.clientX)} onPointerMove={e => (e.pointerType === 'mouse' || e.buttons) && move(e.clientX)} onPointerLeave={e => e.pointerType === 'mouse' && setCur(undefined)}><ChartSvg {...p} cursor={near?.at} /></div>
    <p className="min-h-6 text-sm" aria-live="polite">{near ? <><b>{near.text}</b> · {stamp(near.at, near.tz)}</> : points.length ? <span className="text-muted">{tx('Değer için grafiğe dokunun.', 'Tap the chart for a value.')}</span> : null}</p>
    {used.length > 0 && <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{used.map(m => <span key={m} className="inline-flex items-center gap-1"><svg width="16" height="16" aria-hidden><Marker method={m} x={8} y={8} r={4.5} fill={p.pal.temp} ring={p.pal.card} /></svg>{pick(METHODS, m)}</span>)}</div>}
  </div>
}
