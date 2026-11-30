import { expect, test } from '@playwright/test'
import { openApp, settle } from '../support/app'
import { fixtureProject } from '../support/projects'

// Expand the Frame (MarginSheet card, Calmer sheet 3; ticket 1260): the two rails round the rows and the band over a
// wide Frame, on the owner's desktop and an iPad, a wheel along the rows keeping the Frame expanded and the Tool pill's
// four places round it (ticket 1259).
const SIZES = { desktop: { width: 1710, height: 907 }, ipad: { width: 1366, height: 1024 } } as const
const SHAPES = { rails: { columns: 24, rows: 70 }, band: { columns: 100, rows: 11 } } as const

for (const [size, viewport] of Object.entries(SIZES)) {
  for (const [layout, shape] of Object.entries(SHAPES)) {
    test(`the expanded Frame lies in its ${layout} on ${size}, Export unfolded, and its rows scroll`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await openApp(page, [fixtureProject({ technique: 'loom', ...shape, rowProgress: { currentRow: 3 } })])
      await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().click()
      const rails = page.getByTestId('margin-rails')
      await expect(rails).toHaveClass(new RegExp(`margin-rails--${layout}`))
      await page.mouse.move(viewport.width / 2, viewport.height * 0.7)
      await page.mouse.wheel(layout === 'rails' ? 0 : 300, layout === 'rails' ? 300 : 0)
      await page.getByTestId('margin-rail-export').click()
      await page.getByTestId('export-settings-row').click()
      await expect(page.getByTestId('export-cover-page')).toBeVisible()
      await settle(page)
      await expect(rails).toBeVisible()
      await page.mouse.move(0, 0)
      await expect(page).toHaveScreenshot(`expanded-${layout}-${size}.png`, { maxDiffPixelRatio: 0.002 })
      // A move across the rows leaves it expanded; Escape goes back.
      await page.mouse.move(viewport.width / 2, viewport.height * 0.7)
      await page.mouse.wheel(layout === 'rails' ? 300 : 0, layout === 'rails' ? 0 : 300)
      await expect(rails).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(rails).toHaveCount(0)
    })
  }
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`the Tool pill's four places stand round the expanded Frame on ${size}, and a drop beside it moves it over`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openApp(page, [fixtureProject({ technique: 'loom', columns: 10, rows: 70 })])
    await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().click()
    const pill = page.getByTestId('tool-pill')
    await expect(page.getByTestId('margin-rails')).toBeVisible()
    await expect(pill).toHaveAttribute('data-position', 'bottom')
    await settle(page)
    const grip = (await page.getByTestId('tool-pill-grip').boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x, grip.y - 40, { steps: 4 })
    const left = (await page.getByTestId('tool-pill-zone-left').boundingBox())!
    await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2, { steps: 8 })
    await expect(page.getByTestId('tool-pill-zone-left')).toHaveClass(/tool-pill-zone--near/)
    await settle(page)
    await expect(page).toHaveScreenshot(`expanded-pill-places-${size}.png`, { maxDiffPixelRatio: 0.002 })
    await page.mouse.up()
    await expect(pill).toHaveAttribute('data-position', 'left')
    await page.mouse.move(0, 0)
    await settle(page)
    await expect(page).toHaveScreenshot(`expanded-pill-left-${size}.png`, { maxDiffPixelRatio: 0.002 })
    // Beside the narrow Frame, not out at the rail.
    const [box, rows] = [(await pill.boundingBox())!, (await page.getByTestId('margin-rails-window').boundingBox())!]
    expect(box.x).toBeGreaterThan(rows.x)
  })
}

// A tablet's sheet (MarginSheet card, Expanded on an iPad; ticket 1277): the whole Frame at the fit, the pill against it
// on its free axis, and zoomed in the Frame grown to the closest part.
const TABLETS = {
  tall: { viewport: { width: 1024, height: 1366 }, shape: { columns: 12, rows: 200 }, side: 'left', orientation: 'portrait' },
  wide: { viewport: { width: 1366, height: 1024 }, shape: { columns: 200, rows: 12 }, side: 'bottom', orientation: 'landscape' },
  'tall-landscape': { viewport: { width: 1366, height: 1024 }, shape: { columns: 24, rows: 70 }, side: 'left', orientation: 'landscape' },
  'wide-portrait': { viewport: { width: 1024, height: 1366 }, shape: { columns: 60, rows: 24 }, side: 'bottom', orientation: 'portrait' },
} as const

