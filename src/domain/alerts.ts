// Derives every active alert from stored records. Nothing here interprets or advises.
import { feverInfo, feverTriggers, inIllness } from './fever'
import { fluidDropHit, urineGap } from './intake'
import { DAY, MIN, localDate } from './time'
import type { Child, Diaper, Dose, Fluid, Illness, Medication, Settings, Symptom, Temperature } from './types'

export interface Alert {
  key: string
  code: string
  level: 'info' | 'caution' | 'emergency'
  params: Record<string, string | number>
  /** Emergency alerts open full screen until acknowledged. */
  fullscreen?: boolean
}
export interface AlertInput {
  child: Child
  temperatures: Temperature[]
  illnesses: Illness[]
  symptoms: Symptom[]
  fluids: Fluid[]
  diapers: Diaper[]
  medications: Medication[]
  doses: Dose[]
  settings: Settings
  redFlags: string[]
  now: number
  tz: string
}
export function activeAlerts(i: AlertInput): Alert[] {
  const { child, settings: s, now } = i
  const out: Alert[] = []

  for (const f of i.symptoms.filter(x => i.redFlags.includes(x.type)))
    out.push({ key: `RED_FLAG:${f.id}`, code: 'RED_FLAG', level: 'emergency', params: { symptom: f.type }, fullscreen: true })

  const fever = new Map<string, Alert>()
  for (const t of [...i.temperatures].sort((a, b) => a.at - b.at)) {
    const ill = i.illnesses.find(x => inIllness(t.at, x))
    const recent = t.at > now - DAY
    if (ill ? ill.endAt !== undefined && !recent : !recent) continue
    for (const code of feverTriggers(t, i.temperatures, ill, s.feverThresholdC, child.birthDate)) {
      const first = feverInfo(i.temperatures, ill, s.feverThresholdC, child.birthDate)?.first
      fever.set(code, {
        key: `${code}:${t.id}:${t.celsius}`, code, level: 'emergency', fullscreen: recent,
        params: { celsius: t.celsius, method: t.method, at: t.at, firstAt: first?.at ?? t.at },
      })
    }
  }
  out.push(...fever.values())

  const gap = urineGap(i.diapers, now, s.urineGapHours, s.urineGapSetAt)
  if (gap.hit) out.push({ key: `URINE_GAP:${gap.since}`, code: 'URINE_GAP', level: 'emergency', params: { h: s.urineGapHours! }, fullscreen: true })
  if (fluidDropHit(i.fluids, now, s.fluidDropPercent))
    out.push({ key: `FLUID_DROP:${localDate(now, i.tz)}`, code: 'FLUID_DROP', level: 'emergency', params: { p: s.fluidDropPercent! }, fullscreen: true })

  const today = localDate(now, i.tz)
  for (const m of i.medications.filter(x => x.active && x.endDate)) {
    if (m.endDate === today) out.push({ key: `END:${m.id}`, code: 'EYEDROP_END', level: 'caution', params: { med: m.name } })
    else if (m.endDate! < today) out.push({ key: `ENDED:${m.id}`, code: 'EYEDROP_ENDED', level: 'caution', params: { med: m.name } })
  }
  if (i.doses.some(d => d.at > now + 10 * MIN)) out.push({ key: 'CLOCK', code: 'CLOCK_WRONG', level: 'caution', params: {} })
  return out
}
/** Ended symptoms stay on record but leave the banner once acknowledged. */
export const isBanner = (a: Alert, symptoms: Symptom[], acked: Set<string>) => {
  if (a.code !== 'RED_FLAG') return true
  const s = symptoms.find(x => a.key.endsWith(x.id))
  return !acked.has(a.key) || s?.endAt === undefined
}
