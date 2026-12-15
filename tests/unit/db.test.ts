import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { db } from '../../src/db/db'
import { getSettings, remove, restore, save, saveDose, saveTemperature, templateMeds, WarningsChanged } from '../../src/db/repo'
import { applyMerge, createBackup, openBackup, readDump } from '../../src/services/backup'
import { checkSecret, makePin } from '../../src/services/crypto'
import { parseIngredients } from '../../src/domain/ingredients'
import type { Child, Medication, Temperature } from '../../src/domain/types'
import { DAY } from '../../src/domain/time'

const tz = 'Europe/London'
let child: Child
let med: Medication
beforeEach(async () => {
  await db.delete()
  await db.open()
  await getSettings()
  child = await save<Child>('children', { name: 'Örnek', birthDate: '2025-01-01', color: 'teal', avatar: 'bear' })
  // Deliberately unrealistic test limits.
  med = await save<Medication>('medications', { childId: child.id, name: 'A ürünü', form: 'syrup', ingredients: parseIngredients('x'), doseAmount: '7', doseUnit: 'ml', minIntervalMinutes: 300, maxDoses24h: 1, maxAmount24h: '99', color: 'blue', tool: 'syringe', active: true, ruleVersion: 1 })
})
const draft = (id: string, at: number) => ({ id, childId: child.id, medicationId: med.id, at, tz, caregiverId: '', amount: '7', unit: 'ml' as const, tool: 'syringe' as const })
const near = [{ code: 'MAX_REACHED', level: 'caution' as const, params: {} }]

it('saves a dose once, rejects stale warnings, requires a note for critical ones', async () => {
  const now = Date.now()
  await saveDose(draft('1', now), near)
  await saveDose(draft('1', now), near)
  expect(await db.doses.count()).toBe(1)
  await expect(saveDose(draft('2', now), near)).rejects.toBeInstanceOf(WarningsChanged)
  const seen = await saveDose(draft('2', now), []).catch((e: WarningsChanged) => e.warnings)
  await expect(saveDose(draft('2', now), seen as never)).rejects.toThrow('override note')
  const d = await saveDose({ ...draft('2', now), overrideNote: 'not' }, seen as never)
  expect(d).toMatchObject({ overridden: true, overrideNote: 'not' })
})
it('soft-deletes with history', async () => {
  await saveDose(draft('1', Date.now()), near)
  await remove('doses', '1')
  expect((await db.doses.get('1'))!.deletedAt).toBeTruthy()
  await restore('doses', '1')
  expect((await db.audit.where('recordId').equals('1').sortBy('at')).map(a => a.action).sort()).toEqual(['create', 'delete', 'restore'])
})
it('starts one illness period at the first fever', async () => {
  const t = (at: number, c: number) => saveTemperature({ childId: child.id, at, tz, caregiverId: '', enteredValue: String(c), enteredUnit: 'C', celsius: c, method: 'ear' } as Omit<Temperature, 'id'> as never, child, 38)
  const now = Date.now()
  expect((await t(now - DAY, 37)).started).toBe(false)
  expect((await t(now - 1000, 38.2)).started).toBe(true)
  expect((await t(now, 38.4)).started).toBe(false)
  await t(now - 2 * DAY, 38.1)
  const i = await db.illnesses.toArray()
  expect(i).toHaveLength(1)
  expect(i[0].startAt).toBe(now - 2 * DAY)
})
it('templates contain no numbers', () => {
  for (const m of templateMeds('c', 'tr')) for (const k of ['doseAmount', 'minIntervalMinutes', 'maxDoses24h', 'maxAmount24h', 'mgPerMl', 'durationDays'] as const) expect(m[k]).toBeUndefined()
})
it('backup round trip restores everything and repeats without duplicates', async () => {
  await saveDose(draft('1', Date.now()), near)
  await save('notes', { childId: child.id, at: 1, tz, caregiverId: '', context: 'none', text: 'ğüşıöç' } as never)
  await db.audioNotes.put({ id: 'au', parentId: '1', blob: new Blob(['ses'], { type: 'audio/mp4' }), mimeType: 'audio/mp4', durationMs: 1, createdAt: 1, updatedAt: 1, createdBy: '', deviceId: 'x' })
  const before = await readDump()
  const file = await createBackup('doğru parola')
  expect(await file.text()).not.toContain('Örnek')
  await expect(openBackup(file, 'yanlış')).rejects.toMatchObject({ kind: 'password' })
  await expect(openBackup(new Blob(['bozuk dosya']), 'x')).rejects.toMatchObject({ kind: 'format' })
  await db.delete()
  await db.open()
  const o = await openBackup(file, 'doğru parola')
  expect((await applyMerge(o.tables, {})).added).toBeGreaterThan(0)
  expect(await applyMerge(o.tables, {})).toMatchObject({ added: 0, updated: 0 })
  expect((await readDump()).doses).toEqual(before.doses)
  expect((await db.notes.toArray())[0].text).toBe('ğüşıöç')
  expect(o.tables.audioNotes[0].blob).toBeInstanceOf(Blob)
})
it('demo rows stay out of backups', async () => {
  const d = await save<Child>('children', { name: 'DEMO', birthDate: '2025-01-01', color: 'teal', avatar: 'bear', isDemo: true })
  await save('notes', { childId: d.id, at: 1, tz, caregiverId: '', context: 'none', text: 'x' } as never)
  expect((await readDump()).notes).toEqual([])
})
it('PIN and recovery code verify', async () => {
  const { pin, recovery } = await makePin('1234')
  expect(await checkSecret('1234', pin.salt, pin.hash)).toBe(true)
  expect(await checkSecret('1235', pin.salt, pin.hash)).toBe(false)
  expect(await checkSecret(recovery, pin.recoverySalt, pin.recoveryHash)).toBe(true)
})
