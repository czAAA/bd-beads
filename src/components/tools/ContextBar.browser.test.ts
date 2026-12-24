import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { BEAD_CATALOG } from '../../domain/beads'
import { contrastRatio, mix, type Rgb } from '../../domain/color'
import { createProject } from '../../domain/createProject'
import { MIRROR_OFF, type MirrorSetting } from '../../domain/mirror'
import { mountAt } from '../../testUtils/browserFit'
import { MIRROR_CONTROLS, roomyMirrorBar } from '../../testUtils/contextBarHosts'
import { byTestid, hitAreaProblems } from '../../testUtils/hitAreas'
import { frameIdIn } from '../../testUtils/frameId'
import { paintAt } from '../../testUtils/layers'
import { settleForMeasuring } from '../../testUtils/textFitInPage'
import { tokenPx } from '../../testUtils/tokenPx'
import ContextBar from './ContextBar.vue'

// The Selection bar's and the Mirror bar's controls share one set of states (ticket 0753): hovered, pressed or "on", the
// icon or text stays readable on its fill. Measured in the page, where the shared icon button's own hover fill competes.

const empty = createProject({ technique: 'loom', beadId: BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!.id, name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } })
/** With a bead in it, so Copy and Fill are enabled. */
const project = paintAt(empty, [{ row: 0, column: 0 }], '#c0392b')
/** WCAG's contrast for text. */
const READABLE_CONTRAST = 4.5
const anchor = { box: { left: 40, top: 160, width: 100, height: 60 }, viewport: { width: 640, height: 640 } }
const setting: MirrorSetting = { ...MIRROR_OFF, axes: { leftRight: true, topBottom: false, radial: false }, place: { layer: 'canvas', area: { row: 0, column: 0, rows: 10, columns: 12 } } }
const mirrorProps = { project, pasteArmed: false, canRemoveLine: false, mirror: { setting, summary: '12×10', rect: { row: 0, column: 0, rows: 10, columns: 12 } }, mirrorAnchor: anchor }
const selectionProps = { project, pasteArmed: false, canRemoveLine: false, selectionSummary: '2×2', selection: { top: 0, left: 0, rows: 2, columns: 2, layer: frameIdIn(project) }, anchor }

