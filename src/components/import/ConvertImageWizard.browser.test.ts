import { describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { CONVERT_STEPS } from '../../composables/import/useConvertSteps'
import { fitProblems, mountAt } from '../../testUtils/browserFit'
import ConvertPageHost from '../../testUtils/ConvertPageHost.vue'
import { flatColorsPicture, goToStep, pictureSet } from '../../testUtils/convertPicture'
import { settleForMeasuring } from '../../testUtils/textFitInPage'

const props = {
  start: { draft: { technique: 'peyote', beadId: 'miyuki/delica/11-0', name: '', makerName: '' }, file: new File(['x'], 'fox.png', { type: 'image/png' }) },
  decodeImage: async () => flatColorsPicture(),
  loadCatalog: async () => undefined,
  readClipboardImage: async () => undefined,
}

// The found-colors table (tickets 0758, 0896): its heading stays at the top of the panel's settings as they scroll,
// over the rows' own columns.
describe('the Convert image found-colors table heading', () => {
  it('stays in view as the list scrolls and sits over the columns of the rows', async () => {
    const mounted = await mountAt(ConvertPageHost, props, { locale: 'en', width: 1366 })
    await page.viewport(1366, 420)
    await goToStep(mounted.root, 'colorByColor')
    await settleForMeasuring()
    const list = mounted.root.querySelector<HTMLElement>('.convert-panel__scroll')!
    const heading = () => mounted.root.querySelector<HTMLElement>('[data-testid="beads-table-head"]')!.getBoundingClientRect()
    list.scrollTop = 60
    await settleForMeasuring()

    expect(list.scrollTop).toBeGreaterThan(0)
    expect(heading().top).toBeCloseTo(list.getBoundingClientRect().top, 0)

    const cells = [...mounted.root.querySelectorAll<HTMLElement>('[data-testid="beads-table-head"] span')].map((cell) => cell.getBoundingClientRect())
    const row = mounted.root.querySelector('[data-testid="found-color"]')!
    const count = row.querySelector('[data-testid="beads-row-count"]')!.getBoundingClientRect()
    expect(cells.find((cell) => cell.width > 0 && Math.abs(cell.right - count.right) < 1)).toBeDefined()
    const total = mounted.root.querySelector('[data-testid="beads-table-total"]')!.getBoundingClientRect()
    expect(total.bottom, 'the Total in view over the rows').toBeLessThanOrEqual(list.getBoundingClientRect().bottom + 1)
  })

  // A phone's table (ticket 0782): the text fit check passes a word broken across lines, so this checks what it cannot,
  // that a found color's hex stays whole, and that the heading's "From picture → Becomes" sits over its two columns.
  for (const locale of ['en', 'longest'] as const) {
    it(`keeps each found color's hex on one line at 320px, under "From picture → Becomes", in ${locale}`, async () => {
      const mounted = await mountAt(ConvertPageHost, props, { locale, width: 1366 })
      await goToStep(mounted.root, 'colorByColor')
      await page.viewport(320, 640)
      await settleForMeasuring()

      const names = [...mounted.root.querySelectorAll<HTMLElement>('[data-testid="beads-row-name"]')]
      expect(names.length).toBeGreaterThan(0)
      for (const name of names) expect(name.getBoundingClientRect().height, name.textContent ?? '').toBeLessThanOrEqual(parseFloat(getComputedStyle(name).lineHeight) + 0.5)

      const pair = mounted.root.querySelector('.beads-table__pair')!.getBoundingClientRect()
      const row = mounted.root.querySelector('[data-testid="found-color"]')!
      const swatches = [...row.querySelectorAll('.found-color__swatch, .bead-swatch-chip')].map((swatch) => swatch.getBoundingClientRect())
      expect(pair.left).toBeCloseTo(swatches[0]!.left, 0)
      expect(pair.right).toBeGreaterThan(swatches[1]!.right)
    })
  }
})

// The found beads and Compare's picture are drawn on the canvas after the Project renderer, which leaves its grid
// transform on the context (ticket 0787): both must land on the beads as they are on screen, not scaled by the zoom.
describe('the preview’s overlays on the canvas', () => {
  /** A black wall round a red square, with a green patch in the top-right corner: wall and patch are the background. */
  const cornered = async () => {
    const data = new Uint8ClampedArray(40 * 40 * 4)
    for (let y = 0; y < 40; y += 1) {
      for (let x = 0; x < 40; x += 1) {
        const red = x >= 15 && x < 25 && y >= 15 && y < 25
        const green = x >= 32 && y < 8
        data.set(red ? [255, 0, 0, 255] : green ? [0, 255, 0, 255] : [0, 0, 0, 255], (y * 40 + x) * 4)
      }
    }
    return { width: 40, height: 40, data }
  }
  /** Every pixel 4 × 4 beads in its own color: a wide Width and Exact, where the converter opens smaller and on the
   * Bead's palette (ticket 0863). */
  const atEveryPixel = async (root: HTMLElement) => {
    await goToStep(root, 'grid')
    root.querySelector<HTMLElement>('[data-testid="convert-width-value"] button')!.click()
    await settleForMeasuring()
    const field = root.querySelector<HTMLInputElement>('[data-testid="convert-width-value"] input')!
    // Four beads a pixel of the 40 px picture.
    field.value = '160'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await goToStep(root, 'colors')
    root.querySelector<HTMLElement>('[data-testid="bead-choice-source"]')!.click()
    await settleForMeasuring()
    root.querySelector<HTMLElement>('[data-testid="bead-choice-source-option"][data-value="exact"]')!.click()
    await goToStep(root, 'background')
    await settleForMeasuring()
  }
  const topRightPixel = (root: HTMLElement) => {
    const canvas = root.querySelector<HTMLCanvasElement>('[data-testid="convert-image-canvas"]')!
    return Array.from(canvas.getContext('2d')!.getImageData(canvas.width - 4, 4, 1, 1).data)
  }

  /** The slider moved to a value, as a drag moves it; `held` leaves it in hand. */
  const take = async (root: HTMLElement, value: number, held = false) => {
    const slider = root.querySelector<HTMLInputElement>('[data-testid="convert-tolerance"] input')!
    slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    slider.value = String(value)
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    if (!held) window.dispatchEvent(new PointerEvent('pointerup'))
    await settleForMeasuring()
  }

  it('draws the found beads as the bare board, to the picture’s far corner, tinted while the slider is held', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: cornered }, { locale: 'en', width: 1366 })
    await atEveryPixel(mounted.root)
    // Flat art opens at 0: the bead is drawn.
    expect(topRightPixel(mounted.root)[1]).toBeGreaterThan(200)
    await take(mounted.root, 10, true)
    const [r, g, b] = topRightPixel(mounted.root)
    // `accent-2` is a teal: its green over its red.
    expect(g! - r!).toBeGreaterThan(60)
    expect(b! - r!).toBeGreaterThan(60)
    window.dispatchEvent(new PointerEvent('pointerup'))
    await settleForMeasuring()
    expect(topRightPixel(mounted.root).slice(0, 3)).toEqual([232, 227, 223])
  })

  it('keeps the patch under a tap of the Background tool, through the pointer, with Undo then on show', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: cornered }, { locale: 'en', width: 1366 })
    await atEveryPixel(mounted.root)
    const find = (testid: string) => mounted.root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)
    await take(mounted.root, 10)
    find('convert-tool-background')!.click()
    await settleForMeasuring()
    expect(find('convert-reset-marks')).toBeNull()
    const share = () => find('convert-background-found')!.textContent
    const before = share()
    // A tap on the green patch in the top-right corner, found with the wall: its patch is kept.
    const box = find('convert-image-box')!.getBoundingClientRect()
    const at = { clientX: box.right - 4, clientY: box.top + 4, bubbles: true, pointerId: 1 }
    find('convert-image-box')!.dispatchEvent(new PointerEvent('pointerdown', at))
    window.dispatchEvent(new PointerEvent('pointerup', at))
    await settleForMeasuring()
    expect(share()).not.toBe(before)
    expect(find('convert-reset-marks')).not.toBeNull()
    const [r, g, b] = topRightPixel(mounted.root)
    expect(g).toBeGreaterThan(200)
    expect(r! + b!).toBeLessThan(80)
  })

  it('shows the picture where the beads are while Compare is held', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: cornered }, { locale: 'en', width: 1366 })
    await atEveryPixel(mounted.root)
    const compare = mounted.root.querySelector<HTMLElement>('[data-testid="convert-compare"]')!
    await userEvent.hover(compare)
    compare.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 350))
    await settleForMeasuring()
    const [r, g, b] = topRightPixel(mounted.root)
    expect(g).toBeGreaterThan(200)
    expect(r! + b!).toBeLessThan(80)
    compare.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })

  it('leaves a removed background empty on the picture’s half (ticket 0909)', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: cornered }, { locale: 'en', width: 1366 })
    await atEveryPixel(mounted.root)
    const find = (testid: string) => mounted.root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!
    await take(mounted.root, 10)
    await goToStep(mounted.root, 'colors')
    find('convert-compare').click()
    await settleForMeasuring()
    const canvas = mounted.root.querySelector<HTMLCanvasElement>('[data-testid="convert-picture-canvas"]')!
    const pixel = (x: number, y: number) => Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data)
    // The black wall is the background: gone; the red square in the middle stays.
    expect(pixel(4, 4)[3]).toBe(0)
    expect(pixel(canvas.width / 2, canvas.height / 2)).toEqual([255, 0, 0, 255])
  })
})

