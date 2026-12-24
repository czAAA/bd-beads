import { frameIdIn } from '../../testUtils/frameId'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ContextBar from './ContextBar.vue'
import { BEAD_CATALOG } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import { moveToRow } from '../../domain/rowProgress'
import { paintAt } from '../../testUtils/layers'
import { withFrame } from '../../testUtils/withFrame'
import { fillBlanks } from '../../domain/fillBlanks'
import type { Selection } from '../../domain/selection'
import { en } from '../../i18n/en'
import AppMenuItem from '../ui/AppMenuItem.vue'
import { FakeResizeObserver } from '../../testUtils/fakeResizeObserver'
import { fakeTimers } from '../../testUtils/fakeClock'
import { frameOf } from '../../domain/layerRecord'
import { withFrameSheet } from '../../domain/frameSheet'
import { MIRROR_OFF, mirrorFit, mirrorReach, type MirrorMode } from '../../domain/mirror'
import type { Technique } from '../../domain/weave'
import IconButton from '../ui/IconButton.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import { AREA_BAR_GAP_PX } from '../../rendering/frameHandles'

const project = createProject({ technique: 'loom', beadId: BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!.id, size: { width: 15, height: 30, unit: 'mm' } })
const noFrame = withFrame(project, undefined, frameIdIn(project))
const drawn = paintAt(noFrame, [{ row: 0, column: 0 }], '#e63746')
const selection = { top: 0, left: 0, rows: 2, columns: 2 }
const arm = () => vi.advanceTimersByTimeAsync(350)

