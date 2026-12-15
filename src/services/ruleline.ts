import { missingRules } from '../domain/rules'
import type { MedRule } from '../domain/types'
import { dateStr, doseWord, dur, num, tx, unitName } from '../i18n'

export function ruleLine(m: MedRule): string {
  if (missingRules(m).length) return tx('Kural girilmedi', 'No rules entered')
  const u = unitName(m.doseUnit)
  return [
    m.doseAmount && `${tx('Tek doz', 'Single dose')} ${num(m.doseAmount)} ${unitName(m.doseUnit, m.doseAmount)}`, m.minIntervalMinutes && `${tx('en az aralık', 'minimum interval')} ${dur(m.minIntervalMinutes * 60_000)}`,
    m.maxDoses24h && `${tx('24 saatte en fazla', 'at most in 24 hours')} ${m.maxDoses24h} ${doseWord(m.maxDoses24h)}`, m.maxAmount24h && `${tx('toplam en fazla', 'total at most')} ${num(m.maxAmount24h)} ${u}`,
    (m.startDate || m.endDate) && `${dateStr(m.startDate) || '…'} – ${dateStr(m.endDate) || '…'}`,
  ].filter(Boolean).join(', ')
}
