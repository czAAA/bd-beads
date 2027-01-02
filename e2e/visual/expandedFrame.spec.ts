import { expect, test } from '@playwright/test'
import { openApp, setZoom, settle } from '../support/app'
import { fixtureProject } from '../support/projects'
import { withFrameSheet } from '../../src/domain/frameSheet'
import { frameIdOf } from '../../src/domain/layerRecord'
import type { Project } from '../../src/domain/project'
import { onCanvas } from '../../src/testUtils/onCanvas'

const SECOND = frameIdOf({ id: 'second' })

// Expand the Frame (MarginSheet card; tickets 1260, 1498): the top line over a tall and a wide Frame, on the owner's
// desktop and an iPad, the Frame in the middle (ticket 1500), Export's panel under its button, a wheel along the rows keeping the Frame expanded and the Tool
// pill's four places round it (ticket 1259).
const SIZES = { desktop: { width: 1710, height: 907 }, ipad: { width: 1366, height: 1024 } } as const
const SHAPES = { tall: { columns: 24, rows: 70 }, wide: { columns: 100, rows: 11 } } as const

for (const [size, viewport] of Object.entries(SIZES)) {
  for (const [layout, shape] of Object.entries(SHAPES)) {
    test(`the expanded ${layout} Frame on ${size} has its top line, Export under it, and its rows scroll`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await openApp(page, [fixtureProject({ technique: 'loom', ...shape, rowProgress: 3 })])
      await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().click()
      const rails = page.getByTestId('margin-expanded')
      await expect(rails).toHaveClass(new RegExp(`margin-expanded--${layout === 'tall' ? 'long' : layout}`))
      await page.mouse.move(viewport.width / 2, viewport.height * 0.7)
      await page.mouse.wheel(layout === 'tall' ? 0 : 300, layout === 'tall' ? 300 : 0)
      await page.getByTestId('margin-export').click()
      await expect(page.getByTestId('export-panel')).toBeVisible()
      await settle(page)
      await page.mouse.move(0, 0)
      await expect(page).toHaveScreenshot(`expanded-mouse-${layout}-${size}.png`, { maxDiffPixelRatio: 0.002 })
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('export-panel')).toHaveCount(0)
      // A move across the rows leaves it expanded; Escape goes back.
      await page.mouse.move(viewport.width / 2, viewport.height * 0.7)
      await page.mouse.wheel(layout === 'tall' ? 300 : 0, layout === 'tall' ? 0 : 300)
      await expect(rails).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(rails).toHaveCount(0)
    })
  }
}

// The top line in narrow windows (ticket 1498): under 960px the facts take a second row, a long name and maker are cut
// first, and no two of its buttons' hit areas lie over each other.
const TOP_LINES = { mouse: { width: 800, height: 1000 }, touch: { width: 1024, height: 1366 }, 'small touch': { width: 744, height: 1133 } } as const