describe('ContextBar', () => {
  beforeEach(() => fakeTimers())

  it('is absent with neither a Selection nor an armed paste', () => {
    const wrapper = mount(ContextBar, { props: { project, pasteArmed: false, canRemoveLine: false } })
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)
  })

  it('has no standalone Select all with the Select tool and no Selection (ticket 439)', () => {
    const wrapper = mount(ContextBar, { props: { project, pasteArmed: false, canRemoveLine: false, selectActive: true } })
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)
  })

  it('offers Select all after Replace color once there is a Selection, and it emits', async () => {
    const wrapper = mount(ContextBar, { props: { project, pasteArmed: false, canRemoveLine: false, selectActive: true, selectionSummary: '2×2' } })
    const second = wrapper.findAll('button[data-testid]')[1]!
    expect(second.attributes('data-testid')).toBe('context-bar-select-all')
    await arm()
    await second.trigger('click')
    expect(wrapper.emitted('select-all')).toHaveLength(1)
  })

  it('shows the size readout, then Replace color, Copy, Cut, Add to Shelf, Fill, Frame, Rotate, Mirror, Export and Clear selection, icon-only', async () => {
    const wrapper = mount(ContextBar, {
      props: { project: drawn, selection, selectionSummary: '3×5 ≈ 0.5 × 0.8 cm', pasteArmed: false, canRemoveLine: false },
    })
    await arm()

    expect(wrapper.get('[data-testid="context-bar-size"]').text()).toBe('3×5 ≈ 0.5 × 0.8 cm')
    const ids = wrapper.findAll('button[data-testid]').map((button) => button.attributes('data-testid'))
    expect(ids).toEqual(['context-bar-move', 'context-bar-replace-color', 'context-bar-copy', 'context-bar-cut', 'context-bar-add-to-shelf', 'context-bar-fill', 'context-bar-frame', 'context-bar-rotate', 'context-bar-mirror-selection', 'context-bar-export', 'context-bar-clear'])
    for (const id of ids) expect(wrapper.get(`[data-testid="${id}"]`).text(), id).toBe('')
    expect(wrapper.get('[data-testid="context-bar-copy"]').attributes('aria-label')).toBe('Copy')
    expect(wrapper.get('[data-testid="context-bar-clear"]').attributes('aria-label')).toBe('Remove selected beads')
    expect(wrapper.find('[data-testid="context-bar-paste"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="context-bar-remove-line"]').exists()).toBe(false)

    for (const [id, event] of [['replace-color', 'replace-color'], ['copy', 'copy'], ['cut', 'cut'], ['fill', 'fill'], ['frame', 'frame'], ['clear', 'clear-selection']]) {
      await wrapper.get(`[data-testid="context-bar-${id}"]`).trigger('click')
      expect(wrapper.emitted(event), id).toHaveLength(1)
    }
  })

  it('offers Paste after Cut only while the clipboard holds something; it emits paste (ticket 447)', async () => {
    const wrapper = mount(ContextBar, { props: { project: noFrame, selectionSummary: '1×1', pasteArmed: false, canRemoveLine: false, hasClipboard: true } })

    const ids = wrapper.findAll('button[data-testid]').map((button) => button.attributes('data-testid'))
    expect(ids.slice(1, 4)).toEqual(['context-bar-copy', 'context-bar-cut', 'context-bar-paste'])
    await arm()
    await wrapper.get('[data-testid="context-bar-paste"]').trigger('click')
    expect(wrapper.emitted('paste')).toHaveLength(1)

    await wrapper.setProps({ hasClipboard: false })
    expect(wrapper.find('[data-testid="context-bar-paste"]').exists()).toBe(false)
  })

  it('disables Fill, with its reason, until a color is chosen (ticket 415)', async () => {
    const wrapper = mount(ContextBar, { props: { project, selectionSummary: '1×1', pasteArmed: false, canRemoveLine: false, hasPaintColor: false } })

    const fill = wrapper.get('[data-testid="context-bar-fill"]')
    expect(fill.attributes('aria-disabled')).toBe('true')
    await fill.trigger('click')
    expect(wrapper.emitted('fill')).toBeUndefined()
  })

  it('shows disabled with no Tooltip for 350 ms after each new Selection, then enables; a moved Selection restarts it (ticket 499)', async () => {
    const wrapper = mount(ContextBar, { props: { project: drawn, selection, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false } })
    const copy = () => wrapper.get('[data-testid="context-bar-copy"]')

    expect(copy().attributes('aria-disabled')).toBe('true')
    await vi.advanceTimersByTimeAsync(349)
    expect(copy().attributes('aria-disabled')).toBe('true')
    await vi.advanceTimersByTimeAsync(1)
    expect(copy().attributes('aria-disabled')).toBeUndefined()

    await wrapper.setProps({ selection: { ...selection, rows: 3 } })
    expect(copy().attributes('aria-disabled')).toBe('true')
    await arm()
    expect(copy().attributes('aria-disabled')).toBeUndefined()
  })

  it("shows the Selection's colors on Replace color, three at most and how many more, and says while its strip is open (ticket 1471)", async () => {
    const colors = ['#aa0000', '#00aa00', '#0000aa', '#aaaa00', '#00aaaa']
    const painted = colors.reduce((project, color, column) => paintAt(project, [{ row: 0, column }], color), noFrame)
    const wrapper = mount(ContextBar, { props: { project: painted, selection: { top: 0, left: 0, rows: 1, columns: 5 }, selectionSummary: '5×1', pasteArmed: false, canRemoveLine: false } })
    await arm()
    const button = wrapper.get('[data-testid="context-bar-replace-color"]')
    const rounds = () => wrapper.findAll('[data-testid="context-bar-replace-round"]').length
    expect([rounds(), wrapper.get('[data-testid="context-bar-replace-more"]').text()]).toEqual([3, '+2'])
    expect([button.attributes('aria-label'), button.attributes('aria-expanded')]).toEqual(['Replace color', 'false'])
    await wrapper.setProps({ replacing: true })
    expect(button.attributes('aria-expanded')).toBe('true')

    await wrapper.setProps({ selection: { top: 0, left: 0, rows: 1, columns: 2 } })
    expect(rounds()).toBe(2)
    expect(wrapper.find('[data-testid="context-bar-replace-more"]').exists()).toBe(false)
  })

  it('disables Copy, Cut and Replace color on a Selection with no drawn bead (ticket 499)', async () => {
    const wrapper = mount(ContextBar, { props: { project: noFrame, selection, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false } })
    await arm()

    expect(wrapper.get('[data-testid="context-bar-copy"]').attributes('aria-disabled')).toBe('true')
    expect(wrapper.get('[data-testid="context-bar-cut"]').attributes('aria-disabled')).toBe('true')
    expect(wrapper.get('[data-testid="context-bar-replace-color"]').attributes('aria-disabled')).toBe('true')
    expect(wrapper.get('[data-testid="context-bar-fill"]').attributes('aria-disabled')).toBeUndefined()
  })

  it('has no Add or Subtract toggle', () => {
    const wrapper = mount(ContextBar, { props: { project, selectionSummary: '1×1', pasteArmed: false, canRemoveLine: false } })
    expect(wrapper.text()).not.toMatch(/add|subtract/i)
  })

  it('renders only what applies: Remove line with a line selected, and Frame whether or not there is a Frame (it moves it, ticket 407)', async () => {
    const wrapper = mount(ContextBar, {
      props: { project, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: true },
    })

    await arm()
    expect(frameOf(project)).toBeDefined()
    expect(wrapper.get('[data-testid="context-bar-frame"]').attributes('aria-label')).toBe('Frame')
    expect(wrapper.find('[data-testid="context-bar-paste"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="context-bar-remove-line"]').attributes('aria-disabled')).toBeUndefined()

    await arm()
    await wrapper.get('[data-testid="context-bar-remove-line"]').trigger('click')
    expect(wrapper.emitted('remove-line')).toHaveLength(1)
  })

  it('is placed against the Selection when anchored', () => {
    const wrapper = mount(ContextBar, {
      props: {
        project,
        selectionSummary: '3×5',
        pasteArmed: false,
        canRemoveLine: false,
        anchor: { box: { left: 100, top: 200, width: 80, height: 60 }, viewport: { width: 600, height: 400 } },
      },
    })
    const root = wrapper.get('[data-testid="context-bar"]')
    expect(root.classes()).toContain('context-bar--placed')
    expect(root.attributes('style')).toMatch(/top:/)
  })

  it('goes out of view with a Selection scrolled away from the canvas box, out of reach of Tab (ticket 0779)', async () => {
    const viewport = { width: 600, height: 400 }
    const props = { project, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: false, anchor: { box: { left: 100, top: 200, width: 80, height: 60 }, viewport } }
    const wrapper = mount(ContextBar, { props })
    const root = () => wrapper.get('[data-testid="context-bar"]')
    expect(root().attributes('style')).not.toContain('visibility')
    await wrapper.setProps({ anchor: { box: { left: -900, top: 200, width: 80, height: 60 }, viewport } })
    expect(root().attributes('style')).toContain('visibility: hidden')
  })

  it('steps aside while a gesture runs', () => {
    const wrapper = mount(ContextBar, { props: { project, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: false, gesturing: true } })
    expect(wrapper.get('[data-testid="context-bar"]').attributes('style')).toContain('display: none')
  })

  it('shrinks to the size alone, in place, while a gesture runs on a Selection with guides, and expands after', async () => {
    const wrapper = mount(ContextBar, { props: { project, selectionSummary: '3×5 ≈ 0.5 × 0.8 cm', pasteArmed: false, canRemoveLine: false, gesturing: true, sizeOnly: true } })

    expect(wrapper.get('[data-testid="context-bar"]').attributes('style') ?? '').not.toContain('display: none')
    expect(wrapper.get('[data-testid="context-bar-size"]').text()).toBe('3×5 ≈ 0.5 × 0.8 cm')
    const hidden = () => wrapper.findAll('button').filter((button) => (button.element.closest('[style*="display: none"]') as HTMLElement | null) !== null)
    expect(hidden()).toHaveLength(wrapper.findAll('button').length)

    await wrapper.setProps({ gesturing: false })
    expect(hidden()).toHaveLength(0)
  })

  it('shows no bar at all while paste mode is on, Select all included (ticket 437)', () => {
    const wrapper = mount(ContextBar, { props: { project, pasteArmed: true, selectActive: true, canRemoveLine: false } })

    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)
  })

  it('offers Rotate with a Selection, and not without one (ticket 416)', async () => {
    const props = { selectionSummary: '3×5', pasteArmed: false, canRemoveLine: true }
    const wrapper = mount(ContextBar, { props: { ...props, project } })
    await arm()
    await wrapper.get('[data-testid="context-bar-rotate"]').trigger('click')
    expect(wrapper.emitted('rotate')).toHaveLength(1)

    expect(mount(ContextBar, { props: { pasteArmed: false, canRemoveLine: false, project } }).find('[data-testid="context-bar-rotate"]').exists()).toBe(false)
  })

  it('offers Mirror after Rotate, always, and disables it on a Frame Selection saying the Frame mirrors whole (ADR 0082)', async () => {
    const props = { selection, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false, project: drawn }
    const wrapper = mount(ContextBar, { props })
    const ids = wrapper.findAll('button[data-testid]').map((button) => button.attributes('data-testid'))
    expect(ids.indexOf('context-bar-mirror-selection')).toBe(ids.indexOf('context-bar-rotate') + 1)
    await arm()
    const button = wrapper.get('[data-testid="context-bar-mirror-selection"]')
    expect(button.attributes('aria-label')).toBe('Mirror')
    expect(button.attributes('aria-disabled')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.emitted('mirror-selection')).toHaveLength(1)

    const onFrame = mount(ContextBar, { props: { ...props, project, selection: { ...selection, layer: frameIdIn(project) } } })
    await arm()
    expect(onFrame.get('[data-testid="context-bar-mirror-selection"]').attributes('aria-disabled')).toBe('true')
    await onFrame.get('[data-testid="context-bar-mirror-selection"]').trigger('click')
    expect(onFrame.emitted('mirror-selection')).toBeUndefined()
  })

  it('offers Export after Mirror, which opens the Export panel for the Selection, and holds it back on a Custom frame (ticket 1210)', async () => {
    const props = { selection, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false, project: drawn }
    const wrapper = mount(ContextBar, { props })
    const ids = wrapper.findAll('button[data-testid]').map((button) => button.attributes('data-testid'))
    expect(ids.indexOf('context-bar-export')).toBe(ids.indexOf('context-bar-mirror-selection') + 1)
    await arm()
    expect(wrapper.get('[data-testid="context-bar-export"]').attributes('aria-label')).toBe('Export')
    await wrapper.get('[data-testid="context-bar-export"]').trigger('click')
    expect(wrapper.emitted('export-selection')).toHaveLength(1)

    const custom = withFrameSheet(drawn, { rows: 6, columns: 6, technique: 'loom', shape: 'triangle', beads: {} }, { frame: frameIdIn(drawn) })
    const onCustom = mount(ContextBar, { props: { ...props, project: custom, selection: { ...selection, layer: frameIdIn(custom) } } })
    await arm()
    expect(onCustom.get('[data-testid="context-bar-export"]').attributes('aria-disabled')).toBe('true')
  })

  it('offers Rotate once a pass is done on the Canvas and clear of finished rows, and disables it saying why where the Selection reaches into them (ticket 0647)', async () => {
    const woven = moveToRow(project, 1, frameIdIn(project))
    const rotateOver = async (over: Selection) => {
      const wrapper = mount(ContextBar, { props: { project: woven, selection: over, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false } })
      await arm()
      return wrapper.get('[data-testid="context-bar-rotate"]')
    }
    expect((await rotateOver({ ...selection, layer: 'canvas' })).attributes('aria-disabled')).toBeUndefined()
    expect((await rotateOver({ ...selection, top: 4 })).attributes('aria-disabled')).toBeUndefined()

    const reached = await rotateOver({ ...selection, layer: frameIdIn(project) })
    expect(reached.attributes('aria-disabled')).toBe('true')
    expect(reached.element.closest('.app-tooltip')!.querySelector('.app-tooltip__body--disabled')!.textContent).toBe(en.tooltips.rotateInFinishedRows)
  })

  it('folds Rotate into "…" disabled with the same reason when the bar has no room for it (ticket 0647)', async () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    try {
      // 200px of canvas: the bar's 28px buttons leave no room for them all.
      const anchor = { box: { left: 0, top: 100, width: 40, height: 40 }, viewport: { width: 200, height: 400 } }
      const wrapper = mount(ContextBar, { props: { project: moveToRow(project, 1, frameIdIn(project)), selection: { ...selection, layer: frameIdIn(project) }, anchor, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false }, attachTo: document.body })
      await nextTick()
      for (const [of, width] of [['.context-bar', 240], ['.context-bar__size', 40], ['.context-bar__replace', 40]] as const) FakeResizeObserver.on(wrapper.get(of).element).trigger(width, 28)
      await arm()
      await wrapper.get('[data-testid="context-bar-more"]').trigger('click')
      expect(wrapper.findAllComponents(AppMenuItem).find((item) => item.attributes('data-testid') === 'context-bar-more-rotate')!.props()).toMatchObject({ disabled: true, disabledBody: en.tooltips.rotateInFinishedRows })
    } finally {
      FakeResizeObserver.reset()
      vi.unstubAllGlobals()
    }
  })

  it('carries no native title: the Tooltip names a control whose label has hidden', () => {
    const wrapper = mount(ContextBar, {
      props: { project, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: true },
    })
    expect(wrapper.find('[title]').exists()).toBe(false)
  })
})

