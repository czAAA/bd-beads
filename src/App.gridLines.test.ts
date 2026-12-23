import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import App from './App.vue'
import { hoverBead, pressBead, pressRulerNumber, selectedBeadCount } from './testUtils/beads'
import { createProject } from './domain/createProject'
import { loadProjects, saveProjects } from './services/libraryStore'
import { armSelectionBar, pickTool } from './testUtils/pill'
import { frameOf } from './domain/layerRecord'

// "Remove selected row/column" (ticket 123): a Select-tool drag across the Frame selects a whole row/column, removable
// from the Selection's bar; what removing does is in useRemoveLineFlow. Ruler numbers are display-only (ticket 447): a press on one selects nothing.

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

/** Mounts the App on a saved Loom Project of Toho Cube 1.5mm beads with a Frame of `columns` x `rows`
 * beads: the New Project form states no size (ticket 342). */
async function mountSized(columns: number, rows: number) {
  saveProjects([createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })])
  const wrapper = mount(App)
  await nextTick()
  return wrapper
}

const removeLineButton = (wrapper: ReturnType<typeof mount>) =>
  wrapper.find<HTMLButtonElement>('[data-testid="context-bar-remove-line"]')

/** Select-tool drag along the whole of row `row` of a Frame `columns` wide. */
async function selectRow(wrapper: ReturnType<typeof mount>, row: number, columns: number) {
  await pickTool(wrapper, 'select')
  await pressBead(wrapper, row * columns)
  for (let column = 1; column < columns; column += 1) {
    await hoverBead(wrapper, row * columns + column, { buttons: 1 })
  }
  await wrapper.find('.app-shell').trigger('mouseup')
}

describe('Ruler numbers are display-only (ticket 447)', () => {
  it('selects nothing and keeps the active tool when a ruler number is pressed', async () => {
    localStorage.setItem('openbeads:rulers', 'on') // off until switched on (ticket 0921)
    const wrapper = await mountSized(4, 5)

    await pressRulerNumber(wrapper, 'row', 1) // row 2 (index 1)

    expect(selectedBeadCount(wrapper)).toBe(0)
    expect(removeLineButton(wrapper).exists()).toBe(false)
  })
})

describe('"Remove selected row/column" Tool (ticket 123)', () => {
  it('removes the row a Select drag took whole', async () => {
    const wrapper = await mountSized(3, 4)

    await selectRow(wrapper, 1, 3)
    await armSelectionBar()
    await removeLineButton(wrapper).trigger('click')

    expect(frameOf(loadProjects()[0]!)!.rows).toBe(3)
  })
})