for (const [name, viewport] of Object.entries(TOP_LINES)) {
  const hasTouch = name !== 'mouse'
  test.describe(`the top line with ${name}`, () => {
    test.use({ viewport, hasTouch })

    test('has no button over another, and cuts a long name before anything else', async ({ page }) => {
      const base = fixtureProject({ technique: 'peyote', columns: 60, rows: 14 })
      const layers = base.layers.map((layer, at) => (at ? { ...layer, name: 'Anniversary bracelet for Aleksandra' } : layer))
      await openApp(page, [{ ...base, layers, makerName: 'Aleksandra Konstantinopolskaya' } as Project])
      await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().dispatchEvent('click')
      const line = page.getByTestId('margin-top-line')
      await expect(line).toBeVisible()
      await settle(page)
      // On touch a button is pressed over its `::before`, where it draws one.
      const boxes = await line.locator('button').evaluateAll((buttons) =>
        buttons.map((button) => {
          const { x, y, width, height } = button.getBoundingClientRect()
          const [own, hit] = [getComputedStyle(button), getComputedStyle(button, '::before')]
          if (hit.content === 'none' || hit.position !== 'absolute') return { x, y, width, height }
          const moved = new DOMMatrix(hit.transform === 'none' ? undefined : hit.transform)
          const [left, top] = [parseFloat(own.borderLeftWidth) + parseFloat(hit.left) + moved.e, parseFloat(own.borderTopWidth) + parseFloat(hit.top) + moved.f]
          return { x: x + left, y: y + top, width: parseFloat(hit.width), height: parseFloat(hit.height) }
        }),
      )
      for (const [at, box] of boxes.entries()) {
        for (const other of boxes.slice(at + 1)) expect(box.x < other.x + other.width - 0.5 && other.x < box.x + box.width - 0.5 && box.y < other.y + other.height - 0.5 && other.y < box.y + box.height - 0.5).toBe(false)
      }
      const [fact, back] = [(await page.getByTestId('margin-technique-picker').boundingBox())!, (await page.getByTestId('margin-expand-frame').boundingBox())!]
      expect(fact.y >= back.y + back.height - 1).toBe(viewport.width < 960)
      if (name === 'small touch') {
        // The two rows' hit areas meet, with no dead strip between them.
        const middle = (back.y + back.height + fact.y) / 2
        const [above, below] = [boxes.filter((box) => box.y < middle - 2), boxes.filter((box) => box.y >= middle - 2)]
        expect(Math.abs(Math.min(...below.map((box) => box.y)) - Math.max(...above.map((box) => box.y + box.height)))).toBeLessThan(1)
      }
      // Whole, the Technique; cut, the name.
      const cut = (testid: string) => page.getByTestId(testid).evaluate((el) => el.scrollWidth > el.clientWidth)
      expect(await page.getByTestId('margin-technique-picker').locator('.margin-chip__text').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false)
      if (name !== 'mouse') expect(await cut('margin-frame-name')).toBe(true)
    })
  })
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`the Tool pill's four places stand round the expanded Frame on ${size}, and a drop beside it moves it over`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openApp(page, [fixtureProject({ technique: 'loom', columns: 10, rows: 70 })])
    await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().click()
    const pill = page.getByTestId('tool-pill')
    await expect(page.getByTestId('margin-expanded')).toBeVisible()
    await expect(pill).toHaveAttribute('data-position', 'left')
    await settle(page)
    const grip = (await page.getByTestId('tool-pill-grip').boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x, grip.y - 40, { steps: 4 })
    const right = (await page.getByTestId('tool-pill-zone-right').boundingBox())!
    await page.mouse.move(right.x + right.width / 2, right.y + right.height / 2, { steps: 8 })
    await expect(page.getByTestId('tool-pill-zone-right')).toHaveClass(/tool-pill-zone--near/)
    await settle(page)
    await expect(page).toHaveScreenshot(`expanded-pill-places-${size}.png`, { maxDiffPixelRatio: 0.002 })
    await page.mouse.up()
    await expect(pill).toHaveAttribute('data-position', 'right')
    await page.mouse.move(0, 0)
    await settle(page)
    await expect(page).toHaveScreenshot(`expanded-pill-right-${size}.png`, { maxDiffPixelRatio: 0.002 })
    // Beside the narrow Frame, not out over Beads needed.
    const [box, legend] = [(await pill.boundingBox())!, (await page.getByTestId('bead-quantities').boundingBox())!]
    expect(box.x + box.width).toBeLessThan(legend.x)
    // Back to the Canvas puts the pill on its own edge.
    await page.keyboard.press('Escape')
    await expect(pill).toHaveAttribute('data-position', 'bottom')
  })
}

// A tablet's sheet (MarginSheet card, Expand the Frame): the whole Frame at the fit, the pill against it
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
      const layout = name.startsWith('wide') ? 'wide' : 'long'
      await expect(page.getByTestId('margin-expanded')).toHaveClass(new RegExp(`margin-expanded--${layout}`))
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