describe('ContextBar keyboard (ticket 563, ADR 0075)', () => {
  beforeEach(() => fakeTimers())

  it('is one Tab stop, ←/→ stepping along its buttons and stopping at the ends', async () => {
    const wrapper = mount(ContextBar, {
      props: { project: drawn, selection, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: false },
      attachTo: document.body,
    })
    await arm()
    const buttons = wrapper.findAll('button.context-bar__button')
    expect(buttons.filter((button) => button.attributes('tabindex') === '0')).toHaveLength(1)

    ;(buttons[0]!.element as HTMLElement).focus()
    await buttons[0]!.trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(buttons[0]!.element)
    await buttons[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[1]!.element)
    const last = buttons.at(-1)!
    ;(last.element as HTMLElement).focus()
    await last.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(last.element)
  })
})

describe('an area\'s bar (ContextBar card, Area sheet, tickets 0808, 0812)', () => {
  const anchor = { box: { left: 100, top: 200, width: 300, height: 60 }, viewport: { width: 600, height: 400 } }

  beforeEach(() => fakeTimers())

  it('sits above a rectangle Selection\'s Area sheet, clear of its band, at its own width (ticket 0812)', () => {
    const wrapper = mount(ContextBar, { props: { project: drawn, selection, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: false, anchor } })
    const root = wrapper.get('[data-testid="context-bar"]')
    expect(root.classes()).toContain('context-bar--area')
    // The band reaches 10px over the Selection's top; the bar (unmeasured here, 0px tall) keeps a handle's reach above it.
    expect(root.attributes('style')).toContain(`top: ${200 - 10 - AREA_BAR_GAP_PX}px`)
    expect(root.attributes('style')).not.toContain('min-width')
  })

  it('floats above a Piece\'s shape, with the grip that moves the Piece (ticket 1013)', async () => {
    const shape: Selection = { ...selection, cells: [{ row: 0, column: 0 }, { row: 1, column: 1 }] }
    const wrapper = mount(ContextBar, { props: { project: drawn, selection: shape, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false, anchor } })
    expect(wrapper.get('[data-testid="context-bar"]').classes()).not.toContain('context-bar--area')
    const grip = wrapper.get('[data-testid="context-bar-move"]')
    expect(grip.attributes('aria-label')).toBe('Move piece')
    await grip.trigger('pointerdown', { button: 0 })
    expect(wrapper.emitted('move-press')?.[0]?.[1]).toBe('selection')
  })

  it('leads with the move grip, named and its own Tab stop: a press hands on to the canvas, an arrow moves the Selection, not the focus', async () => {
    const wrapper = mount(ContextBar, { props: { project: drawn, selection, selectionSummary: '3×5', pasteArmed: false, canRemoveLine: false, anchor }, attachTo: document.body })
    await arm()
    const grip = wrapper.get('[data-testid="context-bar-move"]')
    expect(grip.attributes('aria-label')).toBe('Move selection')
    expect(grip.attributes('tabindex')).not.toBe('-1')
    await grip.trigger('pointerdown', { button: 0 })
    expect(wrapper.emitted('move-press')?.[0]?.[1]).toBe('selection')
    ;(grip.element as HTMLElement).focus()
    await grip.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('move-key')?.[0]?.[1]).toBe('selection')
    expect(document.activeElement).toBe(grip.element)
  })

  it('gives the Mirror bar of a Canvas Area its own grip, and none above the whole Frame', async () => {
    const place = { layer: 'canvas' as const, area: { row: 0, column: 0, rows: 4, columns: 6 } }
    const mirror = { setting: { ...MIRROR_OFF, axes: { ...MIRROR_OFF.axes, leftRight: true }, place }, summary: '6×4', rect: place.area }
    const wrapper = mount(ContextBar, { props: { project, pasteArmed: false, canRemoveLine: false, mirror, mirrorAnchor: anchor } })
    expect(wrapper.get('[data-testid="mirror-bar"]').classes()).toContain('context-bar--area')
    expect(wrapper.get('[data-testid="mirror-bar-move"]').attributes('aria-label')).toBe('Move mirror area')
    await wrapper.get('[data-testid="mirror-bar-move"]').trigger('pointerdown', { button: 0 })
    expect(wrapper.emitted('move-press')?.[0]?.[1]).toBe('mirror')

    await wrapper.setProps({ mirror: { ...mirror, setting: { ...mirror.setting, place: { layer: 'frame' } } } })
    expect(wrapper.get('[data-testid="mirror-bar"]').classes()).not.toContain('context-bar--area')
    expect(wrapper.find('[data-testid="mirror-bar-move"]').exists()).toBe(false)
  })
})

