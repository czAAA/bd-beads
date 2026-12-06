import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { beadColor, hoverBead, pressBead, selectedBeadCount } from './testUtils/beads'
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

  function selectedCount(wrapper: ReturnType<typeof mount>) {
    return selectedBeadCount(wrapper)
  }

  /** A 4x4 Project with a red cell at (0,0) and a blue one at (1,1), ready to copy as a two-color motif. */
  async function projectWithMotif(wrapper: ReturnType<typeof mount>) {
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0) // (0,0)
    await pickColor(wrapper, defaultColorOf('blue').id)
    await click(wrapper, 5) // (1,1)
    await pickTool(wrapper, 'select')
  }

  it('Add to Shelf, then a stamp in another Project from its tag, which Undo takes back (spec 1284)', async () => {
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
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
    await flushPromises()
    expect(beadColor(wrapper, 0)).toBeNull()
  })

  it('New Project from selection adds a Project of the selected beads and leaves the open one as it is (ticket 1316)', async () => {
    saveProjects([seedProject(6, 6)])
    const wrapper = mount(App)
    await flushPromises()
    await projectWithMotif(wrapper)
    await selectAll(wrapper)
    await pressBar(wrapper, 'new-project-from-selection')
    await flushPromises()
    const beadsIn = (project: ReturnType<typeof loadProjects>[number]) =>
      Object.values(beadsOfLayer(project, 'canvas')).flatMap((row) => Object.values(row))
    // The open Project's own save waits for its debounce; the new one is saved at once.
    expect(loadProjects()).toHaveLength(2)
    expect(beadsIn(loadProjects()[0]!)).toHaveLength(2)
    expect(new Set(loadProjects().map((project) => project.id)).size).toBe(2)
    expect(beadColor(wrapper, 0)).toBe(defaultColorOf('red').hex)
    expect(wrapper.text()).toContain('бисеринок: 2')
  })

  it('Piece selects the rectangle round the tapped bead\'s Piece, inside a Selection too (ticket 414)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await projectWithMotif(wrapper) // red (0,0) and blue (1,1) touch at a corner: one Piece
    await pickTool(wrapper, 'piece')

    await click(wrapper, 5)
    expect(selectedCount(wrapper)).toBe(4)

    // Inside a rectangle Selection the press goes to it, and is still a Piece tap, not Select's tap, which drops it.
    await selectAll(wrapper)
    await pickTool(wrapper, 'piece')
    await pressBead(wrapper, 5)
    await wrapper.find('[data-testid="project-surface"]').trigger('pointerup')
    expect(selectedCount(wrapper)).toBe(4)
  })

  it('Select all selects the Frame\'s inside from another tool, and makes Select active (tickets 414, 428)', async () => {
    const wrapper = await mountWithProject(6, 6) // a 4x4 Frame
    await projectWithMotif(wrapper)
    await pickTool(wrapper, 'paint')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true }))
    await flushPromises()

    expect(selectedCount(wrapper)).toBe(16)
    expect(wrapper.find('[data-testid="pill-tool-select"]').attributes('aria-pressed')).toBe('true')
  })

  it('keeps the Selection across Select and Piece, and drops it for any other tool (ticket 414)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await selectAll(wrapper)

    await pickTool(wrapper, 'piece')
    expect(selectedCount(wrapper)).toBe(16)
    await pickTool(wrapper, 'select')
    expect(selectedCount(wrapper)).toBe(16)
    await pickTool(wrapper, 'paint')
    expect(selectedCount(wrapper)).toBe(0)
  })

  it('marks out a rectangle as the cursor is dragged, and keeps it after the drag ends', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await pickTool(wrapper, 'select')

    await drag(wrapper, [0, 1, 5]) // (0,0) -> (1,1)

    expect(selectedCount(wrapper)).toBe(4)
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

  it('moves the Selection by a drag from inside it, and a press there that never moves drops it (tickets 414, 0868)', async () => {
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

    await pressBead(wrapper, { row: 2, column: 2 })
    await wrapper.find('[data-testid="project-surface"]').trigger('pointerup')
    expect(selectedCount(wrapper)).toBe(0)
  })

  it('a tap beside the Selection drops it and selects nothing, and a drag makes a new one (ticket 0868)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await pickTool(wrapper, 'select')
    await drag(wrapper, [0, 1, 5]) // (0,0) -> (1,1)
    expect(selectedCount(wrapper)).toBe(4)

    await click(wrapper, 15) // (3,3)
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)

    await drag(wrapper, [10, 11]) // (2,2) -> (2,3)
    expect(selectedCount(wrapper)).toBe(2)
  })

  it('stamps the copied block where it is clicked', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await drag(wrapper, [0, 1, 5])
    await copySelection(wrapper)

    await click(wrapper, 10) // (2,2)

    const grid = frameGrid(loadProjects()[0]!)
    expect(grid[2]![2]!.color).toBe(defaultColorOf('red').hex)
    expect(grid[3]![3]!.color).toBe(defaultColorOf('blue').hex)
  })

  it('Clear selection empties a partial Selection at once, with no confirmation (ticket 415)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await drag(wrapper, [0, 1])

    await pressBar(wrapper, 'clear')

    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(false)
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBeNull()
    expect(frameGrid(loadProjects()[0]!)[1]![1]!.color).toBe(defaultColorOf('blue').hex)
  })

  it('Select all then Clear selection asks before wiping the drawing (ticket 415)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await selectAll(wrapper)

    await pressBar(wrapper, 'clear')

    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(true)
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe(defaultColorOf('red').hex)
  })

  it('choosing the Eraser with a Selection only leaves Select: the beads stay', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await selectAll(wrapper)

    await pickTool(wrapper, 'erase')

    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(false)
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe(defaultColorOf('red').hex)
  })

  it('Frame on the Selection bar adds a Frame, refused naming the Frame its margin would meet (tickets 407, 1222)', async () => {
    const wrapper = await mountWithProject(6, 6) // a 4x4 Frame
    await projectWithMotif(wrapper) // red (0,0) and blue (1,1): one Piece
    await pickTool(wrapper, 'piece')
    await click(wrapper, 5)

    await pressBar(wrapper, 'frame')
    await flushPromises()

    expect(framesOf(loadProjects()[0]!)).toHaveLength(1)
    expect(wrapper.find('[data-testid="frame-meets"]').exists()).toBe(true)
  })

  it('Fill gives every position in the Selection the current colour (ticket 415)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await drag(wrapper, [0, 1, 5])

    await pressBar(wrapper, 'fill')

    const grid = frameGrid(loadProjects()[0]!)
    expect(grid[0]![1]!.color).not.toBeNull()
    expect(grid[1]![0]!.color).not.toBeNull()
  })

  it('keeps the clipboard armed when a different Project is opened, but drops the Selection (ticket 92)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    const firstId = loadProjects()[0]!.id
    await drag(wrapper, [0, 1, 5])
    await copySelection(wrapper)

    await createProjectViaForm(wrapper)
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

  it('Ctrl/Cmd+V under another tool pastes at the pointer and turns paste mode back on under Select (tickets 92, 437)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await projectWithMotif(wrapper)
    await drag(wrapper, [0, 1, 0]) // out and back: a one-bead Selection (ticket 0868)
    await copySelection(wrapper)
    await pickTool(wrapper, 'paint') // leaves paste mode
    await hoverBead(wrapper, 10) // (2,2)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true }))
    await flushPromises()

    expect(frameGrid(loadProjects()[0]!)[2]![2]!.color).toBe(defaultColorOf('red').hex)
    // Paste mode is on: its tile is lit, and a click stamps rather than starting a Selection.
    expect(wrapper.find('[data-testid="pill-tool-paste"]').attributes('aria-pressed')).toBe('true')
    await click(wrapper, 15) // (3,3)
    expect(frameGrid(loadProjects()[0]!)[3]![3]!.color).toBe(defaultColorOf('red').hex)
  })

  it('Mirror on the Selection bar makes the Selection\'s rectangle the Mirror, clears it and shows the Mirror bar (ADR 0082)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    const { frame } = coversOf(loadProjects()[0]!)[0]!
    await pickTool(wrapper, 'select')
    const top = { row: frame.row - 10, column: frame.column }
    await pressBead(wrapper, top)
    await hoverBead(wrapper, { row: top.row + 1, column: top.column + 2 }, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')

    await pressBar(wrapper, 'mirror-selection')
    await flushPromises()

    expect(loadProjects()[0]!.mirror?.place).toEqual({ layer: 'canvas', area: { ...top, rows: 2, columns: 3 } })
    expect(selectedBeadCount(wrapper)).toBe(0)
    expect(wrapper.find('[data-testid="mirror-bar"]').exists()).toBe(true)
  })

  it('The Mirror bar stays with a Selection, after the Selection bar in Tab order, and both work (ticket 0809)', async () => {
    const wrapper = await mountWithProject(6, 6) // 4x4
    await projectWithMotif(wrapper)
    const { frame } = coversOf(loadProjects()[0]!)[0]!
    const top = { row: frame.row - 10, column: frame.column }
    await pressBead(wrapper, top)
    await hoverBead(wrapper, { row: top.row + 1, column: top.column + 2 }, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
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
