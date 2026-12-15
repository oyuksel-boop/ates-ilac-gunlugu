// Medicine rule engine. Pure: compares caregiver-entered records with caregiver-entered rules.
// It never calculates or suggests a dose, and its inputs contain no weight, age or birth date.
import { parseDecimal, scaled, unscale } from './decimal'
import { DAY, MIN, localDate } from './time'
import type { MedRule, RuleDose, RuleField, Warning } from './types'

export const FUTURE_TOLERANCE = 5 * MIN
export const RULE_FIELDS: RuleField[] = ['doseAmount', 'minIntervalMinutes', 'maxDoses24h', 'maxAmount24h']
/** Forms whose instructions often omit some limits, so a field can be marked "not stated". */
export const canLeaveUnspecified = (form: MedRule['form']) => form === 'eyedrop' || form === 'supplement' || form === 'other'
const SEVERITY = { MAX_NEAR: 1, MAX_REACHED: 2, MAX_EXCEEDED: 3 } as const
/** Codes that mean the record went against a caregiver-defined rule (marked in the report). */
export const OVERRIDE_CODES = ['MIN_INTERVAL', 'MIN_INTERVAL_NEXT', 'SAME_INGREDIENT', 'INGREDIENT_COUNT', 'MAX_EXCEEDED', 'OUT_OF_DATES', 'AMOUNT_DIFFERS']

export function missingRules(med: MedRule): RuleField[] {
  return RULE_FIELDS.filter(f => {
    if (canLeaveUnspecified(med.form) && med.unspecified?.includes(f)) return false
    const v = med[f]
    if (v === undefined || v === null || v === '') return true
    return typeof v === 'number' ? !(v > 0) : parseDecimal(v) === null || scaled(v) <= 0n
  })
}
export const sharedIngredients = (a: MedRule, b: MedRule) => a.ingredients.filter(i => b.ingredients.some(j => j.key === i.key))

type Side = 'left' | 'right' | null
const sidesOf = (med: MedRule, d: RuleDose): Side[] =>
  med.form !== 'eyedrop' || !d.eye ? [null] : d.eye === 'both' ? ['left', 'right'] : [d.eye]
const onSide = (d: RuleDose, side: Side) => side === null || !d.eye || d.eye === 'both' || d.eye === side

const inWindow = (d: RuleDose, end: number) => d.at > end - DAY && d.at <= end
const total = (ds: RuleDose[], unit: string) => ds.filter(d => d.unit === unit).reduce((s, d) => s + scaled(d.amount), 0n)

function nearest(t: number, doses: RuleDose[]) {
  let prev: RuleDose | undefined
  let next: RuleDose | undefined
  for (const d of doses) {
    if (d.at <= t) { if (!prev || d.at > prev.at) prev = d }
    else if (!next || d.at < next.at) next = d
  }
  return { prev, next }
}

export interface EvaluateInput { candidate: RuleDose; history: RuleDose[]; medications: MedRule[]; now: number }

