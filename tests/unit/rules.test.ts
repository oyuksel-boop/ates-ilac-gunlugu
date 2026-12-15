// All limits below are deliberately unrealistic test values. They are not usage information.
import { describe, expect, it } from 'vitest'
import { evaluate, ingredientTotals, medStatus, missingRules, scheduleTooClose } from '../../src/domain/rules'
import { ingredientKey, parseIngredients } from '../../src/domain/ingredients'
import { DAY, HOUR, MIN, localInput } from '../../src/domain/time'
import type { MedRule, RuleDose } from '../../src/domain/types'

const T = Date.parse('2027-01-10T10:00:00Z')
const NOW = T + 30 * DAY
const tz = 'Europe/London'
const med = (o: Partial<MedRule> = {}): MedRule => ({
  id: 'a', name: 'A ürünü', form: 'syrup', ingredients: parseIngredients('madde x'), doseAmount: '7', doseUnit: 'ml',
  minIntervalMinutes: 300, maxDoses24h: 50, maxAmount24h: '9999', ...o,
})
let i = 0
const dose = (at: number, o: Partial<RuleDose> = {}): RuleDose => ({ id: 'd' + i++, medicationId: 'a', at, tz, amount: '7', unit: 'ml', ...o })
const run = (candidate: RuleDose, history: RuleDose[] = [], medications = [med()], now = NOW) => evaluate({ candidate, history, medications, now })
const codes = (...a: Parameters<typeof run>) => run(...a).map(w => w.code)