/** A computed color, `rgb()`, `rgba()` or `color(srgb …)`, as 0–255 channels and an alpha. */
function parse(css: string): { rgb: Rgb; alpha: number } {
  const [r = 0, g = 0, b = 0, alpha = 1] = (css.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
  const scale = css.startsWith('color(') ? 255 : 1
  return { rgb: { r: r * scale, g: g * scale, b: b * scale }, alpha }
}

const over = (top: { rgb: Rgb; alpha: number }, base: Rgb) => mix(base, top.rgb, top.alpha)

/** The contrast between a control's text and its fill, laid over the bar's. */
function readability(control: Element, bar: Element): number {
  const style = getComputedStyle(control)
  const fill = over(parse(style.backgroundColor), parse(getComputedStyle(bar).backgroundColor).rgb)
  return contrastRatio(over(parse(style.color), fill), fill)
}

type BarProps = InstanceType<typeof ContextBar>['$props']

/** Mounts a bar and waits out the Selection bar's arming delay (ticket 499), while its buttons show disabled. */
async function mountBar(props: BarProps) {
  const mounted = await mountAt(ContextBar, props as unknown as Record<string, unknown>, { locale: 'en', width: 800 })
  if (props.selectionSummary) await vi.waitFor(() => expect(mounted.root.querySelector('[data-testid="context-bar-copy"]')?.getAttribute('aria-disabled')).toBeNull())
  return mounted
}

async function readable(props: BarProps, selectors: string[]) {
  const { root } = await mountBar(props)
  const bar = root.querySelector('.context-bar')!
  for (const selector of selectors) {
    const control = root.querySelector(selector)!
    expect(control, selector).not.toBeNull()
    expect(readability(control, bar), `${selector} at rest`).toBeGreaterThan(READABLE_CONTRAST)
    await userEvent.hover(control)
    await settleForMeasuring()
    expect(readability(control, bar), `${selector} hovered`).toBeGreaterThan(READABLE_CONTRAST)
    await userEvent.unhover(control)
  }
}

/** A hovered control's fill, once the bar is mounted. */
async function hoveredFill(root: HTMLElement, selector: string) {
  const control = root.querySelector(selector)!
  await userEvent.hover(control)
  await settleForMeasuring()
  const background = getComputedStyle(control).backgroundColor
  await userEvent.unhover(control)
  return background
}

describe('ContextBar states', () => {
  it('keeps every Mirror bar control readable at rest and on hover, the chips that are on and the chosen Mode included', async () => {
    await readable(mirrorProps, [
      '[data-testid="mirror-bar-mode-mirror"]',
      '[data-testid="mirror-bar-mode-repeat"]',
      '[data-testid="mirror-bar-axis-leftRight"]',
      '[data-testid="mirror-bar-axis-topBottom"]',
      '[data-testid="mirror-bar-leftRight-more"]',
      '[data-testid="mirror-bar-close"]',
    ])
  })

  it('keeps the Selection bar buttons readable on hover', async () => {
    await readable(selectionProps, ['[data-testid="context-bar-copy"]', '[data-testid="context-bar-fill"]', '[data-testid="context-bar-replace-color"]'])
    await readable({ ...selectionProps, replacing: true }, ['[data-testid="context-bar-replace-color"]'])
  })

  it('never folds Replace color, and folds as much more as its colors take (ticket 1471)', async () => {
    const colors = ['#aa0000', '#00aa00', '#0000aa', '#aaaa00']
    const painted = colors.reduce((held, color, column) => paintAt(held, [{ row: 0, column }], color), empty)
    const { root } = await mountBar({ ...selectionProps, project: painted, selection: { ...selectionProps.selection!, columns: 4 }, anchor: { ...anchor, viewport: { width: 320, height: 640 } } })
    const bar = root.querySelector<HTMLElement>('[data-testid="context-bar"]')!
    await vi.waitFor(() => expect(root.querySelector('[data-testid="context-bar-more"]')).not.toBeNull())
    expect(root.querySelector<HTMLElement>('[data-testid="context-bar-replace-color"]')!.offsetWidth).toBeGreaterThan(tokenPx(document.body, '--selbar-height') * 2)
    expect(bar.offsetWidth).toBeLessThanOrEqual(320 - 2 * 8)
    expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth + 1)
  })

  it('fades a hovered Mirror control the way a Selection button fades', async () => {
    const copy = await mountBar(selectionProps)
    const fade = await hoveredFill(copy.root, '[data-testid="context-bar-copy"]')
    copy.unmount()
    const { root } = await mountBar(mirrorProps)
    for (const testid of ['mirror-bar-close', 'mirror-bar-mode-repeat', 'mirror-bar-axis-topBottom']) {
      expect(await hoveredFill(root, `[data-testid="${testid}"]`), testid).toBe(fade)
    }
  })

  it('keeps the Mirror bar one row where it cannot fit, its readout dropped and the rest scrolled to (ticket 0771)', async () => {
    const both: MirrorSetting = { ...setting, axes: { leftRight: true, topBottom: true, radial: false } }
    const { root } = await mountAt(ContextBar, { ...mirrorProps, mirror: { ...mirrorProps.mirror, setting: both } }, { locale: 'en', width: 240 })
    const bar = root.querySelector<HTMLElement>('[data-testid="mirror-bar"]')!
    await vi.waitFor(() => expect(bar.classList).toContain('context-bar--scrolls'))
    const close = root.querySelector<HTMLElement>('[data-testid="mirror-bar-close"]')!
    const middle = (control: Element) => {
      const box = control.getBoundingClientRect()
      return box.top + box.height / 2
    }
    for (const testid of ['mirror-bar-mode-mirror', 'mirror-bar-axis-topBottom']) expect(middle(root.querySelector(`[data-testid="${testid}"]`)!), testid).toBeCloseTo(middle(close), 0)
    expect(root.querySelector<HTMLElement>('[data-testid="context-bar-size"]')!.offsetParent).toBeNull()
    close.focus()
    expect(bar.scrollLeft).toBeGreaterThan(0)
  })

  it('lays the Mirror bar under the Selection bar where the two meet, until it takes focus (ticket 0809)', async () => {
    const { root } = await mountAt(ContextBar, mirrorProps, { locale: 'en', width: 800 })
    const bar = root.querySelector<HTMLElement>('[data-testid="mirror-bar"]')!
    const selectionBar = (await mountBar(selectionProps)).root.querySelector<HTMLElement>('[data-testid="context-bar"]')!
    expect(Number(getComputedStyle(bar).zIndex)).toBeLessThan(Number(getComputedStyle(selectionBar).zIndex))
    root.querySelector<HTMLElement>('[data-testid="mirror-bar-close"]')!.focus()
    expect(Number(getComputedStyle(bar).zIndex)).toBe(Number(getComputedStyle(selectionBar).zIndex))
  })
})

