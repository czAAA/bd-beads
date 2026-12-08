import { expect, test } from '@playwright/test'

// On a large screen the Homepage's box and its sections grow by a third (ticket 1059), the strip and the section bar
// at the editor's size, the two marks by the box's edge: Welcome at 2560 × 1440 in light, dark and high contrast.
for (const scheme of ['light', 'dark', 'contrast'] as const) {
  test(`Welcome at 2560 × 1440 in ${scheme} (ticket 1059)`, async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 })
    // Reduced motion holds the Welcome cuff still on its sixth pass done (ticket 1157), so the picture is the same each run.
    await page.emulateMedia({ ...(scheme === 'contrast' ? { colorScheme: 'light', contrast: 'more' } : { colorScheme: scheme }), reducedMotion: 'reduce' })
    // Out of the Winter charms' season (ticket 1102), which has a look of its own.
    await page.clock.setFixedTime(new Date('2026-11-18T12:00:00'))
    await page.goto('./')
    await expect(page.getByTestId('homepage-welcome')).toBeVisible()
    await expect(page.getByTestId('welcome-cuff')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot(`homepage-large-${scheme}.png`, { maxDiffPixelRatio: 0.01 })
  })
}

// On a big screen (ticket 1329) the coffee screen is a story page beside the grouped list of its promises.
test('The coffee screen at 2560 × 1440 (ticket 1329)', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1440 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2026-11-18T12:00:00'))
  await page.goto('./')
  await expect(page.getByTestId('homepage-welcome')).toBeVisible()
  await page.locator('[data-testid="section-step"][data-step="coffee"]').click()
  await expect(page.getByTestId('homepage-coffee')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page).toHaveScreenshot('homepage-large-coffee.png', { maxDiffPixelRatio: 0.01 })
})
