import { describe, expect, it, vi } from 'vitest'
import CanvasStrip from './CanvasStrip.vue'
import { createProject } from '../../domain/createProject'
import { FIT_LOCALES, FIT_WIDTHS, inShell, mountAt, resizeTo } from '../../testUtils/browserFit'
import { stripClashes } from '../../testUtils/stripClashes'
import { settleForMeasuring } from '../../testUtils/textFitInPage'

// On a phone the strip is wider than the screen (ticket 0843, F-06-02): Export stays whole at its right end, the edge
// where the other controls are cut fades, and a swipe scrolls them. Measured in the strip's own shell, as the app has it.
const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } })
const props = { project, rulers: true, referenceImage: 'shown' as const, canUndo: true, canRedo: true, zoomPercent: 125 }
const InShell = inShell(CanvasStrip, props)

const rectOf = (root: HTMLElement, selector: string): DOMRect => root.querySelector<HTMLElement>(selector)!.getBoundingClientRect()
const scroller = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>('[data-testid="canvas-strip-scroller"]')!

describe('CanvasStrip on a phone (ticket 0843)', () => {
  it.each([390, 320])('keeps Export whole at the strip\'s right end at %ipx, fades the cut edge, and a swipe scrolls the rest', async (width) => {
    const { root } = await mountAt(InShell, {}, { locale: 'en', width })
    const strip = rectOf(root, '[data-testid="canvas-strip"]')
    const exportButton = rectOf(root, '[data-testid="strip-export"]')
    const undo = rectOf(root, '[data-testid="strip-undo"]')
    const redo = rectOf(root, '[data-testid="strip-redo"]')

    expect(exportButton.left).toBeGreaterThanOrEqual(0)
    expect(exportButton.right).toBeLessThanOrEqual(Math.min(strip.right, window.innerWidth))
    expect(exportButton.width).toBeGreaterThan(0)
    const row = scroller(root)
    expect(row.scrollWidth).toBeGreaterThan(row.clientWidth)
    expect(row.dataset.cut).toBe('end')
    expect(getComputedStyle(row).maskImage).not.toBe('none')
    // The cue: a chevron at the cut edge, and Language pinned outside the row, before Export.
    expect(root.querySelector('[data-testid="strip-more-end"]')).not.toBeNull()
    expect(row.contains(root.querySelector('[data-testid="language-switcher"]'))).toBe(false)
    expect(rectOf(root, '[data-testid="language-switcher"]').right).toBeLessThanOrEqual(exportButton.left)

    // A press on the chevron scrolls the row towards that end.
    root.querySelector<HTMLElement>('[data-testid="strip-more-end"]')!.click()
    await vi.waitFor(() => expect(row.scrollLeft).toBeGreaterThan(0))
    row.scrollLeft = 8
    row.dispatchEvent(new Event('scroll'))
    await settleForMeasuring()
    expect(row.dataset.cut).toBe('both')

    row.scrollLeft = row.scrollWidth
    row.dispatchEvent(new Event('scroll'))
    await settleForMeasuring()
    expect(row.dataset.cut).toBe('start')
    expect(rectOf(root, '[data-testid="zoom-reset"]').right).toBeLessThanOrEqual(exportButton.left)
    expect(rectOf(root, '[data-testid="strip-export"]')).toEqual(exportButton)
    // Undo and Redo stay put and whole before the scrolling row, as Export does after it.
    expect(rectOf(root, '[data-testid="strip-undo"]')).toEqual(undo)
    expect(rectOf(root, '[data-testid="strip-redo"]')).toEqual(redo)
    expect(redo.right).toBeLessThanOrEqual(row.getBoundingClientRect().left)
    expect(undo.left).toBeGreaterThanOrEqual(0)
  })

  it('is unchanged on tablets and laptops: nothing cut, nothing faded, Export last in the right corner', async () => {
    const { root } = await mountAt(InShell, {}, { locale: 'en', width: 800 })
    for (const width of [800, 1024, 1280]) {
      await resizeTo(width)
      const row = scroller(root)
      expect(row.scrollWidth, `${width}px`).toBeLessThanOrEqual(row.clientWidth)
      expect(row.dataset.cut, `${width}px`).toBe('none')
      expect(getComputedStyle(row).maskImage, `${width}px`).toBe('none')
      expect(rectOf(root, '[data-testid="zoom-reset"]').right, `${width}px`).toBeLessThanOrEqual(rectOf(root, '[data-testid="strip-export"]').left)
    }
  })
})

