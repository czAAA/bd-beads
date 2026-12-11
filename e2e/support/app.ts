import { expect, type Locator, type Page } from '@playwright/test'
import { STORAGE_KEY, storedLibrary } from './projects'
import { normalizeProject } from '../../src/domain/storedProject'
import type { Project } from '../../src/domain/project'
import { decodeProject, type EncodedProject } from '../../src/domain/projectEncoding'
import type { Tool } from '../../src/domain/tool'
import { RECORD_FORMAT } from '../../src/services/indexedLibraryStore'
import { SETTLE_MS } from '../../src/rendering/gestureView'

/** Opens the app with these Projects in the library (the most recent opens), or none; at the editor's address
 * (`./app/`, ticket 1052) or `url` (`./` is the Homepage). */
export async function openApp(
  page: Page,
  projects: Project[],
  url = './app/',
  /** `storageNote`: leave the storage note (ticket 399) to appear at the first save; by default the device has already
   * seen it, so it never covers a check's clicks. `canvasHidden`: the page opens with its canvas out of sight (the
   * Homepage shows Welcome first, ticket 0830), so wait for it to be there, not to be seen. */
  options: { storageNote?: boolean; canvasHidden?: boolean } = {},
): Promise<void> {
  if (!options.storageNote) {
    await page.addInitScript(() => localStorage.setItem('openbeads:storage-note-seen', 'yes'))
  }
  // The converter opens on what the device converted last (ticket 0893); these checks were drawn on the New Project
  // form's own Bead and Technique, so the device last converted those. Only until the app saves its own.
  await page.addInitScript(() => {
    const key = 'openbeads:convert-choices'
    if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({ beadId: 'toho/cube/1.5mm', technique: 'loom' }))
  })
  // Rulers are off on a new device (ticket 0921); these checks were drawn with them on, so the device switched them on.
  await page.addInitScript(() => {
    if (localStorage.getItem('openbeads:rulers') === null) localStorage.setItem('openbeads:rulers', 'on')
  })
  if (projects.length > 0) {
    const stored = storedLibrary(projects)
    await page.addInitScript(
      ({ key, value }) => {
        // Only on the first load of this page: a reload should see whatever the app has saved since.
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, value)
        }
      },
      { key: STORAGE_KEY, value: stored },
    )
  }
  // A tab's first page at the main address goes to the editor when Projects are saved (ticket 1052); these checks pick
  // their page by its address, so the tab has already shown the app.
  await page.addInitScript(() => sessionStorage.setItem('openbeads:arrived', '1'))
  // Text is set from the font files' own measurements, not the operating system's: no hinting, fractional advances,
  // kerning on, and no synthesized bold or italic, so a Mac, a Linux box and CI break lines in the same places.
  // Added on every load, so it survives the navigations some checks make.
  await page.addInitScript((css) => {
    const style = document.createElement('style')
    style.textContent = css
    document.documentElement.appendChild(style)
  }, '* { text-rendering: geometricPrecision; font-kerning: normal; font-synthesis: none; -webkit-font-smoothing: antialiased; }')
  await page.goto(url)
  await page.getByTestId('app-canvas').waitFor({ state: options.canvasHidden ? 'attached' : 'visible' })
  // The app's line height is 145% of 18px, which puts everything below the first line of text at a fractional pixel
  // and so blurs the edge of every bead by a fraction of a pixel. Pinning it to whole pixels leaves the layout as it is
  // and the screenshots free of that noise.
  await page.addStyleTag({ content: ':root { --line-height-base: 26px; }' })
}

/** Resolves once the browser has produced two frames, i.e. what was just changed has been laid out and painted. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

/** One of the Canvas strip's panels (CanvasStrip card): Menu or Project, a dropdown. */
type StripPanelButton = 'strip-project' | 'strip-menu' | 'strip-export'

/** Opens Menu, Project or Export (CanvasStrip card), closing whatever is open first — the strip buttons toggle, so clicking one
 * while its panel is open would close it instead. */
export async function openStripPanel(page: Page, dock: StripPanelButton): Promise<void> {
  await closePanel(page)
  await page.getByTestId(dock).click()
  await settle(page)
}