// The stepped page (ticket 1353, ConvertImage card D1): from 600 px wide the panel stands at the right with the step
// footer across under both, every step's panel fitting in the longest wording too.
describe('Convert image, the stepped page', () => {
  const find = (root: HTMLElement, testid: string) => root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!
  const rect = (root: HTMLElement, testid: string) => find(root, testid).getBoundingClientRect()

  for (const [width, height] of [
    [1440, 900],
    [1180, 820],
    [820, 1180],
    [844, 390],
  ] as const) {
    for (const locale of ['en', 'longest'] as const) {
      it(`stands the panel right of the picture and fits every step at ${width} × ${height} in ${locale}`, async () => {
        const mounted = await mountAt(ConvertPageHost, props, { locale, width })
        await page.viewport(width, height)
        await pictureSet(mounted.root)
        await settleForMeasuring()
        const root = mounted.root
        for (const step of CONVERT_STEPS) {
          await goToStep(root, step)
          await settleForMeasuring()
          const preview = root.querySelector('.convert-page__preview')!.getBoundingClientRect()
          const panel = rect(root, 'convert-panel')
          const footer = rect(root, 'convert-step-footer')
          expect(preview.right, step).toBeLessThanOrEqual(panel.left + 1)
          expect(panel.bottom, step).toBeLessThanOrEqual(footer.top + 1)
          expect([footer.width, footer.bottom <= height], step).toEqual([width, true])
          const forward = rect(root, step === 'colorByColor' ? 'convert-image-create' : 'convert-next')
          expect(forward.right, step).toBeLessThanOrEqual(footer.right)
          // The bar's buttons stand whole inside it.
          const bar = rect(root, 'convert-preview-tools')
          for (const button of find(root, 'convert-preview-tools').querySelectorAll('button')) {
            const box = button.getBoundingClientRect()
            expect([box.left >= bar.left, box.right <= bar.right], step).toEqual([true, true])
          }
          expect(await fitProblems(`Convert image step ${step}`, locale, width)).toEqual([])
        }
      })
    }
  }

  it('shows every step’s number only where the six names don’t fit, keeping each name for a screen reader', async () => {
    const mounted = await mountAt(ConvertPageHost, props, { locale: 'longest', width: 820 })
    await page.viewport(820, 1180)
    await pictureSet(mounted.root)
    await settleForMeasuring()
    const footer = find(mounted.root, 'convert-step-footer')
    expect(footer.classList.contains('step-footer--numbers')).toBe(true)
    expect(footer.scrollWidth).toBeLessThanOrEqual(footer.clientWidth)
    expect(find(mounted.root, 'convert-step-colorByColor').getAttribute('aria-label')).toMatch(/^6 · /)
  })

  // Compare on (ticket 0909, DS-3): two equal halves split by a 1px line, the picture and the beads at one scale and in
  // the same place, the chips whole over them and the bar's buttons inside it, zoom and pan moving both.
  for (const [width, height] of [
    [1440, 900],
    [1180, 820],
  ] as const) {
    for (const locale of ['en', 'longest'] as const) {
      it(`sets the picture beside the beads at one scale at ${width} × ${height} in ${locale}`, async () => {
        const mounted = await mountAt(ConvertPageHost, props, { locale, width })
        await page.viewport(width, height)
        await goToStep(mounted.root, 'background')
        const root = mounted.root
        find(root, 'convert-compare').click()
        await settleForMeasuring()
        const preview = rect(root, 'convert-preview')
        const [left, right] = [rect(root, 'convert-half-picture'), rect(root, 'convert-half-beads')]
        expect(left.width).toBeCloseTo((preview.width - 1) / 2, 0)
        expect(right.width).toBeCloseTo(left.width, 0)
        const [picture, beads] = [rect(root, 'convert-picture-canvas'), rect(root, 'convert-image-canvas')]
        expect([picture.width, picture.height]).toEqual([beads.width, beads.height])
        const [pictureView, beadsView] = [...root.querySelectorAll('.convert-preview__viewport')].map((viewport) => viewport.getBoundingClientRect())
        expect(pictureView!.width).toBeCloseTo(beadsView!.width, 0)
        expect(picture.left - pictureView!.left).toBeCloseTo(beads.left - beadsView!.left, 0)
        expect(picture.top).toBeCloseTo(beads.top, 0)
        for (const chip of root.querySelectorAll<HTMLElement>('[data-testid="convert-chip"]')) {
          const box = chip.getBoundingClientRect()
          const half = chip.dataset.half === 'picture' ? pictureView! : beadsView!
          expect(box.left + box.width / 2).toBeCloseTo(half.left + half.width / 2, 0)
        }
        const bar = rect(root, 'convert-preview-tools')
        expect(bar.left + bar.width / 2).toBeCloseTo(preview.left + preview.width / 2, 0)
        expect(await fitProblems('Convert image page, Compare on', locale, width)).toEqual([])

        // Zoomed to 200%, a scroll of one half moves the other with it.
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', ctrlKey: true, cancelable: true }))
        await settleForMeasuring()
        find(root, 'convert-zoom-in').click()
        await settleForMeasuring()
        expect(find(root, 'convert-zoom-level').textContent).toMatch(/^200\s?%$/)
        expect(root.querySelectorAll('[data-testid="convert-zoom-chip"]')).toHaveLength(1)
        const viewports = [...root.querySelectorAll<HTMLElement>('.convert-preview__viewport')]
        viewports[1]!.scrollLeft = 40
        viewports[1]!.dispatchEvent(new Event('scroll'))
        await settleForMeasuring()
        expect(viewports[0]!.scrollLeft).toBe(viewports[1]!.scrollLeft)
      })
    }
  }

  it('holds Background and Beads | Picture in the bar under 1024 px, whole in the longest wording', async () => {
    const mounted = await mountAt(ConvertPageHost, props, { locale: 'longest', width: 1024 })
    await page.viewport(1024, 1366)
    await goToStep(mounted.root, 'background')
    await settleForMeasuring()
    const root = mounted.root
    expect(root.querySelector('[data-testid="convert-compare"]')).toBeNull()
    root.querySelector<HTMLElement>('[data-testid="convert-show"] [data-value="picture"]')!.click()
    await settleForMeasuring()
    const bar = rect(root, 'convert-preview-tools')
    for (const button of find(root, 'convert-preview-tools').querySelectorAll('button')) {
      const box = button.getBoundingClientRect()
      expect([box.left >= bar.left, box.right <= bar.right, box.top >= bar.top, box.bottom <= bar.bottom]).toEqual([true, true, true, true])
    }
    expect(await fitProblems('Convert image page, Picture chosen (portrait)', 'longest', 1024)).toEqual([])
  })

  it('stands the Colors list’s opened Change in view inside the panel at iPad size', async () => {
    const mounted = await mountAt(ConvertPageHost, props, { locale: 'en', width: 1180 })
    await page.viewport(1180, 820)
    await goToStep(mounted.root, 'colorByColor')
    find(mounted.root, 'found-color-remap').click()
    await new Promise((resolve) => setTimeout(resolve, 400))
    await settleForMeasuring()
    const picker = rect(mounted.root, 'found-color-picker')
    const list = mounted.root.querySelector('.convert-panel__scroll')!.getBoundingClientRect()
    expect([picker.top >= list.top - 1, picker.bottom <= list.bottom + 1]).toEqual([true, true])
    expect(await fitProblems('Convert image page (iPad)', 'en', 1180)).toEqual([])
  })

  it('sets the ways in with one height in one row, and fits the drop zone in the longest wording', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, start: { draft: props.start.draft } }, { locale: 'longest', width: 1180 })
    await page.viewport(1180, 820)
    await settleForMeasuring()
    const file = find(mounted.root, 'convert-choose-file').closest('label')!.getBoundingClientRect()
    const paste = rect(mounted.root, 'convert-paste')
    expect([paste.top, paste.height]).toEqual([file.top, file.height])
    expect(await fitProblems('Convert image page (no picture)', 'longest', 1180)).toEqual([])
  })
})