describe('the Mirror bar (ADR 0082, ticket 0750)', () => {
  const setting = { ...MIRROR_OFF, axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'canvas' as const, area: { row: 0, column: 0, rows: 4, columns: 6 } } }
  /** What an Area of rows by columns offers the bar on a Technique's grid (ticket 0775). */
  const fitOf = (rows: number, columns: number, technique: Technique = 'loom', mode: MirrorMode = 'mirror') => mirrorFit({ technique }, { row: 0, column: 0, rows, columns }, mode)
  const mirror = { setting, summary: '6×4 ≈ 1 × 0.7 cm', rect: { row: 0, column: 0, rows: 4, columns: 6 }, fit: fitOf(4, 6) }
  const base = { project, pasteArmed: false, canRemoveLine: false, mirror }

  it('is the bar with no Selection while the Mirror is on: a toolbar named Mirror with the size, the Mode, the Axis chips and Close mirror', async () => {
    const wrapper = mount(ContextBar, { props: base })
    const bar = wrapper.get('[data-testid="mirror-bar"]')
    expect(bar.attributes('role')).toBe('toolbar')
    expect(bar.attributes('aria-label')).toBe('Mirror')
    expect(wrapper.get('[data-testid="context-bar-size"]').text()).toBe('6×4 ≈ 1 × 0.7 cm')
    expect(wrapper.get('[data-testid="mirror-bar-mode"]').attributes('role')).toBe('radiogroup')
    expect(wrapper.get('[data-testid="mirror-bar-mode-mirror"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.find('[data-testid="mirror-bar-mode-off"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="mirror-bar-axis-leftRight"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="mirror-bar-axis-radial"]').attributes('aria-label')).toBe('Radial')
    expect(wrapper.get('[data-testid="mirror-bar-close"]').attributes('aria-label')).toBe('Close mirror')
    await wrapper.get('[data-testid="mirror-bar-close"]').trigger('click')
    expect(wrapper.emitted('close-mirror')).toHaveLength(1)
  })

  it('goes out of view with its Area scrolled away from the canvas box (ticket 0779)', async () => {
    const viewport = { width: 600, height: 400 }
    const wrapper = mount(ContextBar, { props: { ...base, mirrorAnchor: { box: { left: 100, top: 200, width: 80, height: 60 }, viewport } } })
    const root = () => wrapper.get('[data-testid="mirror-bar"]')
    expect(root().attributes('style')).not.toContain('visibility')
    await wrapper.setProps({ mirrorAnchor: { box: { left: 100, top: 900, width: 80, height: 60 }, viewport } })
    expect(root().attributes('style')).toContain('visibility: hidden')
  })

  it('switches the Mode and turns Axes on and off, with no Undo step of its own: it says what the Mirror becomes', async () => {
    const wrapper = mount(ContextBar, { props: base })
    await wrapper.get('[data-testid="mirror-bar-mode-repeat"]').trigger('click')
    await wrapper.get('[data-testid="mirror-bar-axis-topBottom"]').trigger('click')
    await wrapper.get('[data-testid="mirror-bar-axis-leftRight"]').trigger('click')
    expect(wrapper.emitted('update:mirror')).toEqual([
      [{ ...setting, mode: 'repeat' }],
      [{ ...setting, axes: { leftRight: true, topBottom: true, radial: false } }],
      [setting],
    ])
  })

  it('carries a Stepper on a chip that is on, limited by the Area: an Axis count it fits (6 across: 1, 2, 3, 5), the Fold 2 or 4', async () => {
    const wrapper = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: { ...setting, counts: { leftRight: 5, topBottom: 1 } } } } })
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-value"]').text()).toBe('5')
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-value"]').attributes('aria-label')).toBe('Left–right axes, 5')
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-more"]').attributes('aria-disabled')).toBe('true')
    expect(wrapper.find('[data-testid="mirror-bar-topBottom-value"]').exists()).toBe(false)
    await wrapper.get('[data-testid="mirror-bar-leftRight-more"]').trigger('click')
    await wrapper.get('[data-testid="mirror-bar-leftRight-fewer"]').trigger('click')
    expect(wrapper.emitted('update:mirror')).toEqual([[{ ...setting, counts: { leftRight: 3, topBottom: 1 } }]])
    // A saved count the Area does not fit shows as the nearest fitting count below (ADR 0095).
    const unfit = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: { ...setting, counts: { leftRight: 4, topBottom: 1 } } } } })
    expect(unfit.get('[data-testid="mirror-bar-leftRight-value"]').text()).toBe('3')

    const radial = mount(ContextBar, { props: { ...base, mirror: { ...mirror, rect: { row: 0, column: 0, rows: 5, columns: 5 }, fit: fitOf(5, 5), setting: { ...setting, axes: { leftRight: false, topBottom: false, radial: true }, fold: 4 } } } })
    expect(radial.get('[data-testid="mirror-bar-radial-value"]').attributes('aria-label')).toBe('Fold, 4')
    expect(radial.get('[data-testid="mirror-bar-radial-more"]').attributes('aria-disabled')).toBe('true')
  })

  it('steps the Fold between 2 and 4, and turns the + off in an Area that is not square (ticket 0751)', async () => {
    const radialSetting = { ...setting, axes: { leftRight: false, topBottom: false, radial: true }, fold: 2 }
    const square = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: radialSetting, rect: { row: 0, column: 0, rows: 5, columns: 5 }, fit: fitOf(5, 5) } } })
    await square.get('[data-testid="mirror-bar-radial-more"]').trigger('click')
    expect(square.emitted('update:mirror')).toEqual([[{ ...radialSetting, fold: 4 }]])
    const wide = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: radialSetting, rect: { row: 0, column: 0, rows: 4, columns: 6 }, fit: fitOf(4, 6) } } })
    expect(wide.get('[data-testid="mirror-bar-radial-more"]').attributes('aria-disabled')).toBe('true')
    expect(wide.findAllComponents(AppTooltip).map((tip) => tip.props())).toContainEqual(expect.objectContaining({ name: en.mirror.moreFolds, disabledBody: en.mirror.quarterNeedsSquare }))
    await wide.get('[data-testid="mirror-bar-radial-more"]').trigger('click')
    expect(wide.emitted('update:mirror')).toBeUndefined()
  })

  it('turns a direction one bead across off, saying why, and its press does nothing', async () => {
    const wrapper = mount(ContextBar, { props: { ...base, mirror: { ...mirror, rect: { row: 0, column: 0, rows: 4, columns: 1 }, fit: fitOf(4, 1) } } })
    const chip = wrapper.get('[data-testid="mirror-bar-axis-leftRight"]')
    expect(chip.attributes('aria-disabled')).toBe('true')
    expect(chip.attributes('aria-pressed')).toBe('false')
    await chip.trigger('click')
    expect(wrapper.emitted('update:mirror')).toBeUndefined()
  })

  it('on a Canvas Area offers every count and a chip one bead across, and says why the + is off where no size fits more (ticket 1027)', async () => {
    const reachOf = (rows: number, columns: number, technique: Technique = 'loom') => mirrorReach({ technique }, { row: 0, column: 0, rows, columns }, 'mirror')
    const counted = { ...setting, counts: { leftRight: 4, topBottom: 1 } }
    const wrapper = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: counted, fit: reachOf(4, 6) } } })
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-value"]').text()).toBe('4')
    await wrapper.get('[data-testid="mirror-bar-leftRight-more"]').trigger('click')
    expect(wrapper.emitted('update:mirror')).toEqual([[{ ...counted, counts: { leftRight: 5, topBottom: 1 } }]])
    // An Area a drag left unfit shows the count the Mirror uses at its size now.
    const unfit = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: counted, fit: { ...reachOf(4, 6), now: fitOf(4, 6) } } } })
    expect(unfit.get('[data-testid="mirror-bar-leftRight-value"]').text()).toBe('3')
    const narrow = mount(ContextBar, { props: { ...base, mirror: { ...mirror, rect: { row: 0, column: 0, rows: 4, columns: 1 }, fit: reachOf(4, 1) } } })
    expect(narrow.get('[data-testid="mirror-bar-axis-leftRight"]').attributes('aria-disabled')).toBeUndefined()

    const peyote = mount(ContextBar, { props: { ...base, mirror: { ...mirror, fit: reachOf(4, 16, 'peyote') } } })
    expect(peyote.get('[data-testid="mirror-bar-leftRight-more"]').attributes('aria-disabled')).toBe('true')
    expect(peyote.findAllComponents(AppTooltip).map((tip) => tip.props())).toContainEqual(expect.objectContaining({ name: en.mirror.moreAxes, disabledBody: en.mirror.moreAxesShift }))
  })

  /** The reason an Axis chip's Tooltip gives while it is off. */
  const offBody = (wrapper: ReturnType<typeof mount>, label: string) => wrapper.findAllComponents(IconButton).find((button) => button.props('label') === label)?.props('disabledBody')

  it('on peyote turns Left–right off on an even width, saying the half-bead shift does not match, and Fold 4 off for its shift (ticket 0775)', async () => {
    const even = mount(ContextBar, { props: { ...base, mirror: { ...mirror, fit: fitOf(4, 6, 'peyote') } } })
    const chip = even.get('[data-testid="mirror-bar-axis-leftRight"]')
    expect(chip.attributes('aria-disabled')).toBe('true')
    expect(offBody(even, 'Left–right')).toBe(en.mirror.shiftWide)
    await chip.trigger('click')
    expect(even.emitted('update:mirror')).toBeUndefined()

    const radialSetting = { ...setting, axes: { leftRight: false, topBottom: false, radial: true }, fold: 4 }
    const square = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: radialSetting, fit: fitOf(5, 5, 'peyote') } } })
    expect(square.get('[data-testid="mirror-bar-radial-value"]').text()).toBe('2')
    expect(square.get('[data-testid="mirror-bar-radial-more"]').attributes('aria-disabled')).toBe('true')
    // The + names the Technique, not the size: no size gives peyote or brick a quarter turn (ticket 1094).
    for (const technique of ['peyote', 'brick'] as const) {
      const shifted = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: radialSetting, fit: fitOf(5, 5, technique) } } })
      const most = fillBlanks(en.mirror.foldMostOnTechnique, { count: 2, mode: en.mirror.mirror, technique: en.techniques[technique] })
      expect(shifted.findAllComponents(AppTooltip).map((tip) => tip.props())).toContainEqual(expect.objectContaining({ name: en.mirror.moreFolds, disabledBody: most }))
    }
    const radialOff = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: radialSetting, fit: fitOf(6, 6, 'peyote', 'mirror') } } })
    expect(offBody(radialOff, 'Radial')).toBe(en.mirror.shiftRadial)
  })

  it('steps a peyote count past the ones the half-bead shift has no exact image for, and shows the count the Mirror uses (ticket 0775)', async () => {
    const repeat = { ...setting, mode: 'repeat' as const, counts: { leftRight: 2, topBottom: 1 } }
    const wrapper = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: repeat, fit: fitOf(4, 16, 'peyote', 'repeat') } } })
    // 16 columns in Repeat: 1, 3 or 7 axes leave strips of an even number of columns; 2 reads as 1.
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-value"]').text()).toBe('1')
    expect(wrapper.get('[data-testid="mirror-bar-leftRight-fewer"]').attributes('aria-disabled')).toBe('true')
    await wrapper.get('[data-testid="mirror-bar-leftRight-more"]').trigger('click')
    expect(wrapper.emitted('update:mirror')).toEqual([[{ ...repeat, counts: { leftRight: 3, topBottom: 1 } }]])
  })

  it('on a Custom frame notes the shape\'s own Axes in place of the chips, the Mode still switching', () => {
    const star = { axes: { leftRight: false, topBottom: false, radial: true }, sides: 5 }
    const wrapper = mount(ContextBar, { props: { ...base, mirror: { ...mirror, shape: star } } })
    expect(wrapper.find('[data-testid="mirror-bar-chips"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="mirror-bar-shape-note"]').text()).toBe('Radial · 5, from the shape')
    const kite = mount(ContextBar, { props: { ...base, mirror: { ...mirror, setting: { ...setting, mode: 'repeat' as const }, shape: { axes: { leftRight: true, topBottom: false, radial: false } } } } })
    expect(kite.get('[data-testid="mirror-bar-shape-note"]').text()).toBe('Left–right, from the shape: Repeat needs Radial.')
  })

  it('gives way to the Selection bar while a Selection exists, hides during a gesture, and shrinks to its size while the Area is resized', async () => {
    const wrapper = mount(ContextBar, { props: { ...base, selection, selectionSummary: '2×2' } })
    expect(wrapper.find('[data-testid="mirror-bar"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(true)
    const shown = (testid: string) => (wrapper.get(`[data-testid="${testid}"]`).element as HTMLElement).style.display !== 'none'
    await wrapper.setProps({ selection: undefined, selectionSummary: undefined })
    expect(shown('mirror-bar')).toBe(true)
    await wrapper.setProps({ gesturing: true })
    expect(shown('mirror-bar')).toBe(false)
    await wrapper.setProps({ mirrorSizeOnly: true })
    expect(shown('mirror-bar')).toBe(true)
    expect((wrapper.get('.mirror-bar__items').element as HTMLElement).style.display).toBe('none')
  })
})