/** Closes whatever is open: Menu, Project or Export with the strip button that lit it; does nothing with none open. */
export async function closePanel(page: Page): Promise<void> {
  const lit = page.locator('[data-testid="strip-menu"][aria-expanded="true"], [data-testid="strip-project"][aria-expanded="true"], [data-testid="strip-export"][aria-expanded="true"]')
  if ((await lit.count()) > 0) {
    await lit.first().click()
    await settle(page)
  }
}

/** Picks a Tool with its Tool pill tile (ToolPill card; ticket 439). */
export async function selectTool(page: Page, tool: Tool): Promise<void> {
  await page.getByTestId(`pill-tool-${tool}`).click()
  await settle(page)
}

/** Opens the colour popover from the pill's colour tile, unless it is already up (ToolPill card). */
export async function openColorPopover(page: Page): Promise<void> {
  if ((await page.getByTestId('color-popover').count()) === 0) {
    await page.getByTestId('pill-color').click()
    await settle(page)
  }
}

/** Copies the Selection by its keyboard chord, which clears the Selection and arms paste mode (ticket 437). */
export async function copySelection(page: Page): Promise<void> {
  await page.keyboard.press('ControlOrMeta+c')
  await settle(page)
}

/** Opens the New Project form (the Menu panel's subpanel). With no Project open Menu opens on it by itself; if it
 * has been closed since, the empty canvas's New Project button brings it back. */
export async function openNewProjectForm(page: Page): Promise<void> {
  const form = page.getByTestId('bead-section')
  if (!(await form.isVisible())) {
    await page.getByTestId('phone-bar-new-project').click()
  }
  await settle(page)
}

/** Chooses a Technique in the New Project form's Technique section (ticket 568). */
export async function chooseNewProjectTechnique(page: Page, technique: string): Promise<void> {
  await page.getByTestId('new-project-technique').locator('button[aria-haspopup]').click()
  await page.getByTestId('new-project-technique').locator(`[role="menuitemradio"][data-value="${technique}"]`).click()
}

/** The zoom buttons in the Canvas strip's cluster. */
function zoomControl(page: Page, part: 'in' | 'out'): Locator {
  return page.getByTestId(`zoom-${part}`)
}

/** The zoom level on screen right now, in percent. */
export async function currentZoomPercent(page: Page): Promise<number> {
  return Number.parseInt((await page.getByTestId('canvas-strip-zoom').getAttribute('data-zoom-percent')) ?? '', 10)
}

/** Clicks the zoom buttons until the level reads `percent`, and waits for the picture to catch up. The last button
 * clicked gives its focus up, so a Space pressed next pans the Canvas rather than pressing the button again. */
export async function setZoom(page: Page, percent: number): Promise<void> {
  let clicked = false
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const current = await currentZoomPercent(page)
    if (current === percent) {
      break
    }
    await zoomControl(page, current < percent ? 'in' : 'out').click()
    clicked = true
  }
  if (clicked) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await settle(page)
}

type Box = { x: number; y: number; width: number; height: number }

/** The surface's box moved back by the view's scroll (the canvas opens centred on the Frame, so not 0): what
 * `beadCentre` wants. */
export async function projectBox(page: Page, box: Box): Promise<Box> {
  const grid = page.getByTestId('project-surface')
  const scrollX = Number(await grid.getAttribute('data-scroll-x')) || 0
  const scrollY = Number(await grid.getAttribute('data-scroll-y')) || 0
  return { ...box, x: box.x - scrollX, y: box.y - scrollY }
}

/** The Project's corner and the canvas's size on screen, scrolled into view first so the numbers are usable as
 * pointer coordinates. */
export async function gridBox(page: Page): Promise<Box> {
  const grid: Locator = page.getByTestId('project-surface')
  await grid.scrollIntoViewIfNeeded()
  const box = await grid.boundingBox()
  if (!box) {
    throw new Error('The Project grid has no box on screen')
  }
  return projectBox(page, box)
}

/** Opens the Convert image page from the New Project form with a picture (spec 0645), read and shown on the Crop step. */
export async function convertPicture(page: Page, buffer: Buffer): Promise<void> {
  await page.getByTestId('convert-image').click()
  await page.getByTestId('convert-choose-file').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer })
  // A picture lands on the Crop step (ticket 1353).
  await page.getByTestId('convert-crop-canvas').waitFor()
  // The colors are reduced off the main thread (ticket 1163): until they land a measure or screenshot sees a page no
  // person is left looking at.
  await expect(page.getByTestId('convert-image-wizard')).not.toHaveAttribute('data-reducing')
}

