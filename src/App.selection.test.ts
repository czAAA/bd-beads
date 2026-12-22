import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { beadColor, hoverBead, pressBead } from './testUtils/beads'
import App from './App.vue'
import ProjectSurface from './components/canvas/ProjectSurface.vue'
import { loadProjects, saveProjects } from './services/libraryStore'
import { createProjectViaForm, mountWithProject, seedProject } from './testUtils/seedProject'
import { pressBar, copySelection, openSavedProjects, pickColor, pickTool, selectAll } from './testUtils/pill'
import { frameGrid } from './testUtils/frameGrid'
import { beadsOfLayer, framesOf } from './domain/layerRecord'
import { coversOf } from './domain/sheets'
import { defaultColorOf } from './testUtils/defaultColors'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'ru') // these tests read the Russian dictionary
})

// One wiring test per control → flow path. What the Selection does is useSelectionGesture's to assert; what each
// control shows is its component's (ticket 0602).
describe('App select, copy and paste', () => {
  /** A drag across the grid: press on one cell, move through the rest, release (release is on the shell, as a real drag can end anywhere). */
  async function drag(wrapper: ReturnType<typeof mount>, indices: number[]) {
    await pressBead(wrapper, indices[0]!)
    for (const index of indices.slice(1)) {
      await hoverBead(wrapper, index, { buttons: 1 })
    }
    await wrapper.find('.app-shell').trigger('mouseup')
  }

  /** Presses and releases one cell without moving — a click, which is what stamps a copied block. */
  async function click(wrapper: ReturnType<typeof mount>, index: number) {
    await pressBead(wrapper, index)
    await wrapper.find('.app-shell').trigger('mouseup')
  }

  /** A 4x4 Project with a red cell at (0,0) and a blue one at (1,1), ready to copy as a two-color motif. */
  async function projectWithMotif(wrapper: ReturnType<typeof mount>) {
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0) // (0,0)
    await pickColor(wrapper, defaultColorOf('blue').id)
    await click(wrapper, 5) // (1,1)
    await pickTool(wrapper, 'select')
  }

  it('Add to Shelf, then a stamp in another Project from its tag (spec 1284)', async () => {
    const other = seedProject(6, 6)
    const first = seedProject(6, 6)
    saveProjects([{ ...first, updatedAt: other.updatedAt + 1 }, other])
    const wrapper = mount(App)
    await flushPromises()
    await projectWithMotif(wrapper)
    await selectAll(wrapper)
    await pressBar(wrapper, 'add-to-shelf')
    await flushPromises()
    await openSavedProjects(wrapper)
    await wrapper.get(`[data-testid="select-project-${other.id}"]`).trigger('click')
    await flushPromises()
    await openSavedProjects(wrapper)
    await wrapper.get('[data-testid="library-list-shelf"]').trigger('click')
    await wrapper.get('[data-testid^="paste-motif-"]').trigger('click')
    await flushPromises()
    await click(wrapper, 0)
    expect(beadColor(wrapper, 0)).toBe(defaultColorOf('red').hex)
  })

  it('picks a drag back up when the surface says a finger came back onto the glass (ticket 0805)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await pickTool(wrapper, 'select')
    await drag(wrapper, [0, 1, 5]) // (0,0) -> (1,1), then the finger leaves the glass

    // The surface's own test covers where and when a press counts as the finger coming back.
    const surface = wrapper.findComponent(ProjectSurface)
    surface.vm.$emit('selection-resume', 'mark')
    surface.vm.$emit('cell-primary-move', 2, 2)
    await flushPromises()
    await wrapper.find('.app-shell').trigger('mouseup')

    expect(wrapper.findComponent(ProjectSurface).props('selection')).toMatchObject({ top: 0, left: 0, rows: 3, columns: 3 })
  })

  it('moves the Selection by a drag from inside it, where the bar\'s Fill then lands (tickets 414, 415)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await projectWithMotif(wrapper) // the blue (1,1) is the colour chosen
    await drag(wrapper, [0, 1, 5]) // (0,0) -> (1,1): four beads, too few for handles

    await pressBead(wrapper, { row: 0, column: 0 })
    await hoverBead(wrapper, { row: 2, column: 2 }, { buttons: 1 })
    await wrapper.find('[data-testid="project-surface"]').trigger('pointerup')
    await pressBar(wrapper, 'fill')

    const grid = frameGrid(loadProjects()[0]!)
    expect(grid[0]![0]!.color).toBe(defaultColorOf('red').hex)
    expect(grid[0]![1]!.color).toBeNull()
    expect(grid[2]![2]!.color).toBe(defaultColorOf('blue').hex)
    expect(grid[3]![3]!.color).toBe(defaultColorOf('blue').hex)
  })

  it('Select all then Clear selection asks before wiping the drawing (ticket 415)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await selectAll(wrapper)

    await pressBar(wrapper, 'clear')

    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(true)
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe(defaultColorOf('red').hex)
  })

  /** Selects 2 rows by 3 columns of the Canvas, well above the Frame. */
  async function selectOnCanvas(wrapper: ReturnType<typeof mount>) {
    const { frame } = coversOf(loadProjects()[0]!)[0]!
    const top = { row: frame.row - 10, column: frame.column }
    await pickTool(wrapper, 'select')
    await pressBead(wrapper, top)
    await hoverBead(wrapper, { row: top.row + 1, column: top.column + 2 }, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
  }

  it('Frame on the Selection bar makes its rectangle a Frame, whose settings stay closed (tickets 407, 473, 1222)', async () => {
    const wrapper = await mountWithProject(6, 6) // a 4x4 Frame
    await selectOnCanvas(wrapper)

    await pressBar(wrapper, 'frame')
    await flushPromises()

    expect(framesOf(loadProjects()[0]!)).toHaveLength(2)
    expect(framesOf(loadProjects()[0]!)[1]).toMatchObject({ rows: 2, columns: 3 })
    expect(wrapper.find('[data-testid="frame-popover"]').exists()).toBe(false)
  })

  it('keeps the clipboard armed when a different Project is opened, but drops the Selection and the Undo steps (ticket 92)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    const firstId = loadProjects()[0]!.id
    await drag(wrapper, [0, 1, 5])
    await copySelection(wrapper)

    const undoOff = () => wrapper.get('[data-testid="strip-undo"]').attributes('aria-disabled') === 'true'
    expect(undoOff()).toBe(false)
    await createProjectViaForm(wrapper)
    expect(undoOff()).toBe(true)
    await pickTool(wrapper, 'select')
    const newProject = () => loadProjects().find((p) => p.id !== firstId)!

    // The clipboard survives the switch (ticket 92), so a click under Select still stamps the motif.
    // The new Project is a Canvas (ticket 342): the stamp lands at its first bead, with no Frame to count it in.
    await pressBead(wrapper, { row: 0, column: 0 })
    await wrapper.find('.app-shell').trigger('mouseup')
    expect(beadsOfLayer(newProject(), 'canvas')[0]?.[0]).toBe(defaultColorOf('red').hex)

    // A Selection does not (making one drops the clipboard, so the two are never held at once): its bar goes with it.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await pressBead(wrapper, { row: 0, column: 0 })
    await hoverBead(wrapper, { row: 1, column: 1 }, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(true)
    await createProjectViaForm(wrapper)
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)
  })

  it('Ctrl/Cmd+V under another tool pastes at the pointer (ticket 92)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await drag(wrapper, [0, 1, 0]) // out and back: a one-bead Selection (ticket 0868)
    await copySelection(wrapper)
    await pickTool(wrapper, 'paint') // leaves paste mode
    await hoverBead(wrapper, 10) // (2,2)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true }))
    await flushPromises()

    expect(frameGrid(loadProjects()[0]!)[2]![2]!.color).toBe(defaultColorOf('red').hex)
  })

  it('The Mirror bar stays with a Selection, after the Selection bar in Tab order, and both work (ticket 0809)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await projectWithMotif(wrapper)
    await selectOnCanvas(wrapper)
    await pressBar(wrapper, 'mirror-selection')
    await flushPromises()

    await drag(wrapper, [0, 1])
    await flushPromises()

    const bars = wrapper.findAll('[role="toolbar"]').map((bar) => bar.attributes('data-testid'))
    expect(bars.filter((id) => id === 'context-bar' || id === 'mirror-bar')).toEqual(['context-bar', 'mirror-bar'])
    await wrapper.get('[data-testid="mirror-bar-mode-repeat"]').trigger('click')
    expect(loadProjects()[0]!.mirror?.mode).toBe('repeat')
    await pressBar(wrapper, 'clear')
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBeNull()
    expect(wrapper.find('[data-testid="mirror-bar"]').exists()).toBe(true)
  })
})
