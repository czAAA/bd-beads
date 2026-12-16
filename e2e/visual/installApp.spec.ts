import { expect, test } from '@playwright/test'
import { openApp, openStripPanel, settle } from '../support/app'
import { fixtureProject } from '../support/projects'

/** Install app's Subpanel (ticket 1385; MenuPanel card): an iPad's two steps, the note and Export library. The browser
 * calls itself an iPad, as the row is there only where the app can be installed. */
test('the Install app Subpanel shows an iPad its two steps', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1180, height: 900 },
    hasTouch: true,
    reducedMotion: 'reduce',
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })
  const page = await context.newPage()
  await openApp(page, [fixtureProject({ technique: 'loom' })])
  await openStripPanel(page, 'strip-menu')
  await page.getByTestId('menu-item-install').click()
  const steps = page.getByTestId('install-steps')
  await expect(steps).toBeVisible()
  await page.mouse.move(5, 5)
  await settle(page)
  await expect(steps).toHaveScreenshot('install-steps-ios.png', { maxDiffPixelRatio: 0.01 })
  await context.close()
})