/** Goes to one of the converter's steps by its chip in the footer (ticket 1353). */
export async function goToConvertStep(page: Page, step: 'crop' | 'grid' | 'background' | 'colors' | 'colorByColor'): Promise<void> {
  await page.getByTestId(`convert-step-${step}`).click()
  await expect(page.getByTestId(`convert-step-${step}`)).toHaveAttribute('aria-current', 'step')
  await expect(page.getByTestId('convert-image-wizard')).not.toHaveAttribute('data-reducing')
}

/** Sets the Grid step's Width slider to a number of beads (tickets 0747, 0896); the height follows the picture. The slider
 * runs on the doubling scale, so the thumb's place is worked out from the value as the slider places it. */
export async function setConvertWidth(page: Page, beads: number): Promise<void> {
  const range = page.getByTestId('convert-width-range')
  // The slider's bounds are set once the picture is read: a place worked out before them is NaN.
  await expect(range).toHaveAttribute('aria-valuemax', /^[1-9]\d*$/)
  await expect(range).toHaveAttribute('aria-valuemin', /^[1-9]\d*$/)
  const place = await range.evaluate((input, value) => {
    const min = Number(input.getAttribute('aria-valuemin'))
    const max = Number(input.getAttribute('aria-valuemax'))
    return Math.round((Math.log(value / min) / Math.log(max / min)) * Number((input as HTMLInputElement).max))
  }, beads)
  await range.fill(String(place))
  // A place on the track can fall between two values: the arrows step the value itself, one bead at a time.
  const off = beads - Number(await range.getAttribute('aria-valuenow'))
  for (let step = 0; step < Math.abs(off); step += 1) await range.press(off > 0 ? 'ArrowRight' : 'ArrowLeft')
  await expect(range).toHaveAttribute('aria-valuenow', String(beads))
}

/** The Projects the app has stored, as the library's records hold them (ADR 0094): read from the database itself, where the
 * first start copied the library the check seeded into localStorage and every save since writes. Empty until that has
 * happened. */
export async function storedProjects(page: Page): Promise<EncodedProject[]> {
  const stored = await page.evaluate(
    (formats) =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('openbeads-library')
        open.onerror = () => resolve([])
        open.onsuccess = () => {
          const db = open.result
          if (!db.objectStoreNames.contains('projects')) {
            db.close()
            resolve([])
            return
          }
          const all = db.transaction('projects').objectStore('projects').getAll()
          all.onsuccess = () => {
            db.close()
            resolve((all.result as { format: number; stored: string }[]).filter((record) => formats.includes(record.format)).map((record) => record.stored))
          }
          all.onerror = () => {
            db.close()
            resolve([])
          }
        }
      }),
    Array.from({ length: RECORD_FORMAT }, (_none, index) => index + 1),
  )
  return stored.map((json) => JSON.parse(json) as EncodedProject)
}

/** The Project the app has saved, read back the way it is stored. Edits reach the device on their own (ticket 523). */
export async function savedProject(page: Page): Promise<Project> {
  await expect.poll(async () => (await storedProjects(page)).length).toBeGreaterThan(0)
  return normalizeProject(decodeProject((await storedProjects(page))[0]!))
}

/** Keeps the sharp redraw a settled view asks for, to run when the test says: the pan stays in flight till then. */
export async function holdSettle(page: Page): Promise<void> {
  await page.evaluate((settleMs) => {
    const held: (() => void)[] = []
    const real = window.setTimeout.bind(window)
    ;(window as unknown as { heldSettles: (() => void)[] }).heldSettles = held
    window.setTimeout = ((callback: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms === settleMs) {
        held.push(callback)
        return 0
      }
      return real(callback, ms, ...rest)
    }) as typeof window.setTimeout
  }, SETTLE_MS)
}

/** Runs the last held sharp redraw, as the settle would have. */
export async function letSettle(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { heldSettles: (() => void)[] }).heldSettles.at(-1)?.())
  await settle(page)
}
