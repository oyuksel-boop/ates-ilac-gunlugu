// Exact decimal arithmetic for caregiver-entered amounts (6 fractional digits).
const SCALE = 6
/** Normalises "2,50" to "2.5". Returns null for anything that is not a plain non-negative number. */
export function parseDecimal(input: string | undefined): string | null {
  const s = (input ?? '').trim().replace(',', '.')
  if (!/^\d{1,7}(\.\d{1,6})?$/.test(s)) return null
  const [i, f = ''] = s.split('.')
  const frac = f.replace(/0+$/, '')
  return String(Number(i)) + (frac ? '.' + frac : '')
}
export function scaled(s: string): bigint {
  const p = parseDecimal(s)
  if (p === null) throw new Error('Invalid decimal: ' + s)
  const [i, f = ''] = p.split('.')
  return BigInt(i + f.padEnd(SCALE, '0'))
}
export function unscale(b: bigint): string {
  const s = b.toString().padStart(SCALE + 1, '0')
  const f = s.slice(-SCALE).replace(/0+$/, '')
  return s.slice(0, -SCALE) + (f ? '.' + f : '')
}
export const isPositive = (s?: string) => {
  const p = parseDecimal(s)
  return p !== null && scaled(p) > 0n
}