// With a mouse the Mirror bar's segments, chips and count buttons answer at least `hit-min`, none over another (ticket
// 0962); on touch, `ContextBar.touch.browser.test.ts`.
describe('ContextBar hit areas with a mouse (ticket 0962)', () => {
  it('gives every Mirror bar control at least the smallest hit size, none over another', async () => {
    expect(matchMedia('(pointer: coarse)').matches).toBe(false)
    const { root } = await mountAt(roomyMirrorBar, {}, { locale: 'en', width: 1280 })
    expect(root.querySelector('.context-bar--scrolls')).toBeNull()
    expect(hitAreaProblems(byTestid(root, MIRROR_CONTROLS), tokenPx(document.body, '--hit-min'))).toEqual([])
  })
})

describe('Rotate\'s copy', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`stands its button exactly over the one pressed, lifted over the bar (${theme})`, async () => {
      document.documentElement.dataset.theme = theme
      try {
        const { root, unmount } = await mountBar(selectionProps)
        // The box the canvas places the bar in is positioned, as the selection layer is.
        root.style.position = 'relative'
        await settleForMeasuring()
        const button = root.querySelector('[data-testid="context-bar-rotate"]')!
        const pressed = button.getBoundingClientRect()
        await userEvent.click(button)
        await vi.waitFor(() => expect(root.querySelector('[data-testid="context-bar-rotate-copy"]')).not.toBeNull())
        const copy = root.querySelector('[data-testid="context-bar-rotate-copy"]')!
        const copied = copy.querySelector('button')!.getBoundingClientRect()
        expect([copied.left, copied.top, copied.width, copied.height]).toEqual([pressed.left, pressed.top, pressed.width, pressed.height])
        expect(Number(getComputedStyle(copy).zIndex)).toBeGreaterThan(Number(getComputedStyle(root.querySelector('.context-bar')!).zIndex))
        unmount()
      } finally {
        delete document.documentElement.dataset.theme
      }
    })
  }
})

// Fits the box (ticket 1206): where not every item fits beside the size, the size leaves the bar for a chip above it and
// what still doesn't fit goes under "…", which is never cut off.
describe('the Selection bar on a narrow screen', () => {
  const narrow = { ...selectionProps, selectActive: true, hasClipboard: true, longSize: '128×96 ≈ 16.3 × 12.2 cm', anchor: { box: { left: 40, top: 160, width: 200, height: 120 }, viewport: { width: 260, height: 640 } } }

  it('keeps the bar and its "…" inside the box, with the size as a chip', async () => {
    const { root } = await mountAt(ContextBar, { ...narrow, selectionSummary: narrow.longSize } as unknown as Record<string, unknown>, { locale: 'en', width: 260 })
    await vi.waitFor(() => expect(root.querySelector('[data-testid="context-bar-copy"]')?.getAttribute('aria-disabled')).toBeNull())
    await settleForMeasuring()
    const bar = root.querySelector('.context-bar')!
    const box = bar.getBoundingClientRect()
    expect(box.right).toBeLessThanOrEqual(260 - 8 + 0.5)
    expect(box.left).toBeGreaterThanOrEqual(8 - 0.5)
    const more = root.querySelector('[data-testid="context-bar-more"]')!.getBoundingClientRect()
    expect(more.right).toBeLessThanOrEqual(box.right + 0.5)
    const chip = root.querySelector('.context-bar__size--chip')!
    expect(chip.textContent).toBe(narrow.longSize)
    expect(chip.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.top)
  })

  it('leaves the size in the bar where everything fits', async () => {
    const { root } = await mountAt(ContextBar, selectionProps as unknown as Record<string, unknown>, { locale: 'en', width: 800 })
    await settleForMeasuring()
    expect(root.querySelector('.context-bar__size--chip')).toBeNull()
    expect(root.querySelector('[data-testid="context-bar-more"]')).toBeNull()
  })

  it('puts the chip below the bar where the box has no room above it', async () => {
    const top = { ...narrow, selectionSummary: narrow.longSize, anchor: { ...narrow.anchor, box: { left: 40, top: 0, width: 200, height: 120 } } }
    const { root } = await mountAt(ContextBar, top as unknown as Record<string, unknown>, { locale: 'en', width: 260 })
    await vi.waitFor(() => expect(root.querySelector('[data-testid="context-bar-copy"]')?.getAttribute('aria-disabled')).toBeNull())
    await settleForMeasuring()
    const bar = root.querySelector('.context-bar')!.getBoundingClientRect()
    expect(root.querySelector('.context-bar__size--chip')!.getBoundingClientRect().top).toBeGreaterThanOrEqual(bar.bottom)
  })
})
