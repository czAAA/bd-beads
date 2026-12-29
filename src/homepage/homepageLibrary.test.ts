import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { effectScope } from 'vue'
import HomePage from './HomePage.vue'
import { useProjectLibrary } from '../composables/project/useProjectLibrary'
import { createProject } from '../domain/createProject'
import { projectNameOf } from '../domain/layerRecord'
import { motifFileName, projectFileName, shelfFileName } from '../domain/projectFile'
import type { Motif } from '../domain/shelf'
import { en } from '../i18n/en'
import { fillBlanks } from '../domain/fillBlanks'
import { memoryLibraryStore } from '../services/memoryLibraryStore'
import { memoryShelfStore } from '../services/shelfStore'
import type { SinceFiles } from '../services/sinceFileStore'
import { readProjectsFile } from '../services/projectFileCodec'
import type { DownloadFile } from '../services/fileDownload'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import { useDevicePreferences } from '../services/devicePreferences'

vi.mock('./inside/WhatsInside.vue', () => ({ default: { render: () => null } }))

const moth = () => createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })
const star: Motif = { id: 'star', name: 'Star', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: 0 }
/** A second, so each of a Motif's two moves can be pressed. */
const dot: Motif = { ...star, id: 'dot', name: 'Dot' }

/** The device preferences outlive a mount, so a section one press folded would hide the next one's button. */
const unfold = () => (useDevicePreferences().get('panelSectionsClosed').value = [])

afterEach(() => {
  vi.restoreAllMocks()
  unfold()
  localStorage.clear()
  document.body.innerHTML = ''
})

/** The Homepage with the Menu's Projects library open on one Project, which has a picture, and two Motifs. */
async function openedLibrary() {
  const project = { ...moth(), referenceImage: { picture: { name: 'fox.png', type: 'image/png', width: 8, height: 8, bytes: 7 }, place: { x: 0, y: 0, width: 4, angle: 0 }, opacity: 50 as const, shown: true } }
  const library = effectScope().run(() => useProjectLibrary(memoryLibraryStore([project])))!
  const downloadFile = vi.fn<DownloadFile>(async () => 'downloaded' as const)
  const pictureStore = { get: async () => new Blob(['picture'], { type: 'image/png' }) }
  let records: SinceFiles = {}
  const sinceFiles = { read: () => records, write: (next: SinceFiles) => void (records = next) }
  const wrapper = mount(HomePage, {
    props: { projectCount: 1, openLibrary: async () => library, shelfStore: memoryShelfStore([star, dot]), downloadFile, pictureStore, sinceFiles, feedback: fakeFeedback() },
    attachTo: document.body,
  })
  await wrapper.get('[data-testid="strip-menu"]').trigger('click')
  await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
  await flushPromises()
  const press = async (testid: string) => {
    await wrapper.get(`[data-testid="${testid}"]`).trigger('click')
    await flushPromises()
  }
  const toast = () => document.querySelector('[data-testid="saved-file"]')?.textContent ?? ''
  return { wrapper, library, project, downloadFile, records: () => records, press, toast }
}

describe("HomePage's Projects library: its buttons (ticket 1542)", () => {
  it("saves a Project's file under its name, says so, and counts its beads since a file from 0", async () => {
    const { project, downloadFile, records, press, toast } = await openedLibrary()
    await press(`save-project-file-${project.id}`)

    const fileName = projectFileName(project)
    // A file is packed through a stream, so it lands some turns after the press.
    await vi.waitFor(() => expect(toast()).toContain(fileName))
    expect(downloadFile).toHaveBeenCalledWith(fileName, expect.anything(), 'application/json')
    expect(toast()).toContain(fillBlanks(en.saveBox.savedFile.downloaded, { file: fileName }))
    expect(records()[project.id]).toMatchObject({ beads: 0, fileName })
    const written = downloadFile.mock.calls[0]![1] as Uint8Array<ArrayBuffer>
    expect([...(await readProjectsFile(new Blob([written]))).pictures.keys()]).toEqual([project.id])
  })

  it('saves a Motif file and the Shelf, each saying so', async () => {
    const { downloadFile, press, toast } = await openedLibrary()
    await press('save-motif-star')
    await vi.waitFor(() => expect(toast()).toContain(motifFileName('Star')))
    expect(downloadFile).toHaveBeenLastCalledWith(motifFileName('Star'), expect.anything(), 'application/json')

    await press('save-shelf')
    await vi.waitFor(() => expect(toast()).toContain(shelfFileName()))
    expect(downloadFile).toHaveBeenLastCalledWith(shelfFileName(), expect.anything(), 'application/json')
  })

  it('makes a Project of a Motif, keeps it and opens it, asking nothing', async () => {
    const { wrapper, library, press } = await openedLibrary()
    await press('make-project-star')

    const made = library.projects.value.find((each) => projectNameOf(each) === 'Star')!
    expect(wrapper.emitted('openProject')).toEqual([[made.id]])
    expect(wrapper.find('[role="dialog"][aria-modal="true"]').exists()).toBe(false)
  })

  it('leaves no button unanswered', async () => {
    const picked = vi.spyOn(HTMLInputElement.prototype, 'click')
    const buttonsOf = (wrapper: Awaited<ReturnType<typeof openedLibrary>>['wrapper']) => wrapper.findAll('[data-testid="project-list"] button')
    const first = await openedLibrary()
    const count = buttonsOf(first.wrapper).length
    first.wrapper.unmount()
    expect(count).toBeGreaterThan(5)

    for (let index = 0; index < count; index += 1) {
      document.body.innerHTML = ''
      localStorage.clear()
      unfold()
      const { wrapper, downloadFile } = await openedLibrary()
      const button = buttonsOf(wrapper)[index]!
      const named = button.attributes('data-testid') ?? button.attributes('aria-label') ?? button.text()
      // The first Motif can't go up nor the last down (the other's same button is pressed), and a drag handle answers
      // a drag or an arrow key, not a press.
      if (named === 'motif-up-star' || named === 'motif-down-dot' || named.startsWith('motif-drag-')) continue
      expect(button.attributes('aria-disabled'), `${named} is disabled, so nothing presses it`).not.toBe('true')
      const before = { page: document.body.innerHTML, events: Object.keys(wrapper.emitted()).length, picked: picked.mock.calls.length }

      await button.trigger('click')
      await flushPromises()

      // Waited for, as a saved file is packed through a stream.
      await vi.waitFor(() => {
        const after = { page: document.body.innerHTML, events: Object.keys(wrapper.emitted()).length, picked: picked.mock.calls.length }
        expect(downloadFile.mock.calls.length > 0 || JSON.stringify(after) !== JSON.stringify(before), `${named} does nothing on the Homepage`).toBe(true)
      })
      wrapper.unmount()
    }
  })
})
