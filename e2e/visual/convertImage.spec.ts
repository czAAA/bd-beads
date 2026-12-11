import { expect, test, type Page } from '@playwright/test'
import { chooseNewProjectTechnique, convertPicture, goToConvertStep, openApp, openNewProjectForm, setConvertWidth } from '../support/app'
import { fixturePicture } from '../support/picture'

// The Convert image page (spec 0645, tickets 0747, 0756, 1353): the beads in each Technique on a mark, then the stepped
// layout: the panel at the right with the step footer under both, the folding sheet on a phone; the Crop step's handles.

async function openPage(page: Page, technique?: string) {
  await openApp(page, [])
  await openNewProjectForm(page)
  if (technique) await chooseNewProjectTechnique(page, technique)
  await convertPicture(page, fixturePicture())
  // Out of the way of the beads, so no hover ring or cursor shows.
  await page.mouse.move(2, 2)
}

test.describe('Convert image preview', () => {
  for (const technique of ['loom', 'peyote', 'brick'] as const) {
    test(technique, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 860 })
      await openPage(page, technique)
      // The 240 px wide fixture on its 8 × 8 px mark: 30 × 20 beads, exact.
      await goToConvertStep(page, 'grid')
      await setConvertWidth(page, 30)
      await goToConvertStep(page, 'background')
      await expect(page.getByTestId('convert-result')).toContainText('30×20')
      await page.mouse.move(2, 2)
      await expect.soft(page.getByTestId('convert-image-box')).toHaveScreenshot(`convert-${technique}-whole.png`, { maxDiffPixelRatio: 0.008 })
    })
  }
})

test.describe('Convert image layouts', () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1180, height: 820 },
  ]) {
    test(`the panel at the right and the step footer under both at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await openPage(page)
      await goToConvertStep(page, 'colorByColor')
      await page.mouse.move(2, 2)
      const preview = (await page.locator('.convert-page__preview').boundingBox())!
      const panel = (await page.getByTestId('convert-panel').boundingBox())!
      const footer = (await page.getByTestId('convert-step-footer').boundingBox())!
      expect(preview.x + preview.width).toBeLessThanOrEqual(panel.x + 1)
      expect(Math.abs(preview.y - panel.y)).toBeLessThan(1)
      expect(panel.y + panel.height).toBeLessThanOrEqual(footer.y + 1)
      expect([footer.width, Math.abs(footer.y + footer.height - viewport.height) < 2]).toEqual([viewport.width, true])
      if (viewport.width === 1440) await expect.soft(page.getByTestId('convert-image-wizard')).toHaveScreenshot('convert-page-desktop.png', { maxDiffPixelRatio: 0.01 })
    })
  }

  test('the sheet under the picture on a phone, folding to its bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openPage(page)
    const preview = (await page.locator('.convert-page__preview').boundingBox())!
    const sheet = (await page.getByTestId('convert-panel').boundingBox())!
    const footer = (await page.getByTestId('convert-step-footer').boundingBox())!
    expect(preview.y + preview.height).toBeLessThanOrEqual(sheet.y + 1)
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(footer.y + 1)
    expect(footer.y + footer.height).toBeLessThanOrEqual(844)

    await page.getByTestId('convert-sheet-fold').click()
    await expect(page.getByTestId('convert-panel-settings')).toBeHidden()
    expect((await page.locator('.convert-page__preview').boundingBox())!.height).toBeGreaterThan(preview.height)
  })
})

test.describe('Convert image crop (tickets 1341, 1353)', () => {
  test('the Crop step drags a corner freely, converts on leaving it, and Keep all puts the whole back', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPage(page)
    await goToConvertStep(page, 'grid')
    await setConvertWidth(page, 30)
    await expect(page.getByTestId('convert-crop-stage')).toHaveCount(0)
    await goToConvertStep(page, 'crop')
    await expect.poll(async () => (await page.getByTestId('convert-crop-canvas').boundingBox())?.width ?? 0).toBeGreaterThan(100)
    await page.waitForTimeout(200)
    const picture = (await page.getByTestId('convert-crop-canvas').boundingBox())!
    const corner = (await page.getByTestId('convert-crop-bottomRight').boundingBox())!
    // At the whole picture's corner: nothing cropped in.
    expect(Math.abs(corner.x + corner.width / 2 - (picture.x + picture.width))).toBeLessThan(2)

    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2)
    await page.mouse.down()
    await page.mouse.move(corner.x + corner.width / 2 - picture.width / 2, corner.y + corner.height / 2 - picture.height / 2, { steps: 6 })
    await page.mouse.up()
    await expect(page.getByTestId('convert-keep-all')).toBeVisible()
    await goToConvertStep(page, 'background')
    await expect(page.getByTestId('convert-crop-stage')).toHaveCount(0)
    await expect(page.getByTestId('convert-result')).not.toContainText('30×20')

    await goToConvertStep(page, 'crop')
    await page.getByTestId('convert-keep-all').click()
    await expect(page.getByTestId('convert-keep-all')).toHaveCount(0)
    await goToConvertStep(page, 'background')
    await expect(page.getByTestId('convert-result')).not.toContainText('15×10')
  })

  test.describe('on touch', () => {
    test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } })

    test('a finger on a handle drags it and never scrolls the page', async ({ page }) => {
      await openPage(page)
      await expect.poll(async () => (await page.getByTestId('convert-crop-canvas').boundingBox())?.width ?? 0).toBeGreaterThan(100)
      await page.waitForTimeout(200)
      const corner = (await page.getByTestId('convert-crop-bottomRight').boundingBox())!
      const x = corner.x + corner.width / 2
      const y = corner.y + corner.height / 2
      const scrolled = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('*')].some((element) => element.scrollTop > 0) || window.scrollY > 0)
      const cdp = await page.context().newCDPSession(page)
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at })
      await touch('touchStart', [{ x, y }])
      for (let step = 1; step <= 6; step += 1) await touch('touchMove', [{ x: x - step * 20, y: y - step * 20 }])
      await touch('touchEnd', [])
      await expect(page.getByTestId('convert-keep-all')).toBeVisible()
      expect(await scrolled()).toBe(false)
    })
  })
})

test.describe('Convert image with no picture, on touch', () => {
  test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } })

  // Ticket 0970 (UX-083): Choose file is the one primary; Paste and Take photo, equal choices, share the secondary look.
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`Paste and Take photo look alike and Choose file alone is primary, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openApp(page, [])
      await openNewProjectForm(page)
      await page.getByTestId('convert-image').click()
      await page.mouse.move(2, 2)
      // A FileButton's test id is on its hidden input; what shows is the label round it.
      const look = (testId: string) =>
        page.getByTestId(testId).evaluate((element) => {
          const face = element.closest('label') ?? element
          const style = getComputedStyle(face)
          return {
            fill: style.backgroundColor,
            edge: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
            type: `${style.fontWeight} ${style.fontSize} ${style.fontFamily} ${style.color}`,
            height: face.getBoundingClientRect().height,
          }
        })
      const [choose, paste, photo] = await Promise.all(['convert-choose-file', 'convert-paste', 'convert-take-photo'].map(look))
      expect(photo).toEqual(paste)
      expect(choose.fill).not.toBe(paste.fill)
      await expect(page.getByTestId('convert-drop-zone').locator('.app-button--primary, .file-button__target--accent')).toHaveCount(1)
    })
  }
})
