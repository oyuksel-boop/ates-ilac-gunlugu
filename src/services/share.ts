import { buildIcs, courseEnd, firstDay, type IcsEvent } from '../domain/ics'
import { DAY, deviceTz, localDate, localToUtcForward } from '../domain/time'
import type { Medication, Reminder, Settings } from '../domain/types'
import { tx } from '../i18n'

export function download(file: File) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(file)
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
/** Only ever called from a tap. Falls back to a download. */
export async function shareFile(file: File): Promise<'shared' | 'cancelled' | 'downloaded'> {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled' }
  }
  download(file)
  return 'downloaded'
}

// Calendars may sync to iCloud, Google or work accounts, so the default text names neither medicine nor child.
const title = (s: Settings, name: string) => (s.calendarTitle === 'withName' ? `${tx('Günlük', 'Diary')}: ${name}` : tx('Günlük hatırlatması', 'Diary reminder'))
const file = (events: IcsEvent[]) => new File([buildIcs(events, Date.now())], tx('hatirlatma.ics', 'reminder.ics'), { type: 'text/calendar' })

export const doseReminder = (s: Settings, m: Pick<Medication, 'name'>, doseId: string, at: number) => file([{
  uid: `${doseId}@gunluk`, at, title: title(s, m.name),
  description: tx('Tanımlı aralık bu saatte doluyor. Uygulamayı açıp kayıtları kontrol edin.', 'The interval you set ends at this time. Open the app and check the records.'),
}])
export function medSchedule(s: Settings, m: Medication): File {
  const tz = deviceTz()
  const now = Date.now()
  const events: IcsEvent[] = (m.scheduleTimes ?? []).map(time => ({ time, from: firstDay(time, now, tz, m.startDate) })).filter(x => !m.endDate || x.from <= m.endDate).map(({ time, from }) => ({
    uid: `${m.id}-${time.replace(':', '')}@gunluk`, title: title(s, m.name), daily: { time, from, until: m.endDate, tz },
    description: tx('Girdiğiniz ilaç saati. Uygulamayı açıp kayıtları kontrol edin.', 'A medicine time you entered. Open the app and check the records.'),
  }))
  const end = m.endDate && localToUtcForward(`${m.endDate}T09:00`, tz)
  if (end && end > now) events.push({
    uid: `${m.id}-end@gunluk`, at: end, title: title(s, m.name),
    description: tx('Tanımlı kullanım süresi bugün bitiyor. Doktorunuza veya eczacınıza danışın.', 'The period you set ends today. Ask your doctor or pharmacist.'),
  })
  return file(events)
}
export const routineReminder = (s: Settings, r: Reminder) => {
  const tz = deviceTz()
  return file(r.localTimes.map(time => ({
    uid: `${r.id}-${time.replace(':', '')}@gunluk`, title: title(s, r.kind === 'water' ? tx('su', 'water') : tx('öğün', 'meal')),
    description: tx('Girdiğiniz hatırlatma saati.', 'A reminder time you entered.'), daily: { time, from: firstDay(time, Date.now(), tz), tz },
  })))
}
export const endFor = (start: string | undefined, days: number) => courseEnd(start ?? localDate(Date.now(), deviceTz()), days)
export const daysLeft = (end: string) => Math.round((Date.parse(end) - Date.parse(localDate(Date.now(), deviceTz()))) / DAY)
