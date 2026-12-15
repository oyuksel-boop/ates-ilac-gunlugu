import type { Base, Caregiver, Child, Dose, Medication } from './types'
import { RULE_FIELDS } from './rules'
import { MIN } from './time'

// Pure merge of two record sets by UUID and update time. The caller writes the result in one transaction.
export type Row = { id: string; updatedAt?: number; deviceId?: string; isDemo?: boolean } & Record<string, unknown>
export type Dump = Record<string, Row[]>
export interface Twin { table: 'children' | 'caregivers' | 'medications'; localId: string; incomingId: string; name: string }
export interface RuleConflict { id: string; local: Medication; incoming: Medication }
const APPEND_ONLY = ['audit', 'alertAcks']

const same = (a: string, b: string) => a.trim().toLocaleLowerCase('tr') === b.trim().toLocaleLowerCase('tr')
const rows = <T>(d: Dump, t: string) => (d[t] ?? []) as unknown as T[]
const alive = (r: Base) => !r.deletedAt && !r.isDemo

/** Same child, caregiver or medicine created separately on two phones. The user confirms each. */
export function findTwins(local: Dump, incoming: Dump): Twin[] {
  const out: Twin[] = []
  const unmatched = <T extends Base>(table: string) => {
    const L = rows<T>(local, table).filter(alive)
    const I = rows<T>(incoming, table).filter(alive)
    return { L: L.filter(x => !I.some(y => y.id === x.id)), I: I.filter(x => !L.some(y => y.id === x.id)) }
  }
  const pair = <T extends Base & { name: string }>(table: Twin['table'], eq: (l: T, i: T) => boolean) => {
    const { L, I } = unmatched<T>(table)
    for (const i of I) {
      const l = L.find(x => eq(x, i) && !out.some(t => t.localId === x.id))
      if (l) out.push({ table, localId: l.id, incomingId: i.id, name: l.name })
    }
  }
  pair<Child>('children', (l, i) => same(l.name, i.name) && l.birthDate === i.birthDate)
  pair<Caregiver>('caregivers', (l, i) => same(l.name, i.name))
  const childMap = new Map(out.filter(t => t.table === 'children').map(t => [t.incomingId, t.localId]))
  const keys = (m: Medication) => m.ingredients.map(x => x.key).sort().join()
  pair<Medication>('medications', (l, i) => same(l.name, i.name) && keys(l) === keys(i) && l.childId === (childMap.get(i.childId) ?? i.childId))
  return out
}

/** Rewrites every reference to the mapped ids. */
export function remap(dump: Dump, twins: Twin[]): Dump {
  const map = new Map(twins.map(t => [t.incomingId, t.localId]))
  const fix = (v: unknown): unknown => {
    if (typeof v === 'string') return map.get(v) ?? v
    if (Array.isArray(v)) return v.map(fix)
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]))
    return v
  }
  return Object.fromEntries(Object.entries(dump).map(([t, rs]) => [t, rs.map(r => fix(r) as Row)]))
}

export const ruleSignature = (m: Medication) => JSON.stringify([...RULE_FIELDS.map(f => m[f] ?? null), [...(m.unspecified ?? [])].sort(), m.doseUnit, m.mgPerMl ?? null, m.ingredients.map(i => i.key).sort(), m.startDate ?? null, m.endDate ?? null])
export const ruleConflicts = (local: Dump, incoming: Dump): RuleConflict[] =>
  rows<Medication>(incoming, 'medications').flatMap(i => {
    const l = rows<Medication>(local, 'medications').find(x => x.id === i.id)
    return l && !l.deletedAt && !i.deletedAt && ruleSignature(l) !== ruleSignature(i) ? [{ id: i.id, local: l, incoming: i }] : []
  })

export interface MergeResult { puts: Dump; added: number; updated: number; unchanged: number }
export function merge(local: Dump, incoming: Dump, ruleChoice: Record<string, 'local' | 'incoming'> = {}, now = Date.now()): MergeResult {
  const res: MergeResult = { puts: {}, added: 0, updated: 0, unchanged: 0 }
  for (const [table, inc] of Object.entries(incoming)) {
    const byId = new Map((local[table] ?? []).map(r => [r.id, r]))
    const puts: Row[] = []
    for (const r of inc) {
      if (r.isDemo) continue
      const l = byId.get(r.id)
      const count = !APPEND_ONLY.includes(table)
      if (!l) { puts.push(r); if (count) res.added++; continue }
      if (!count) continue
      const choice = table === 'medications' ? ruleChoice[r.id] : undefined
      if (choice) {
        puts.push({ ...(choice === 'local' ? l : r), updatedAt: now })
        res.updated++
        continue
      }
      const newer = (r.updatedAt ?? 0) > (l.updatedAt ?? 0) || (r.updatedAt === l.updatedAt && (r.deviceId ?? '') > (l.deviceId ?? ''))
      if (newer) { puts.push(r); res.updated++ } else res.unchanged++
    }
    res.puts[table] = puts
  }
  return res
}

/** The same real dose entered on two phones. Only listed, never removed automatically. */
export function possibleDuplicates(doses: Dose[]): [Dose, Dose][] {
  const ds = doses.filter(d => !d.deletedAt).sort((a, b) => a.at - b.at)
  const out: [Dose, Dose][] = []
  ds.forEach((a, i) => {
    for (const b of ds.slice(i + 1)) {
      if (b.at - a.at > 10 * MIN) break
      if (a.medicationId === b.medicationId && a.amount === b.amount && a.eye === b.eye && a.deviceId !== b.deviceId) out.push([a, b])
    }
  })
  return out
}
