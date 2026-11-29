import { expect, test, type Page } from '@playwright/test'
import { openApp, openStripPanel, settle } from '../support/app'
import { fixtureProject } from '../support/projects'

/** The busy look of signing in (ticket 1230, Loading card): the Menu's Sign in row while the backend is asked, and the
 * Google button between the press and the page leaving. Cloudflare's script is a stand-in whose check never gives a
 * token, so the press stays busy; reduced motion keeps the beads still. */
const NEVER_ANSWERS = 'window.turnstile = { render: () => "widget", reset() {}, remove() {} }'

async function openMenu(page: Page, status: 'yes' | 'never') {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: NEVER_ANSWERS }))
  if (status === 'yes') await page.route('**/api/auth/status', (route) => route.fulfill({ contentType: 'application/json', body: '{"signIn":true}' }))
  else await page.route('**/api/auth/status', () => undefined)
  await openApp(page, [fixtureProject({ technique: 'loom' })])
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important }' })
  await openStripPanel(page, 'strip-menu')
}

test('the Menu’s Sign in row shows the loading beads while the backend is asked', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1400, height: 1300 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await openMenu(page, 'never')
  const row = page.getByTestId('menu-sign-in')
  await row.click()
  await expect(row.getByTestId('loading-beads')).toBeVisible()
  await page.mouse.move(5, 5)
  await settle(page)
  await expect(row).toHaveScreenshot('sign-in-row-busy.png', { maxDiffPixelRatio: 0.01 })
  await context.close()
})

test('the Google button shows the loading beads beside "Opening Google…" while it works', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1400, height: 1300 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await openMenu(page, 'yes')
  await page.getByTestId('menu-sign-in').click()
  const button = page.getByTestId('sign-in-google')
  await button.click()
  await expect(button.getByTestId('loading-beads')).toBeVisible()
  await page.mouse.move(5, 5)
  await settle(page)
  await expect(button).toHaveScreenshot('sign-in-google-busy.png', { maxDiffPixelRatio: 0.01 })
  await context.close()
})
