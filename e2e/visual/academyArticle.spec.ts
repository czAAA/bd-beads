import { expect, test } from '@playwright/test'

// An Academy article (ticket 1396; Academy card, An article): the Academy pill, On this page, the head, a hand-drawn
// drawing, demos, and Try it in the editor, at iPad landscape and desktop, dark and light.
const SIZES = [
  { name: 'ipad-landscape', width: 1366, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const

for (const size of SIZES) {
  for (const scheme of ['dark', 'light'] as const) {
    test(`an Academy article at ${size.name} in ${scheme} (ticket 1396)`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./academy/draw-a-peyote-bracelet/?stage=weave')
      await expect(page.getByTestId('academy-article')).toBeVisible()
      // The bracelet demo (ticket 1397) shows its end under reduced motion, once its Project file is read. The run
      // of the editor below plays only on screen, so off screen it stands empty here, once its editor has loaded.
      await expect(page.getByTestId('academy-demo-open')).toHaveCount(2)
      for (const open of await page.getByTestId('academy-demo-open').all()) await expect(open).not.toHaveAttribute('aria-disabled', 'true')
      await page.evaluate(() => document.fonts.ready)
      await expect(page).toHaveScreenshot(`academy-article-${size.name}-${scheme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 })
    })
  }
}