// Expanded, the Frame is all there is (ticket 1291): zoomed out far enough for the draft look, whose bitmap reaches past
// the drawing area, no canvas holds a bead or a line of the Canvas or of another Frame.
test.describe('zoomed out of an expanded Frame', () => {
  test.use({ viewport: { width: 1710, height: 907 }, deviceScaleFactor: 2 })

  test('neither the Canvas nor another Frame is drawn, and Back to the Canvas draws them again', async ({ page }) => {
    const base = fixtureProject({ technique: 'loom', columns: 150, rows: 150 })
    // A color nothing else wears, on the Canvas beside the Frame and on a second Frame.
    const marked = (rows: number, columns: number) => Object.fromEntries(Array.from({ length: rows }, (_, row) => [row, Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, '#ff00ff']))]))
    const two = withFrameSheet(base, onCanvas(base, { row: 1, column: 160, rows: 60, columns: 60, beads: marked(60, 60), technique: 'loom' }), { frame: SECOND })
    // The Canvas's own in the 20 rows above the Frame.
    const above = Object.fromEntries(Object.entries(marked(20, 150)).map(([row, beads]) => [Number(row) - 30, beads]))
    const project = { ...two, layers: [{ ...two.layers[0]!, beads: above }, ...two.layers.slice(1)] } as Project
    await openApp(page, [project])
    await setZoom(page, 10)
    /** The pixels in the marked color, or its blend toward the paper, on every canvas shown. */
    const markedPixels = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLCanvasElement>('.project-surface__canvas')]
          .filter((canvas) => canvas.width > 0 && canvas.style.visibility !== 'hidden' && canvas.style.display !== 'none')
          .reduce((total, canvas) => {
            const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
            let found = 0
            for (let at = 0; at < data.length; at += 4) if (data[at]! - data[at + 1]! > 50 && data[at + 2]! - data[at + 1]! > 70 && data[at]! > 130 && data[at + 3]! > 0) found += 1
            return total + found
          }, 0),
      )
    await expect.poll(markedPixels).toBeGreaterThan(0)
    // A Canvas Selection made before expanding takes its bar with it.
    await page.getByTestId('tool-pill').getByRole('button', { name: 'Select', exact: true }).click()
    await page.mouse.move(150, 150)
    await page.mouse.down()
    await page.mouse.move(260, 220, { steps: 4 })
    await page.mouse.up()
    await expect(page.getByTestId('context-bar')).toBeVisible()
    await page.locator(`[data-frame="${frameIdOf(base.layers[1]!)}"] [data-testid$="expand-frame"]`).first().dispatchEvent('click')
    await expect(page.getByTestId('margin-expanded')).toBeVisible()
    await expect(page.getByTestId('context-bar')).toHaveCount(0)
    const zoomOut = page.getByTestId('zoom-out')
    for (let press = 0; press < 12; press += 1) if (await zoomOut.isEnabled()) await zoomOut.click()
    await expect.poll(markedPixels).toBe(0)
    await settle(page)
    expect(await markedPixels()).toBe(0)
    await page.keyboard.press('Escape')
    await expect.poll(markedPixels).toBeGreaterThan(0)
  })
})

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

// A phone's expanded view (MarginSheet card, Expanded on a phone; tickets 1290, 1501): the Frame at a reading size
// between the corner buttons and the line of colors, the full Tool pill and Row progress under or beside it, and the
// sheet behind ··· and the line.
const PHONES = { upright: { width: 390, height: 844 }, sideways: { width: 844, height: 390 } } as const
const PHONE_SHAPES = { mid: { columns: 24, rows: 90 }, wide: { columns: 60, rows: 14 } } as const

for (const [way, viewport] of Object.entries(PHONES)) {
  test.describe(`on a phone ${way}`, () => {
    test.use({ viewport, hasTouch: true, deviceScaleFactor: 2, colorScheme: 'dark' })

    for (const [name, shape] of Object.entries(PHONE_SHAPES)) {
      test(`the ${name} expanded Frame has the phone to itself`, async ({ page }) => {
        await openApp(page, [fixtureProject({ technique: 'loom', ...shape, rowProgress: 3 })])
        // A long Frame's sheet is bare at its fit, its button under the Canvas strip: pressed by script.
        await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().dispatchEvent('click')
        const sheet = page.getByTestId('margin-phone')
        await expect(sheet).toHaveClass(new RegExp(`margin-phone--${way}`))
        await expect(page.getByTestId('canvas-strip')).toBeHidden()
        await page.getByTestId('margin-expand-frame').blur()
        await settle(page)
        // Nothing of the foot or the corners is off screen or over the rows' window.
        const rows = (await page.getByTestId('margin-expanded-window').boundingBox())!
        for (const id of ['margin-expand-frame', 'margin-frame-tools', 'margin-phone-undo', 'margin-phone-redo', 'margin-phone-legend', 'tool-pill', 'margin-progress-previous', 'margin-progress-strip-reset', 'margin-progress-strip-marks', 'margin-progress-next']) {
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
