import { beforeEach, describe, expect, it } from 'vitest'
import type { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ProjectSurface from './components/canvas/ProjectSurface.vue'
import { pressBead } from './testUtils/beads'
import { loadProjects } from './services/libraryStore'
import { mountWithProject } from './testUtils/seedProject'
import { flushPromises } from '@vue/test-utils'
import { deleteAll, pickColor } from './testUtils/pill'
import { frameGrid } from './testUtils/frameGrid'
import { ru } from './i18n/ru'
import { defaultColorOf } from './testUtils/defaultColors'

// Each test drives one control to its flow. What the flows decide is in useRowOps and useDeleteAllFlow, the rules in
// domain/project, what the controls show in ProgressBar, BeadQuantities and ConfirmModal (ticket 0603), and Replace
// bead from the Project panel in AppPanels.test (ticket 0618).

beforeEach(() => {
  localStorage.setItem('openbeads:locale', 'ru') // these tests read the Russian dictionary
})

/** Presses and releases one bead without moving: a click. */
async function click(wrapper: ReturnType<typeof mount>, index: number) {
  await pressBead(wrapper, index)
  await wrapper.find('.app-shell').trigger('mouseup')
}

const loadedProject = () => loadProjects()[0]!

describe('App row progress', () => {
  it('keeps Show row marks per Frame in the Project, on for a new one: handed to the bar and the canvas', async () => {
    const wrapper = await mountWithProject(15, 30)
    // Show row marks, the strip's icon (tickets 1256, 1337): selected while the marks are hidden.
    const marks = () => wrapper.get('[data-testid="margin-progress-strip-marks"]')

    expect(marks().classes()).not.toContain('icon-btn--selected')

    await marks().trigger('click')

    expect(marks().classes()).toContain('icon-btn--selected')
    expect(JSON.stringify(loadProjects()[0]!.layers.at(-1))).toContain('"rowMarks":false')
  })

  it('hands a press of Row done to the canvas, which Undo stops (ticket 0730)', async () => {
    const wrapper = await mountWithProject(15, 30)
    const rowPress = () => wrapper.findComponent(ProjectSurface).props('rowPress')
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0)

    await wrapper.find('[data-testid="margin-progress-next"]').trigger('click')
    expect(rowPress()).toMatchObject({ done: true, from: 0, to: 1 })

    await wrapper.find('[data-testid="strip-undo"]').trigger('click')
    expect(rowPress()).toBeUndefined()
  })

  it('shows the thread from the needle\'s press, and puts the row back with Escape and with Undo (ticket 1519)', async () => {
    const wrapper = await mountWithProject(15, 30)
    const thread = () => wrapper.findComponent(ProjectSurface).props('thread')
    const needle = () => wrapper.get('[data-testid="row-needle"]')
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0)
    await click(wrapper, 40)

    await needle().trigger('click')
    expect(thread()).toBeDefined()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(thread()).toBeUndefined()

    await needle().trigger('click')
    await wrapper.find('[data-testid="strip-undo"]').trigger('click')
    expect(thread()).toBeUndefined()
  })

  it('says each row move aloud through the announcer (ticket 0934)', async () => {
    const wrapper = await mountWithProject(15, 30)
    await wrapper.find('[data-testid="margin-progress-next"]').trigger('click')
    await nextTick()
    expect(wrapper.get('[data-testid="announcer"]').text()).toBe('Ряд 2 из 20')
  })
})

describe('App rows marked done', () => {
  it('says why a press on a row marked done draws nothing (ticket 0848)', async () => {
    const wrapper = await mountWithProject(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)
    await wrapper.find('[data-testid="margin-progress-next"]').trigger('click')
    await click(wrapper, 0)
    expect(wrapper.get('[data-testid="marked-done"]').text()).toContain(ru.rowProgress.markedDoneToast)
  })
})

describe('App delete all', () => {
  it('asks first, then empties every cell', async () => {
    const wrapper = await mountWithProject(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)
    await click(wrapper, 0)

    await deleteAll(wrapper)
    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')

    expect(frameGrid(loadedProject()).flat().every((cell) => cell.color === null)).toBe(true)
  })
})

describe('App bead quantities', () => {
  it('counts the painted beads in the Frame\'s settings popover (tickets 0932, 1222)', async () => {
    const wrapper = await mountWithProject(15, 30)
    await pickColor(wrapper, defaultColorOf('red').id)
    // Released: the counts wait for a stroke to end (ticket 0680).
    await click(wrapper, 0)

    await wrapper.get('[data-testid="margin-frame-tools"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="bead-quantities"] [aria-expanded="false"]').trigger('click')
    expect(wrapper.get(`[data-hex="${defaultColorOf('red').hex}"] [data-testid="beads-row-count"]`).text()).toBe('1')
  })
})
