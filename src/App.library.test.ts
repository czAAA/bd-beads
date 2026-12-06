import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'
import { saveProjects } from './services/libraryStore'
import { openPanel } from './testUtils/pill'
import { mountWithProject, seedProject } from './testUtils/seedProject'

// The Projects library as an App page, through the app shell (ticket 1314, ADR 0085): Menu's row opens it, Escape or Close
// goes back to the open Project, a pick opens that Project, the dashed row is New Project.
beforeEach(() => localStorage.clear())

const libraryPage = (wrapper: Awaited<ReturnType<typeof mountWithProject>>) => wrapper.find('[data-testid="library-page"]')

async function openLibrary(wrapper: Awaited<ReturnType<typeof mountWithProject>>) {
  await openPanel(wrapper, 'strip-menu')
  await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
  await flushPromises()
}

describe('App Projects library page (ticket 1314)', () => {
  it('opens from Menu in place of the editor, which Escape and Close bring back on the open Project', async () => {
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    await openLibrary(wrapper)
    expect(libraryPage(wrapper).exists()).toBe(true)
    expect(wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(libraryPage(wrapper).exists()).toBe(false)
    expect(wrapper.find('[data-testid="strip-project"]').exists()).toBe(true)

    await openLibrary(wrapper)
    await wrapper.get('[data-testid="convert-close"]').trigger('click')
    await flushPromises()
    expect(libraryPage(wrapper).exists()).toBe(false)
    wrapper.unmount()
  })

  it('opens another Project from its row and leaves the page', async () => {
    const other = seedProject(6, 6)
    const first = { ...seedProject(6, 6), updatedAt: other.updatedAt + 1 }
    saveProjects([first, other])
    const wrapper = mount(App, { attachTo: document.body })
    await flushPromises()
    await openLibrary(wrapper)
    await wrapper.get(`[data-testid="select-project-${other.id}"]`).trigger('click')
    await flushPromises()
    expect(libraryPage(wrapper).exists()).toBe(false)
    wrapper.unmount()
  })

  it("its dashed row is the Menu's New Project: the page goes and the form opens", async () => {
    const wrapper = await mountWithProject(15, 30, { attachTo: document.body })
    await openLibrary(wrapper)
    await wrapper.get('[data-testid="library-new-project"]').trigger('click')
    await flushPromises()
    expect(libraryPage(wrapper).exists()).toBe(false)
    expect(wrapper.find('[data-testid="create-project"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
