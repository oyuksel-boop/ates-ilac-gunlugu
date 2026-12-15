import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useState } from 'react'
import { db } from '../db/db'
import type * as T from '../domain/types'
import { medStatus } from '../domain/rules'

export interface Data {
  children: T.Child[]
  caregivers: T.Caregiver[]
  allCaregivers: T.Caregiver[]
  meds: T.Medication[]
  doses: T.Dose[]
  temperatures: T.Temperature[]
  illnesses: T.Illness[]
  symptoms: T.Symptom[]
  fluids: T.Fluid[]
  meals: T.Meal[]
  diapers: T.Diaper[]
  notes: T.Note[]
  audio: T.AudioNote[]
  weights: T.Weight[]
  reminders: T.Reminder[]
  acked: Set<string>
}
const live = <R extends T.Base>(rs: R[]) => rs.filter(r => !r.deletedAt)
/** All live records of one child, newest first. A household diary stays small enough to hold in memory. */
export const loadData = (childId: string | undefined) =>
  db.transaction('r', db.tables, async (): Promise<Data> => {
    const id = childId ?? ''
    const ev = async <R extends T.EventBase>(t: string) => live(await db.table<R, string>(t).where('[childId+at]').between([id, 0], [id, Infinity]).reverse().toArray())
    const byChild = <R extends T.Base>(t: string) => db.table<R, string>(t).where('childId').equals(id).toArray()
    const [children, all, meds, doses, temperatures, symptoms, fluids, meals, diapers, notes, illnesses, audio, weights, reminders, acks] = await Promise.all([
      db.children.toArray(), db.caregivers.toArray(), byChild<T.Medication>('medications'),
      ev<T.Dose>('doses'), ev<T.Temperature>('temperatures'), ev<T.Symptom>('symptoms'), ev<T.Fluid>('fluids'), ev<T.Meal>('meals'), ev<T.Diaper>('diapers'), ev<T.Note>('notes'),
      db.illnesses.where('[childId+startAt]').between([id, 0], [id, Infinity]).reverse().toArray(), db.audioNotes.toArray(),
      db.weights.where('[childId+date]').between([id, ''], [id, '\uffff']).toArray(), byChild<T.Reminder>('reminders'), db.alertAcks.where('childId').equals(id).toArray(),
    ])
    return {
      children: live(children).filter(c => !c.archived).sort((a, b) => a.createdAt - b.createdAt),
      allCaregivers: all, caregivers: live(all).filter(c => !c.archived).sort((a, b) => a.createdAt - b.createdAt),
      meds: live(meds).sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)),
      doses, temperatures, symptoms, fluids, meals, diapers, notes, illnesses: live(illnesses), audio: live(audio), weights: live(weights), reminders: live(reminders), acked: new Set(acks.map(a => a.id)),
    }
  })
export const useData = (childId?: string) => useLiveQuery(() => loadData(childId), [childId])

export type Sheet =
  | { kind: 'quick' }
  | { kind: 'doses'; medId?: string; edit?: T.Dose }
  | { kind: 'temperatures'; edit?: T.Temperature }
  | { kind: 'symptoms'; edit?: T.Symptom }
  | { kind: 'fluids'; edit?: T.Fluid }
  | { kind: 'meals'; edit?: T.Meal }
  | { kind: 'diapers'; edit?: T.Diaper }
  | { kind: 'notes'; edit?: T.Note }
  | { kind: 'med'; edit?: T.Medication }
export type Screen = 'home' | 'timeline' | 'reports' | 'settings' | 'fever' | 'symptoms' | 'feeding' | 'diapers' | 'meds' | 'children' | 'caregivers' | 'thresholds' | 'reminders' | 'display' | 'units' | 'pin' | 'backup' | 'data' | 'about'

export interface Ctx {
  s: T.Settings
  d: Data
  child: T.Child
  caregiver?: T.Caregiver
  night: boolean
  screen: Screen
  go: (s: Screen) => void
  back: () => void
  open: (s: Sheet | null) => void
  toast: (msg: string, undo?: () => void) => void
}
const C = createContext<Ctx | null>(null)
export const AppProvider = C.Provider
export const useApp = () => useContext(C)!

export function useNow(ms: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const i = setInterval(tick, ms)
    // Counters are recomputed from absolute time when the app returns from the background.
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick) }
  }, [ms])
  return now
}
export const caregiverName = (d: Data, id: string) => d.allCaregivers.find(c => c.id === id)?.name ?? '–'
/** Active medicines whose interval ended within the last day. */
export const pendingCount = (d: Data, now: number) => d.meds.filter(m => {
  if (!m.active) return false
  const n = medStatus(m, d.doses, now).nextAt
  return n !== undefined && n <= now && n > now - 86_400_000
}).length
