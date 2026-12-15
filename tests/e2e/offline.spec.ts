import { expect, test } from '@playwright/test'
import { setup } from './helpers'

test('works offline after the first visit', async ({ page, context }) => {
  await setup(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Kayıt ekle' })).toBeVisible()
  // The PDF module must be cached too.
  await page.getByRole('button', { name: 'Raporlar' }).click()
  await page.getByRole('button', { name: 'Raporu hazırla' }).click()
  await expect(page.getByTestId('preview')).toBeVisible({ timeout: 30_000 })
})
