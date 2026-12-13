import { frameIdIn } from './testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { pickColor, pickTool, selectAll } from './testUtils/pill'
import { hoverBead, leaveSurface, pressBead, previewedBeads, selectedBeadCount } from './testUtils/beads'
import { loadProjects, saveProjects } from './services/libraryStore'
import { mountWithProject, seedProject } from './testUtils/seedProject'
import { withLayers } from './testUtils/layerFields'
import App from './App.vue'
import { frameGrid } from './testUtils/frameGrid'
import { rowProgressOf } from './domain/rowProgress'
import { defaultColorOf } from './testUtils/defaultColors'

// The App's wiring for keys and the canvas pointer, one test per key → flow (docs/testing.md). Guards and variants are
// in useAppShortcutTable, useSpaceDragPan, useCanvasPointer, usePaintStroke and ToolPill; Ctrl+Z is driven by App.frame,
// a digit by App.canvas, Shift+a digit by App.palette and Ctrl+V by App.selection.

beforeEach(() => {
  localStorage.clear()
})

/** Keydowns go to `window`, which every still-mounted App hears, so each test unmounts its App (a stray firing
 * breaks incremental asserts). */
const mounted: ReturnType<typeof mount>[] = []
async function mountApp(widthMm: number, heightMm: number) {
  const wrapper = await mountWithProject(widthMm, heightMm)
  mounted.push(wrapper)
  return wrapper
}
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function pressKey(init: KeyboardEventInit) {
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
  await flushPromises()
}

async function click(wrapper: ReturnType<typeof mount>, index: number) {
  await pressBead(wrapper, index)
  await wrapper.trigger('mouseup')
}

/** Two red beads, and a Selection of the first and its empty neighbour: not the whole drawing, which Del asks about
 * first (ticket 415). */
async function selectPaintedBead(wrapper: ReturnType<typeof mount>) {
  await pickColor(wrapper, defaultColorOf('red').id)
  await click(wrapper, 0)
  await click(wrapper, 3)
  await pickTool(wrapper, 'select')
  await pressBead(wrapper, 0)
  await hoverBead(wrapper, 1, { buttons: 1 })
  await wrapper.trigger('mouseup')
}

const firstCellColor = () => frameGrid(loadProjects()[0]!)[0]![0]!.color

describe('App footer', () => {
  it('is the last control in the page order bar the Selection bar\'s layer (ADR 0075)', async () => {
    const wrapper = await mountApp(15, 30)
    const layer = wrapper.find('[data-testid="selection-layer"]')
    expect(wrapper.get('main').element.lastElementChild).toBe(layer.element)
    expect(layer.element.previousElementSibling).toBe(wrapper.find('[data-testid="canvas-footer"]').element)
  })
})

