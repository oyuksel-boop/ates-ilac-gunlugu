import { DATA_TABLES, db } from '../db/db'
import { getSettings, setSettings } from '../db/repo'
import { merge, type Dump, type Row } from '../domain/merge'
import type { Settings } from '../domain/types'
import { BackupError, decryptFile, encryptFile, fromB64, toB64 } from './crypto'

export async function readDump(): Promise<Dump> {
  const d: Dump = {}
  for (const t of DATA_TABLES) d[t] = (await db.table(t).toArray()).filter((r: Row) => !r.isDemo)
  return d
}
async function pack(d: Dump): Promise<Dump> {
  const out: Dump = {}
  for (const [t, rs] of Object.entries(d)) out[t] = await Promise.all(rs.map(async r => {
    const c: Row = { ...r }
    for (const [k, v] of Object.entries(c)) if (v instanceof Blob) c[k] = { $blob: toB64(new Uint8Array(await v.arrayBuffer())), type: v.type }
    return c
  }))
  return out
}
const unpack = (d: Dump): Dump => Object.fromEntries(Object.entries(d).map(([t, rs]) => [t, rs.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) =>
  v && typeof v === 'object' && '$blob' in v ? [k, new Blob([fromB64((v as { $blob: string }).$blob)], { type: (v as unknown as { type: string }).type })] : [k, v])) as Row)]))

/** Device-specific and security fields never enter a backup. */
const PORTABLE = ['language', 'country', 'tempUnit', 'feverThresholdC', 'urineGapHours', 'fluidDropPercent', 'newFoodWindowHours', 'scoopMl', 'nightMode', 'nightStart', 'nightEnd', 'quietEnabled', 'quietStart', 'quietEnd', 'activeChildId', 'activeCaregiverId', 'calendarTitle'] as const

export async function createBackup(password: string): Promise<File> {
  const s = await getSettings()
  const settings = Object.fromEntries(PORTABLE.map(k => [k, s[k]]))
  const bytes = await encryptFile(JSON.stringify({ app: 'ates-ilac-gunlugu', schema: 1, settings, tables: await pack(await readDump()) }), password)
  return new File([bytes], `gunluk-yedek-${new Date().toISOString().slice(0, 10)}.aigyedek`, { type: 'application/octet-stream' })
}
export interface Opened { tables: Dump; settings: Partial<Settings> }
/** Decrypts and validates fully. Nothing is written here. */
export async function openBackup(file: Blob, password: string): Promise<Opened> {
  const text = await decryptFile(await file.arrayBuffer(), password)
  let j: { app: string; schema: number; settings: Partial<Settings>; tables: Dump }
  try { j = JSON.parse(text) } catch { throw new BackupError('format') }
  if (j.app !== 'ates-ilac-gunlugu' || typeof j.tables !== 'object') throw new BackupError('format')
  if (j.schema > 1) throw new BackupError('version')
  const tables: Dump = {}
  for (const t of DATA_TABLES) {
    const rs = j.tables[t] ?? []
    if (!Array.isArray(rs) || rs.some(r => !r || typeof r.id !== 'string')) throw new BackupError('format')
    tables[t] = rs
  }
  return { tables: unpack(tables), settings: j.settings ?? {} }
}
export async function applyMerge(incoming: Dump, choices: Record<string, 'local' | 'incoming'>, settings?: Partial<Settings>) {
  const result = await db.transaction('rw', DATA_TABLES.map(t => db.table(t)), async () => {
    const r = merge(await readDump(), incoming, choices)
    for (const t of DATA_TABLES) if (r.puts[t]?.length) await db.table(t).bulkPut(r.puts[t])
    return r
  })
  if (settings) await setSettings(Object.fromEntries(PORTABLE.filter(k => settings[k] !== undefined).map(k => [k, settings[k]])))
  return result
}