// The picture's file name has a line of its own (ticket 0929): one too long for it is cut in the middle, whole in its
// Tooltip, and the size under it never breaks inside its number.
describe('the Convert image picture row', () => {
  const big = async () => ({ width: 2400, height: 1800, data: new Uint8ClampedArray(2400 * 1800 * 4) })
  const mountWith = async (fileName: string, width: number) => {
    const file = new File(['x'], fileName, { type: 'image/png' })
    const mounted = await mountAt(ConvertPageHost, { ...props, start: { ...props.start, file }, decodeImage: big }, { locale: 'en', width })
    await pictureSet(mounted.root)
    await settleForMeasuring()
    return mounted.root.querySelector<HTMLElement>('[data-testid="convert-file-name"]')!
  }
  const oneLine = (el: HTMLElement) => expect(el.getBoundingClientRect().height, el.textContent ?? '').toBeLessThanOrEqual(parseFloat(getComputedStyle(el).lineHeight) + 0.5)

  for (const width of [1366, 1470]) {
    it(`keeps a camera's 27-character name whole on one line at ${width}px, with the size whole under it`, async () => {
      const name = await mountWith('IMG_20261113_142233_HDR.png', width)
      expect(name.textContent).toBe('IMG_20261113_142233_HDR.png')
      oneLine(name)
      expect(name.closest('.app-tooltip')).toBeNull()
      const size = document.querySelector<HTMLElement>('[data-testid="convert-picture-size"]')!
      expect(size.textContent).toBe('2400×1800 px')
      oneLine(size)
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
    })

    it(`cuts a name too long for its line in the middle at ${width}px, whole in its Tooltip`, async () => {
      const whole = 'IMG_20261113_142233_HDR_holiday_by_the_sea_with_grandma.png'
      const name = await mountWith(whole, width)
      oneLine(name)
      expect(name.textContent).toMatch(/^IMG_.+….+\.png$/)
      const line = name.closest<HTMLElement>('.convert-picture__name-line')!
      expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth)
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)

      const trigger = name.closest<HTMLElement>('.app-tooltip')!
      trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      await vi.waitFor(() => expect(trigger.querySelector('[data-testid="tooltip"]')!.textContent).toBe(whole))
    })
  }
})