// The Project button shows the open Project's name (ticket 0858): one line, cut with an ellipsis, never into the Brand
// on a laptop, and hidden with the other words on a phone, so Export keeps its corner.
describe('CanvasStrip Project name (ticket 0858)', () => {
  const named = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'A sunflower bracelet for my grandmother', size: { width: 12, height: 12, unit: 'beads' } })
  const longName = { ...props, project: named }
  const LongInShell = inShell(CanvasStrip, longName)

  it.each(['en', 'longest'] as const)('cuts a long name before it reaches the Brand from 1024px up, in %s', async (locale) => {
    const { root } = await mountAt(LongInShell, {}, { locale, width: 1024 })
    for (const width of [1024, 1280]) {
      await resizeTo(width)
      const name = root.querySelector<HTMLElement>('[data-testid="strip-project"] .canvas-strip__label')!
      expect(name.getBoundingClientRect().height, `${width}px`).toBeLessThan(24)
      expect(name.scrollWidth, `${width}px`).toBeGreaterThan(name.clientWidth)
      expect(rectOf(root, '[data-testid="strip-project"]').right, `${width}px`).toBeLessThanOrEqual(rectOf(root, '[data-testid="canvas-brand"]').left)
    }
  })

  it('keeps Export whole at 390px with a long name', async () => {
    const { root } = await mountAt(LongInShell, {}, { locale: 'en', width: 390 })
    const exportButton = rectOf(root, '[data-testid="strip-export"]')
    expect(exportButton.right).toBeLessThanOrEqual(Math.min(rectOf(root, '[data-testid="canvas-strip"]').right, window.innerWidth))
    expect(rectOf(root, '[data-testid="strip-project"]').width).toBeLessThan(60)
  })
})

describe('CanvasStrip save dot (ticket 1192)', () => {
  it.each([800, 1280])("sits on the Project icon's top-right corner at %ipx", async (width) => {
    const { root } = await mountAt(inShell(CanvasStrip, { ...props, saveNote: true }), {}, { locale: 'en', width })
    const icon = rectOf(root, '[data-testid="strip-project"] svg')
    const dot = rectOf(root, '[data-testid="strip-project-dot"]')
    expect(Math.abs((dot.left + dot.right) / 2 - icon.right)).toBeLessThanOrEqual(1)
    expect(Math.abs((dot.top + dot.bottom) / 2 - icon.top)).toBeLessThanOrEqual(1)
  })
})

describe('CanvasStrip slots (ticket 1244)', () => {
  const pages = [['the editor', props], ['Convert image', { page: 'convert-image' as const }]] as const
  it.each(pages.flatMap(([name, pageProps]) => FIT_LOCALES.map((locale) => [name, locale, pageProps] as const)))('draws nothing over anything else on %s in %s', async (_name, locale, pageProps) => {
    const { root } = await mountAt(inShell(CanvasStrip, pageProps), {}, { locale, width: 320, text: false })
    for (const width of [...FIT_WIDTHS, 480, 600, 744]) {
      await resizeTo(width)
      expect(stripClashes(root.querySelector('[data-testid="canvas-strip"]')!), `${width}px`).toEqual([])
    }
  })
})

