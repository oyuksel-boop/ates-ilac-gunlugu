import { describe, expect, it } from 'vitest'
import { feverInfo, feverTriggers, isFever, toCelsius } from '../../src/domain/fever'
import { fluidDropHit, fluidMl, fluidTotal, fluidTrend, mealSummary, nearbySymptoms, urineGap } from '../../src/domain/intake'
import { buildIcs, courseEnd, nextScheduled } from '../../src/domain/ics'
import { findTwins, merge, remap, ruleConflicts } from '../../src/domain/merge'
import { DAY, HOUR, MIN, addMonths, ageMonths, dayStart, inRange, localToUtc, localToUtcForward } from '../../src/domain/time'
import type { Diaper, Fluid, Illness, Meal, Symptom, Temperature } from '../../src/domain/types'

const T = Date.parse('2027-01-10T10:00:00Z')
const tz = 'Europe/London'
const b = { createdAt: 0, updatedAt: 0, createdBy: '', deviceId: 'x', childId: 'c', caregiverId: '', tz }
const temp = (at: number, celsius: number): Temperature => ({ ...b, id: String(at), at, celsius, enteredValue: '', enteredUnit: 'C', method: 'ear' })
const ill = (startAt: number): Illness => ({ ...b, id: 'i', startAt })
const OLD = '2025-01-01'

describe('fever', () => {
  it('39 °C boundary in both units, independent of the setting', () => {
    expect(feverTriggers(temp(T, 38.9), [], undefined, 38, OLD)).toEqual([])
    expect(feverTriggers(temp(T, 39), [], undefined, 38, OLD)).toEqual(['FEVER_39'])
    expect(feverTriggers(temp(T, toCelsius(102.2, 'F')), [], undefined, 38, OLD)).toEqual(['FEVER_39'])
    expect(feverTriggers(temp(T, toCelsius(102.1, 'F')), [], undefined, 38, OLD)).toEqual([])
  })
  it('under 3 months uses the birth date and cannot be weakened', () => {
    expect(feverTriggers(temp(T, 38), [], undefined, 38.5, '2026-10-11')).toEqual(['FEVER_UNDER_3M'])
    expect(feverTriggers(temp(T, 38), [], undefined, 38, '2026-10-10')).toEqual([])
    expect(isFever(temp(T, 38.2), 38.5, OLD)).toBe(false)
  })
  it('more than three days from the first fever of the period', () => {
    const first = temp(T, 38.5)
    expect(feverTriggers(temp(T + 3 * DAY, 38.5), [first], ill(T), 38, OLD)).toEqual([])
    expect(feverTriggers(temp(T + 3 * DAY + MIN, 38.5), [first], ill(T), 38, OLD)).toEqual(['FEVER_OVER_3D'])
    expect(feverTriggers(temp(T + 4 * DAY, 37), [first], ill(T), 38, OLD)).toEqual([])
    expect(feverInfo([first, temp(T + 25 * HOUR, 38.1)], ill(T), 38, OLD)!.day).toBe(2)
  })
})

