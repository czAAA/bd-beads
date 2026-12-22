import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import App from './App.vue'
import { drawnProject, pressBead } from './testUtils/beads'
import { BEAD_CATALOG } from './domain/beads'
import { createProject } from './domain/createProject'
import { loadProjects, saveProjects } from './services/libraryStore'
import { ru } from './i18n/ru'
import { mountWithProject } from './testUtils/seedProject'
import { refuseStorageWrites } from './testUtils/storageWrites'
import { pickColor } from './testUtils/pill'
import { frameGrid } from './testUtils/frameGrid'
import { layersView, withLayers } from './testUtils/layerFields'
import { defaultColorOf } from './testUtils/defaultColors'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'ru') // these tests read the Russian dictionary
})

/** What spans the areas: start-up, saving and reopening. Each area's wiring is in its own `App.<area>.test.ts`. */
describe('App', () => {
  it('opens the saved Project at start-up, and shows it unchanged after a reload', async () => {
    const first = await mountWithProject(15, 30)
    expect(layersView(drawnProject(first))).toMatchObject({ frame: { technique: 'loom' as const, rows: 20, columns: 10 } })
    first.unmount()

    const afterReload = mount(App)

    expect(afterReload.find('[data-testid="bead-section"]').exists()).toBe(false)
    expect(layersView(drawnProject(afterReload))).toMatchObject({ frame: { technique: 'loom' as const, rows: 20, columns: 10 } })
  })

  it('still opens and paints a Project created with a since-removed custom Bead', async () => {
    const project = createProject({
      technique: 'loom',
      beadId: cubeBead.id,
      size: { width: 15, height: 15, unit: 'mm' },
    })
    saveProjects([withLayers(project, { beadId: 'acme-fancy-8-0' })])

    const wrapper = mount(App)

    expect(wrapper.find('[data-testid="project-surface"]').exists()).toBe(true)

    // The Palette is the Project's own (ADR 0103): a Bead nobody knows leaves the Cube's red its default color.
    await pickColor(wrapper, defaultColorOf('red').id)
    await pressBead(wrapper, 0)
    await wrapper.trigger('mouseup')
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe(defaultColorOf('red').hex)
  })
})

/** Ticket 55: saving follows the Project library instead of sitting on the per-cell edit path. */
describe('App storage writes', () => {
  /** The Project library's own key: the refusing below is scoped to it. */
  const PROJECTS_KEY = 'openbeads:patterns'

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('says so when a write to storage is refused', async () => {
    const wrapper = await mountWithProject(15, 30)
    expect(wrapper.find('[data-testid="save-failed-message"]').exists()).toBe(false)

    refuseStorageWrites(PROJECTS_KEY)
    await pickColor(wrapper, defaultColorOf('red').id)
    await pressBead(wrapper, 0)
    await wrapper.trigger('mouseup')

    expect(wrapper.find('[data-testid="save-failed-message"]').text()).toBe(ru.storage.saveFailedMessage)
  })

  it('asks before a reload or closing the tab while the last save failed (ticket 0858)', async () => {
    const wrapper = await mountWithProject(15, 30)
    const reloadAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(reloadAsks()).toBe(false)

    refuseStorageWrites(PROJECTS_KEY)
    await pickColor(wrapper, defaultColorOf('red').id)
    await pressBead(wrapper, 0)
    await wrapper.trigger('mouseup')
    expect(reloadAsks()).toBe(true)
    wrapper.unmount()
  })
})
