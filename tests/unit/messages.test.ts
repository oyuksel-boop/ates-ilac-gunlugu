import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALERTS, DISCLAIMER } from '../../src/i18n'
import { loadDemo } from '../../src/db/demo'

// The disclaimer says the app does not give medical advice, which is not an instruction.
const all = [...Object.values(ALERTS).flat(), ...DISCLAIMER.map(t => t.replace('does not give medical advice', ''))]
describe('wording', () => {
  it('never tells anyone to give or withhold a medicine', () => {
    for (const t of all) expect(t).not.toMatch(/\b(verin|vermeyin|verebilirsiniz|uygulayın|içirin|give|do not give|administer|take)\b/i)
  })
  it('never calls anything safe or asks to make up a dose', () => {
    for (const t of all) expect(t).not.toMatch(/güvenli|telafi|\bsafe\b|make up|çift doz ver/i)
  })
  it('has both languages with the same parameters', () => {
    const p = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const [k, [tr, en]] of Object.entries(ALERTS)) { expect(tr && en, k).toBeTruthy(); expect(p(tr), k).toEqual(p(en)) }
  })
})
describe('source', () => {
  const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + '/' + e.name) : [d + '/' + e.name]))
  const src = files('src').map(f => [f, readFileSync(f, 'utf8')] as const)
  it('has no network calls and no external addresses', () => {
    for (const [f, s] of src) { expect(s, f).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/); expect(s.replace(/http:\/\/www\.w3\.org\/\S+/g, ''), f).not.toMatch(/https?:\/\//) }
  })
  it('never uses weight or age inside the rule engine', () => {
    expect(readFileSync('src/domain/rules.ts', 'utf8').replace(/\/\/.*/g, '')).not.toMatch(/weight|kilo|\bkg\b|birthDate|ageMonths/i)
  })
  it('ships no strength or limit for Calpol and Nurofen', async () => {
    const { templateMeds } = await import('../../src/db/repo')
    for (const m of templateMeds('c', 'tr')) for (const k of ['doseAmount', 'minIntervalMinutes', 'maxDoses24h', 'maxAmount24h', 'mgPerMl'] as const) expect(m[k]).toBeUndefined()
    expect(loadDemo).toBeTypeOf('function')
  })
})
