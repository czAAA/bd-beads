import { expect, test, type Page } from '@playwright/test'
import { openApp, settle } from '../support/app'
import { fixtureProject, type FixtureOptions } from '../support/projects'

// A tablet's controls on the expanded sheet (MarginSheet card, Expanded on an iPad; ticket 1562): at the three iPads'
// sizes, both ways up, every one in sight, 44px, over no other, and over nothing of the Frame's window.
const IPADS = { '13-inch': [1366, 1024], '11-inch': [1194, 834], mini: [1133, 744] } as const
const SHAPES: Record<string, FixtureOptions> = {
  long: { technique: 'loom', columns: 24, rows: 70, rowProgress: 21 },
  square: { technique: 'loom', columns: 30, rows: 30, rowProgress: 3 },
  wide: { technique: 'loom', columns: 60, rows: 24, rowProgress: 3 },
  stacked: { technique: 'loom', columns: 26, rows: 40, rowProgress: 3 },
  'turned peyote': { technique: 'peyote', columns: 60, rows: 20, frameTurn: 90, rowProgress: 3 },
}

const expand = async (page: Page) => {
  // A long Frame's sheet is bare at its fit, its button under the Canvas strip: pressed by script.
  await page.getByTestId('margin-expand-frame').or(page.getByTestId('margin-handle-expand-frame')).first().dispatchEvent('click')
  await expect(page.getByTestId('margin-corner-undo')).toBeVisible()
  await settle(page)
}

/** What is wrong with the controls' places: [] is a pass. `filled` once the Frame runs past its window, so nothing at
 * all may stand over it. */
const faults = (page: Page, filled = false) =>
  page.evaluate((filled) => {
    const named = (el: Element) => (el as HTMLElement).dataset.testid ?? el.className
    const controls = [...document.querySelectorAll('[data-testid="margin-corners"] button, [data-testid="margin-tool-tiles"] button')].map((el) => ({ name: named(el), box: el.getBoundingClientRect(), control: true }))
    // Beads needed by the box it scrolls in.
    const others = ['[data-testid="tool-pill"]', '.margin-expanded__beads', '[data-testid="margin-foot"]'].map((name) => ({ name, box: document.querySelector(name)!.getBoundingClientRect(), control: false }))
    const over = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    const rows = document.querySelector('[data-testid="margin-expanded-window"]')!.getBoundingClientRect()
    const found = controls.length === 15 ? [] : [`${controls.length} controls`]
    const all = [...controls, ...others]
    for (const [at, { name, box, control }] of all.entries()) {
      if (control && (box.width < 43.5 || box.height < 43.5)) found.push(`${name} is ${box.width} x ${box.height}`)
      if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) found.push(`${name} is out of sight`)
      if ((control || (filled && name.includes('tool-pill'))) && over(box, rows)) found.push(`${name} over the Frame: ${[box.left, box.top, box.right, box.bottom].map(Math.round)} on ${[rows.left, rows.top, rows.right, rows.bottom].map(Math.round)}`)
      for (const other of all.slice(at + 1)) if (over(box, other.box)) found.push(`${name} over ${other.name}`)
    }
    return found
  }, filled)

for (const [name, [long, short]] of Object.entries(IPADS)) {
  for (const [way, viewport] of Object.entries({ sideways: { width: long, height: short }, upright: { width: short, height: long } })) {
    test.describe(`on a ${name} iPad ${way}`, () => {
      test.use({ viewport, hasTouch: true, deviceScaleFactor: 2 })

      for (const [shape, options] of Object.entries(SHAPES)) {
        test(`every control round a ${shape} Frame is in sight and over nothing`, async ({ page }) => {
          await openApp(page, [fixtureProject(options)])
          await expand(page)
          await expect(page.getByTestId('canvas-strip')).toBeHidden()
          expect(await faults(page), 'folded').toEqual([])
          await page.locator('[data-testid="bead-quantities"] button[aria-expanded]').dispatchEvent('click')
          await settle(page)
          expect(await faults(page), 'Beads needed open').toEqual([])
          const zoomIn = page.getByTestId('margin-corner-zoom-in')
          for (let press = 0; press < 40 && (await zoomIn.getAttribute('aria-disabled')) !== 'true'; press += 1) await zoomIn.tap()
          for (const edge of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
            await page.getByTestId('tool-pill-grip').press(edge)
            await settle(page)
            // The wide Frame's 24 rows never fill an upright window: over or under them the pill stands in it.
            const filled = shape !== 'wide' || edge === 'ArrowLeft' || edge === 'ArrowRight'
            expect(await faults(page, filled), `zoomed in, the pill by ${edge}`).toEqual([])
          }
        })
      }
    })
  }
}

