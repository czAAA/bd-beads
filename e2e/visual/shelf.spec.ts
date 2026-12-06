import { expect, test } from '@playwright/test'
import { openApp, settle } from '../support/app'
import { fixtureProject } from '../support/projects'

/** The Projects library page with a Shelf, in dark on an iPad in landscape (spec 1284, ticket 1314; Shelf and ProjectsLibrary
 * cards): a Project tag, and a Motif tag added from Select all with Shift+A. */
test('the Projects library with a Shelf, dark', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, reducedMotion: 'reduce', colorScheme: 'dark' })
  const page = await context.newPage()
  await page.clock.install({ time: new Date('2026-11-12T12:00:00Z') })
  await openApp(page, [fixtureProject({ technique: 'loom', columns: 24, rows: 14 })])
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Shift+A')
  await expect(page.getByText('Motif 1 is on the Shelf.')).toBeVisible()
  await page.getByTestId('strip-menu').click()
  await page.getByTestId('menu-saved-projects').click()
  await expect(page.getByTestId('project-item')).toHaveCount(1)
  await page.mouse.move(5, 5)
  await settle(page)
  await expect(page.getByTestId('library-page')).toHaveScreenshot('library-page-projects-dark.png', { maxDiffPixelRatio: 0.002 })
  await page.getByTestId('library-list-shelf').click()
  await expect(page.getByTestId('motif-item')).toHaveCount(1)
  await page.mouse.move(5, 5)
  await settle(page)
  await expect(page.getByTestId('library-page')).toHaveScreenshot('library-page-shelf-dark.png', { maxDiffPixelRatio: 0.002 })
  await context.close()
})