describe('App keyboard shortcuts', () => {
  it('Ctrl+Shift+Z brings back what Ctrl+Z undid', async () => {
    const wrapper = await mountApp(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0)

    await pressKey({ key: 'z', ctrlKey: true })
    await pressKey({ key: 'z', ctrlKey: true, shiftKey: true })

    expect(firstCellColor()).toBe(defaultColorOf('red').hex)
  })

  it('Del empties the Selection', async () => {
    const wrapper = await mountApp(6, 6)
    await selectPaintedBead(wrapper)

    await pressKey({ key: 'Delete' })

    expect(firstCellColor()).toBeNull()
  })

  it('Ctrl+C copies the Selection into paste mode, and the Paste tile and 8, its place in the pill, enter it again (ticket 447, ADR 0084)', async () => {
    const wrapper = await mountApp(6, 6)
    await selectPaintedBead(wrapper)

    await pressKey({ key: 'c', ctrlKey: true })
    await hoverBead(wrapper, 8)
    expect(previewedBeads(wrapper)).toHaveLength(1)

    await pressKey({ key: 'Escape' }) // leaves paste mode; the clipboard stays
    await wrapper.get('[data-testid="pill-tool-paste"]').trigger('click')
    await hoverBead(wrapper, 8)
    expect(previewedBeads(wrapper)).toHaveLength(1)

    await pressKey({ key: 'Escape' })
    await pressKey({ key: '8' })
    await hoverBead(wrapper, 8)
    expect(previewedBeads(wrapper)).toHaveLength(1)
    expect(frameGrid(loadProjects()[0]!).flat().filter((cell) => cell.color)).toHaveLength(2) // nothing stamped
  })

  it('Shift+R and the pill\'s Turn turn the copy in paste mode, and a new Copy starts unturned (ticket 1376)', async () => {
    const wrapper = await mountApp(6, 6)
    await selectPaintedBead(wrapper)
    await selectAll(wrapper)
    await pressKey({ key: 'c', ctrlKey: true })
    // Aimed on the Canvas, well clear of the Frame, so no turn is clipped by its edge.
    const preview = async () => {
      await hoverBead(wrapper, { row: -20, column: -21 })
      await hoverBead(wrapper, { row: -20, column: -20 })
      return previewedBeads(wrapper)
    }
    const asCopied = await preview()

    await pressKey({ key: 'R', shiftKey: true })
    const once = await preview()
    expect(once).not.toEqual(asCopied)

    await wrapper.get('[data-testid="pill-turn-paste"]').trigger('click')
    const twice = await preview()
    expect(twice).not.toEqual(once)

    await pressKey({ key: 'R', shiftKey: true })
    await pressKey({ key: 'R', shiftKey: true })
    expect(await preview()).toEqual(asCopied)

    await pressKey({ key: 'R', shiftKey: true })
    await selectAll(wrapper)
    await pressKey({ key: 'c', ctrlKey: true })
    expect(await preview()).toEqual(asCopied)

    await pressKey({ key: 'Escape' }) // paste mode off: the button goes with it
    expect(wrapper.find('[data-testid="pill-turn-paste"]').exists()).toBe(false)
  })

  it('Ctrl+X cuts the Selection into paste mode (ticket 447)', async () => {
    const wrapper = await mountApp(6, 6)
    await selectPaintedBead(wrapper)

    await pressKey({ key: 'x', ctrlKey: true })

    expect(firstCellColor()).toBeNull()
    await hoverBead(wrapper, 8)
    expect(previewedBeads(wrapper)).toHaveLength(1)
  })

  it('R shows and hides the Piece areas\' rulers, which start off, once a bead lies on the Canvas beside the Frame (tickets 0921, 1012)', async () => {
    saveProjects([withLayers(seedProject(15, 30), { beads: { 90: { 90: '#ff0000' } } })])
    const wrapper = mount(App)
    mounted.push(wrapper)
    await flushPromises()
    const pressed = () => wrapper.find('[data-testid="strip-rulers"]').attributes('aria-pressed')
    expect(pressed()).toBe('false')
    await pressKey({ key: 'r' })
    expect(pressed()).toBe('true')
    await pressKey({ key: 'r' })
    expect(pressed()).toBe('false')
  })

  it('Enter moves to the next row, saved with the Project', async () => {
    await mountApp(15, 30)

    await pressKey({ key: 'Enter' })
    expect((rowProgressOf(loadProjects()[0], frameIdIn(loadProjects()[0])))).toBe(1)
  })

  it('Space held over a Frame with Row progress pans and leaves the counter where it was (ticket 0835)', async () => {
    const wrapper = await mountApp(15, 30)
    const counter = () => wrapper.find('[data-testid="margin-progress-compact-position"]').text()
    const before = counter()

    await pressKey({ key: ' ', code: 'Space', cancelable: true })
    for (let repeat = 0; repeat < 9; repeat++) await pressKey({ key: ' ', code: 'Space', cancelable: true, repeat: true })
    expect(wrapper.find('[data-testid="app-canvas"]').classes()).toContain('app-shell__canvas--pan')
    window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }))
    await flushPromises()

    expect(counter()).toBe(before)
  })

  it('Space held stops painting and shows the grab cursor', async () => {
    const wrapper = await mountApp(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)

    await pressKey({ key: ' ', code: 'Space', cancelable: true })
    await click(wrapper, 0)

    expect(wrapper.find('[data-testid="app-canvas"]').classes()).toContain('app-shell__canvas--pan')
    expect(firstCellColor()).toBeNull()
  })

  it('? opens Menu on Keyboard shortcuts, ? again closes it, and Escape closes it without backing out of Select (ticket 1159)', async () => {
    const wrapper = await mountApp(6, 6)
    await pickTool(wrapper, 'select')
    await pressBead(wrapper, 0)
    await hoverBead(wrapper, 1, { buttons: 1 })
    await wrapper.trigger('mouseup')

    await pressKey({ key: '?' })
    expect(wrapper.find('[data-testid="shortcuts-help"]').exists()).toBe(true)
    await pressKey({ key: '?' })
    expect(wrapper.find('[data-testid="panel-dropdown"]').exists()).toBe(false)

    await pressKey({ key: '?' })
    await pressKey({ key: 'Escape' })
    expect(wrapper.find('[data-testid="panel-dropdown"]').exists()).toBe(false)
    expect(selectedBeadCount(wrapper)).toBe(2)
  })
})

describe('App hover preview', () => {
  it('shows a faint preview of the selected color at the hovered cell, clearing on mouse leave', async () => {
    const wrapper = await mountApp(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)

    await hoverBead(wrapper, 5)
    expect(previewedBeads(wrapper)).toEqual([{ row: 0, column: 5, color: defaultColorOf('red').hex }])

    await leaveSurface(wrapper)
    expect(previewedBeads(wrapper)).toEqual([])
  })
})
