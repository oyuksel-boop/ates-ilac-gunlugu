import { parseDecimal, scaled, unscale } from './decimal'
import { DAY, HOUR } from './time'
import type { Diaper, Fluid, Meal, Symptom } from './types'

/** Millilitres for a record, or null when it cannot be converted without guessing. */
export function fluidMl(f: Fluid): string | null {
  if (f.drunk.kind === 'ml') return parseDecimal(f.drunk.ml)
  if (f.drunk.kind === 'breast') return null
  if (f.drunk.level === 'none') return '0'
  if (f.drunk.level !== 'all' || !f.given) return null
  if (f.given.unit === 'ml') return parseDecimal(f.given.amount)
  if (!f.given.scoopMl) return null
  return unscale((scaled(f.given.amount) * scaled(f.given.scoopMl)) / 1_000_000n)
}
export function fluidTotal(fs: Fluid[]) {
  let ml = 0n
  const unconverted: Fluid[] = []
  for (const f of fs) {
    const v = fluidMl(f)
    if (v === null) unconverted.push(f)
    else ml += scaled(v)
  }
  return { ml: Number(unscale(ml)), unconverted }
}
export const between = <T extends { at: number }>(xs: T[], from: number, to: number) => xs.filter(x => x.at > from && x.at <= to)
export const isUrine = (d: Diaper) => d.kind === 'wet' || d.kind === 'both'

export type Trend = { kind: 'insufficient' } | { kind: 'less' | 'more' | 'same' | 'numbers'; last: number; avg: number }
export function fluidTrend(fs: Fluid[], now: number): Trend {
  const w = [0, 1, 2, 3].map(i => between(fs, now - (i + 1) * DAY, now - i * DAY))
  if (w.some(x => !x.length)) return { kind: 'insufficient' }
  const t = w.map(fluidTotal)
  const last = Math.round(t[0].ml)
  const avg = Math.round((t[1].ml + t[2].ml + t[3].ml) / 3)
  if (t.some(x => x.unconverted.length)) return { kind: 'numbers', last, avg }
  return { kind: last < avg ? 'less' : last > avg ? 'more' : 'same', last, avg }
}
/** Only runs with a caregiver-defined percentage. */
export function fluidDropHit(fs: Fluid[], now: number, percent?: number): boolean {
  if (!percent) return false
  const w = [1, 2, 3].map(i => between(fs, now - (i + 1) * DAY, now - i * DAY))
  if (w.some(x => !x.length)) return false
  const avg = w.reduce((s, x) => s + fluidTotal(x).ml, 0) / 3
  return avg > 0 && fluidTotal(between(fs, now - DAY, now)).ml <= avg * (1 - percent / 100)
}
/** Only runs with a caregiver-defined number of hours. Without any record, counts from when it was set. */
export function urineGap(ds: Diaper[], now: number, hours?: number, setAt?: number): { hit: boolean; since?: number } {
  if (!hours) return { hit: false }
  const last = Math.max(-Infinity, ...ds.filter(d => isUrine(d) && d.at <= now).map(d => d.at))
  const since = Number.isFinite(last) ? last : setAt
  return since === undefined ? { hit: false } : { hit: now - since >= hours * HOUR, since }
}
export function mealSummary(ms: Meal[]) {
  const eaten = ms.filter(m => m.eaten !== 'none')
  const totals = new Map<string, bigint>()
  for (const m of ms) {
    const a = parseDecimal(m.portionAmount)
    if (m.eaten === 'all' && m.portionUnit && a) totals.set(m.portionUnit, (totals.get(m.portionUnit) ?? 0n) + scaled(a))
  }
  return {
    meals: eaten.filter(m => m.mealType !== 'snack').length,
    snacks: eaten.filter(m => m.mealType === 'snack').length,
    notEaten: ms.length - eaten.length,
    totals: [...totals].map(([unit, v]) => ({ unit, amount: unscale(v) })),
  }
}
export const NEARBY = ['rash', 'vomiting', 'diarrhoea']
export const nearbySymptoms = (m: Meal, ss: Symptom[], hours: number) =>
  ss.filter(s => NEARBY.includes(s.type) && s.at >= m.at && s.at <= m.at + hours * HOUR)
