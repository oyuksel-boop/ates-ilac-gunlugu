import { DAY, HOUR, MIN, addDays, localDate, localToUtcForward, tzOffset } from './time'

export interface IcsEvent {
  uid: string
  title: string
  description: string
  /** One-off instant, or a daily local time */
  at?: number
  daily?: { time: string; from: string; until?: string; tz: string }
}
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\r?\n/g, '\\n')
function fold(line: string) {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const b = enc.encode(ch).length
    if (bytes + b > 73) { out.push(cur); cur = ' '; bytes = 1 }
    cur += ch
    bytes += b
  }
  return [...out, cur].join('\r\n')
}
function off(ms: number) {
  const m = Math.abs(ms) / MIN
  return (ms < 0 ? '-' : '+') + String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0')
}
function vtimezone(tz: string, from: number): string[] {
  const o = (t: number) => tzOffset(t, tz)
  const lines = ['BEGIN:VTIMEZONE', 'TZID:' + tz]
  const obs = (kind: string, start: string, a: number, b: number) =>
    lines.push('BEGIN:' + kind, 'DTSTART:' + start, 'TZOFFSETFROM:' + off(a), 'TZOFFSETTO:' + off(b), 'END:' + kind)
  const begin = from - DAY
  obs('STANDARD', '19700101T000000', o(begin), o(begin))
  for (let d = begin; d < begin + 3 * 366 * DAY; d += DAY) {
    if (o(d) === o(d + DAY)) continue
    let t = d
    while (o(t) === o(t + HOUR)) t += HOUR
    while (o(t) === o(t + MIN)) t += MIN
    t = Math.floor((t + MIN) / MIN) * MIN
    const a = o(t - MIN)
    const b = o(t)
    obs(b > a ? 'DAYLIGHT' : 'STANDARD', utc(t + a).slice(0, -1), a, b)
  }
  return [...lines, 'END:VTIMEZONE']
}
export function buildIcs(events: IcsEvent[], now: number): string {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gunluk//PWA//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const tz of new Set(events.flatMap(e => e.daily ? [e.daily.tz] : []))) L.push(...vtimezone(tz, now))
  for (const e of events) {
    L.push('BEGIN:VEVENT', 'UID:' + e.uid, 'DTSTAMP:' + utc(now))
    if (e.daily) {
      const { time, from, until, tz } = e.daily
      L.push(`DTSTART;TZID=${tz}:${from.replace(/-/g, '')}T${time.replace(':', '')}00`)
      L.push('RRULE:FREQ=DAILY' + (until ? ';UNTIL=' + utc(localToUtcForward(`${until}T${time}`, tz)) : ''))
    } else L.push('DTSTART:' + utc(e.at!))
    L.push('DURATION:PT5M', 'SUMMARY:' + esc(e.title), 'DESCRIPTION:' + esc(e.description),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + esc(e.title), 'END:VALARM', 'END:VEVENT')
  }
  return [...L, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
/** First calendar day a daily time is still ahead, not before the start date. */
export function firstDay(time: string, now: number, tz: string, start?: string): string {
  const today = localDate(now, tz)
  const d = localToUtcForward(`${today}T${time}`, tz) > now ? today : addDays(today, 1)
  return start && start > d ? start : d
}
/** Last treatment day for a course of n days. */
export const courseEnd = (start: string, days: number) => addDays(start, days - 1)
/** Next occurrence of any scheduled local time. */
export function nextScheduled(times: string[], now: number, tz: string, start?: string, end?: string): number | undefined {
  const c = times.map(t => ({ t, d: firstDay(t, now, tz, start) })).filter(x => !end || x.d <= end).map(x => localToUtcForward(`${x.d}T${x.t}`, tz))
  return c.length ? Math.min(...c) : undefined
}
