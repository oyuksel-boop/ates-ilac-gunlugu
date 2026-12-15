import { useState, type ReactNode } from 'react'
import { setSettings } from '../db/repo'
import { activeAlerts, isBanner, type Alert } from '../domain/alerts'
import { feverInfo, isFever } from '../domain/fever'
import { between, fluidTotal, fluidTrend, isUrine, mealSummary } from '../domain/intake'
import { nextScheduled } from '../domain/ics'
import { medStatus, missingRules } from '../domain/rules'
import { DAY, HOUR, MIN, dayStart, deviceTz, inRange, formatHm } from '../domain/time'
import type * as T from '../domain/types'
import { FLUIDS, DIAPERS, METHODS, RED_FLAGS, ago, alertText, countdown, deg, dur, num, pick, stampDate, symptomName, tx, when } from '../i18n'
import { useApp, useNow, type Data } from '../ui/ctx'
import { Icon } from '../ui/icons'
import { AlertBox, Btn, Card, Empty } from '../ui/kit'

export const alertsFor = (d: Data, s: T.Settings, child: T.Child, now: number) =>
  activeAlerts({ child, ...d, medications: d.meds, settings: s, redFlags: Object.keys(RED_FLAGS), now, tz: deviceTz() })
export function alertBody(a: Alert, unit: 'C' | 'F') {
  const p = { ...a.params }
  if (p.celsius !== undefined) { p.temp = deg(Number(p.celsius), unit); p.method = pick(METHODS, String(p.method)); p.date = stampDate(Number(p.firstAt)) }
  if (p.symptom) p.symptom = symptomName(String(p.symptom))
  return alertText(a.code, p)
}
export const isQuiet = (s: T.Settings, now: number) => s.quietEnabled && inRange(formatHm(now, deviceTz()), s.quietStart, s.quietEnd)

function Banners({ now }: { now: number }) {
  const { d, s, child, go } = useApp()
  const [all, setAll] = useState(false)
  const quiet = isQuiet(s, now)
  const list: { key: string; level: string; text: ReactNode; action?: ReactNode }[] = alertsFor(d, s, child, now)
    .filter(a => isBanner(a, d.symptoms, d.acked) && !(quiet && a.level !== 'emergency') && !(a.level === 'caution' && d.acked.has(a.key)))
    .map(a => ({ key: a.key, level: a.level, text: a.level === 'emergency' ? <>{alertBody(a, s.tempUnit)} <b>{alertText('EMERGENCY_TITLE')}.</b></> : alertBody(a, s.tempUnit) }))
  const since = now - (s.lastBackupAt ?? s.installedAt)
  if (!quiet && !child.isDemo && since > 7 * DAY && (s.backupSnoozedUntil ?? 0) < now) list.push({
    key: 'backup', level: 'info', text: s.lastBackupAt ? alertText('BACKUP_DUE', { d: Math.floor(since / DAY) }) : alertText('BACKUP_NEVER'),
    action: <div className="mt-2 flex gap-2"><Btn small kind="outline" onClick={() => go('backup')}>{tx('Yedek al', 'Back up')}</Btn><Btn small kind="plain" onClick={() => setSettings({ backupSnoozedUntil: now + DAY })}>{tx('Yarın hatırlat', 'Tomorrow')}</Btn></div>,
  })
  if (!quiet && s.lastTz && s.lastTz !== deviceTz()) list.push({ key: 'tz', level: 'info', text: alertText('TZ_CHANGED'), action: <Btn small kind="outline" className="mt-2" onClick={() => setSettings({ lastTz: deviceTz() })}>{tx('Tamam', 'OK')}</Btn> })
  const shown = all ? list : list.slice(0, 2)
  return <>{shown.map(x => <AlertBox key={x.key} level={x.level} text={x.text} action={x.action} />)}
    {list.length > shown.length && <Btn kind="plain" small onClick={() => setAll(true)}>+{list.length - shown.length} {tx('uyarı daha', 'more alerts')}</Btn>}</>
}