// The editor's strip gives up its words, one by one, only as far as its tools need to all show, then lines up from
// the left with a divider between its sections (CanvasStrip card, Room).
describe('CanvasStrip fit', () => {
  const named = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Sunflower bracelet', size: { width: 12, height: 12, unit: 'beads' } })
  const InFit = inShell(CanvasStrip, { ...props, project: named })
  const ORDER = ['menu-word', 'wordmark', 'language-code', 'coffee', 'compact', 'logo', 'tight']
  const part = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector)!
  const dropped = (root: HTMLElement) => (part(root, '[data-testid="canvas-strip"]').dataset.fit ?? '').split(' ').filter(Boolean)
  const shown = (el: Element) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 1

  it('shows every word where there is room', async () => {
    const { root } = await mountAt(InFit, {}, { locale: 'en', width: 1280 })
    expect(dropped(root)).toEqual([])
    for (const selector of ['[data-testid="strip-menu"] .canvas-strip__label', '.canvas-strip__project-name', '.canvas-strip__wordmark', '.panel-picker__value', '[data-testid="strip-coffee"]']) {
      expect(shown(part(root, selector)), selector).toBe(true)
    }
  })

  it.each(['en', 'longest'] as const)('gives up one thing at a time in order, scrolling only once all are given up, in %s', async (locale) => {
    const { root } = await mountAt(InFit, {}, { locale, width: 1280 })
    let before = 0
    for (let width = 1280; width >= 320; width -= 20) {
      await resizeTo(width)
      const steps = dropped(root)
      expect(steps, `${width}px`).toEqual(ORDER.slice(0, steps.length))
      expect(steps.length, `${width}px`).toBeGreaterThanOrEqual(before)
      before = steps.length
      const row = scroller(root)
      if (steps.length < ORDER.length) expect(row.scrollWidth, `${width}px`).toBeLessThanOrEqual(row.clientWidth + 1)
      expect(stripClashes(part(root, '[data-testid="canvas-strip"]')), `${width}px`).toEqual([])
    }
    // And back: widening gives everything back.
    await resizeTo(1280)
    expect(dropped(root)).toEqual([])
  })

  it('puts the logo before Menu as soon as the wordmark goes, coffee staying between the two sides', async () => {
    const { root } = await mountAt(InFit, {}, { locale: 'en', width: 1280 })
    let width = 1280
    while (!dropped(root).includes('wordmark') && width > 320) await resizeTo((width -= 10))
    expect(dropped(root)).not.toContain('coffee')
    const brand = rectOf(root, '[data-testid="canvas-brand"]')
    expect(brand.width).toBeGreaterThan(0)
    expect(brand.right).toBeLessThanOrEqual(rectOf(root, '[data-testid="strip-menu"]').left)
    const coffee = rectOf(root, '[data-testid="strip-coffee"]')
    expect(coffee.left).toBeGreaterThanOrEqual(rectOf(root, '[data-testid="strip-project"]').right)
    expect(coffee.right).toBeLessThanOrEqual(rectOf(root, '[data-testid="strip-undo"]').left)
  })

  it('lines up from the left in compact: the logo before Menu, no coffee, one divider between Project and Undo', async () => {
    const { root } = await mountAt(InFit, {}, { locale: 'en', width: 1280 })
    let width = 1280
    while (!dropped(root).includes('compact') && width > 320) await resizeTo((width -= 10))
    expect(dropped(root)).not.toContain('logo')
    const brand = rectOf(root, '[data-testid="canvas-brand"]')
    const menu = rectOf(root, '[data-testid="strip-menu"]')
    expect(brand.right).toBeLessThanOrEqual(menu.left)
    expect(shown(part(root, '[data-testid="strip-coffee"]'))).toBe(false)
    const divider = rectOf(root, '.canvas-strip__section--start')
    const gapBefore = divider.left - rectOf(root, '[data-testid="strip-project"]').right
    const gapAfter = rectOf(root, '[data-testid="strip-undo"]').left - divider.right
    expect(gapBefore).toBeLessThanOrEqual(3)
    expect(gapAfter).toBeLessThanOrEqual(3)
    // Free room is shared between the sections' dividers, none left at the end.
    expect(rectOf(root, '[data-testid="canvas-strip"]').right - rectOf(root, '[data-testid="strip-export"]').right).toBeLessThanOrEqual(16)
  })

  it('drops the logo before it lets the tools scroll', async () => {
    const { root } = await mountAt(InFit, {}, { locale: 'en', width: 320 })
    expect(dropped(root)).toEqual(ORDER)
    expect(shown(part(root, '[data-testid="canvas-brand"]'))).toBe(false)
  })
})