describe('Rotate waits under the pointer, as Rotate Frame does (ticket 1110)', () => {
  beforeEach(() => fakeTimers())

  const anchor = { box: { left: 100, top: 100, width: 40, height: 20 }, viewport: { width: 800, height: 600 } }
  const mountBar = () =>
    mount(ContextBar, { props: { project: drawn, selection, selectionSummary: '2×2', anchor, pasteArmed: false, canRemoveLine: false }, attachTo: document.body })
  const copy = (wrapper: ReturnType<typeof mountBar>) => wrapper.find('[data-testid="context-bar-rotate-copy"]')
  /** Rotate pressed with a mouse, its button at (300, 20) on screen. */
  async function pressRotate(wrapper: ReturnType<typeof mountBar>) {
    const button = wrapper.get('[data-testid="context-bar-rotate"]')
    button.element.getBoundingClientRect = () => new DOMRect(300, 20, 28, 28)
    await button.trigger('pointerdown', { pointerType: 'mouse', clientX: 310, clientY: 30 })
    await button.trigger('click')
  }
  const pressCopy = async (wrapper: ReturnType<typeof mountBar>) => {
    const button = copy(wrapper).get('button')
    await button.trigger('pointerdown', { pointerType: 'mouse' })
    await button.trigger('click')
  }

  it('leaves a copy of the button where it was pressed, which turns the Selection again at once, without the arming wait', async () => {
    const wrapper = mountBar()
    await arm()
    await pressRotate(wrapper)
    expect(wrapper.emitted('rotate')).toHaveLength(1)
    expect(copy(wrapper).attributes('style')).toContain('left: 300px')
    expect(copy(wrapper).attributes('style')).toContain('top: 20px')
    // The turned Selection moves the bar and arms it afresh; the copy stays where it was and answers at once.
    await wrapper.setProps({ selection: { ...selection, rows: 3 }, anchor: { ...anchor, box: { ...anchor.box, width: 20, height: 40 } } })
    expect(copy(wrapper).attributes('style')).toContain('left: 300px')
    for (let press = 0; press < 3; press++) await pressCopy(wrapper)
    expect(wrapper.emitted('rotate')).toHaveLength(4)
    const button = copy(wrapper).get('button')
    expect([button.attributes('aria-label'), button.attributes('tabindex'), copy(wrapper).attributes('aria-hidden')]).toEqual(['Rotate', '-1', 'true'])
  })

  it('from the "…" menu stands centred where the item was pressed', async () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    try {
      // 200px of canvas: Rotate folds into "…" (as in the test of its disabled reason above).
      const narrow = { box: { left: 0, top: 100, width: 40, height: 40 }, viewport: { width: 200, height: 400 } }
      const wrapper = mount(ContextBar, { props: { project: drawn, selection, anchor: narrow, selectionSummary: '2×2', pasteArmed: false, canRemoveLine: false }, attachTo: document.body })
      await nextTick()
      for (const [of, width] of [['.context-bar', 240], ['.context-bar__size', 40], ['.context-bar__replace', 40]] as const) FakeResizeObserver.on(wrapper.get(of).element).trigger(width, 28)
      await arm()
      await wrapper.get('[data-testid="context-bar-more"]').trigger('click')
      const item = wrapper.get('[data-testid="context-bar-more-rotate"]')
      await item.trigger('pointerdown', { pointerType: 'mouse', clientX: 150, clientY: 60 })
      await item.trigger('click')
      expect(wrapper.emitted('rotate')).toHaveLength(1)
      expect(copy(wrapper).attributes('style')).toContain('left: 136px')
      expect(copy(wrapper).attributes('style')).toContain('top: 46px')
    } finally {
      FakeResizeObserver.reset()
      vi.unstubAllGlobals()
    }
  })

  it('gives way to the bar\'s own button as soon as it is back under the copy', async () => {
    const wrapper = mountBar()
    await arm()
    await pressRotate(wrapper)
    const button = wrapper.get('[data-testid="context-bar-rotate"]')
    button.element.getBoundingClientRect = () => new DOMRect(280, 40, 28, 28)
    await wrapper.setProps({ anchor: { ...anchor, box: { ...anchor.box, left: 80 } } })
    expect(copy(wrapper).exists()).toBe(true)
    button.element.getBoundingClientRect = () => new DOMRect(300, 20, 28, 28)
    await wrapper.setProps({ anchor })
    await nextTick()
    expect(copy(wrapper).exists()).toBe(false)
  })

  it('goes with a press on the canvas, paste mode and the Selection', async () => {
    const wrapper = mountBar()
    await arm()
    for (const away of [{ gesturing: true }, { pasteArmed: true }, { selection: undefined, selectionSummary: undefined }]) {
      await pressRotate(wrapper)
      expect(copy(wrapper).exists()).toBe(true)
      await wrapper.setProps(away)
      expect(copy(wrapper).exists()).toBe(false)
      await wrapper.setProps({ gesturing: false, pasteArmed: false, selection, selectionSummary: '2×2' })
      await arm()
    }
  })

  it('leaves none for a press from the keyboard, even after a pointer\'s press that never clicked', async () => {
    const wrapper = mountBar()
    await arm()
    const button = wrapper.get('[data-testid="context-bar-rotate"]')
    await button.trigger('pointerdown', { pointerType: 'mouse', clientX: 310, clientY: 30 })
    await button.trigger('keydown', { key: 'Enter' })
    await button.trigger('click')
    expect(wrapper.emitted('rotate')).toHaveLength(1)
    expect(copy(wrapper).exists()).toBe(false)
  })
})
