import { DAY, HOUR, MIN, deviceTz, formatHm, localDate } from '../domain/time'

export type Lang = 'tr' | 'en'
let lang: Lang = 'tr'
export const setLang = (l: Lang) => { lang = l }
export const getLang = () => lang
/** Both languages side by side, so a text can never exist in only one of them. */
export const tx = (tr: string, en: string) => (lang === 'tr' ? tr : en)

type Pair = readonly [string, string]
const fill = (s: string, p: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ''))
export const pick = (m: Record<string, Pair>, k: string | undefined, p?: Record<string, string | number>) => {
  const v = k ? m[k] : undefined
  return v ? fill(lang === 'tr' ? v[0] : v[1], p) : k ?? ''
}

export const DISCLAIMER: Pair = [
  'Bu uygulama tıbbi tavsiye vermez. İlaç dozları, kullanım süresi ve beslenme miktarları için doktorunuza veya eczacınıza danışın.',
  'This app does not give medical advice. Ask your doctor or pharmacist about medicine doses, how long to use them, and feeding amounts.',
]
export const ALERTS: Record<string, Pair> = {
  MIN_INTERVAL: ['Bu ilaç için tanımlı minimum aralık dolmadı. Son kayıt {time}, geçen süre {elapsed}. Bu bir hatırlatmadır, tıbbi onay değildir.', 'The minimum interval set for this medicine has not passed. Last record {time}, {elapsed} ago. This is a reminder, not medical approval.'],
  MIN_INTERVAL_NEXT: ['Bu saat, {time} kaydına tanımlı minimum aralıktan daha yakın ({elapsed}).', 'This time is closer to the {time} record than the minimum interval you set ({elapsed}).'],
  SAME_INGREDIENT: ['Çift doz riski: {medA} ve {medB} aynı etken maddeyi içeriyor ({ingredient}). {medB} kaydı {time}, arada {elapsed} var.', 'Possible double dose: {medA} and {medB} both contain {ingredient}. {medB} was recorded at {time}, {elapsed} apart.'],
  SAME_INGREDIENT_SETUP: ['{medB} da {ingredient} içeriyor. Birlikte kullanım için doktorunuza veya eczacınıza danışın.', '{medB} also contains {ingredient}. Ask your doctor or pharmacist about using them together.'],
  INGREDIENT_COUNT: ['24 saat içinde {ingredient} içeren ürünlerden toplam {n} doz kaydı oluyor. Tanımladığınız en düşük maksimum {max}.', 'This makes {n} doses of products containing {ingredient} within 24 hours. The lowest maximum you set is {max}.'],
  MAX_NEAR: ['24 saat için tanımlı maksimuma yaklaşılıyor: {n}/{max} doz, {m}/{maxM} {unit}.', 'Approaching the 24-hour maximum you set: {n}/{max} doses, {m}/{maxM} {unit}.'],
  MAX_REACHED: ['24 saat için tanımlı maksimuma ulaşıldı: {n}/{max} doz, {m}/{maxM} {unit}.', 'The 24-hour maximum you set has been reached: {n}/{max} doses, {m}/{maxM} {unit}.'],
  MAX_EXCEEDED: ['24 saat için tanımlı maksimum aşılıyor: {n}/{max} doz, {m}/{maxM} {unit}. Doktorunuza veya eczacınıza danışın.', 'This goes over the 24-hour maximum you set: {n}/{max} doses, {m}/{maxM} {unit}. Contact your doctor or pharmacist.'],
  OUT_OF_DATES: ['Bu saat, ilaç için tanımlı kullanım tarihlerinin dışında ({start} – {end}).', 'This time is outside the dates set for this medicine ({start} – {end}).'],
  AMOUNT_DIFFERS: ['Girilen miktar tanımlı tek dozdan farklı. Girilen {amount} {unit}, tanımlı {defined} {unit}.', 'The amount entered differs from the single dose you set. Entered {amount} {unit}, set {defined} {unit}.'],
  FUTURE_TIME: ['Gelecek bir saat girilemez.', 'A future time cannot be entered.'],
  AMOUNT_INVALID: ['Miktarı rakamla girin.', 'Enter the amount as a number.'],
  RULES_MISSING: ['Bu ilacın kuralları henüz girilmedi. Doz kaydı için önce kuralları girin.', 'The rules for this medicine have not been entered. Enter them before recording a dose.'],
  INTERVAL_DONE: ['{med}: tanımlı aralık doldu.', '{med}: the interval you set has passed.'],
  MISSED_DOSE: ['Atlanan doz için doktorunuza veya eczacınıza danışın.', 'Ask your doctor or pharmacist about a missed dose.'],
  SCHEDULE_TOO_CLOSE: ['Girilen saatler tanımlı minimum aralıktan daha yakın.', 'The times entered are closer together than the minimum interval you set.'],
  EYEDROP_END: ['{med}: tanımlı kullanım süresi bugün bitiyor.', '{med}: the period you set ends today.'],
  EYEDROP_ENDED: ['{med}: tanımlı kullanım süresi bitti. Doktorunuza veya eczacınıza danışın.', '{med}: the period you set has ended. Ask your doctor or pharmacist.'],
  FEVER_UNDER_3M: ['3 aydan küçük bebekte ateş kaydedildi: {temp} ({method}).', 'Fever recorded in a baby under 3 months: {temp} ({method}).'],
  FEVER_39: ['39°C veya üzeri ateş kaydedildi: {temp} ({method}).', 'A temperature of 39°C or above was recorded: {temp} ({method}).'],
  FEVER_OVER_3D: ['Kayıtlara göre ateş 3 günden uzun süredir görülüyor (ilk kayıt {date}).', 'According to your records, fever has been present for more than 3 days (first record {date}).'],
  RED_FLAG: ['Kaydedilen belirti: {symptom}.', 'Recorded symptom: {symptom}.'],
  URINE_GAP: ['Son {h} saatte idrar kaydı yok. Kayıt eksik değilse doktorunuza veya acil sağlık hizmetine başvurun.', 'No urine recorded in the last {h} hours. Unless a record is missing, contact your doctor or emergency services.'],
  FLUID_DROP: ['Son 24 saatte kaydedilen sıvı, girdiğiniz %{p} düşüş eşiğine ulaştı. Kayıt eksik değilse doktorunuza veya acil sağlık hizmetine başvurun.', 'Fluids recorded in the last 24 hours have reached the {p}% drop you set. Unless a record is missing, contact your doctor or emergency services.'],
  BACKUP_DUE: ['Son yedeğin üzerinden {d} gün geçti.', 'It has been {d} days since the last backup.'],
  BACKUP_NEVER: ['Henüz yedek alınmadı. İkon silinirse kayıtlar da silinir.', 'No backup yet. Deleting the icon also deletes the records.'],
  STORAGE_NOT_PERSISTED: ['Tarayıcı kayıtların kalıcı olacağını garanti etmiyor. Düzenli yedek alın.', 'The browser does not guarantee your records will be kept. Back up regularly.'],
  TZ_CHANGED: ['Saat dilimi değişti. Geçen süreler doğru hesaplanmaya devam ediyor. Takvim hatırlatıcılarını kontrol edin.', 'Time zone changed. Elapsed times are still correct. Check your calendar reminders.'],
  CLOCK_WRONG: ['Son kayıt gelecekte görünüyor. Telefonun saatini kontrol edin.', 'The latest record is in the future. Check the clock on your phone.'],
  EMERGENCY_TITLE: ['Vakit kaybetmeden sağlık kuruluşuna başvurun', 'Seek medical help without delay'],
  EMERGENCY_NOTE: ['Bu uyarı tanı değildir, girdiğiniz kayda göre gösterilir.', 'This alert is not a diagnosis. It is shown because of what you recorded.'],
}
export const LEVELS: Record<string, Pair> = { info: ['Bilgi', 'Info'], caution: ['Dikkat', 'Caution'], block: ['Dikkat', 'Caution'], critical: ['Kritik', 'Critical'], emergency: ['Acil', 'Emergency'] }
export const FORMS: Record<string, Pair> = { syrup: ['Şurup', 'Syrup'], tablet: ['Tablet', 'Tablet'], suppository: ['Fitil', 'Suppository'], eyedrop: ['Göz damlası', 'Eye drops'], supplement: ['Takviye', 'Supplement'], other: ['Diğer', 'Other'] }
export const UNITS: Record<string, Pair> = { ml: ['ml', 'ml'], mg: ['mg', 'mg'], tablet: ['tablet', 'tablet'], suppository: ['fitil', 'suppository'], drop: ['damla', 'drops'], other: ['birim', 'units'], scoop: ['ölçek', 'scoops'] }
export const TOOLS: Record<string, Pair> = { syringe: ['Ölçü enjektörü', 'Measuring syringe'], spoon: ['Ölçü kaşığı', 'Measuring spoon'], cup: ['Ölçü kabı', 'Measuring cup'], dropper: ['Damlalık', 'Dropper'], none: ['Yok', 'None'] }
export const EYES: Record<string, Pair> = { left: ['Sol göz', 'Left eye'], right: ['Sağ göz', 'Right eye'], both: ['İki göz', 'Both eyes'] }
export const SIDES: Record<string, Pair> = { left: ['Sol', 'Left'], right: ['Sağ', 'Right'], both: ['İkisi', 'Both'] }
export const METHODS: Record<string, Pair> = { ear: ['Kulak', 'Ear'], forehead: ['Alın', 'Forehead'], armpit: ['Koltuk altı', 'Armpit'], rectal: ['Makat', 'Rectal'] }
export const FLUIDS: Record<string, Pair> = { water: ['Su', 'Water'], formula: ['Mama', 'Formula'], breastmilk: ['Anne sütü', 'Breast milk'], dilutedJuice: ['Sulandırılmış meyve suyu', 'Diluted juice'], ayran: ['Ayran', 'Ayran'], soup: ['Çorba', 'Soup'], ors: ['Oral rehidrasyon sıvısı', 'Oral rehydration solution'], other: ['Diğer', 'Other'] }
export const EATEN: Record<string, Pair> = { all: ['Hepsi', 'All'], most: ['Çoğu', 'Most'], half: ['Yarısı', 'Half'], little: ['Azı', 'A little'], none: ['Hiç', 'None'] }
export const MEALS: Record<string, Pair> = { main: ['Ana öğün', 'Main meal'], secondary: ['Ara öğün', 'Light meal'], snack: ['Atıştırmalık', 'Snack'] }
export const DIAPERS: Record<string, Pair> = { wet: ['Islak', 'Wet'], dirty: ['Kirli', 'Dirty'], both: ['Islak ve kirli', 'Wet and dirty'], dry: ['Kuru', 'Dry'] }
export const URINE: Record<string, Pair> = { clear: ['Çok açık', 'Very pale'], pale: ['Açık sarı', 'Pale yellow'], yellow: ['Sarı', 'Yellow'], dark: ['Koyu sarı', 'Dark yellow'], brown: ['Kahverengi', 'Brown'], red: ['Kırmızı veya pembe', 'Red or pink'], other: ['Diğer', 'Other'] }
export const WETNESS: Record<string, Pair> = { light: ['Az', 'Light'], medium: ['Orta', 'Medium'], heavy: ['Çok', 'Heavy'] }
export const CONTEXTS: Record<string, Pair> = { none: ['Genel', 'General'], vaccine: ['Aşı sonrası', 'After vaccine'], teething: ['Diş çıkarma', 'Teething'], infection: ['Enfeksiyon', 'Infection'], other: ['Diğer', 'Other'] }
/** Always open the emergency screen. */
export const RED_FLAGS: Record<string, Pair> = {
  breathing: ['Nefes almada zorluk', 'Difficulty breathing'], blue: ['Morarma', 'Turning blue'], consciousness: ['Bilinç değişikliği', 'Change in consciousness'],
  drowsy: ['Sürekli uyku hali', 'Constant sleepiness'], seizure: ['Havale', 'Seizure'], stiffNeck: ['Boyun sertliği', 'Stiff neck'], rash: ['Döküntü', 'Rash'],
  dehydration: ['Susuzluk belirtileri', 'Signs of dehydration'], dryMouth: ['Ağız kuruluğu', 'Dry mouth'], thirst: ['Aşırı susama', 'Excessive thirst'],
  noUrine: ['İdrar yapmama', 'Not passing urine'], worsening: ['Genel durumun hızla kötüleşmesi', 'Rapidly getting worse'],
}
export const DAILY: Record<string, Pair> = {
  appetite: ['İştah', 'Appetite'], sleep: ['Uyku', 'Sleep'], fluidIntake: ['Sıvı alımı', 'Fluid intake'], urineOutput: ['İdrar çıkışı', 'Urine output'],
  restless: ['Huzursuzluk', 'Restlessness'], cough: ['Öksürük', 'Cough'], runnyNose: ['Burun akıntısı', 'Runny nose'], vomiting: ['Kusma', 'Vomiting'],
  diarrhoea: ['İshal', 'Diarrhoea'], noAppetite: ['İştahsızlık', 'Loss of appetite'], refusing: ['Emmeyi reddetme', 'Refusing feeds'],
}
export const SCALED = ['appetite', 'sleep', 'fluidIntake', 'urineOutput']
export const AMOUNTS: Record<string, Pair> = { less: ['Az', 'Less'], usual: ['Her zamanki gibi', 'As usual'], more: ['Çok', 'More'] }
export const symptomName = (type: string) => pick({ ...RED_FLAGS, ...DAILY }, type)