/** The ring shows how much of the caregiver-defined interval has passed. Full never means "give". */
function Ring({ part, children, color }: { part: number; children: ReactNode; color: string }) {
  const r = 78
  const c = 2 * Math.PI * r
  return <div className="relative mx-auto h-48 w-48"><svg viewBox="0 0 180 180" aria-hidden="true" className="h-full w-full -rotate-90"><circle cx="90" cy="90" r={r} fill="none" stroke="var(--soft)" strokeWidth="13" /><circle cx="90" cy="90" r={r} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, part)))} style={{ transition: 'stroke-dashoffset 1s linear' }} /></svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div></div>
}
function NextDose() {
  const { d, open, go } = useApp()
  const now = useNow(1000)
  const meds = d.meds.filter(m => m.active && !missingRules(m).length)
  const items = meds.map(m => ({ m, st: medStatus(m, d.doses, now) })).filter(x => x.st.nextAt && now - x.st.last!.at < 3 * DAY).sort((a, b) => a.st.nextAt! - b.st.nextAt!)
  const order = [...items.filter(x => x.st.nextAt! > now), ...items.filter(x => x.st.nextAt! <= now).reverse()]
  const [pickId, setPick] = useState<string>()
  if (!order.length) return <Card title={tx('Sıradaki doz', 'Next dose')} icon="clock">{meds.length
    ? <p className="text-muted">{tx('İlk doz kaydından sonra geri sayım burada görünür.', 'The countdown appears here after the first dose record.')}</p>
    : <><p className="mb-3 text-muted">{tx('Geri sayım için önce ilacın kurallarını girin.', 'Enter the medicine rules first to see a countdown.')}</p><Btn kind="plain" onClick={() => go('meds')}>{tx('İlaçlara git', 'Go to medicines')}</Btn></>}</Card>
  const { m, st } = order.find(x => x.m.id === pickId) ?? order[0]
  const left = st.nextAt! - now
  const total = st.nextAt! - st.last!.at
  const sched = m.scheduleTimes?.length ? nextScheduled(m.scheduleTimes, now, deviceTz(), m.startDate, m.endDate) : undefined
  const color = `var(--c-${m.color})`
  return <section className="card" aria-label={tx('Sıradaki doz', 'Next dose')}>
    <div className="flex items-center gap-2"><Icon name={m.form} color={color} /><h2 className="min-w-0 flex-1 break-words">{tx('Sıradaki doz', 'Next dose')}: {m.name}</h2></div>
    <div className="mt-2"><Ring part={1 - left / total} color={color}>{left > 0
      ? <><span className="text-sm text-muted">{left >= HOUR ? tx('kalan (sa:dk)', 'left (h:min)') : tx('kalan (dk:sn)', 'left (min:s)')}</span><span role="timer" aria-live="off" aria-label={dur(left)} className="num text-[2.75rem] leading-tight">{countdown(left)}</span></>
      : <><Icon name="clock" size={30} /><span className="px-6 font-semibold leading-tight">{tx('Tanımlı aralık doldu', 'The interval you set has passed')}</span></>}</Ring></div>
    <p className="mt-2 text-center">{tx('Tanımlı aralığa göre en erken', 'Earliest by the interval you set')} <b className="num">{when(st.nextAt!)}</b></p>
    {st.reached && <div className="mt-2"><AlertBox level="caution" text={`${tx('24 saat için tanımlı maksimuma ulaşıldı.', 'The 24-hour maximum you set has been reached.')} ${st.freesAt ? tx(`Penceredeki ilk doz ${when(st.freesAt)} saatinde 24 saati dolduruyor.`, `The first dose in the window is 24 hours old at ${when(st.freesAt)}.`) : ''}`} /></div>}
    {sched && <p className="mt-1 text-center text-sm text-muted">{tx('Girdiğiniz programdaki sonraki saat', 'Next time in your schedule')}: {when(sched)}</p>}
    {order.length > 1 && <div className="mt-3 flex flex-wrap justify-center gap-2">{[...order].sort((a, b) => a.m.createdAt - b.m.createdAt).map(x => <button type="button" key={x.m.id} className="chip" aria-pressed={x.m.id === m.id} onClick={() => setPick(x.m.id)}><Icon name={x.m.form} size={20} color={`var(--c-${x.m.color})`} />{x.m.name}</button>)}</div>}
    <Btn kind="plain" className="mt-3" onClick={() => open({ kind: 'doses', medId: m.id })}>{tx('Doz kaydet', 'Record a dose')}</Btn>
  </section>
}
const Stat = ({ label, value, sub, onClick, icon, color }: { label: string; value: ReactNode; sub?: ReactNode; onClick: () => void; icon: string; color?: string }) =>
  <button type="button" onClick={onClick} className="card flex min-h-28 flex-col p-3.5 text-left"><span className="flex items-start gap-1.5 text-[0.9375rem] leading-tight text-muted"><Icon name={icon} size={20} color={color ? `var(--c-${color})` : undefined} /><span className="min-w-0 break-words">{label}</span></span><span className="num mt-1 break-words text-[1.5rem] leading-tight">{value}</span>{sub && <span className="mt-0.5 text-sm text-muted">{sub}</span>}</button>

