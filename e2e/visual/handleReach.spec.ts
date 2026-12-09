import { expect, test, type Page } from '@playwright/test'
import { convertPicture, openApp, openNewProjectForm } from '../support/app'
import { fixturePicture } from '../support/picture'

// Every resize handle is the one handle (Handle card, ticket 0867): the converter's crop handles answer a press within
// 14px of where they are drawn with a mouse, and within 22px, a 44px touch area, on an iPad (F-03-20, they answered on
// their 16px square alone).

const IPAD = { width: 1366, height: 1024 }

/** Crop mode on the picture, open on the whole (ticket 1341), and the top-left handle's point: the corner it stands on. */
async function openCrop(page: Page): Promise<{ x: number; y: number }> {
  await openApp(page, [])
  await openNewProjectForm(page)
  await convertPicture(page, fixturePicture())
  await page.getByTestId('convert-crop').click()
  // The picture is fitted once the stage is measured: wait for its size before reading where a handle stands.
  await expect.poll(async () => (await page.getByTestId('convert-crop-canvas').boundingBox())?.width ?? 0).toBeGreaterThan(100)
  await page.waitForTimeout(200)
  const box = (await page.getByTestId('convert-crop-topLeft').boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** The crop handle under a point of the page, if any. */
function handleAt(page: Page, point: { x: number; y: number }): Promise<string | undefined> {
  return page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button[data-testid^="convert-crop-"]')?.getAttribute('data-testid') ?? undefined, point)
}

test.describe('the crop handles', () => {
  test.use({ viewport: IPAD })

  test('take a mouse within 14px of where they are drawn', async ({ page }) => {
    const corner = await openCrop(page)

    expect(await handleAt(page, { x: corner.x + 9, y: corner.y + 9 })).toBe('convert-crop-topLeft')
    expect(await handleAt(page, { x: corner.x - 13, y: corner.y })).toBe('convert-crop-topLeft')
    expect(await handleAt(page, { x: corner.x - 20, y: corner.y })).toBeUndefined()
  })

  test.describe('on touch', () => {
    test.use({ hasTouch: true, colorScheme: 'dark' })

    test('take a finger anywhere within 22px of where they are drawn', async ({ page }) => {
      const corner = await openCrop(page)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)

      for (const [dx, dy] of [[-21, 0], [0, -21], [21, 0], [0, 21], [-14, -14]] as const) {
        expect(await handleAt(page, { x: corner.x + dx, y: corner.y + dy }), `${dx}, ${dy}`).toBe('convert-crop-topLeft')
      }
      expect(await handleAt(page, { x: corner.x - 26, y: corner.y })).toBeUndefined()
    })
  })
})