// The crop on the picture (ticket 1341): a handle moves in picture pixels, never snapped to the beads.
describe('the Convert image Crop step', () => {
  const wide = async () => ({ width: 400, height: 300, data: new Uint8ClampedArray(400 * 300 * 4).fill(200) })

  it('moves a corner handle by less than one bead by exactly that many picture pixels', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: wide }, { locale: 'en', width: 1366 })
    await pictureSet(mounted.root)
    const find = (testid: string) => mounted.root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!
    await settleForMeasuring()

    // A bead is 400 px over 60 beads, 6.7 picture pixels: 5 px is under one.
    const perPixel = find('convert-crop-canvas').getBoundingClientRect().width / 400
    const lineWidth = () => find('convert-crop-line').getBoundingClientRect().width / perPixel
    expect(lineWidth()).toBeCloseTo(400, 0)
    const handle = find('convert-crop-bottomRight')
    const at = handle.getBoundingClientRect()
    const from = { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2, bubbles: true, pointerId: 1, button: 0 }
    handle.dispatchEvent(new PointerEvent('pointerdown', from))
    window.dispatchEvent(new PointerEvent('pointermove', { ...from, clientX: from.clientX - 5 * perPixel, pointerId: 1 }))
    await settleForMeasuring()
    window.dispatchEvent(new PointerEvent('pointerup', { ...from, clientX: from.clientX - 5 * perPixel, pointerId: 1 }))

    expect(lineWidth()).toBeCloseTo(395, 0)
  })

  it('moves a trimmed crop by a drag inside it, its size kept', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: wide }, { locale: 'en', width: 1366 })
    await pictureSet(mounted.root)
    const find = (testid: string) => mounted.root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)
    await settleForMeasuring()
    const perPixel = find('convert-crop-canvas')!.getBoundingClientRect().width / 400
    const line = () => {
      const canvas = find('convert-crop-canvas')!.getBoundingClientRect()
      const box = find('convert-crop-line')!.getBoundingClientRect()
      return [(box.left - canvas.left) / perPixel, (box.top - canvas.top) / perPixel, box.width / perPixel, box.height / perPixel].map(Math.round)
    }
    const drag = async (testid: string, dx: number, dy: number) => {
      const at = find(testid)!.getBoundingClientRect()
      const from = { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2, bubbles: true, pointerId: 1, button: 0 }
      const to = { ...from, clientX: from.clientX + dx * perPixel, clientY: from.clientY + dy * perPixel }
      find(testid)!.dispatchEvent(new PointerEvent('pointerdown', from))
      window.dispatchEvent(new PointerEvent('pointermove', to))
      window.dispatchEvent(new PointerEvent('pointerup', to))
      await settleForMeasuring()
    }

    // The whole picture has nowhere to go.
    expect(find('convert-crop-move')).toBeNull()
    await drag('convert-crop-bottomRight', -100, -100)
    await drag('convert-crop-move', 40, 30)
    expect(line()).toEqual([40, 30, 300, 200])
  })
})