for (const [name, { viewport, shape, side, orientation }] of Object.entries(TABLETS)) {
  test.describe(`on a ${orientation} iPad, ${name}`, () => {
    test.use({ viewport, hasTouch: true, colorScheme: 'dark' })

    test('the expanded Frame has the pill against it, and grows to the closest part zoomed in', async ({ page }) => {
      await openApp(page, [fixtureProject({ technique: 'loom', ...shape })])
      // A long Frame's sheet is bare at its fit, its button under the Canvas strip: pressed by script.
      await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().dispatchEvent('click')
      const layout = name.split('-')[0]
      await expect(page.getByTestId('margin-rails')).toHaveClass(new RegExp(`margin-rails--${layout}`))
      const pill = page.getByTestId('tool-pill')
      await expect(pill).toHaveAttribute('data-position', side)
      // The press by script leaves the focus on Back to the Canvas, whose Tooltip would come and go in the picture.
      await page.getByTestId('margin-expand-frame').blur()
      await settle(page)
      await expect(page).toHaveScreenshot(`expanded-tablet-${name}.png`, { maxDiffPixelRatio: 0.002 })
      // Clear of the corner's Back to the Canvas.
      const [box, back] = [(await pill.boundingBox())!, (await page.getByTestId('margin-expand-frame').boundingBox())!]
      expect(box.x >= back.x + back.width || box.y >= back.y + back.height).toBe(true)
      if (name === 'wide-portrait') {
        // A move to a side holds there, the Frame's fit counting it.
        await page.getByTestId('tool-pill-grip').press('ArrowLeft')
        await expect(pill).toHaveAttribute('data-position', 'left')
        await settle(page)
        await expect(page).toHaveScreenshot(`expanded-tablet-${name}-pill-left.png`, { maxDiffPixelRatio: 0.002 })
      }
      if (name === 'tall' || name === 'wide') {
        const zoomIn = page.getByTestId('zoom-in')
        for (let press = 0; press < 6; press += 1) await zoomIn.tap()
        await settle(page)
        await expect(page).toHaveScreenshot(`expanded-tablet-${name}-zoomed.png`, { maxDiffPixelRatio: 0.002 })
      }
    })
  })
}

test('the focus goes with Expand the Frame to Back to the Canvas and back', async ({ page }) => {
  await openApp(page, [fixtureProject({ technique: 'loom' })])
  const expand = page.getByTestId('margin-expand-frame')
  await expect(expand).toBeVisible()
  await settle(page)
  for (const name of ['Back to the Canvas', 'Expand the Frame']) {
    await expand.focus()
    // The keys are the Canvas's (Space pans, Enter moves Row progress), so the button is pressed by script.
    await expand.evaluate((button: HTMLElement) => button.click())
    await expect(expand).toHaveAccessibleName(name)
    await expect(expand).toBeFocused()
  }
})

// A phone's expanded view (MarginSheet card, Expanded on a phone; ticket 1290): the whole Frame between the corner
// buttons and the foot, the full Tool pill and Row progress under or beside it, and the sheet behind ···.
const PHONES = { upright: { width: 390, height: 844 }, sideways: { width: 844, height: 390 } } as const
const PHONE_SHAPES = { mid: { columns: 24, rows: 70 }, wide: { columns: 120, rows: 14 } } as const

for (const [way, viewport] of Object.entries(PHONES)) {
  test.describe(`on a phone ${way}`, () => {
    test.use({ viewport, hasTouch: true, deviceScaleFactor: 2, colorScheme: 'dark' })

    for (const [name, shape] of Object.entries(PHONE_SHAPES)) {
      test(`the ${name} expanded Frame has the phone to itself`, async ({ page }) => {
        await openApp(page, [fixtureProject({ technique: 'loom', ...shape, rowProgress: { currentRow: 3 } })])
        // A long Frame's sheet is bare at its fit, its button under the Canvas strip: pressed by script.
        await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().dispatchEvent('click')
        const sheet = page.getByTestId('margin-phone')
        await expect(sheet).toHaveClass(new RegExp(`margin-phone--${way}`))
        await expect(page.getByTestId('canvas-strip')).toBeHidden()
        await page.getByTestId('margin-expand-frame').blur()
        await settle(page)
        // Nothing of the foot or the corners is off screen or over the rows' window.
        const rows = (await page.getByTestId('margin-rails-window').boundingBox())!
        for (const id of ['margin-expand-frame', 'margin-frame-tools', 'margin-phone-undo', 'margin-phone-redo', 'tool-pill', 'margin-progress-settings', 'margin-progress-previous', 'margin-progress-strip-reset', 'margin-progress-strip-marks', 'margin-progress-next']) {
          const box = (await page.getByTestId(id).boundingBox())!
          expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, `${id} on screen`).toBe(true)
          const over = box.x < rows.x + rows.width - 1 && box.x + box.width > rows.x + 1 && box.y < rows.y + rows.height - 1 && box.y + box.height > rows.y + 1
          expect(over, `${id} off the rows`).toBe(false)
        }
        await expect(page).toHaveScreenshot(`expanded-phone-${way}-${name}.png`, { maxDiffPixelRatio: 0.002 })
        if (name === 'mid') {
          const more = page.getByTestId('margin-frame-tools')
          await more.tap()
          await expect(page.getByTestId('margin-phone-sheet')).toBeVisible()
          await settle(page)
          await expect(page).toHaveScreenshot(`expanded-phone-${way}-tools.png`, { maxDiffPixelRatio: 0.002 })
          await page.keyboard.press('Escape')
          await expect(page.getByTestId('margin-phone-sheet')).toHaveCount(0)
          await expect(more).toBeFocused()
          await page.keyboard.press('Escape')
          await expect(sheet).toHaveCount(0)
          await expect(page.getByTestId('canvas-strip')).toBeVisible()
        }
      })
    }
  })
}
