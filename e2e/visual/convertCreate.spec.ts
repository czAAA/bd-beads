import { expect, test, type Page } from '@playwright/test'
import { goToConvertStep, openApp, openNewProjectForm } from '../support/app'
import { fixturePicture } from '../support/picture'

// The stepped converter's ways through (ticket 1353, ConvertImage card D1): from the Homepage a pattern is kept going
// forward on defaults; before a picture Next is off with its reason, and on the last step Convert says where the beads go.

const choosePicture = (page: Page, name = 'tabby.png') =>
  page.getByTestId('convert-choose-file').setInputFiles({ name, mimeType: 'image/png', buffer: fixturePicture() })

test('from the Homepage a pattern is kept with Make your first Project, Convert image, Choose file and Convert', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openApp(page, [], './', { canvasHidden: true })
  await page.getByTestId('welcome-make-first').click()
  await page.getByTestId('project-surface').waitFor()
  // The first Project opens on the Canvas with no panel (ticket 0866), so Convert image is on New Project's form.
  await page.getByTestId('strip-menu').click()
  await page.getByTestId('menu-new-project').click()
  await page.getByTestId('convert-image').click()
  await choosePicture(page)
  await goToConvertStep(page, 'colorByColor')
  await page.getByTestId('convert-image-create').click()

  await expect(page.getByTestId('convert-image-wizard')).toHaveCount(0)
  await expect(page.getByTestId('project-surface')).toBeVisible()
  // Opened with no form, the Project is named after the file.
  await page.getByTestId('strip-project').click()
  await expect(page.getByTestId('project-panel')).toContainText('tabby')
})

test('the New Project form’s Name and Maker’s name are the Project’s, asked nowhere on the converter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openApp(page, [])
  await openNewProjectForm(page)
  await page.locator('#new-project-form [data-testid="name-input"]').fill('Spring bracelet')
  await page.locator('#new-project-form [data-testid="maker-name-input"]').fill('Olga')
  await page.getByTestId('convert-image').click()
  await expect(page.getByTestId('convert-image-wizard').locator('input:not([type="file"]):not([type="range"])')).toHaveCount(0)
  await choosePicture(page)
  await goToConvertStep(page, 'colorByColor')
  await expect(page.getByTestId('convert-step-note')).toHaveText('new Project · Spring bracelet')
  await page.getByTestId('convert-image-create').click()
  await expect(page.getByTestId('convert-image-wizard')).toHaveCount(0)
  await page.getByTestId('strip-project').click()
  await expect(page.getByTestId('project-panel')).toContainText('Spring bracelet')
  // The maker's name is the Export panel's Name on exports now (ticket 1210).
  await page.getByTestId('strip-export').click()
  await expect(page.getByTestId('export-maker-name')).toHaveText('Olga')
})

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
]) {
  test(`Next is off with its reason, and Convert stands whole in the footer at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openApp(page, [])
    await openNewProjectForm(page)
    await page.getByTestId('convert-image').click()

    const next = page.getByTestId('convert-next')
    await expect(next).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByTestId('convert-step-note')).toHaveText('Add a picture first.')
    await expect(page.getByTestId('convert-result-none')).toHaveText('No picture yet')

    await choosePicture(page)
    await expect(next).not.toHaveAttribute('aria-disabled')
    await goToConvertStep(page, 'colorByColor')
    const box = (await page.getByTestId('convert-image-create').boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
    await expect(page.getByTestId('convert-result')).toContainText(/\d+×\d+ beads · \d+ colors?/)
    await expect(page.getByTestId('convert-result-beads')).toContainText(/^beads needed [\d\s\u202f]+ · ≈ [\d.]+ g$/)
  })
}
