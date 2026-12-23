import { frameIdIn } from './testUtils/frameId'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createProjectViaForm, mountWithProject } from './testUtils/seedProject'
import { beadColors, drawnProject, hoverBead, pressBead } from './testUtils/beads'
import { beadsOfLayer } from './domain/layerRecord'
import { coversOf } from './domain/sheets'
import { flushPromises } from '@vue/test-utils'
import { loadProjects } from './services/libraryStore'
import { choosePanelOption } from './testUtils/choosePanelOption'
import { openColorPopover, openPanel, pickColor, pickTool, toolState } from './testUtils/pill'
import type { GridPosition } from './domain/grid'
import { fakeMatchMedia } from './testUtils/fakeMatchMedia'
import { defaultColorOf } from './testUtils/defaultColors'

// The Tool pill's wiring (ticket 439, ADR 0046): one test per control → flow. Where it docks and how it reads and keeps
// the edge are in ToolPill and devicePreferences, the recents and color keys in toolPill and useToolPill, the popover's
// Escape and press outside in useOverlayLayer.

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

const pillOf = (wrapper: Awaited<ReturnType<typeof mountWithProject>>) => wrapper.get('[data-testid="tool-pill"]')

describe('the Tool pill', () => {
  it('moves from the Menu panel\'s Tools position and remembers it on the device', async () => {
    const wrapper = await mountWithProject(15, 30)
    await openPanel(wrapper, 'strip-menu')

    await choosePanelOption(wrapper, 'menu-tools-position', 'right')

    expect(pillOf(wrapper).attributes('data-position')).toBe('right')
    expect(localStorage.getItem('openbeads:tool-pill-position')).toBe('right')
  })

  it('moves with the grip\'s arrow keys', async () => {
    const wrapper = await mountWithProject(15, 30)
    await wrapper.get('[data-testid="tool-pill-grip"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(pillOf(wrapper).attributes('data-position')).toBe('left')
  })

  it('is not part of the zoomed canvas: a zoom step changes the Project and leaves the pill as it was', async () => {
    const wrapper = await mountWithProject(15, 30)
    const pill = pillOf(wrapper)
    const before = { html: pill.html(), style: pill.attributes('style') }
    const zoom = wrapper.get('[data-testid="project-surface"]').attributes('data-zoom')

    await wrapper.get('[data-testid="zoom-in"]').trigger('click')

    expect(wrapper.get('[data-testid="project-surface"]').attributes('data-zoom')).not.toBe(zoom)
    expect(pill.element.closest('[data-testid="project-surface"]')).toBeNull()
    expect({ html: pillOf(wrapper).html(), style: pillOf(wrapper).attributes('style') }).toEqual(before)
  })

  /** A drag on the Canvas between two positions, released on the shell, as a real drag can end anywhere. */
  async function dragOn(wrapper: Awaited<ReturnType<typeof mountWithProject>>, from: GridPosition, to: GridPosition) {
    await pressBead(wrapper, from)
    await hoverBead(wrapper, to, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()
  }

  /** A Canvas position well clear of the Frame and its keep-out margin, above it. */
  const aboveFrame = (wrapper: Awaited<ReturnType<typeof mountWithProject>>) => {
    const { frame } = coversOf(drawnProject(wrapper))[0]!
    return { row: frame.row - 12, column: frame.column }
  }

  it('Mirror (ADR 0082): key 7 enters Mirror mode, a drag on the Canvas makes the Mirror there, saved, with its bar, and a Canvas stroke lands inside it', async () => {
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    const top = aboveFrame(wrapper)
    await pickColor(wrapper, defaultColorOf('red').id)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }))
    await flushPromises()
    expect(wrapper.get('[data-testid="pill-tool-mirror"]').attributes('aria-pressed')).toBe('true')

    await dragOn(wrapper, top, { row: top.row + 1, column: top.column + 3 })
    expect(loadProjects()[0]!.mirror?.place).toEqual({ layer: 'canvas', area: { ...top, rows: 2, columns: 4 } })
    expect(wrapper.find('[data-testid="mirror-bar"]').exists()).toBe(true)

    await pressBead(wrapper, top)
    await wrapper.find('.app-shell').trigger('mouseup')
    expect(beadsOfLayer(drawnProject(wrapper), 'canvas')[top.row]).toEqual({ [top.column]: defaultColorOf('red').hex, [top.column + 3]: defaultColorOf('red').hex })
    wrapper.unmount()
  })

  it('on touch, the eyedropper says what to tap and lights no tool while it waits (ticket 0845)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    try {
      await openColorPopover(wrapper)
      await wrapper.get('[data-testid="pick-color-button"]').trigger('click')
      await flushPromises()
      expect(wrapper.find('[data-testid="pick-armed"]').exists()).toBe(true)
      expect(toolState(wrapper, 'paint').pressed).toBe(false)
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  })

  it('on touch, a tile\'s first tap reaches the toast that says its name, and the tool is chosen (ticket 0927)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    try {
      wrapper.get('[data-testid="pill-tool-fill"]').element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      await flushPromises()
      expect(wrapper.find('[data-testid="pill-tile-name"]').exists()).toBe(true)
      expect(toolState(wrapper, 'fill').pressed).toBe(true)
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  })

  it('the Mirror bar (ADR 0082): its Mode, move grip and Close mirror reach the Project', async () => {
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    const top = aboveFrame(wrapper)
    await wrapper.get('[data-testid="pill-tool-mirror"]').trigger('click')
    await dragOn(wrapper, top, { row: top.row + 3, column: top.column + 3 })

    await wrapper.get('[data-testid="mirror-bar-mode-repeat"]').trigger('click')
    await flushPromises()
    expect(loadProjects()[0]!.mirror?.mode).toBe('repeat')
    // An arrow on its move grip moves the Area a bead, saved (ticket 0808).
    await wrapper.get('[data-testid="mirror-bar-move"]').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(loadProjects()[0]!.mirror?.place).toEqual({ layer: 'canvas', area: { row: top.row, column: top.column + 1, rows: 4, columns: 4 } })
    await wrapper.get('[data-testid="mirror-bar-close"]').trigger('click')
    await flushPromises()
    expect(loadProjects()[0]!.mirror).toMatchObject({ mode: 'repeat', place: null })
    expect(wrapper.find('[data-testid="mirror-bar"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('Mirror the whole Frame (MarginSheet card): the margin\'s button makes the whole Frame the Mirror, a stroke on the Frame lands at its counterpart, and pressed again it turns the Mirror off', async () => {
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    await wrapper.get('[data-testid="margin-mirror-frame"]').trigger('click')
    await flushPromises()
    expect(loadProjects()[0]!.mirror?.place).toEqual({ layer: 'frame', frame: frameIdIn(loadProjects()[0]!) })

    await pickColor(wrapper, defaultColorOf('red').id)
    await pickTool(wrapper, 'paint')
    await pressBead(wrapper, 0)
    await wrapper.find('.app-shell').trigger('mouseup')
    const row = beadColors(wrapper)[0]!
    expect([row[0], row.at(-1)]).toEqual([defaultColorOf('red').hex, defaultColorOf('red').hex])

    await wrapper.get('[data-testid="margin-mirror-frame"]').trigger('click')
    await flushPromises()
    expect(loadProjects()[0]!.mirror?.place).toBeNull()
    wrapper.unmount()
  })

  it('shows a new Project\'s first color, the one that stands off its Background, before the first tap (ticket 0838)', async () => {
    const wrapper = await mountWithProject(15, 30)
    await pickColor(wrapper, defaultColorOf('black').id)
    await createProjectViaForm(wrapper)
    // The light theme's first Background is Studio, near white: red shows on it.
    expect(wrapper.get('[data-testid="pill-color"]').attributes('aria-label')).toBe(`Color, Red · ${defaultColorOf('red').code}`)
    wrapper.unmount()
  })

  it('shows a color used to paint as a chip that picks it (ticket 0865)', async () => {
    const wrapper = await mountWithProject(15, 30)
    await pickColor(wrapper, defaultColorOf('blue').id)
    await pressBead(wrapper, 0)
    await pickColor(wrapper, defaultColorOf('green').id)

    await wrapper.findAll('[data-testid="pill-recent"]')[0]!.trigger('click')

    expect(wrapper.get('[data-testid="pill-color"]').attributes('aria-label')).toBe(`Color, Blue · ${defaultColorOf('blue').code}`)
  })
})
