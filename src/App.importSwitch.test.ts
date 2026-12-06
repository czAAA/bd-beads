import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { settleImport } from './testUtils/settleImport'
import { gzipJson } from './testUtils/gzipJson'
import { mount } from '@vue/test-utils'
import App from './App.vue'
import { pressBead } from './testUtils/beads'
import { createProject } from './domain/createProject'
import type { Project } from './domain/project'
import { serializeLibrary } from './domain/projectFile'
import { loadProjects } from './services/libraryStore'
import { en } from './i18n/en'
import { createProjectViaForm } from './testUtils/seedProject'
import { refuseStorageWrites } from './testUtils/storageWrites'
import { openPanel, openSavedProjects, pickColor } from './testUtils/pill'
import { canvasOf } from './domain/layerRecord'
import { defaultColorOf } from './testUtils/defaultColors'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

afterEach(() => vi.restoreAllMocks())

type Wrapper = ReturnType<typeof mount>

function makeProject(name: string): Project {
  return createProject({ name, technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 15, height: 15, unit: 'mm' } })
}

/** Picks a file for the import control: the project bar's with no Project open, the Menu's Projects library otherwise. */
async function pick(wrapper: Wrapper, contents: string) {
  if (!wrapper.find('[data-testid="phone-bar-import-file"]').exists()) {
    await openSavedProjects(wrapper)
  }
  const input = wrapper.find<HTMLInputElement>('[data-testid="phone-bar-import-file"], [data-testid="library-import-file"], [data-testid="menu-import-file"]')
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [new File([await gzipJson(contents)], 'import.openbeads', { type: 'application/json' })],
  })
  await input.trigger('change')
  await settleImport()
}

const modal = (wrapper: Wrapper) => wrapper.find('[data-testid="import-switch-modal"]')
/** The open Project's summary line, in the Project panel. */
const openName = async (wrapper: Wrapper) => {
  // What came in was brought in on the library page, which a Project that opens leaves; one that stays leaves it here.
  if (wrapper.find('[data-testid="library-page"]').exists()) await wrapper.get('[data-testid="convert-close"]').trigger('click')
  await openPanel(wrapper, 'strip-project')
  return wrapper.find('[data-testid="project-name"]').text()
}
const libraryNames = () => loadProjects().map((project) => canvasOf(project).name).sort()
const click = (wrapper: Wrapper, testId: string) => wrapper.find(`[data-testid="${testId}"]`).trigger('click')

describe('App import asks whether to open what came in (tickets 154, 0860)', () => {
  it('puts what came in in the library at once, and the open Project stays until answered', async () => {
    const wrapper = mount(App)
    await createProjectViaForm(wrapper, 'Current')

    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    expect(modal(wrapper).find('.app-modal__title').text()).toBe('Open “Fox”?')
    expect(await openName(wrapper)).toContain('Current')
    expect(libraryNames()).toEqual(['Current', 'Fox'])
  })

  it('Open opens the imported Project and keeps the old one in the library', async () => {
    const wrapper = mount(App)
    await createProjectViaForm(wrapper, 'Current')
    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    await click(wrapper, 'confirm-modal-confirm')

    expect(modal(wrapper).exists()).toBe(false)
    expect(await openName(wrapper)).toContain('Fox')
    expect(libraryNames()).toEqual(['Current', 'Fox'])
  })

  it('Stay here leaves the open Project open', async () => {
    const wrapper = mount(App)
    await createProjectViaForm(wrapper, 'Current')
    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    await click(wrapper, 'confirm-modal-cancel')

    expect(modal(wrapper).exists()).toBe(false)
    expect(await openName(wrapper)).toContain('Current')
    expect(libraryNames()).toEqual(['Current', 'Fox'])
  })

  it('brings a file whose name is taken in under the next free number, and says so (ticket 0860)', async () => {
    const wrapper = mount(App)
    await createProjectViaForm(wrapper, 'Summer bracelet')

    await pick(wrapper, serializeLibrary([makeProject('Summer bracelet')]))

    expect(modal(wrapper).text()).toContain('“Summer bracelet” is already in the Projects library, so the file came in as “Summer bracelet 2”.')
    expect(libraryNames()).toEqual(['Summer bracelet', 'Summer bracelet 2'])
  })

  it('shows no modal when no Project is open, and opens what came in as before', async () => {
    const wrapper = mount(App)

    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    expect(modal(wrapper).exists()).toBe(false)
    expect(await openName(wrapper)).toContain('Fox')
    expect(libraryNames()).toEqual(['Fox'])
  })

  describe('when the last save did not get through', () => {
    async function unsavedApp() {
      const wrapper = mount(App)
      await createProjectViaForm(wrapper, 'Current')
      const spy = refuseStorageWrites('openbeads:patterns')
      await pickColor(wrapper, defaultColorOf('red').id)
      await pressBead(wrapper, { row: 0, column: 0 })
      await wrapper.find('.app-shell').trigger('mouseup')
      expect(wrapper.find('[data-testid="save-failed-message"]').exists()).toBe(true)
      return { wrapper, spy }
    }

    it('says the current Project is not saved and offers Save, not a claim that it is', async () => {
      const { wrapper } = await unsavedApp()
      await pick(wrapper, serializeLibrary([makeProject('Fox')]))

      expect(modal(wrapper).text()).toContain('“Current” is not saved')
      expect(modal(wrapper).text()).not.toContain('is saved')
      expect(wrapper.find('[data-testid="confirm-modal-confirm"]').text()).toBe(en.importSwitch.saveButton)
      await wrapper.find('[data-testid="confirm-modal-more"]').trigger('click')
      expect(wrapper.find('[data-testid="confirm-modal-choice-unsaved"]').text()).toBe(en.importSwitch.openUnsavedButton)
    })
  })
})