// The Grid step's loupe (ticket 1380): it opens in the stage's margin beside the picture and stays there whatever the
// bead does, the bead always at its centre; only its grip moves it.
describe('the Grid step’s loupe', () => {
  const upright = async () => {
    const data = new Uint8ClampedArray(10 * 16 * 4)
    for (let i = 0; i < 10 * 16; i += 1) data.set(i % 2 ? [230, 55, 70, 255] : [47, 111, 219, 255], i * 4)
    return { width: 10, height: 16, data }
  }
  const box = (root: HTMLElement, testid: string) => root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.getBoundingClientRect()
  const middle = (rect: DOMRect) => ({ x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) })

  it('opens beside an upright picture, stays put as the bead moves, the bead at its centre, and moves by its grip', async () => {
    const mounted = await mountAt(ConvertPageHost, { ...props, decodeImage: upright }, { locale: 'en', width: 1440 })
    await page.viewport(1440, 900)
    const root = mounted.root
    await goToStep(root, 'grid')
    await settleForMeasuring()

    const picture = box(root, 'convert-image-box')
    const lens = box(root, 'convert-loupe')
    expect(lens.width).toBeCloseTo(264, 0)
    expect(lens.left >= picture.right || lens.right <= picture.left).toBe(true)

    const bead = root.querySelector<HTMLElement>('[data-testid="convert-grid-bead"]')!
    bead.focus()
    for (let press = 0; press < 3; press += 1) bead.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true }))
    await settleForMeasuring()
    expect(box(root, 'convert-loupe').toJSON()).toEqual(lens.toJSON())
    const inLens = middle(box(root, 'convert-loupe-bead'))
    const centre = middle(lens)
    expect(Math.abs(inLens.x - centre.x) + Math.abs(inLens.y - centre.y)).toBeLessThanOrEqual(2)

    root.querySelector<HTMLElement>('[data-testid="convert-loupe-grip"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await settleForMeasuring()
    expect(box(root, 'convert-loupe').top).toBeLessThan(lens.top)
  })
})
