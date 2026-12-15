import { parseIngredients } from '../domain/ingredients'
import { DAY, HOUR, MIN, addMonths, deviceTz, localDate } from '../domain/time'
import type * as T from '../domain/types'
import { tx } from '../i18n'
import { db } from './db'
import { getSettings, setSettings, toRule, uid } from './repo'

/** Entirely fictional. Products, ingredients and limits are invented and are not usage information. */
export async function loadDemo(now = Date.now()) {
  const s = await getSettings()
  const tz = deviceTz()
  const isDemo = true
  const who = s.activeCaregiverId ?? ''
  // Rows are collected first and written together, so the demo loads fully or not at all.
  const rows: Record<string, T.Base[]> = {}
  const save = async <R extends T.Base>(table: string, rec: Omit<R, keyof T.Base> & Partial<T.Base>): Promise<R> => {
    const row = { createdAt: now, updatedAt: now, createdBy: who, deviceId: s.deviceId, ...rec, id: rec.id ?? uid(), isDemo } as unknown as R
    ;(rows[table] ??= []).push(row)
    return row
  }
  const child = await save<T.Child>('children', { name: tx('Örnek Bebek', 'Sample Baby'), birthDate: addMonths(localDate(now, tz), -23), color: 'teal', avatar: 'bear', allergies: tx('Yok (örnek)', 'None (sample)'), isDemo })
  const childId = child.id
  await save<T.Weight>('weights', { childId, date: localDate(now - 20 * DAY, tz), kg: '11.4' })
  const med = (o: Partial<T.Medication>) => save<T.Medication>('medications', { childId, active: true, ruleVersion: 1, ingredients: [], doseUnit: 'ml', color: 'purple', tool: 'syringe', name: '', form: 'syrup', ...o })
  const a = await med({ name: tx('Örnek Şurup A', 'Sample Syrup A'), ingredients: parseIngredients(tx('örnek madde a', 'sample ingredient a')), doseAmount: '3.3', minIntervalMinutes: 5 * 60, maxDoses24h: 5, maxAmount24h: '16.5' })
  const b = await med({ name: tx('Örnek Şurup B', 'Sample Syrup B'), ingredients: parseIngredients(tx('örnek madde b', 'sample ingredient b')), doseAmount: '2.2', minIntervalMinutes: 7 * 60, maxDoses24h: 4, maxAmount24h: '8.8', color: 'orange' })
  const e = await med({ name: tx('Örnek Damla', 'Sample Drops'), form: 'eyedrop', doseUnit: 'drop', tool: 'dropper', color: 'blue', ingredients: parseIngredients(tx('örnek madde c', 'sample ingredient c')), doseAmount: '1', minIntervalMinutes: 4 * 60, maxDoses24h: 5, unspecified: ['maxAmount24h'], eye: 'left', durationDays: 5, startDate: localDate(now - 2 * DAY, tz), endDate: localDate(now + 2 * DAY, tz), scheduleTimes: ['08:00', '14:00', '20:00'] })
  const base = (h: number) => ({ childId, at: Math.round((now - h * HOUR) / MIN) * MIN, tz, caregiverId: who })
  const dose = (m: T.Medication, h: number, eye?: T.Eye) => save<T.Dose>('doses', { ...base(h), id: uid(), medicationId: m.id, amount: m.doseAmount!, unit: m.doseUnit, eye, tool: m.tool, ruleSnapshot: toRule(m), warningsAtSave: [], overridden: false, referenceWeightKg: '11.4' })
  for (const h of [2.6, 11.5, 20.2, 31, 43]) await dose(a, h)
  for (const h of [7.3, 25.5, 38]) await dose(b, h)
  for (const h of [4.2, 10.4, 22.1, 28.5, 34.2, 46]) await dose(e, h, 'left')
  const temps: [number, number][] = [[0.6, 37.7], [2.8, 38.4], [5.5, 37.6], [7.5, 38.5], [11.7, 38.6], [14, 37.8], [20.4, 38.7], [23, 37.9], [25.8, 38.6], [31.2, 38.8], [34, 37.9], [38.3, 38.5], [43.3, 38.7], [50, 37.3]]
  for (const [h, c] of temps) await save<T.Temperature>('temperatures', { ...base(h), enteredValue: String(c), enteredUnit: 'C', celsius: c, method: h > 24 && h < 32 ? 'armpit' : 'ear' })
  await save<T.Illness>('illnesses', { childId, startAt: base(43.3).at, tz, autoStarted: true })
  const ml = (h: number, type: T.FluidType, v: string) => save<T.Fluid>('fluids', { ...base(h), type, drunk: { kind: 'ml', ml: v } })
  for (let d = 0; d < 4; d++) for (const [h, t, v] of [[1.2, 'water', 60], [5, 'formula', 150], [9.5, 'ayran', 90], [13, 'formula', 180], [21, 'soup', 80]] as const) await ml(d * 24 + h, t, String(v + d * 12))
  await save<T.Fluid>('fluids', { ...base(3.4), type: 'water', given: { amount: '100', unit: 'ml' }, drunk: { kind: 'level', level: 'half' } })
  const meal = (h: number, mealType: T.Meal['mealType'], foods: string, eaten: T.EatLevel, o: Partial<T.Meal> = {}) => save<T.Meal>('meals', { ...base(h), mealType, foods, eaten, isNewFood: false, ...o })
  await meal(1.8, 'secondary', tx('Yoğurt, muz', 'Yoghurt, banana'), 'most')
  await meal(6, 'main', tx('Mercimek çorbası, ekmek', 'Lentil soup, bread'), 'half', { portionAmount: '1', portionUnit: tx('kase', 'bowl') })
  await meal(9.2, 'snack', tx('Galeta', 'Breadstick'), 'all', { portionAmount: '2', portionUnit: tx('adet', 'pieces') })
  await meal(24.5, 'main', tx('Sebzeli pilav', 'Vegetable rice'), 'all', { portionAmount: '5', portionUnit: tx('kaşık', 'spoons') })
  await meal(30, 'secondary', tx('Avokado', 'Avocado'), 'little', { isNewFood: true, newFood: tx('Avokado', 'Avocado') })
  const nap = (h: number, kind: T.Diaper['kind'], o: Partial<T.Diaper> = {}) => save<T.Diaper>('diapers', { ...base(h), kind, ...o })
  for (const h of [1.5, 5.8, 10.2, 19.8, 26, 32, 44]) await nap(h, h === 10.2 ? 'both' : 'wet', { urineColor: 'yellow', wetness: 'medium' })
  await save<T.Symptom>('symptoms', { ...base(30), type: 'runnyNose' })
  await save<T.Symptom>('symptoms', { ...base(26), type: 'cough', endAt: base(6).at })
  await save<T.Symptom>('symptoms', { ...base(12), type: 'vomiting', endAt: base(11.9).at, note: tx('Bir kez', 'Once') })
  await save<T.Symptom>('symptoms', { ...base(8), type: 'sleep', value: 'less', endAt: base(1).at })
  await save<T.Note>('notes', { ...base(9), context: 'teething', text: tx('Örnek not: alt azı dişi çıkıyor gibi.', 'Sample note: a lower molar may be coming through.') })
  await db.transaction('rw', Object.keys(rows).map(t => db.table(t)), () => Promise.all(Object.entries(rows).map(([t, r]) => db.table(t).bulkPut(r))))
  await setSettings({ activeChildId: childId })
}
