import { beforeEach, describe, expect, it } from 'vitest'
import { settleImport } from './testUtils/settleImport'
import { gzipJson } from './testUtils/gzipJson'
import { mount } from '@vue/test-utils'
import App from './App.vue'
import { createProject } from './domain/createProject'
import type { Project } from './domain/project'
import { serializeLibrary } from './domain/projectFile'
import { loadProjects } from './services/libraryStore'
import { createProjectViaForm } from './testUtils/seedProject'
import { openPanel, openSavedProjects } from './testUtils/pill'
import { canvasOf } from './domain/layerRecord'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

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

// The question's own words and answers are in AppDialogs.test, what each answer does in useImportSwitchFlow.
describe('App import asks whether to open what came in (tickets 154, 0860)', () => {
  it('Open opens the Project a file brought into the library, and keeps the old one there', async () => {
    const wrapper = mount(App)
    await createProjectViaForm(wrapper, 'Current')
    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    await click(wrapper, 'confirm-modal-confirm')

    expect(modal(wrapper).exists()).toBe(false)
    expect(await openName(wrapper)).toContain('Fox')
    expect(libraryNames()).toEqual(['Current', 'Fox'])
  })

  it('shows no modal when no Project is open, and opens what came in as before', async () => {
    const wrapper = mount(App)

    await pick(wrapper, serializeLibrary([makeProject('Fox')]))

    expect(modal(wrapper).exists()).toBe(false)
    expect(await openName(wrapper)).toContain('Fox')
    expect(libraryNames()).toEqual(['Fox'])
  })
})
