import { expect, type Page } from '@playwright/test'

/** First-time setup with invented names. */
export async function setup(page: Page, o: { birth?: string; child?: string } = {}) {
  await page.goto('./')
  const next = () => page.getByRole('button', { name: 'Devam', exact: true }).click()
  await next()
  await page.getByRole('button', { name: /Birleşik Krallık/ }).click()
  await next()
  await page.getByRole('checkbox', { name: 'Okudum, anladım' }).click()
  await next()
  await page.getByRole('button', { name: 'Yeni günlük başlat' }).click()
  await page.getByLabel('Ad', { exact: true }).fill(o.child ?? 'Test Çocuk')
  await page.getByLabel('Doğum tarihi').fill(o.birth ?? '2025-01-15')
  await next()
  await expect(page.getByRole('heading', { name: 'Kimler kayıt tutacak?' })).toBeVisible()
  await page.getByLabel('Ad', { exact: true }).fill('Bakıcı Bir')
  await page.getByRole('button', { name: 'Kişi ekle' }).click()
  await next()
  await expect(page.getByRole('heading', { name: 'İlaçlar' })).toBeVisible()
  await next()
  await expect(page.getByRole('heading', { name: 'Uyarı eşikleri' })).toBeVisible()
  await next()
  await page.getByRole('button', { name: 'Günlüğü aç' }).click()
  await expect(page.getByRole('button', { name: 'Kayıt ekle' })).toBeVisible()
}
export const quick = async (page: Page, name: string | RegExp) => {
  await page.getByRole('button', { name: 'Kayıt ekle' }).click()
  await page.getByRole('dialog').getByRole('button', { name }).first().click()
}
/** Deliberately unrealistic limits. They are test values, not usage information. */
export async function fillRules(page: Page, o: { amount?: string; hours?: string; max?: string; total?: string } = {}) {
  await page.getByLabel('Tek doz miktarı').fill(o.amount ?? '3,3')
  await page.getByLabel('Dozlar arası en az süre').fill(o.hours ?? '5')
  await page.getByLabel('24 saatte en fazla doz sayısı').fill(o.max ?? '9')
  await page.getByLabel('24 saatte en fazla toplam miktar').fill(o.total ?? '99')
  await page.getByRole('button', { name: 'Kontrol et' }).click()
}
export async function addMed(page: Page, name: string, ingredient: string, rules = {}) {
  await page.goto('./#/meds')
  await page.reload()
  await page.getByRole('button', { name: 'İlaç ekle' }).click()
  await page.getByLabel('İlaç adı').fill(name)
  await page.getByRole('button', { name: 'Şurup', exact: true }).click()
  await page.getByLabel('Etken madde').fill(ingredient)
  await fillRules(page, rules)
  await page.getByRole('button', { name: /Talimatla aynı/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
export async function dose(page: Page, med: string, amount = '3,3', ago?: string) {
  await quick(page, new RegExp(med))
  await page.getByLabel('Miktar (ml)').fill(amount)
  if (ago) await page.getByRole('button', { name: ago }).click()
  await page.getByRole('button', { name: 'Kontrol et' }).click()
}
