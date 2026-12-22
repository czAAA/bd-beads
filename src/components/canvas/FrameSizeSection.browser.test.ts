import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createProject } from '../../domain/createProject'
import { fillBlanks } from '../../domain/fillBlanks'
import { en } from '../../i18n/en'
import { mountAt } from '../../testUtils/browserFit'
import { settleForMeasuring } from '../../testUtils/textFitInPage'
import { frameIdIn } from '../../testUtils/frameId'
import { withLayers } from '../../testUtils/layerFields'
import FrameSizeSection from './FrameSizeSection.vue'
import { spyFrameActions } from '../../testUtils/frameActions'

// An edge whose name has no room in its cell keeps its glyph, and the name moves to the glyph's Tooltip, opened by a tap
// as by hover; given room again the name comes back (ticket 0864).
const project = withLayers(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } }), {
  frame: { row: 2, column: 3, rows: 6, columns: 5, technique: 'loom' as const, beads: {} },
})
const EDGES = ['top', 'bottom', 'left', 'right'] as const

/** The Frame panel in a box of the given width, which the test changes. */
const inBox = defineComponent({ setup: () => () => h('div', { class: 'box', style: { width: '90px' } }, [h(FrameSizeSection, { project, frame: frameIdIn(project), actions: spyFrameActions() })]) })

const nameOf = (root: HTMLElement, edge: (typeof EDGES)[number]) => root.querySelector<HTMLElement>(`[data-testid="frame-size-cell-${edge}"] [data-fit-label]`)!
const glyphOf = (root: HTMLElement, edge: (typeof EDGES)[number]) => root.querySelector<HTMLElement>(`[data-testid="frame-edge-${edge}-glyph"]`)!

describe('FrameSizeSection edge names', () => {
  it('moves a name with no room into its glyph’s Tooltip, and back once there is room', async () => {
    const { root } = await mountAt(inBox, {}, { locale: 'en', width: 320 })
    await vi.waitFor(() => expect(EDGES.filter((edge) => getComputedStyle(nameOf(root, edge)).visibility === 'hidden')).toEqual([...EDGES]))
    for (const edge of EDGES) expect(glyphOf(root, edge).classList).toContain('app-tooltip')

    glyphOf(root, 'left').click()
    const bubble = glyphOf(root, 'left').querySelector<HTMLElement>('[data-testid="tooltip"]')!
    await vi.waitFor(() => expect(getComputedStyle(bubble).display).not.toBe('none'))
    expect(bubble.textContent?.trim()).toBe(en.frame.edgeName.left)

    root.querySelector<HTMLElement>('.box')!.style.width = '300px'
    await settleForMeasuring()
    await vi.waitFor(() => expect(EDGES.filter((edge) => getComputedStyle(nameOf(root, edge)).visibility === 'hidden')).toEqual([]))
    for (const edge of EDGES) expect(glyphOf(root, edge).classList).not.toContain('app-tooltip')
  })
})

// Each edge's − | + is one joined control with `radius-md` outer ends and a square shared seam. Each button sits in its
// own Tooltip wrapper, so neither is shaped by being the pair's first or last child (ticket 0878).
describe('FrameSizeSection edge steppers', () => {
  it('rounds only the outer ends of each − | + pair', async () => {
    const { root } = await mountAt(inBox, {}, { locale: 'en', width: 320 })
    // The case that broke the old shaping: both buttons in Tooltip wrappers.
    expect(root.querySelectorAll('.frame-size__pair > .app-button-wrap')).toHaveLength(EDGES.length * 2)
    const probe = root.appendChild(Object.assign(document.createElement('div'), { style: 'border-radius: var(--radius-md)' }))
    const radiusMd = getComputedStyle(probe).borderTopLeftRadius
    probe.remove()
    expect(radiusMd).not.toBe('0px')
    for (const edge of EDGES) {
      const minus = getComputedStyle(root.querySelector(`[data-testid="frame-edge-${edge}-in"]`)!)
      const plus = getComputedStyle(root.querySelector(`[data-testid="frame-edge-${edge}-out"]`)!)
      expect([minus.borderTopLeftRadius, minus.borderBottomLeftRadius, minus.borderTopRightRadius, minus.borderBottomRightRadius]).toEqual([radiusMd, radiusMd, '0px', '0px'])
      expect([plus.borderTopLeftRadius, plus.borderBottomLeftRadius, plus.borderTopRightRadius, plus.borderBottomRightRadius]).toEqual(['0px', '0px', radiusMd, radiusMd])
    }
  })
})

// Typed on the real keyboard, a size takes whole numbers only: the point and what follows it are refused at the key, so
// "12.5" is 12, never 125; a fourth digit is refused, and the range shows under the field (ticket 0978).
describe('FrameSizeSection size fields typed (ticket 0978)', () => {
  it('takes "12.5" as 12 and "5000" as 500, saying the range, which goes with the next valid entry', async () => {
    const sizes: [number, number][] = []
    const panel = defineComponent({ setup: () => () => h('div', { style: { width: '360px' } }, [h(FrameSizeSection, { project, frame: frameIdIn(project), actions: { ...spyFrameActions(), resize: (columns, rows) => sizes.push([columns, rows]) } })]) })
    const { root } = await mountAt(panel, {}, { locale: 'en', width: 390 })
    const width = root.querySelector<HTMLInputElement>('[data-testid="frame-size-width"]')!
    const range = () => root.querySelector('[data-testid="frame-width-range"]')
    width.focus()
    width.select()
    await userEvent.keyboard('12.5{Enter}')
    expect(sizes).toEqual([[12, 6]])
    expect(range()?.textContent?.trim()).toBe(fillBlanks(en.frame.widthRange, { min: 4, max: 999 }))
    width.select()
    await userEvent.keyboard('-5000')
    expect(width.value).toBe('500')
    expect(range()).not.toBeNull()
    width.select()
    await userEvent.keyboard('40')
    await expect.poll(() => range()).toBeNull()
  })
})
