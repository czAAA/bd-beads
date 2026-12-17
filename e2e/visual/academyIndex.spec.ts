import { expect, test } from '@playwright/test'

// The Academy's index (ticket 1394; Academy card, The index): the hero, the stage path's hand-drawn Delicas on their
// thread with Weave chosen from the address, and The app's cards, at iPad landscape and desktop, dark and light.
const SIZES = [
  { name: 'ipad-landscape', width: 1366, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const

for (const size of SIZES) {
  for (const scheme of ['dark', 'light'] as const) {
    test(`the Academy's index at ${size.name} in ${scheme} (ticket 1394)`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./academy/?stage=weave')
      await expect(page.getByTestId('academy-stage-3')).toHaveAttribute('aria-pressed', 'true')
      await page.evaluate(() => document.fonts.ready)
      await expect(page).toHaveScreenshot(`academy-index-${size.name}-${scheme}.png`, { maxDiffPixelRatio: 0.01 })
    })
  }
}
