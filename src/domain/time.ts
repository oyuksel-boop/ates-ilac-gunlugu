export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR
export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

const cache = new Map<string, Intl.DateTimeFormat>()
/** UTC offset in ms at an instant, from the platform's own zone data. (date-fns-tz is an hour off around clock changes.) */
export function tzOffset(at: number, tz: string): number {
  let f = cache.get(tz)
  if (!f) cache.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }))
  const p = Object.fromEntries(f.formatToParts(at).map(x => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000
}
export const localInput = (at: number, tz: string) => new Date(at + tzOffset(at, tz)).toISOString().slice(0, 16)
export const localDate = (at: number, tz: string) => localInput(at, tz).slice(0, 10)
export const formatHm = (at: number, tz: string) => localInput(at, tz).slice(11)

/** UTC instants matching a wall-clock time. Two in the autumn overlap, none in the spring gap. */
export function localToUtc(local: string, tz: string): number[] {
  const wall = Date.parse(local.slice(0, 16) + ':00Z')
  if (Number.isNaN(wall)) return []
  const offsets = new Set([-DAY, 0, DAY].map(d => tzOffset(wall + d, tz)))
  return [...offsets].map(o => wall - o).filter(u => localInput(u, tz) === local.slice(0, 16)).sort((a, b) => a - b)
}
/** Same, but a time inside the spring gap moves to the first valid minute after it. */
export function localToUtcForward(local: string, tz: string): number {
  const wall = Date.parse(local.slice(0, 16) + ':00Z')
  for (let m = 0; m <= 180; m++) {
    const r = localToUtc(new Date(wall + m * MIN).toISOString().slice(0, 16), tz)
    if (r.length) return r[0]
  }
  return wall
}
/** Adds whole days to a calendar date, independent of time zones. */
export const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10)
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10)
}
/** Completed months between two calendar dates. For display only. */
export function ageMonths(birth: string, on: string): number {
  let n = (Number(on.slice(0, 4)) - Number(birth.slice(0, 4))) * 12 + Number(on.slice(5, 7)) - Number(birth.slice(5, 7))
  while (n > 0 && addMonths(birth, n) > on) n--
  return Math.max(0, n)
}
/** True if a local HH:mm is in [start, end), which may wrap past midnight. */
export const inRange = (hm: string, start: string, end: string) =>
  start === end ? false : start < end ? hm >= start && hm < end : hm >= start || hm < end
/** Start of the local calendar day containing an instant. */
export const dayStart = (at: number, tz: string) => localToUtcForward(localDate(at, tz) + 'T00:00', tz)
