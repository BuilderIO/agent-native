import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'

test('Halo Lamp shows Buy now', async ({ page }) => {
  await page.goto(pathToFileURL('shop.html').href)
  await expect(page).toHaveScreenshot('halo.png')
})
