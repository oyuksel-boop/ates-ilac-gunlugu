import Dexie, { type Table } from 'dexie'
import type * as T from '../domain/types'

export class AppDb extends Dexie {
  children!: Table<T.Child, string>
  weights!: Table<T.Weight, string>
  caregivers!: Table<T.Caregiver, string>
  medications!: Table<T.Medication, string>
  doses!: Table<T.Dose, string>
  temperatures!: Table<T.Temperature, string>
  illnesses!: Table<T.Illness, string>
  symptoms!: Table<T.Symptom, string>
  fluids!: Table<T.Fluid, string>
  meals!: Table<T.Meal, string>
  diapers!: Table<T.Diaper, string>
  notes!: Table<T.Note, string>
  audioNotes!: Table<T.AudioNote, string>
  reminders!: Table<T.Reminder, string>
  alertAcks!: Table<T.AlertAck, string>
  audit!: Table<T.Audit, string>
  settings!: Table<T.Settings, string>

  constructor(name = 'ates-ilac-gunlugu') {
    super(name)
    // Published versions are never edited. Schema changes add a new version().upgrade() that keeps all rows.
    this.version(1).stores({
      children: 'id',
      weights: 'id, [childId+date]',
      caregivers: 'id',
      medications: 'id, childId',
      doses: 'id, [childId+at], [medicationId+at]',
      temperatures: 'id, [childId+at]',
      illnesses: 'id, [childId+startAt]',
      symptoms: 'id, [childId+at]',
      fluids: 'id, [childId+at]',
      meals: 'id, [childId+at]',
      diapers: 'id, [childId+at]',
      notes: 'id, [childId+at]',
      audioNotes: 'id, parentId',
      reminders: 'id, childId',
      alertAcks: 'id, childId',
      audit: 'id, recordId, at',
      settings: 'key',
    })
  }
}
export const db = new AppDb()

export const EVENT_TABLES = ['doses', 'temperatures', 'symptoms', 'fluids', 'meals', 'diapers', 'notes'] as const
export type EventTable = (typeof EVENT_TABLES)[number]
export const DATA_TABLES = ['children', 'weights', 'caregivers', 'medications', 'illnesses', ...EVENT_TABLES, 'audioNotes', 'reminders', 'alertAcks', 'audit'] as const
export type DataTable = (typeof DATA_TABLES)[number]
