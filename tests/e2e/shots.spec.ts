import { expect, test } from '@playwright/test'
import { setup } from './helpers'

// Screenshots use only the fictional demo data. Run: npm run e2e -- shots
const SCREENS = ['home', 'timeline', 'reports', 'settings', 'fever', 'symptoms', 'feeding', 'diapers', 'meds', 'children', 'thresholds', 'reminders', 'units', 'pin', 'backup', 'data', 'about']
for (const lang of ['tr', 'en'] as const) for (const night of [false, true]) test(`${lang} ${night ? 'night' : 'day'}`, async ({ page }) => {
  test.setTimeout(300_000)
  const t = (a: string, b: string) => (lang === 'tr' ? a : b)
  const shot = (n: string) => page.screenshot({ path: `docs/screenshots/${lang}-${night ? 'night' : 'day'}/${n}.png`, scale: 'css' })
  const at = async (s: string) => { await page.goto('./#/' + s); await page.reload(); await expect(page.getByRole('navigation')).toBeVisible(); await page.waitForTimeout(350) }
  await setup(page)
  await at('data')
  await page.getByRole('button', { name: 'Demo verisi yükle' }).click()
  await expect(page.getByRole('button', { name: /Çocuk: Örnek Bebek/ })).toBeVisible()
  await at('display')
  await page.getByRole('button', { name: night ? 'Açık' : 'Kapalı', exact: true }).click()
  await expect(page.locator(`html[data-theme=${night ? 'night' : 'day'}]`)).toBeAttached()
  await at('units')
  await page.getByRole('button', { name: t('Türkçe', 'English') }).click()
  await expect(page.locator(`html[lang=${lang}]`)).toBeAttached()
  for (const s of SCREENS) {
    await at(s)
    await shot(s)
    const more = await page.locator('main').evaluate(m => { const y = m.scrollHeight - m.clientHeight; m.scrollTo(0, Math.min(y, m.clientHeight - 60)); return y > 60 })
    if (more) await shot(s + '-2')
  }
  await at('home')
  const add = () => page.getByRole('button', { name: t('Kayıt ekle', 'Add a record') }).click()
  const dlg = page.getByRole('dialog')
  const close = () => dlg.getByRole('button', { name: t('Kapat', 'Close') }).first().click()
  await add(); await page.waitForTimeout(300); await shot('form-quick'); await close()
  for (const [file, name] of [['temperature', t('Ateş', 'Temperature')], ['symptom', t('Semptom', 'Symptom')], ['meal', t('Öğün', 'Meal')], ['fluid', t('Sıvı', 'Fluid')], ['diaper', t('Bez', 'Nappy')], ['note', t('Not', 'Note')], ['dose', /Şurup A|Syrup A/]] as const) {
    await add()
    await dlg.getByRole('button', { name }).first().click()
    await page.waitForTimeout(300)
    await shot('form-' + file)
    if (file === 'dose') {
      await page.getByLabel(t('Miktar (ml)', 'Amount (ml)')).fill('3.3')
      await dlg.getByRole('button', { name: t('Kontrol et', 'Review') }).click()
      await page.waitForTimeout(300)
      await shot('form-dose-confirm')
      await page.goto('./#/home'); await page.reload()
    } else if (file === 'symptom') {
      await shot('form-symptom')
      await page.getByRole('button', { name: t('Morarma', 'blue') }).first().click()
      await expect(page.getByRole('alertdialog')).toBeVisible(); await page.waitForTimeout(300)
      await shot('emergency')
      await page.getByRole('button', { name: t('Gördüm', 'I have seen this') }).click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await page.goto('./#/home'); await page.reload()
    } else await close()
  }
})