describe('1. minimum interval', () => {
  it('has no warning exactly at the limit, and warns one minute before', () => {
    expect(codes(dose(T + 5 * HOUR), [dose(T)])).toEqual([])
    expect(codes(dose(T + 5 * HOUR - MIN), [dose(T)])).toEqual(['MIN_INTERVAL'])
  })
  it('checks a back-dated dose against the later one', () => {
    const w = run(dose(T - 2 * HOUR), [dose(T)])
    expect(w.map(x => x.code)).toEqual(['MIN_INTERVAL_NEXT'])
    expect(w[0].params.elapsed).toBe(2 * HOUR)
  })
})
describe('2. same ingredient in different products', () => {
  const a = med({ ingredients: parseIngredients('Parasetamol') })
  const b = med({ id: 'b', name: 'B ürünü', minIntervalMinutes: 420, ingredients: parseIngredients('acetaminophen, madde y') })
  it('uses the larger of the two intervals', () => {
    expect(codes(dose(T + 6 * HOUR, { medicationId: 'b' }), [dose(T)], [a, b])).toEqual(['SAME_INGREDIENT'])
    expect(codes(dose(T + 6 * HOUR), [dose(T, { medicationId: 'b' })], [a, b])).toEqual(['SAME_INGREDIENT'])
    expect(codes(dose(T + 7 * HOUR, { medicationId: 'b' }), [dose(T)], [a, b])).toEqual([])
  })
  it('names both products and the elapsed time', () => {
    expect(run(dose(T + HOUR, { medicationId: 'b' }), [dose(T)], [a, b])[0].params).toMatchObject({ medA: 'B ürünü', medB: 'A ürünü', elapsed: HOUR })
  })
  it('normalises spellings', () => {
    expect(new Set(['Parasetamol', 'PARACETAMOL', 'asetaminofen', ' acetaminophen '].map(ingredientKey))).toEqual(new Set(['paracetamol']))
    expect(ingredientKey('İBUPROFEN')).toBe(ingredientKey('ibuprofen'))
    expect(ingredientKey('IBUPROFEN')).toBe('ibuprofen')
  })
  it('does not cross-trigger paracetamol and ibuprofen', () => {
    const n = med({ id: 'n', ingredients: parseIngredients('ibuprofen') })
    expect(codes(dose(T + MIN, { medicationId: 'n' }), [dose(T)], [a, n])).toEqual([])
  })
  it('adds a combined count warning against the lowest defined maximum', () => {
    const a3 = { ...a, maxDoses24h: 3 }
    const h = [dose(T), dose(T + 6 * HOUR), dose(T + 12 * HOUR)]
    expect(codes(dose(T + 20 * HOUR, { medicationId: 'b' }), h, [a3, b])).toEqual(['INGREDIENT_COUNT'])
  })
})
describe('3. rolling 24 hours', () => {
  const m = med({ maxDoses24h: 3, minIntervalMinutes: 60 })
  it('approaching, reached, exceeded by count', () => {
    expect(codes(dose(T), [], [m])).toEqual([])
    expect(codes(dose(T + 2 * HOUR), [dose(T)], [m])).toEqual(['MAX_NEAR'])
    expect(codes(dose(T + 4 * HOUR), [dose(T), dose(T + 2 * HOUR)], [m])).toEqual(['MAX_REACHED'])
    const w = run(dose(T + 6 * HOUR), [dose(T), dose(T + 2 * HOUR), dose(T + 4 * HOUR)], [m])
    expect(w[0]).toMatchObject({ code: 'MAX_EXCEEDED', level: 'critical', params: { n: 4, max: 3 } })
  })
  it.each([['79.9', []], ['80', ['MAX_NEAR']], ['100', ['MAX_REACHED']], ['100.1', ['MAX_EXCEEDED']]])('amount %s of 100', (amount, want) => {
    expect(codes(dose(T, { amount }), [], [med({ doseAmount: amount, maxAmount24h: '100' })])).toEqual(want)
  })
  it('adds decimals exactly', () => {
    expect(codes(dose(T + 6 * HOUR, { amount: '0.2' }), [dose(T, { amount: '0,1' })], [med({ doseAmount: '0.2', maxAmount24h: '0.3' })])).toEqual(['MAX_REACHED'])
  })
  it('excludes a dose exactly 24 hours old and includes one a minute younger, across midnight', () => {
    const two = med({ maxDoses24h: 2 })
    expect(codes(dose(T + DAY), [dose(T)], [two])).toEqual(['MAX_NEAR'])
    expect(codes(dose(T + DAY - MIN), [dose(T)], [two])).toEqual(['MAX_REACHED'])
  })
  it('finds a later window pushed over the limit by a back-dated dose', () => {
    const h = [dose(T), dose(T + 2 * HOUR), dose(T + 4 * HOUR)]
    expect(codes(dose(T - 10 * HOUR), h, [m])).toEqual(['MAX_EXCEEDED'])
  })
})
describe('4-6. dates, amount, time, missing rules', () => {
  it('end day is included, next day is not, in the dose time zone', () => {
    const m = med({ startDate: '2027-06-05', endDate: '2027-06-10' })
    const now = Date.parse('2027-07-01T00:00Z')
    expect(codes(dose(Date.parse('2027-06-10T22:59Z')), [], [m], now)).toEqual([])
    expect(codes(dose(Date.parse('2027-06-10T23:01Z')), [], [m], now)).toEqual(['OUT_OF_DATES'])
    expect(codes(dose(Date.parse('2027-06-04T12:00Z')), [], [m], now)).toEqual(['OUT_OF_DATES'])
  })
  it('amount differs only numerically', () => {
    expect(codes(dose(T, { amount: '7,00' }))).toEqual([])
    expect(codes(dose(T, { amount: '7.5' }))).toEqual(['AMOUNT_DIFFERS'])
  })
  it('allows five minutes ahead, not six', () => {
    expect(codes(dose(T + 5 * MIN), [], undefined, T)).toEqual([])
    expect(codes(dose(T + 6 * MIN), [], undefined, T)).toEqual(['FUTURE_TIME'])
  })
  it('blocks a medicine without rules and never fills them', () => {
    const t = med({ doseAmount: undefined, minIntervalMinutes: undefined, maxDoses24h: undefined, maxAmount24h: undefined })
    expect(codes(dose(T), [], [t])).toEqual(['RULES_MISSING'])
    expect(missingRules(t)).toHaveLength(4)
    expect(missingRules({ ...t, unspecified: ['minIntervalMinutes'] })).toHaveLength(4)
    expect(missingRules({ ...t, form: 'eyedrop', unspecified: ['minIntervalMinutes'] })).toHaveLength(3)
  })
})
describe('editing and deleting', () => {
  it('does not compare a dose with itself', () => {
    const a = dose(T)
    const b = dose(T + 6 * HOUR)
    expect(codes({ ...b, at: T + 4 * HOUR }, [a, b])).toEqual(['MIN_INTERVAL'])
    expect(codes({ ...b, at: T + 5 * HOUR }, [a, b])).toEqual([])
  })
  it('counters return after deletion', () => {
    const h = [dose(T), dose(T + 6 * HOUR)]
    expect(medStatus(med(), h, T + 7 * HOUR)).toMatchObject({ n: 2, m: '14', nextAt: T + 11 * HOUR })
    expect(medStatus(med(), h.slice(0, 1), T + 7 * HOUR)).toMatchObject({ n: 1, m: '7', nextAt: T + 5 * HOUR })
  })
})
describe('time zones', () => {
  const next = (iso: string, zone = tz) => localInput(medStatus(med(), [dose(Date.parse(iso))], NOW).nextAt!, zone)
  it('is unaffected by the London clock changes', () => {
    expect(next('2027-03-28T00:30Z')).toBe('2027-03-28T06:30')
    expect(next('2027-10-30T23:30Z')).toBe('2027-10-31T04:30')
  })
  it('measures real elapsed time between London and Istanbul', () => {
    // 10:00 London, then 17:59 Istanbul is 4 h 59 min later.
    const w = run(dose(Date.parse('2027-01-10T17:59+03:00'), { tz: 'Europe/Istanbul' }), [dose(T)])
    expect(w[0]).toMatchObject({ code: 'MIN_INTERVAL', params: { elapsed: 5 * HOUR - MIN, tz } })
    expect(codes(dose(Date.parse('2027-01-10T18:00+03:00'), { tz: 'Europe/Istanbul' }), [dose(T)])).toEqual([])
  })
})
describe('eye drops', () => {
  const m = med({ form: 'eyedrop', doseUnit: 'drop' })
  const d = (at: number, eye: 'left' | 'right' | 'both') => dose(at, { eye, unit: 'drop' })
  it('evaluates each eye separately', () => {
    expect(codes(d(T + 2 * MIN, 'right'), [d(T, 'left')], [m])).toEqual([])
    expect(codes(d(T + 2 * MIN, 'left'), [d(T, 'both')], [m])).toEqual(['MIN_INTERVAL'])
    expect(codes(d(T + 2 * MIN, 'both'), [d(T, 'right')], [m])).toEqual(['MIN_INTERVAL'])
  })
})
describe('ingredient totals', () => {
  const b = med({ id: 'b', doseUnit: 'mg' })
  const h = [dose(T), dose(T + HOUR, { medicationId: 'b', unit: 'mg', amount: '10' })]
  it('shows mg only when every product can be converted', () => {
    expect(ingredientTotals([med({ mgPerMl: '2' }), b], h, T + 2 * HOUR)[0]).toMatchObject({ n: 2, mg: '24' })
    expect(ingredientTotals([med(), b], h, T + 2 * HOUR)[0]).toMatchObject({ n: 2, mg: null })
  })
})
it('flags reminder times closer than the interval, including overnight', () => {
  expect(scheduleTooClose(['08:00', '13:00', '18:00'], 300)).toBe(false)
  expect(scheduleTooClose(['01:00', '12:00', '23:00'], 300)).toBe(true)
})
it('weight, age and birth date cannot influence the result', () => {
  const c = dose(T + HOUR)
  const extra = (kg: string, birthDate: string) => ({ ...c, kg, weight: kg, birthDate, referenceWeightKg: kg })
  expect(run(extra('3', '2027-01-01'), [dose(T)])).toEqual(run(extra('30', '2015-01-01'), [dose(T)]))
})
