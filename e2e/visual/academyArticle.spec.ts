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
      // Each demo (tickets 1397, 1417) shows its end under reduced motion, once it is on screen and its Project file or
      // editor is ready: scrolled to one by one.
      const demos = page.getByTestId('academy-demo')
      for (let at = 0; at < (await demos.count()); at++) {
        await demos.nth(at).scrollIntoViewIfNeeded()
        await expect(demos.nth(at).getByTestId('academy-demo-open')).not.toHaveAttribute('aria-disabled', 'true', { timeout: 30000 })
        // A run of the editor draws its end a moment after the editor is there.
        await page.waitForTimeout(2500)
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.evaluate(() => document.fonts.ready)
      await expect(page).toHaveScreenshot(`academy-article-${size.name}-${scheme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 })
    })
  }
}
