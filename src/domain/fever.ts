import { addMonths, DAY, localDate } from './time'
import type { Illness, Temperature } from './types'

export const HIGH_FEVER_C = 39
export const DEFAULT_FEVER_C = 38
export const toCelsius = (v: number, unit: 'C' | 'F') => unit === 'C' ? v : Math.round(((v - 32) * 5 / 9) * 1e6) / 1e6
export const fromCelsius = (c: number, unit: 'C' | 'F') => unit === 'C' ? c : c * 9 / 5 + 32

export const under3Months = (birth: string, at: number, tz: string) => localDate(at, tz) < addMonths(birth, 3)
/** Raising the setting never weakens the rule for babies under 3 months. */
export const isFever = (t: Temperature, threshold: number, birth: string) =>
  t.celsius >= (under3Months(birth, t.at, t.tz) ? Math.min(threshold, DEFAULT_FEVER_C) : threshold)

export const inIllness = (at: number, i: Illness) => at >= i.startAt && (i.endAt === undefined || at <= i.endAt)
export function feverInfo(temps: Temperature[], illness: Illness | undefined, threshold: number, birth: string) {
  if (!illness) return undefined
  const f = temps.filter(t => inIllness(t.at, illness) && isFever(t, threshold, birth)).sort((a, b) => a.at - b.at)
  if (!f.length) return undefined
  const first = f[0]
  const last = f[f.length - 1]
  return { first, last, day: Math.floor((last.at - first.at) / DAY) + 1, over3Days: last.at - first.at > 3 * DAY }
}
export type FeverCode = 'FEVER_UNDER_3M' | 'FEVER_39' | 'FEVER_OVER_3D'
export function feverTriggers(t: Temperature, temps: Temperature[], illness: Illness | undefined, threshold: number, birth: string): FeverCode[] {
  const out: FeverCode[] = []
  const fever = isFever(t, threshold, birth)
  if (fever && under3Months(birth, t.at, t.tz)) out.push('FEVER_UNDER_3M')
  if (t.celsius >= HIGH_FEVER_C) out.push('FEVER_39')
  const info = feverInfo([...temps.filter(x => x.id !== t.id), t], illness, threshold, birth)
  if (info && fever && t.at - info.first.at > 3 * DAY) out.push('FEVER_OVER_3D')
  return out
}
