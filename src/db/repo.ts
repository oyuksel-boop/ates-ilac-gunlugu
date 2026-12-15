import { evaluate, OVERRIDE_CODES } from '../domain/rules'
import { DEFAULT_FEVER_C, inIllness, isFever } from '../domain/fever'
import { deviceTz } from '../domain/time'
import type { AudioNote, Base, Child, Dose, Illness, MedRule, Medication, Settings, Temperature, Warning } from '../domain/types'
import { DATA_TABLES, db, type DataTable } from './db'

export const uid = () => crypto.randomUUID()

export const defaultSettings = (): Settings => ({
  key: 'main', onboarded: false, onboardingStep: 0, language: 'tr', country: '', tempUnit: 'C', feverThresholdC: DEFAULT_FEVER_C,
  newFoodWindowHours: 48, nightMode: 'auto', nightStart: '21:00', nightEnd: '07:00', quietEnabled: false, quietStart: '22:00', quietEnd: '07:00',
  soundsOn: true, badgeOn: false, calendarTitle: 'neutral', installedAt: Date.now(), lastTz: deviceTz(), deviceId: uid(),
})
export async function getSettings(): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const s = await db.settings.get('main')
    if (s) return s
    const d = defaultSettings()
    await db.settings.put(d)
    return d
  })
}
export const setSettings = async (patch: Partial<Settings>) => {
  await getSettings()
  await db.settings.update('main', patch)
}

type SavedTable = Exclude<DataTable, 'alertAcks' | 'audit' | 'audioNotes'>
type New<T> = Omit<T, keyof Base> & Partial<Base>
/** The audit log keeps values but not binary data. */
const strip = (r: unknown) => r === undefined ? undefined : JSON.parse(JSON.stringify(r, (_k, v) => (v instanceof Blob ? '[blob]' : v)))

async function write<T extends Base>(table: SavedTable, rec: New<T>): Promise<T> {
  const s = (await db.settings.get('main'))!
  const t = db.table<T, string>(table)
  const before = rec.id ? await t.get(rec.id) : undefined
  const now = Date.now()
  const childId = (rec as { childId?: string }).childId
  const isDemo = rec.isDemo || (childId ? (await db.children.get(childId))?.isDemo : undefined)
  const row = {
    ...rec, id: rec.id ?? uid(), createdAt: before?.createdAt ?? now, updatedAt: Math.max(now, (before?.updatedAt ?? 0) + 1),
    createdBy: before?.createdBy ?? s.activeCaregiverId ?? '', deviceId: s.deviceId, ...(isDemo ? { isDemo: true } : {}),
  } as unknown as T
  await t.put(row)
  await db.audit.add({
    id: uid(), table, recordId: row.id, at: now, caregiverId: s.activeCaregiverId ?? '', before: strip(before), after: strip(row),
    action: !before ? 'create' : row.deletedAt ? 'delete' : before.deletedAt ? 'restore' : 'update', ...(isDemo ? { isDemo: true } : {}),
  })
  return row
}
/** Every write and its audit row share one transaction. */
export const save = <T extends Base>(table: SavedTable, rec: New<T>) =>
  db.transaction('rw', [db.table(table), db.audit, db.settings, db.children], () => write<T>(table, rec))
export async function remove(table: SavedTable, id: string) {
  const r = await db.table<Base, string>(table).get(id)
  if (r) await save(table, { ...r, deletedAt: Date.now() })
}
export async function restore(table: SavedTable, id: string) {
  const r = await db.table<Base, string>(table).get(id)
  if (r) await save(table, { ...r, deletedAt: undefined })
}

export class WarningsChanged extends Error { constructor(public warnings: Warning[]) { super('warnings changed') } }
const codes = (w: Warning[]) => w.map(x => x.code).sort().join()
export const toRule = (m: Medication): MedRule => ({
  id: m.id, name: m.name, form: m.form, ingredients: m.ingredients, ingredientsUnknown: m.ingredientsUnknown, mgPerMl: m.mgPerMl,
  doseAmount: m.doseAmount, doseUnit: m.doseUnit, minIntervalMinutes: m.minIntervalMinutes, maxDoses24h: m.maxDoses24h,
  maxAmount24h: m.maxAmount24h, unspecified: m.unspecified, startDate: m.startDate, endDate: m.endDate,
})
export type DoseDraft = Omit<New<Dose>, 'ruleSnapshot' | 'warningsAtSave' | 'overridden'> & { id: string }

