import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { mount } from '@vue/test-utils'
import { mountWithProject } from './testUtils/seedProject'
import { hoverBead, pressBead } from './testUtils/beads'
import { pressBar, pickColor, pickTool, rotate } from './testUtils/pill'
import { loadProjects } from './services/libraryStore'
import { frameGrid } from './testUtils/frameGrid'
import { frameOf } from './domain/layerRecord'
import ProjectSurface from './components/canvas/ProjectSurface.vue'
import { defaultColorOf } from './testUtils/defaultColors'

/** A drag across the grid, released on the shell (a real drag can end anywhere), which is what commits it to undo history. */
async function drag(wrapper: ReturnType<typeof mount>, indices: number[]) {
  await pressBead(wrapper, indices[0]!)
  for (const index of indices.slice(1)) {
    await hoverBead(wrapper, index, { buttons: 1 })
  }
  await wrapper.find('.app-shell').trigger('mouseup')
}

describe('the Selection bar (tickets 168, 295, 415)', () => {
  it('shows the size of a small Selection while it is being dragged, not only after (ticket 1208)', async () => {
    const wrapper = await mountWithProject(3, 30)
    await pickTool(wrapper, 'select')
    await pressBead(wrapper, 0)
    await hoverBead(wrapper, 1, { buttons: 1 }) // 2 beads: too few for handles or ruler numbers

    const size = wrapper.get('[data-testid="context-bar-size"]')
    expect(size.text()).toMatch(/^2×1 ≈ /)
    expect(size.isVisible()).toBe(true)
    expect(wrapper.get('[data-testid="context-bar"]').isVisible()).toBe(true)
  })

  it('asks before Remove line takes a finished row, and takes it on confirm, the Selection with it (ticket 0647)', async () => {
    const wrapper = await mountWithProject(3, 30)
    await wrapper.get('[data-testid="margin-progress-next"]').trigger('click')
    await pickTool(wrapper, 'select')
    await drag(wrapper, [0, 1])

    const rows = frameOf(loadProjects()[0])!.rows
    await pressBar(wrapper, 'remove-line')
    expect(frameOf(loadProjects()[0])!.rows).toBe(rows)
    await wrapper.get('[data-testid="remove-line-modal"] [data-testid="confirm-modal-confirm"]').trigger('click')
    expect(frameOf(loadProjects()[0])!.rows).toBe(rows - 1)
    expect(wrapper.find('[data-testid="context-bar"]').exists()).toBe(false)
  })

  it('turns the Selection a quarter through Rotate (ticket 416)', async () => {
    const wrapper = await mountWithProject(4.5, 3) // 3 columns x 2 rows
    await pickColor(wrapper, defaultColorOf('red').id)
    await drag(wrapper, [0, 1]) // the top row's first two beads

    await pickTool(wrapper, 'piece') // a tap on the strip selects its rectangle
    await drag(wrapper, [0])
    await rotate(wrapper)

    // The 1 x 2 strip becomes a 2 x 1 column on its right: the left bead goes to the top, the right one below it.
    const grid = frameGrid(loadProjects()[0]!)
    expect([grid[0]![0]!.color, grid[0]![1]!.color, grid[1]![1]!.color]).toEqual([null, defaultColorOf('red').hex, defaultColorOf('red').hex])
  })

  it('moves the Selection a bead with an arrow on its move grip (ticket 0808)', async () => {
    const wrapper = await mountWithProject(6, 6)
    await pickTool(wrapper, 'select')
    await drag(wrapper, [0, 1])
    const surface = wrapper.findComponent(ProjectSurface)
    const before = surface.props('selection')!

    await wrapper.get('[data-testid="context-bar-move"]').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(surface.props('selection')).toMatchObject({ top: before.top + 1, left: before.left, rows: before.rows, columns: before.columns })
  })

  it('replaces the colors of the Selection alone, which stays, and closes with a change of it (ticket 1471)', async () => {
    const wrapper = await mountWithProject(9, 30)
    const [red, blue] = [defaultColorOf('red'), defaultColorOf('blue')]
    await pickColor(wrapper, red.id)
    await drag(wrapper, [0, 1, 2])
    await pickTool(wrapper, 'select')
    await drag(wrapper, [0, 1])
    await pressBar(wrapper, 'replace-color')
    const strip = () => wrapper.find('[data-replace-strip]')
    await strip().get(`[data-testid="replace-strip-color"][data-hex="${blue.hex}"]`).trigger('click')
    expect(frameGrid(loadProjects()[0]!)[0]!.slice(0, 3).map((bead) => bead!.color)).toEqual([blue.hex, blue.hex, red.hex])
    expect(wrapper.get('[data-testid="context-bar-size"]').text()).toMatch(/^2×1 ≈ /)
    expect(strip().exists()).toBe(true)

    await wrapper.get('[data-testid="context-bar-move"]').trigger('keydown', { key: 'ArrowRight' })
    expect(strip().exists()).toBe(false)
  })
})