const locale = () => (lang === 'tr' ? 'tr-TR' : 'en-GB')
export const num = (v: string | number | undefined) => { const s = String(v ?? ''); return lang === 'tr' ? s.replace('.', ',') : s }
export const deg = (celsius: number, unit: 'C' | 'F') => {
  const v = unit === 'C' ? celsius : celsius * 9 / 5 + 32
  // Round down so that a value just under a limit is never displayed as the limit.
  return num((Math.floor(v * 10 + 1e-6) / 10).toFixed(1)) + '°' + unit
}
export function dur(ms: number): string {
  const m = Math.max(0, Math.floor(ms / MIN))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const [D, H, M] = lang === 'tr' ? ['gün', 'sa', 'dk'] : [d === 1 ? 'day' : 'days', 'h', 'min']
  if (d) return `${d} ${D}${h ? ` ${h} ${H}` : ''}`
  if (h) return `${h} ${H}${m % 60 ? ` ${m % 60} ${M}` : ''}`
  return `${m} ${M}`
}
export const ago = (ms: number) => (ms < MIN ? tx('az önce', 'just now') : tx(`${dur(ms)} önce`, `${dur(ms)} ago`))
export const day = (at: number, tz = deviceTz(), long = false) => new Intl.DateTimeFormat(locale(), { timeZone: tz, day: 'numeric', month: long ? 'long' : 'short', ...(long ? { weekday: 'long' } : {}) }).format(at)
export const dateStr = (d: string | undefined) => (d && /^\d{4}-/.test(d) ? new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(Date.parse(d + 'T12:00Z')) : d ?? '')
export const stampDate = (at: number, tz = deviceTz()) => `${day(at, tz)} ${formatHm(at, tz)}`
/** "14:30", with the day added when it is not today. */
export function when(at: number, tz = deviceTz(), now = Date.now()): string {
  const hm = formatHm(at, tz)
  const d = localDate(at, tz)
  if (d === localDate(now, tz)) return hm
  if (d === localDate(now + DAY, tz) && at - now < 2 * DAY) return tx('yarın ', 'tomorrow ') + hm
  if (d === localDate(now - DAY, tz) && now - at < 2 * DAY) return tx('dün ', 'yesterday ') + hm
  return `${day(at, tz)} ${hm}`
}
export const countdown = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return ms >= HOUR ? `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`
}
/** Turkish nouns stay singular after a number. English ones need a singular form. */
export const unitName = (u: string, n?: number | string) => (lang === 'en' && Number(n) === 1 ? pick(UNITS, u).replace(/s$/, '') : pick(UNITS, u))
export const doseWord = (n?: number) => tx('doz', n === 1 ? 'dose' : 'doses')
/** Formats engine parameters for display. */
export function alertText(code: string, p: Record<string, string | number> = {}, tz?: string): string {
  const q: Record<string, string | number> = { ...p }
  if (typeof p.at === 'number') q.time = when(p.at, (tz ?? p.tz) as string)
  if (typeof p.elapsed === 'number') q.elapsed = dur(p.elapsed)
  for (const k of ['amount', 'defined', 'm', 'maxM']) if (k in q) q[k] = num(q[k])
  if (p.unit) q.unit = unitName(String(p.unit))
  if (code === 'OUT_OF_DATES') { q.start = dateStr(String(p.start)); q.end = dateStr(String(p.end)) }
  return pick(ALERTS, code, q)
}