export function Home() {
  const { d, s, child, go, open } = useApp()
  const now = useNow(15_000)
  const tz = deviceTz()
  const today = dayStart(now, tz)
  const t = d.temperatures[0]
  const illness = d.illnesses.find(i => i.endAt === undefined)
  const fever = feverInfo(d.temperatures, illness, s.feverThresholdC, child.birthDate)
  const todayF = fluidTotal(d.fluids.filter(f => f.at >= today))
  const last24 = { f: fluidTotal(between(d.fluids, now - DAY, now + MIN)), u: between(d.diapers, now - DAY, now + MIN).filter(isUrine).length, n: between(d.diapers, now - DAY, now + MIN).length, v: between(d.symptoms, now - DAY, now + MIN).filter(x => x.type === 'vomiting').length }
  const todayMeals = mealSummary(d.meals.filter(m => m.at >= today))
  const trend = fluidTrend(d.fluids, now)
  const none = tx('Kayıt yok', 'No record')
  const ml = (x: ReturnType<typeof fluidTotal>) => `${num(x.ml)} ml`
  const un = (x: ReturnType<typeof fluidTotal>) => (x.unconverted.length ? tx(`ve ml'ye çevrilemeyen ${x.unconverted.length} kayıt`, `and ${x.unconverted.length} not convertible to ml`) : undefined)
  const trendText = trend.kind === 'insufficient' ? undefined : {
    less: tx('Son 24 saatte kaydedilen sıvı önceki günlere göre daha az.', 'Fluids recorded in the last 24 hours are lower than in the previous days.'),
    more: tx('Son 24 saatte kaydedilen sıvı önceki günlere göre daha çok.', 'Fluids recorded in the last 24 hours are higher than in the previous days.'),
    same: tx('Son 24 saatte kaydedilen sıvı önceki günlerle aynı.', 'Fluids recorded in the last 24 hours are the same as in the previous days.'),
    numbers: tx("Ml'ye çevrilemeyen kayıtlar karşılaştırmaya dahil değil.", 'Records that cannot be converted to ml are not included.'),
  }[trend.kind]
  return <div className="space-y-3 pt-1">
    <Banners now={now} />
    <NextDose />
    <div className="grid grid-cols-2 gap-3">
      <Stat icon="thermo" color="orange" label={tx('Son ateş', 'Last temperature')} value={t ? deg(t.celsius, s.tempUnit) : none} sub={t && <>{pick(METHODS, t.method)} · {ago(now - t.at)}{fever && isFever(t, s.feverThresholdC, child.birthDate) && <><br />{tx(`Ateşin ${fever.day}. günü`, `Day ${fever.day} of fever`)}</>}</>} onClick={() => go('fever')} />
      {d.meds.filter(m => m.active).map(m => {
        const st = medStatus(m, d.doses, now)
        const miss = missingRules(m).length > 0
        return <Stat key={m.id} icon={m.form} color={m.color} label={tx(`Son ${m.name}`, `Last ${m.name}`)} value={miss ? tx('Kural eksik', 'Rules missing') : st.last ? ago(now - st.last.at) : none}
          sub={miss ? tx('Kuralları girin', 'Enter the rules') : st.last ? <>{when(st.last.at, st.last.tz)} · {tx('24 saatte', '24 h:')} {st.n}{m.maxDoses24h ? `/${m.maxDoses24h}` : ''}</> : undefined} onClick={() => (miss ? open({ kind: 'med', edit: m }) : go('meds'))} />
      })}
    </div>
    <h2 className="pt-2">{tx('Bugün', 'Today')}</h2>
    <div className="grid grid-cols-2 gap-3">
      <Stat icon="cup" color="blue" label={tx('Bugünkü toplam sıvı', 'Total fluids today')} value={ml(todayF)} sub={un(todayF)} onClick={() => go('feeding')} />
      <Stat icon="bowl" color="green" label={tx('Bugünkü öğün sayısı', 'Meals today')} value={todayMeals.meals} sub={[todayMeals.snacks && `${todayMeals.snacks} ${tx('atıştırmalık', 'snacks')}`, todayMeals.notEaten && `${todayMeals.notEaten} ${tx('yenmedi', 'not eaten')}`].filter(Boolean).join(' · ') || undefined} onClick={() => go('feeding')} />
      <Stat icon="cup" color="blue" label={tx('Son sıvı', 'Last fluids')} value={d.fluids[0] ? ago(now - d.fluids[0].at) : none} sub={d.fluids[0] && (d.fluids[0].customName ?? pick(FLUIDS, d.fluids[0].type))} onClick={() => go('feeding')} />
      <Stat icon="bowl" color="green" label={tx('Son öğün', 'Last meal')} value={d.meals[0] ? ago(now - d.meals[0].at) : none} sub={d.meals[0]?.foods} onClick={() => go('feeding')} />
    </div>
    <Card title={tx('Son 24 saat', 'Last 24 hours')} icon="clock">
      <div className="grid grid-cols-3 gap-2 text-center">{[[`${num(last24.f.ml)} ml`, tx('sıvı', 'fluids')], [last24.u, tx('idrar', 'urine')], [last24.v, tx('kusma', 'vomiting')]].map(([v, l]) => <div key={String(l)}><div className="num text-[1.5rem]">{v}</div><div className="text-sm text-muted">{l}</div></div>)}</div>
      {un(last24.f) && <p className="mt-2 text-sm text-muted">{un(last24.f)}</p>}
      <button type="button" className="row mt-2 border-t border-line pt-2" onClick={() => go('diapers')}><Icon name="diaper" color="var(--c-teal)" /><span className="flex-1">{tx('Son bez', 'Last nappy')}: {d.diapers[0] ? `${pick(DIAPERS, d.diapers[0].kind)}, ${ago(now - d.diapers[0].at)}` : none}<span className="block text-sm text-muted">{last24.n} {tx('bez kaydı', 'nappy records')}</span></span><Icon name="next" size={20} /></button>
      <button type="button" className="row border-t border-line" onClick={() => go('symptoms')}><Icon name="symptom" color="var(--c-purple)" /><span className="min-w-0 flex-1">{tx('Süren semptomlar', 'Ongoing symptoms')}: {[...new Set(d.symptoms.filter(x => x.endAt === undefined).map(x => symptomName(x.type)))].join(', ') || tx('yok', 'none')}</span><Icon name="next" size={20} /></button>
    </Card>
    {trendText && trend.kind !== 'insufficient' && <AlertBox level="info" text={<>{trendText}<br />{tx(`Son 24 saat ${num(trend.last)} ml, önceki 3 günün ortalaması ${num(trend.avg)} ml.`, `Last 24 hours ${trend.last} ml, average of the 3 days before ${trend.avg} ml.`)}</>} />}
    {!d.temperatures.length && !d.doses.length && !d.fluids.length && <Empty scene="night" text={tx('Henüz kayıt yok. Aşağıdaki + ile ilk kaydı ekleyin.', 'No records yet. Add the first one with + below.')} />}
  </div>
}