const fluid = (at: number, o: Partial<Fluid>): Fluid => ({ ...b, id: String(at), at, type: 'water', drunk: { kind: 'level', level: 'all' }, ...o })
const ml = (at: number, v: string) => fluid(at, { drunk: { kind: 'ml', ml: v } })
describe('fluids', () => {
  const level = (l: 'all' | 'most' | 'half' | 'little' | 'none') => ({ kind: 'level' as const, level: l })
  it('converts only what is known', () => {
    const given = { amount: '100', unit: 'ml' as const }
    expect(fluidMl(ml(T, '80'))).toBe('80')
    expect(fluidMl(fluid(T, { given, drunk: level('all') }))).toBe('100')
    expect(fluidMl(fluid(T, { given, drunk: level('none') }))).toBe('0')
    for (const l of ['most', 'half', 'little'] as const) expect(fluidMl(fluid(T, { given, drunk: level(l) }))).toBeNull()
    expect(fluidMl(fluid(T, { given: { amount: '3', unit: 'scoop' } }))).toBeNull()
    expect(fluidMl(fluid(T, { given: { amount: '3', unit: 'scoop', scoopMl: '30' } }))).toBe('90')
    expect(fluidMl(fluid(T, { type: 'breastmilk', drunk: { kind: 'breast' } }))).toBeNull()
    expect(fluidTotal([ml(T, '80'), ml(T, '20.5'), fluid(T, { drunk: level('half') })])).toMatchObject({ ml: 100.5, unconverted: [{}] })
  })
  const days = (x: string[]) => x.map((v, i) => ml(T - i * DAY - HOUR, v))
  it('compares with the own previous three days', () => {
    expect(fluidTrend(days(['100', '200', '200', '200']), T)).toEqual({ kind: 'less', last: 100, avg: 200 })
    expect(fluidTrend(days(['200', '200', '200', '200']), T)).toMatchObject({ kind: 'same' })
    expect(fluidTrend(days(['100', '200', '200']), T)).toEqual({ kind: 'insufficient' })
    expect(fluidTrend([...days(['100', '200', '200', '200']), fluid(T - 2 * HOUR, { drunk: { kind: 'breast' } })], T)).toMatchObject({ kind: 'numbers' })
  })
  it('automatic alerts stay silent until the caregiver sets a value', () => {
    const d = days(['10', '200', '200', '200'])
    expect(fluidDropHit(d, T, undefined)).toBe(false)
    expect(fluidDropHit(d, T, 95)).toBe(true)
    expect(fluidDropHit(d, T, 96)).toBe(false)
    const wet = { ...b, id: 'w', at: T - 10 * HOUR, kind: 'wet' } as Diaper
    expect(urineGap([wet], T).hit).toBe(false)
    expect(urineGap([wet], T, 10).hit).toBe(true)
    expect(urineGap([wet], T, 11).hit).toBe(false)
    expect(urineGap([{ ...wet, kind: 'dry' }], T, 5, T - HOUR).hit).toBe(false)
  })
})
it('meals: snacks and refused meals are separate, units are not mixed', () => {
  const m = (o: Partial<Meal>): Meal => ({ ...b, id: 'm', at: T, mealType: 'main', foods: '', eaten: 'all', isNewFood: false, ...o })
  expect(mealSummary([m({ portionAmount: '2', portionUnit: 'kaşık' }), m({ mealType: 'secondary', portionAmount: '1,5', portionUnit: 'kaşık' }), m({ mealType: 'snack', eaten: 'half', portionAmount: '9', portionUnit: 'kaşık' }), m({ eaten: 'none' })]))
    .toEqual({ meals: 2, snacks: 1, notEaten: 1, totals: [{ unit: 'kaşık', amount: '3.5' }] })
  const s = (at: number) => ({ ...b, id: 's', at, type: 'rash' }) as Symptom
  expect(nearbySymptoms(m({}), [s(T + 48 * HOUR), s(T + 48 * HOUR + 1), s(T - 1)], 48)).toHaveLength(1)
})

describe('time', () => {
  it('finds both, or no, matching instants around clock changes', () => {
    expect(localToUtc('2027-10-31T01:30', tz)).toHaveLength(2)
    expect(localToUtc('2027-03-28T01:30', tz)).toHaveLength(0)
    expect(new Date(localToUtcForward('2027-03-28T01:30', tz)).toISOString()).toBe('2027-03-28T01:00:00.000Z')
  })
  it('local days can have 23 or 25 hours', () => {
    const len = (d: string, e: string) => (dayStart(Date.parse(e + 'T12:00Z'), tz) - dayStart(Date.parse(d + 'T12:00Z'), tz)) / HOUR
    expect(len('2027-03-28', '2027-03-29')).toBe(23)
    expect(len('2027-10-31', '2027-11-01')).toBe(25)
  })
  it('months, ages and wrapping ranges', () => {
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28')
    expect(ageMonths('2025-01-15', '2026-12-14')).toBe(22)
    expect(ageMonths('2025-01-15', '2026-12-15')).toBe(23)
    expect(inRange('03:00', '21:00', '07:00')).toBe(true)
    expect(inRange('07:00', '21:00', '07:00')).toBe(false)
  })
})

