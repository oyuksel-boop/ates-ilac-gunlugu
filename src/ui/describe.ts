import type { EventTable } from '../db/db'
import { fluidMl } from '../domain/intake'
import type * as T from '../domain/types'
import { AMOUNTS, CONTEXTS, DIAPERS, EATEN, EYES, FLUIDS, MEALS, METHODS, SIDES, TOOLS, URINE, WETNESS, deg, num, pick, symptomName, tx, unitName } from '../i18n'

export interface Line { icon: string; color?: string; title: string; detail: string }
const join = (...xs: (string | false | undefined)[]) => xs.filter(Boolean).join(' · ')
export const doseAmount = (d: Pick<T.Dose, 'amount' | 'unit' | 'eye'>) => `${num(d.amount)} ${unitName(d.unit, d.amount)}${d.eye ? ` · ${pick(EYES, d.eye)}` : ''}`

/** One wording for a record everywhere: timeline, lists, history and PDF. */
export function describe(table: EventTable, r: T.EventBase, meds: T.Medication[], unit: 'C' | 'F'): Line {
  switch (table) {
    case 'doses': {
      const d = r as T.Dose
      const m = meds.find(x => x.id === d.medicationId)
      return { icon: m?.form ?? d.ruleSnapshot.form, color: m?.color, title: `${m?.name ?? d.ruleSnapshot.name}, ${doseAmount(d)}`, detail: join(d.tool !== 'none' && pick(TOOLS, d.tool), d.overridden && tx('Uyarıya rağmen kaydedildi', 'Saved despite a warning'), d.overrideNote, d.note) }
    }
    case 'temperatures': {
      const t = r as T.Temperature
      return { icon: 'thermo', color: 'orange', title: deg(t.celsius, unit), detail: join(pick(METHODS, t.method), t.note) }
    }
    case 'symptoms': {
      const x = r as T.Symptom
      return { icon: 'symptom', color: 'purple', title: symptomName(x.type) + (x.value ? `: ${pick(AMOUNTS, x.value)}` : ''), detail: join(x.endAt === undefined ? tx('Devam ediyor', 'Ongoing') : tx('Bitti', 'Ended'), x.note) }
    }
    case 'fluids': {
      const f = r as T.Fluid
      const ml = fluidMl(f)
      const name = f.type === 'other' ? f.customName! : pick(FLUIDS, f.type)
      const given = f.given && `${num(f.given.amount)} ${f.given.unit === 'ml' ? 'ml' : unitName('scoop', f.given.amount)}`
      const drunk = f.drunk.kind === 'ml' ? `${num(f.drunk.ml)} ml`
        : f.drunk.kind === 'breast' ? join(f.breast?.minutes ? `${f.breast.minutes} ${tx('dk', 'min')}` : undefined, f.breast && pick(SIDES, f.breast.side))
          : f.drunk.level === 'all' && ml ? `${num(ml)} ml` : pick(EATEN, f.drunk.level)
      return { icon: f.type === 'formula' || f.type === 'breastmilk' ? 'bottle' : 'cup', color: 'blue', title: `${name}, ${drunk}`, detail: join(given && `${tx('Verilen', 'Offered')}: ${given}`, ml === null && tx("ml'ye çevrilemiyor", 'cannot be converted to ml'), f.note) }
    }
    case 'meals': {
      const m = r as T.Meal
      return { icon: 'bowl', color: 'green', title: m.foods || pick(MEALS, m.mealType), detail: join(pick(MEALS, m.mealType), m.portionAmount && `${num(m.portionAmount)} ${m.portionUnit ?? ''}`, `${tx('Yenen', 'Eaten')}: ${pick(EATEN, m.eaten)}`, m.isNewFood && `${tx('Yeni gıda', 'New food')}${m.newFood ? `: ${m.newFood}` : ''}`, m.note) }
    }
    case 'diapers': {
      const x = r as T.Diaper
      return { icon: 'diaper', color: 'teal', title: pick(DIAPERS, x.kind), detail: join(x.urineColor && `${tx('İdrar rengi', 'Urine colour')}: ${pick(URINE, x.urineColor)}`, x.wetness && `${tx('Islaklık', 'Wetness')}: ${pick(WETNESS, x.wetness)}`, x.note) }
    }
    case 'notes': {
      const n = r as T.Note
      return { icon: 'note', title: n.text || tx('Sesli not', 'Voice note'), detail: n.context === 'none' ? '' : pick(CONTEXTS, n.context) }
    }
  }
}
