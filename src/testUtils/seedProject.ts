import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import App from '../App.vue'
import { DEFAULT_BEAD } from '../domain/beads'
import { createProject } from '../domain/createProject'
import { saveProjects } from '../services/libraryStore'
import { openNewProject } from './pill'

/** In mm, to start without driving the New Project form. */
export function seedProject(widthMm: number, heightMm: number) {
  const project = createProject({
    technique: 'loom',
    beadId: DEFAULT_BEAD.id,
    size: { width: widthMm, height: heightMm, unit: 'mm' },
  })
  saveProjects([project])
  return project
}

/** As if it had been created and then the page reloaded. */
export async function mountWithProject(widthMm: number, heightMm: number, options: Parameters<typeof mount>[1] = {}) {
  seedProject(widthMm, heightMm)
  const wrapper = mount(App, options)
  await nextTick()
  return wrapper
}

export async function createProjectViaForm(wrapper: ReturnType<typeof mount>, name?: string) {
  await openNewProject(wrapper)
  const sheet = wrapper.get('[data-testid="panel-body"]')
  if (name !== undefined) {
    await sheet.get('[data-testid="name-input"]').setValue(name)
  }
  await sheet.get('form').trigger('submit')
  await nextTick()
}
