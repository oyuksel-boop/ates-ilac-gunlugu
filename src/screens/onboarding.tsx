import { useState, type ReactNode } from 'react'
import { save, setSettings, templateMeds } from '../db/repo'
import { missingRules } from '../domain/rules'
import type * as T from '../domain/types'
import { tx } from '../i18n'
import type { Data } from '../ui/ctx'
import { AppProvider } from '../ui/ctx'
import { Icon, Scene } from '../ui/icons'
import { AlertBox, Btn, Choice, Field, Input, LinkRow } from '../ui/kit'
import { ColorPick, MedForm } from './meds'
import { COUNTRIES, ChildFields, LANGS, Restore, ThresholdFields } from './settings'

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

const Share = () => <Icon name="share" className="inline text-primary" />
function Install({ onSkip }: { onSkip: () => void }) {
  const steps: ReactNode[] = [
    <>{tx('Alttaki', 'Tap the')} <Share /> <b>{tx('Paylaş', 'Share')}</b> {tx('düğmesine dokunun. Görünmüyorsa önce ••• düğmesine dokunun.', 'button at the bottom. If you cannot see it, tap ••• first.')}</>,
    <><b>{tx('Ana Ekrana Ekle', 'Add to Home Screen')}</b> {tx('seçin. “Web Uygulaması Olarak Aç” açık kalsın.', 'and keep “Open as Web App” on.')}</>,
    <>{tx('', 'Tap ')}<b>{tx('Ekle', 'Add')}</b>{tx('’ye dokunun ve uygulamayı ana ekrandaki ikondan açın.', ', then open the app from its Home Screen icon.')}</>,
  ]
  return <><Scene name="diary" /><h1 className="mt-3 text-center">{tx('Önce ana ekrana ekleyin', 'Add it to your Home Screen first')}</h1>
    <ol className="mt-5 space-y-3">{steps.map((x, i) => <li key={i} className="card flex items-start gap-3"><span className="num flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primarysoft text-primary">{i + 1}</span><span className="pt-1">{x}</span></li>)}</ol>
    <p className="mt-4 text-[0.9375rem] text-muted">{tx('Safari’de girilen bilgiler ana ekrandaki uygulamaya geçmez ve bir süre sonra silinebilir. Bu yüzden kurulumu ikondan açınca yapın.', 'Information entered in Safari does not carry over to the Home Screen app and may be deleted after a while. Do the setup after opening from the icon.')}</p>
    <button type="button" className="mt-3 min-h-11 w-full text-center text-[0.9375rem] underline" onClick={onSkip}>{tx('Yine de tarayıcıda devam et', 'Continue in the browser anyway')}</button></>
}

