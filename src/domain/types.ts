export interface Base {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
  createdBy: string
  deviceId: string
  isDemo?: boolean
}
export interface EventBase extends Base {
  childId: string
  at: number // UTC ms
  tz: string // IANA
  caregiverId: string
  note?: string
}
export interface Child extends Base {
  name: string
  birthDate: string // YYYY-MM-DD
  color: string
  avatar: string
  photo?: Blob
  allergies?: string
  conditions?: string
  specialDiet?: string
  archived?: boolean
}
export interface Weight extends Base { childId: string; date: string; kg: string }
export interface Caregiver extends Base { name: string; color: string; archived?: boolean }

export type MedForm = 'syrup' | 'tablet' | 'suppository' | 'eyedrop' | 'supplement' | 'other'
export type DoseUnit = 'ml' | 'mg' | 'tablet' | 'suppository' | 'drop' | 'other'
export type Tool = 'syringe' | 'spoon' | 'cup' | 'dropper' | 'none'
export type Eye = 'left' | 'right' | 'both'
export interface Ingredient { key: string; label: string }
export type RuleField = 'doseAmount' | 'minIntervalMinutes' | 'maxDoses24h' | 'maxAmount24h'

/** Everything the rule engine may know about a medicine. Deliberately has no weight or age. */
export interface MedRule {
  id: string
  name: string
  form: MedForm
  ingredients: Ingredient[]
  ingredientsUnknown?: boolean
  mgPerMl?: string
  doseAmount?: string
  doseUnit: DoseUnit
  minIntervalMinutes?: number
  maxDoses24h?: number
  maxAmount24h?: string
  /** Rule fields the caregiver marked "not stated in the instructions" */
  unspecified?: RuleField[]
  startDate?: string
  endDate?: string
}
export interface Medication extends Base, MedRule {
  childId: string
  eye?: Eye
  durationDays?: number
  scheduleTimes?: string[]
  color: string
  tool: Tool
  active: boolean
  isTemplate?: boolean
  ruleVersion: number
}
/** A dose as seen by the rule engine. */
export interface RuleDose {
  id: string
  medicationId: string
  at: number
  tz: string
  amount: string
  unit: DoseUnit
  eye?: Eye
}
export type Level = 'info' | 'caution' | 'critical' | 'block'
export interface Warning { code: string; level: Level; params: Record<string, string | number> }

export interface Dose extends EventBase {
  medicationId: string
  amount: string
  unit: DoseUnit
  eye?: Eye
  tool: Tool
  ruleSnapshot: MedRule
  warningsAtSave: Warning[]
  overridden: boolean
  overrideNote?: string
  /** Display-only reference for the report. Never read by the rule engine. */
  referenceWeightKg?: string
}
export type TempMethod = 'ear' | 'forehead' | 'armpit' | 'rectal'
export interface Temperature extends EventBase {
  enteredValue: string
  enteredUnit: 'C' | 'F'
  celsius: number
  method: TempMethod
}
export interface Illness extends Base {
  childId: string
  startAt: number
  endAt?: number
  tz: string
  autoStarted?: boolean
}
export interface Symptom extends EventBase { type: string; value?: string; endAt?: number }
export type FluidType = 'breastmilk' | 'formula' | 'water' | 'dilutedJuice' | 'ayran' | 'soup' | 'ors' | 'other'
export type EatLevel = 'all' | 'most' | 'half' | 'little' | 'none'
export interface Fluid extends EventBase {
  type: FluidType
  customName?: string
  given?: { amount: string; unit: 'ml' | 'scoop'; scoopMl?: string }
  drunk: { kind: 'ml'; ml: string } | { kind: 'level'; level: EatLevel } | { kind: 'breast' }
  breast?: { minutes?: number; side: Eye }
}
export interface Meal extends EventBase {
  mealType: 'main' | 'secondary' | 'snack'
  foods: string
  portionAmount?: string
  portionUnit?: string
  eaten: EatLevel
  isNewFood: boolean
  newFood?: string
}
export interface Diaper extends EventBase {
  kind: 'wet' | 'dirty' | 'both' | 'dry'
  urineColor?: string
  wetness?: 'light' | 'medium' | 'heavy'
}
export interface Note extends EventBase { context: 'none' | 'vaccine' | 'teething' | 'infection' | 'other'; text: string }
export interface AudioNote extends Base { parentId: string; blob: Blob; mimeType: string; durationMs: number }
export interface Reminder extends Base { childId: string; kind: 'water' | 'meal'; localTimes: string[]; tz: string }
export interface AlertAck { id: string; childId: string; at: number; caregiverId: string; isDemo?: boolean }
export interface Audit {
  id: string
  table: string
  recordId: string
  action: 'create' | 'update' | 'delete' | 'restore'
  at: number
  caregiverId: string
  before?: unknown
  after?: unknown
  isDemo?: boolean
}
export interface Settings {
  key: 'main'
  onboarded: boolean
  onboardingStep: number
  language: 'tr' | 'en'
  country: 'GB' | 'TR' | ''
  disclaimerAcceptedAt?: number
  activeChildId?: string
  activeCaregiverId?: string
  tempUnit: 'C' | 'F'
  feverThresholdC: number
  urineGapHours?: number
  urineGapSetAt?: number
  fluidDropPercent?: number
  newFoodWindowHours: number
  scoopMl?: string
  nightMode: 'auto' | 'on' | 'off'
  nightStart: string
  nightEnd: string
  quietEnabled: boolean
  quietStart: string
  quietEnd: string
  soundsOn: boolean
  badgeOn: boolean
  calendarTitle: 'neutral' | 'withName'
  pin?: { salt: string; hash: string; recoverySalt: string; recoveryHash: string }
  lastBackupAt?: number
  backupSnoozedUntil?: number
  installedAt: number
  lastTz?: string
  deviceId: string
}