export function evaluate({ candidate: c, history, medications, now }: EvaluateInput): Warning[] {
  const med = medications.find(m => m.id === c.medicationId)
  const block = (code: string): Warning[] => [{ code, level: 'block', params: {} }]
  if (!med || missingRules(med).length) return block('RULES_MISSING')
  if (c.at > now + FUTURE_TOLERANCE) return block('FUTURE_TIME')
  const amount = parseDecimal(c.amount)
  if (amount === null || scaled(amount) <= 0n) return block('AMOUNT_INVALID')

  const past = history.filter(d => d.id !== c.id)
  const out: Warning[] = []

  // 1. Same medicine, minimum interval. Looks both ways so back-dated entries are caught.
  if (med.minIntervalMinutes) {
    const limit = med.minIntervalMinutes * MIN
    let prevHit: RuleDose | undefined
    let nextHit: RuleDose | undefined
    for (const side of sidesOf(med, c)) {
      const { prev, next } = nearest(c.at, past.filter(d => d.medicationId === med.id && onSide(d, side)))
      if (prev && c.at - prev.at < limit && (!prevHit || prev.at > prevHit.at)) prevHit = prev
      if (next && next.at - c.at < limit && (!nextHit || next.at < nextHit.at)) nextHit = next
    }
    if (prevHit) out.push({ code: 'MIN_INTERVAL', level: 'caution', params: { at: prevHit.at, tz: prevHit.tz, elapsed: c.at - prevHit.at } })
    if (nextHit) out.push({ code: 'MIN_INTERVAL_NEXT', level: 'caution', params: { at: nextHit.at, tz: nextHit.tz, elapsed: nextHit.at - c.at } })
  }

  // 2. Same ingredient in a different product, within the larger of the two intervals.
  for (const other of medications) {
    if (other.id === med.id) continue
    const shared = sharedIngredients(med, other)
    const limit = Math.max(med.minIntervalMinutes ?? 0, other.minIntervalMinutes ?? 0) * MIN
    if (!shared.length || !limit) continue
    const { prev, next } = nearest(c.at, past.filter(d => d.medicationId === other.id))
    const hit = [prev, next].filter((d): d is RuleDose => !!d && Math.abs(c.at - d.at) < limit)
      .sort((a, b) => Math.abs(c.at - a.at) - Math.abs(c.at - b.at))[0]
    if (hit) out.push({
      code: 'SAME_INGREDIENT', level: 'caution',
      params: { medA: med.name, medB: other.name, ingredient: shared.map(i => i.label).join(', '), at: hit.at, tz: hit.tz, elapsed: Math.abs(c.at - hit.at) },
    })
  }

  // 3. Rolling 24 hours: the window ending at this dose, and those ending at any later dose it falls into.
  const endsFrom = (ds: RuleDose[]) => [c.at, ...ds.filter(d => d.at > c.at && d.at < c.at + DAY).map(d => d.at)]
  let worst: Warning | undefined
  for (const side of sidesOf(med, c)) {
    const own = past.filter(d => d.medicationId === med.id && onSide(d, side))
    for (const end of endsFrom(own)) {
      const win = [...own.filter(d => inWindow(d, end)), { ...c, amount }]
      const n = win.length
      const m = total(win, med.doseUnit)
      const N = med.maxDoses24h
      const M = med.maxAmount24h ? scaled(med.maxAmount24h) : undefined
      let code: keyof typeof SEVERITY | undefined
      if ((N && n > N) || (M && m > M)) code = 'MAX_EXCEEDED'
      else if ((N && n === N) || (M && m === M)) code = 'MAX_REACHED'
      else if ((N && n === N - 1) || (M && m * 10n >= M * 8n)) code = 'MAX_NEAR'
      if (code && (!worst || SEVERITY[code] > SEVERITY[worst.code as keyof typeof SEVERITY])) worst = {
        code, level: code === 'MAX_EXCEEDED' ? 'critical' : 'caution',
        params: { n, max: N ?? '–', m: unscale(m), maxM: med.maxAmount24h ?? '–', unit: med.doseUnit },
      }
    }
  }
  if (worst) out.push(worst)

  // 3b. Combined count across products sharing an ingredient, against the lowest caregiver-defined maximum.
  for (const ing of med.ingredients) {
    const products = medications.filter(m => m.ingredients.some(i => i.key === ing.key))
    const all = past.filter(d => products.some(p => p.id === d.medicationId))
    let hit: Warning | undefined
    for (const end of endsFrom(all)) {
      const win = [...all.filter(d => inWindow(d, end)), c]
      const used = new Set(win.map(d => d.medicationId))
      const limits = products.filter(p => used.has(p.id) && p.maxDoses24h).map(p => p.maxDoses24h!)
      if (used.size < 2 || !limits.length) continue
      const max = Math.min(...limits)
      if (win.length > max && (!hit || win.length > Number(hit.params.n))) hit = { code: 'INGREDIENT_COUNT', level: 'caution', params: { ingredient: ing.label, n: win.length, max } }
    }
    if (hit) out.push(hit)
  }

  // 4. Outside the defined dates (calendar days in the dose's own time zone, end day included).
  const day = localDate(c.at, c.tz)
  if ((med.startDate && day < med.startDate) || (med.endDate && day > med.endDate))
    out.push({ code: 'OUT_OF_DATES', level: 'caution', params: { start: med.startDate ?? '…', end: med.endDate ?? '…' } })

  // 5. Amount differs from the caregiver-defined single dose.
  if (med.doseAmount && scaled(med.doseAmount) !== scaled(amount))
    out.push({ code: 'AMOUNT_DIFFERS', level: 'caution', params: { amount, defined: med.doseAmount, unit: med.doseUnit } })

  const rank = { critical: 0, caution: 1, info: 2, block: 3 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}

export interface MedStatus { last?: RuleDose; nextAt?: number; n: number; m: string; reached: boolean; freesAt?: number }
/** Counters for one medicine. nextAt is strictly last dose + defined interval. */
export function medStatus(med: MedRule, doses: RuleDose[], now: number): MedStatus {
  const own = doses.filter(d => d.medicationId === med.id)
  const last = own.reduce<RuleDose | undefined>((a, d) => (!a || d.at > a.at ? d : a), undefined)
  const sides: Side[] = med.form === 'eyedrop' ? ['left', 'right'] : [null]
  let n = 0
  let m = 0n
  let freesAt: number | undefined
  for (const side of sides) {
    const win = own.filter(d => onSide(d, side) && d.at > now - DAY && d.at <= now + FUTURE_TOLERANCE)
    const t = total(win, med.doseUnit)
    if (win.length > n) { n = win.length; freesAt = Math.min(...win.map(d => d.at)) + DAY }
    if (t > m) m = t
  }
  const reached = (!!med.maxDoses24h && n >= med.maxDoses24h) || (!!med.maxAmount24h && m >= scaled(med.maxAmount24h))
  return { last, nextAt: last && med.minIntervalMinutes ? last.at + med.minIntervalMinutes * MIN : undefined, n, m: unscale(m), reached, freesAt: reached ? freesAt : undefined }
}

export interface IngredientTotal { key: string; label: string; products: string[]; n: number; mg: string | null }
/** 24-hour totals for ingredients present in two or more products. mg only if every product can be converted. */
export function ingredientTotals(meds: MedRule[], doses: RuleDose[], now: number): IngredientTotal[] {
  const keys = new Map<string, string>()
  meds.forEach(m => m.ingredients.forEach(i => { if (!keys.has(i.key)) keys.set(i.key, i.label) }))
  return [...keys].flatMap(([key, label]) => {
    const products = meds.filter(m => m.ingredients.some(i => i.key === key))
    if (products.length < 2) return []
    const win = doses.filter(d => d.at > now - DAY && d.at <= now + FUTURE_TOLERANCE && products.some(p => p.id === d.medicationId))
    // One concentration cannot be split between several ingredients, so combination products are not converted.
    const convertible = products.every(p => p.ingredients.length === 1 && (p.doseUnit === 'mg' || (p.doseUnit === 'ml' && !!p.mgPerMl)))
      && win.every(d => d.unit === products.find(p => p.id === d.medicationId)!.doseUnit)
    const mg = convertible ? win.reduce((s, d) => {
      const p = products.find(x => x.id === d.medicationId)!
      return s + (p.doseUnit === 'mg' ? scaled(d.amount) : (scaled(d.amount) * scaled(p.mgPerMl!)) / 1_000_000n)
    }, 0n) : null
    return [{ key, label, products: products.map(p => p.name), n: win.length, mg: mg === null ? null : unscale(mg) }]
  })
}

/** True if daily reminder times are closer together than the defined interval (including across midnight). */
export function scheduleTooClose(times: string[], minIntervalMinutes?: number): boolean {
  if (!minIntervalMinutes || times.length < 2) return false
  const m = times.map(t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))).sort((a, b) => a - b)
  return m.some((x, i) => (i + 1 < m.length ? m[i + 1] - x : m[0] + 1440 - x) < minIntervalMinutes)
}