export function Onboarding({ s, d }: { s: T.Settings; d: Data }) {
  const [skip, setSkip] = useState(false)
  const [ok, setOk] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState('blue')
  const [med, setMed] = useState<T.Medication | 'new'>()
  const step = s.onboardingStep
  const go = (n: number) => setSettings({ onboardingStep: n })
  const child = d.children.find(c => !c.isDemo)
  const total = 8
  const head = (title: string, text?: string) => <><h1 className="pt-2">{title}</h1>{text && <p className="mt-2 text-muted">{text}</p>}</>
  const lang = <Choice label="Dil / Language" options={LANGS} value={s.language} onChange={v => setSettings({ language: v as 'tr' })} />
  if (med && child) {
    const close = () => setMed(undefined)
    return <AppProvider value={{ s, d, child, night: false, screen: 'meds', go: () => {}, back: close, open: close, toast: () => {} }}><MedForm edit={med === 'new' ? undefined : med} childId={child.id} onDone={close} /></AppProvider>
  }
  const pages: ReactNode[] = [
    <>{<Scene name="night" />}{head(tx('Ateş, ilaç ve beslenme günlüğü', 'Fever, medicine and feeding diary'))}{lang}<Btn className="mt-6" onClick={() => go(1)}>{tx('Devam', 'Continue')}</Btn></>,
    <>{head(tx('Hangi ülkedesiniz?', 'Which country are you in?'), tx('Acil durumda doğru arama düğmelerini göstermek için.', 'To show the right emergency call buttons.'))}<Choice label={tx('Ülke', 'Country')} options={COUNTRIES} value={s.country} onChange={v => setSettings({ country: v as 'GB' })} /><Btn className="mt-6" disabled={!s.country} onClick={() => go(2)}>{tx('Devam', 'Continue')}</Btn></>,
    <>{head(tx('Uygulamanın sınırları', 'What the app does not do'))}<ul className="card mt-4 space-y-3">{[
      tx('Tıbbi tavsiye vermez, teşhis koymaz, tedavi önermez.', 'It does not give medical advice, diagnose or recommend treatment.'),
      tx('Doz hesaplamaz ve önermez. Kuralları siz girersiniz.', 'It does not calculate or suggest doses. You enter the rules.'),
      tx('Uyarı çıkmaması, bir şeyin güvenli olduğu anlamına gelmez.', 'No alert does not mean that something is safe.'),
      tx('Uygulama kapalıyken sizi uyaramaz. Acil durumda acil servisi arayın.', 'It cannot alert you while it is closed. In an emergency, call the emergency services.'),
    ].map(x => <li key={x} className="flex gap-2"><Icon name="info" className="text-primary" /><span>{x}</span></li>)}</ul>
      <button type="button" role="checkbox" aria-checked={ok} className="chip mt-4 min-h-14 w-full" onClick={() => setOk(!ok)}><span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-field">{ok && <Icon name="check" size={20} />}</span>{tx('Okudum, anladım', 'I have read and understood this')}</button>
      <Btn className="mt-4" disabled={!ok} onClick={() => setSettings({ disclaimerAcceptedAt: Date.now(), onboardingStep: 3 })}>{tx('Devam', 'Continue')}</Btn></>,
    <>{head(tx('Nasıl başlayalım?', 'How would you like to start?'))}<div className="mt-5 space-y-3"><Btn onClick={() => go(4)}>{tx('Yeni günlük başlat', 'Start a new diary')}</Btn><Btn kind="outline" onClick={() => setRestoring(!restoring)}>{tx('Yedek dosyasından başla', 'Start from a backup file')}</Btn></div>
      {restoring && <div className="card mt-4"><Restore fresh onDone={() => setSettings({ onboarded: true, onboardingStep: 8 })} /></div>}</>,
    <>{head(tx('Çocuğunuz', 'Your child'))}<ChildFields edit={child} label={tx('Devam', 'Continue')} onSaved={async c => { if (!d.meds.length) for (const m of templateMeds(c.id, s.language)) await save('medications', m); await setSettings({ activeChildId: c.id, onboardingStep: 5 }) }} /></>,
    <>{head(tx('Kimler kayıt tutacak?', 'Who will keep records?'), tx('Her kayıtta kimin girdiği görünür.', 'Every record shows who entered it.'))}
      {d.caregivers.length > 0 && <div className="card divide mt-3 py-1">{d.caregivers.map(c => <div key={c.id} className="row"><span aria-hidden className="h-4 w-4 rounded-full" style={{ background: `var(--c-${c.color})` }} /><span className="flex-1">{c.name}</span>{c.id === s.activeCaregiverId ? <span className="text-sm text-muted">{tx('Şu an kullanan', 'Using now')}</span> : <Btn small kind="plain" onClick={() => setSettings({ activeCaregiverId: c.id })}>{tx('Bu benim', 'This is me')}</Btn>}</div>)}</div>}
      <Input label={tx('Ad', 'Name')} value={name} onChange={setName} maxLength={30} placeholder={tx('Örneğin: Anne', 'For example: Mum')} /><Field label={tx('Renk', 'Colour')}><ColorPick value={color} onChange={setColor} icon="user" /></Field>
      <Btn kind={d.caregivers.length ? 'plain' : 'primary'} className="mt-4" disabled={!name.trim()} onClick={async () => { const c = await save<T.Caregiver>('caregivers', { name: name.trim(), color }); if (!d.caregivers.length) await setSettings({ activeCaregiverId: c.id }); setName('') }}>{tx('Kişi ekle', 'Add person')}</Btn>
      {d.caregivers.length > 0 && <Btn className="mt-3" onClick={() => go(6)}>{tx('Devam', 'Continue')}</Btn>}</>,
    <>{head(tx('İlaçlar', 'Medicines'), tx('Kuralları doktor veya eczacı talimatından ya da ilaç kutusundan girin. İstemediğinizi açıp “Kullanımda” seçeneğini kapatabilirsiniz.', 'Enter the rules from your doctor’s or pharmacist’s instructions, or the box. Open one you do not need to turn off “In use”.'))}
      <div className="card divide mt-4 py-1">{d.meds.map(m => <LinkRow key={m.id} icon={m.form} color={m.color} label={m.name} sub={!m.active ? tx('Kullanımda değil', 'Not in use') : missingRules(m).length ? tx('Kural eksik', 'Rules missing') : tx('Kurallar girildi', 'Rules entered')} onClick={() => setMed(m)} />)}</div>
      <Btn kind="plain" className="mt-3" icon="plus" onClick={() => setMed('new')}>{tx('Başka ilaç ekle', 'Add another medicine')}</Btn>
      <div className="mt-3"><AlertBox level="info" text={tx('Kuralı eksik ilaca doz kaydedilemez. Bunu sonra da tamamlayabilirsiniz.', 'You cannot record a dose until the rules are entered. You can also do this later.')} /></div><Btn className="mt-4" onClick={() => go(7)}>{tx('Devam', 'Continue')}</Btn></>,
    <>{head(tx('Uyarı eşikleri', 'Alert settings'))}<div className="mt-3"><ThresholdFields s={s} label={tx('Devam', 'Continue')} onSaved={() => go(8)} /></div></>,
    <><Scene name="night" />{head(tx('Hazır', 'Ready'))}<ul className="card mt-4 space-y-3">{[
      ['calendar', tx('Her dozdan sonra “Takvime hatırlatıcı ekle”ye dokunun. Uygulama kapalıyken uyarıyı iPhone Takvimi verir.', 'After each dose tap “Add a calendar reminder”. The iPhone Calendar alerts you when the app is closed.')],
      ['share', tx('Haftada bir yedek alın ve telefon dışında saklayın.', 'Back up once a week and keep the file outside the phone.')],
      ['home', tx('Ana ekrandaki ikonu silmek bütün kayıtları siler.', 'Deleting the Home Screen icon deletes all records.')],
    ].map(([i, x]) => <li key={i} className="flex gap-3"><Icon name={i} className="text-primary" /><span>{x}</span></li>)}</ul><Btn className="mt-6" onClick={() => setSettings({ onboarded: true })}>{tx('Günlüğü aç', 'Open the diary')}</Btn></>,
  ]
  const install = !isStandalone() && isIos() && !skip && step < 4
  return <div className="shell" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
    <header className="flex h-12 items-center gap-2 px-2">{step > 0 && !install ? <button type="button" aria-label={tx('Geri', 'Back')} className="flex h-11 w-11 items-center justify-center" onClick={() => go(step - 1)}><Icon name="back" /></button> : <span className="w-11" />}
      <div role="progressbar" aria-label={tx('Kurulum adımı', 'Setup step')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={step} className="h-2 flex-1 rounded-full bg-soft"><div className="h-2 rounded-full bg-primary" style={{ width: `${((step + 1) / (total + 1)) * 100}%` }} /></div><span className="w-11" /></header>
    <div className="scroll" key={step}><div className="fade">{install ? <><div className="mb-3">{lang}</div><Install onSkip={() => setSkip(true)} /></> : pages[step]}</div></div>
    <Foot />
  </div>
}
import { Disclaimer } from '../ui/kit'
const Foot = () => <div style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}><Disclaimer /></div>