/** Re-evaluates against the latest stored data inside the write transaction. Throws if the warnings the user saw are stale. */
export function saveDose(draft: DoseDraft, seen: Warning[], now = Date.now()): Promise<Dose> {
  return db.transaction('rw', [db.doses, db.medications, db.weights, db.audit, db.settings, db.children], async () => {
    const meds = (await db.medications.where('childId').equals(draft.childId).toArray()).filter(m => !m.deletedAt).map(toRule)
    const history = (await db.doses.where('[childId+at]').between([draft.childId, 0], [draft.childId, Infinity]).toArray()).filter(d => !d.deletedAt)
    const warnings = evaluate({ candidate: draft, history, medications: meds, now })
    if (codes(warnings) !== codes(seen) || warnings.some(w => w.level === 'block')) throw new WarningsChanged(warnings)
    if (warnings.some(w => w.level === 'critical') && !draft.overrideNote?.trim()) throw new Error('override note required')
    const before = await db.doses.get(draft.id)
    const weights = (await db.weights.where('[childId+date]').between([draft.childId, ''], [draft.childId, '￿']).toArray()).filter(w => !w.deletedAt)
    const day = new Date(draft.at).toISOString().slice(0, 10)
    return write<Dose>('doses', {
      ...draft, warningsAtSave: warnings, overridden: warnings.some(w => OVERRIDE_CODES.includes(w.code)),
      ruleSnapshot: meds.find(m => m.id === draft.medicationId)!,
      referenceWeightKg: before?.referenceWeightKg ?? weights.filter(w => w.date <= day).at(-1)?.kg,
    })
  })
}

/** Saves a measurement and starts an illness period at the first fever. */
export async function saveTemperature(rec: New<Temperature>, child: Child, threshold: number) {
  const t = await save<Temperature>('temperatures', rec)
  let started = false
  if (isFever(t, threshold, child.birthDate)) {
    const ill = (await db.illnesses.where('[childId+startAt]').between([child.id, 0], [child.id, Infinity]).toArray()).filter(i => !i.deletedAt)
    if (!ill.some(i => inIllness(t.at, i))) {
      // A back-dated fever before an open period moves its start instead of opening a second one.
      const open = ill.find(i => i.endAt === undefined && i.startAt > t.at)
      if (open) await save<Illness>('illnesses', { ...open, startAt: t.at })
      else {
        const next = ill.filter(i => i.startAt > t.at).sort((a, b) => a.startAt - b.startAt)[0]
        await save<Illness>('illnesses', { childId: child.id, startAt: t.at, endAt: next ? next.startAt - 1 : undefined, tz: t.tz, autoStarted: true })
        started = true
      }
    }
  }
  return { temperature: t, started }
}

export async function saveAudio(parentId: string, blob: Blob, durationMs: number, isDemo?: boolean) {
  const s = await getSettings()
  const now = Date.now()
  const row: AudioNote = { id: uid(), parentId, blob, mimeType: blob.type, durationMs, createdAt: now, updatedAt: now, createdBy: s.activeCaregiverId ?? '', deviceId: s.deviceId, ...(isDemo ? { isDemo } : {}) }
  await db.audioNotes.put(row)
}
export const ackAlert = async (id: string, childId: string) => {
  const s = await getSettings()
  const isDemo = (await db.children.get(childId))?.isDemo
  await db.alertAcks.put({ id, childId, at: Date.now(), caregiverId: s.activeCaregiverId ?? '', ...(isDemo ? { isDemo } : {}) })
}

export async function wipeAll() {
  await db.delete()
  await db.open()
}
export async function deleteDemo() {
  await db.transaction('rw', [...DATA_TABLES.map(t => db.table(t)), db.settings], async () => {
    for (const t of DATA_TABLES) await db.table(t).filter((r: { isDemo?: boolean }) => !!r.isDemo).delete()
    const s = await db.settings.get('main')
    if (s?.activeChildId && !(await db.children.get(s.activeChildId))) {
      const other = (await db.children.toArray()).find(c => !c.deletedAt && !c.archived)
      await db.settings.update('main', { activeChildId: other?.id })
    }
  })
}

/** Templates carry a name and, for two of them, an ingredient. No amounts, limits or strengths. */
export function templateMeds(childId: string, lang: 'tr' | 'en'): New<Medication>[] {
  const tr = lang === 'tr'
  const base = { childId, active: true, isTemplate: true, ruleVersion: 0 }
  return [
    { ...base, name: 'Calpol', form: 'syrup', ingredients: [{ key: 'paracetamol', label: tr ? 'parasetamol' : 'paracetamol' }], doseUnit: 'ml', color: 'purple', tool: 'syringe' },
    { ...base, name: 'Nurofen', form: 'syrup', ingredients: [{ key: 'ibuprofen', label: tr ? 'ibuprofen' : 'ibuprofen' }], doseUnit: 'ml', color: 'orange', tool: 'syringe' },
    { ...base, name: tr ? 'Göz damlası' : 'Eye drops', form: 'eyedrop', ingredients: [], doseUnit: 'drop', color: 'blue', tool: 'dropper' },
  ]
}