describe('calendar file', () => {
  it('keeps local time across the clock change and ends on the last day', () => {
    const until = courseEnd('2027-03-26', 5)
    expect(until).toBe('2027-03-30')
    const ics = buildIcs([{ uid: 'u', title: 'a,b', description: 'x\ny', daily: { time: '08:00', from: '2027-03-26', until, tz } }], Date.parse('2027-03-25T12:00Z'))
    expect(ics).toContain('DTSTART;TZID=Europe/London:20270326T080000')
    expect(ics).toContain('UNTIL=20270330T070000Z')
    expect(ics).toContain('BEGIN:DAYLIGHT\r\nDTSTART:20270328T010000\r\nTZOFFSETFROM:+0000\r\nTZOFFSETTO:+0100')
    expect(ics).toContain('BEGIN:STANDARD\r\nDTSTART:20271031T020000\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0000')
    expect(ics).toContain('SUMMARY:a\\,b')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })
  it('next scheduled time stops after the end date', () => {
    const now = Date.parse('2027-03-28T10:00Z')
    expect(nextScheduled(['08:00', '20:00'], now, tz)).toBe(Date.parse('2027-03-28T19:00Z'))
    expect(nextScheduled(['08:00'], now, tz, '2027-03-01', '2027-03-28')).toBeUndefined()
  })
})

describe('merge', () => {
  const r = (id: string, updatedAt: number, o = {}) => ({ id, updatedAt, deviceId: 'a', ...o })
  it('adds, keeps the newest, and is idempotent', () => {
    const local = { doses: [r('1', 5), r('2', 5)] }
    const inc = { doses: [r('1', 9, { note: 'n' }), r('2', 1), r('3', 1)] }
    const m = merge(local, inc)
    expect(m).toMatchObject({ added: 1, updated: 1, unchanged: 1 })
    expect(merge({ doses: [m.puts.doses[0], r('2', 5), r('3', 1)] }, inc)).toMatchObject({ added: 0, updated: 0, unchanged: 3 })
  })
  it('an old backup does not revive a deleted record', () => {
    expect(merge({ doses: [r('1', 9, { deletedAt: 9 })] }, { doses: [r('1', 5)] }).puts.doses).toEqual([])
  })
  it('ignores demo rows', () => expect(merge({}, { doses: [r('1', 1, { isDemo: true })] }).added).toBe(0))
  it('maps the same child and medicine created on two phones', () => {
    const child = (id: string) => r(id, 1, { name: 'Örnek', birthDate: OLD })
    const med = (id: string, childId: string, n: number) => r(id, 1, { childId, name: 'A', ingredients: [], doseUnit: 'ml', maxDoses24h: n })
    const local = { children: [child('c1')], medications: [med('m1', 'c1', 50)] }
    const inc = { children: [child('c2')], medications: [med('m2', 'c2', 60)], doses: [r('d', 1, { childId: 'c2', medicationId: 'm2' })] }
    const twins = findTwins(local, inc)
    expect(twins.map(t => t.incomingId)).toEqual(['c2', 'm2'])
    const mapped = remap(inc, twins)
    expect(mapped.doses[0]).toMatchObject({ childId: 'c1', medicationId: 'm1' })
    expect(ruleConflicts(local, mapped)).toHaveLength(1)
    expect(merge(local, mapped, { m1: 'local' }).puts.medications[0]).toMatchObject({ maxDoses24h: 50 })
  })
})