// The sizes signed off for it (BeadBoard card, Current row marks; ticket 1563), of a bead 20px at 100%.
for (const [way, viewport, percent, scale] of [
  ['upright', { width: 1024, height: 1366 }, '79', 15.8 / 28],
  ['sideways', { width: 1366, height: 1024 }, '106', 21.2 / 28],
] as const) {
  test.describe(`a wide Frame on a 13-inch iPad ${way}`, () => {
    test.use({ viewport, hasTouch: true, deviceScaleFactor: 2 })

    test('has a needle that follows the bead, which a finger presses for the thread and back', async ({ page }) => {
      await openApp(page, [fixtureProject(SHAPES.wide!)])
      await expand(page)
      expect(await page.getByTestId('canvas-strip-zoom').getAttribute('data-zoom-percent')).toBe(percent)
      const needle = page.getByTestId('row-needle')
      const drawn = await needle.evaluate((el) => Number(el.closest<HTMLElement>('.row-needle')!.style.getPropertyValue('--needle-scale')))
      expect(drawn).toBeCloseTo(scale)
      for (const name of ['Clear the thread', 'Show the thread']) {
        await needle.tap()
        await expect(needle).toHaveAccessibleName(name)
      }
    })
  })
}

test.describe('the Canvas strip away', () => {
  test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true })

  test('comes back as it was by Back to the Canvas, Escape and Remove Frame', async ({ page }) => {
    await openApp(page, [fixtureProject({ technique: 'loom', columns: 24, rows: 40 })])
    const strip = page.getByTestId('canvas-strip')
    const zoom = () => page.getByTestId('canvas-strip-zoom').getAttribute('data-zoom-percent')
    await settle(page)
    const before = await zoom()
    const leave = {
      back: () => page.getByTestId('margin-expand-frame').tap(),
      escape: () => page.keyboard.press('Escape'),
      remove: async () => {
        await page.getByTestId('frame-chrome-remove').tap()
        await page.getByTestId('confirm-modal-confirm').tap()
      },
    }
    for (const [how, go] of Object.entries(leave)) {
      await expand(page)
      await expect(strip).toBeHidden()
      await page.getByTestId('margin-corner-zoom-in').tap()
      await go()
      await expect(page.getByTestId('margin-expanded'), how).toHaveCount(0)
      await expect(strip, how).toBeVisible()
      await settle(page)
      // With no Frame's margin to show, the fit is a closer one.
      if (how !== 'remove') expect(await zoom(), how).toBe(before)
    }
  })

  test('has the dot and Save on ··· while work waits for a Project file, no ring, and its focus back as ··· closes', async ({ page }) => {
    const project = fixtureProject({ technique: 'loom', columns: 24, rows: 40 })
    await page.addInitScript((id) => localStorage.getItem('openbeads:since-file') ?? localStorage.setItem('openbeads:since-file', JSON.stringify({ [id]: { beads: 1234 } })), project.id)
    // A download, not the browser's own save window, which no check can answer.
    await page.addInitScript(() => delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker)
    await openApp(page, [project])
    await expect(page.getByTestId('save-ring')).toBeVisible()
    await expand(page)
    await expect(page.getByTestId('save-ring')).toHaveCount(0)
    const more = page.getByTestId('margin-frame-tools')
    await expect(page.getByTestId('margin-save-dot')).toBeVisible()
    await expect(more).toHaveAccessibleDescription(/1.?234/)
    await more.tap()
    await expect(page.getByTestId('margin-facts-popover')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('margin-facts-popover')).toHaveCount(0)
    await expect(more).toBeFocused()
    await more.tap()
    const saved = page.waitForEvent('download')
    await page.getByTestId('margin-save-project-file').tap()
    await saved
    await expect(page.getByTestId('margin-save-dot')).toHaveCount(0)
    await expect(page.getByTestId('margin-expanded')).toBeVisible()
  })

  test('opens what a control opens beside it, on the screen, in both layouts', async ({ page }) => {
    await openApp(page, [fixtureProject({ technique: 'loom', columns: 24, rows: 40 })])
    await expand(page)
    for (const upright of [false, true]) {
      if (upright) await page.setViewportSize({ width: 834, height: 1194 })
      await settle(page)
      for (const [button, popup] of [['margin-color', 'margin-color-popover'], ['margin-export', 'export-panel'], ['margin-frame-tools', 'margin-facts-popover']] as const) {
        await page.getByTestId(button).tap()
        await settle(page)
        const [from, box] = [(await page.getByTestId(button).boundingBox())!, (await page.getByTestId(popup).boundingBox())!]
        const size = page.viewportSize()!
        expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, `${popup} on the screen`).toBe(true)
        const apart = Math.max(box.x - from.x - from.width, from.x - box.x - box.width, box.y - from.y - from.height, from.y - box.y - box.height)
        expect(apart >= -1 && apart < 24, `${popup} beside its button, ${apart}px`).toBe(true)
        await page.keyboard.press('Escape')
        await expect(page.getByTestId(popup)).toHaveCount(0)
      }
    }
  })
})
