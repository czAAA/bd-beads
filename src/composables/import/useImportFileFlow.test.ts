import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useImportFileFlow, type ImportFileDeps } from './useImportFileFlow'
import { BEAD_CATALOG } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf, withLayer } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { serializeLibrary, serializeMotifs, serializeProject } from '../../domain/projectFile'
import { en } from '../../i18n/en'
import { gzipJson } from '../../testUtils/gzipJson'
import { settleImport } from '../../testUtils/settleImport'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
const makeProject = (name: string): Project => createProject({ name, technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 15, unit: 'mm' } })
const motif = { id: 'a', name: 'Daisy', technique: 'loom' as const, gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#3a7bd5' }], codes: {}, addedAt: 1 }

async function openbeads(contents: string): Promise<File> {
  return new File([await gzipJson(contents)], 'import.openbeads', { type: 'application/json' })
}

/** A flow whose library takes every Project at once, as an import with no clash does. */
function setup(shelfJoined = 0) {
  const flow: { current?: ReturnType<typeof useImportFileFlow> } = {}
  const deps: ImportFileDeps = {
    importProjects: vi.fn((projects: Project[]) => flow.current!.landed(projects)),
    importShelf: vi.fn(() => Promise.resolve(shelfJoined)),
    importActivity: vi.fn(),
    importMotifFile: vi.fn(() => Promise.resolve()),
    openProject: vi.fn(),
    showToast: vi.fn(),
    messages: () => en,
    locale: () => 'en',
  }
  flow.current = useImportFileFlow(deps)
  return { deps, onFile: flow.current.onFile, flow: flow.current }
}

async function pick(onFile: (file: File) => Promise<void>, file: File) {
  await onFile(file)
  await settleImport()
  await flushPromises()
}

describe('useImportFileFlow', () => {
  it('says where one Project landed, with Open', async () => {
    const fox = makeProject('Fox')
    const { deps, onFile } = setup()

    await pick(onFile, await openbeads(serializeProject(fox)))

    const [id, text, tone, action] = vi.mocked(deps.showToast).mock.calls[0]!
    expect([id, text, tone]).toEqual(['import-file-result', 'Imported “Fox” to Projects.', 'success'])
    action!.run()
    expect(deps.openProject).toHaveBeenCalledWith(fox.id)
  })

  it('counts several Projects, and names the Motifs a library file put on the Shelf', async () => {
    const { deps, onFile } = setup(2)

    await pick(onFile, await openbeads(serializeLibrary([makeProject('Fox'), makeProject('Owl')], [], {}, [motif, { ...motif, id: 'b' }])))

    const [, text, , action] = vi.mocked(deps.showToast).mock.calls[0]!
    expect(text).toBe('Projects added: 2. 2 Motifs added to the Shelf.')
    expect(action).toBeUndefined()
  })

  it('names the one Project and its Motifs in one toast', async () => {
    const { deps, onFile } = setup(2)

    await pick(onFile, await openbeads(serializeLibrary([makeProject('Owl choker')], [], {}, [motif, { ...motif, id: 'b' }])))

    expect(vi.mocked(deps.showToast).mock.calls[0]![1]).toBe('Imported “Owl choker” to Projects. 2 Motifs added to the Shelf.')
  })

  it('names a Project whose name is only spaces as a Project left unnamed is named (ticket 0988)', async () => {
    const { deps, onFile } = setup()

    await pick(onFile, await openbeads(serializeProject(withLayer(makeProject('Fox'), 'canvas', { name: '     ' }))))

    const [[projects]] = vi.mocked(deps.importProjects).mock.calls
    expect(projects!.map(projectNameOf)).toEqual([fillBlanks(en.form.unnamedProject, { number: 1 })])
  })

  it('hands a library file\'s Activity log on (ticket 1321), and an empty one for a Project file', async () => {
    const { deps, onFile } = setup()
    const owl = makeProject('Owl')

    await pick(onFile, await openbeads(serializeLibrary([owl], [], {}, [], { '2026-12-07': { [owl.id]: 9 } })))
    await pick(onFile, await openbeads(serializeProject(makeProject('Fox'))))

    expect(vi.mocked(deps.importActivity).mock.calls).toEqual([[{ '2026-12-07': { [owl.id]: 9 } }], [{}]])
  })

  it('leaves a Motif file to its own toast', async () => {
    const { deps, onFile } = setup()

    await pick(onFile, await openbeads(serializeMotifs([motif])))

    expect(deps.importMotifFile).toHaveBeenCalledWith([motif])
    expect(deps.importProjects).not.toHaveBeenCalled()
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says nothing for Projects added another way, such as Make Project, even after an import that landed nothing', async () => {
    const { deps, onFile, flow } = setup(2)
    deps.importProjects = vi.fn()
    await pick(onFile, await openbeads(serializeProject(makeProject('Fox'))))

    flow.forget()
    flow.landed([makeProject('Owl')])
    await flushPromises()

    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says a damaged Project file is damaged, in a danger toast, and imports nothing', async () => {
    const { deps, onFile } = setup()

    await pick(onFile, await openbeads('this is not a project'))

    expect(deps.showToast).toHaveBeenCalledWith('import-file-failed', en.transfer.damagedFile, 'danger')
    expect(deps.importProjects).not.toHaveBeenCalled()
  })

  it('points a picture at Convert image, and says anything else is not a Project file (ticket 0859)', async () => {
    const { deps, onFile } = setup()

    await pick(onFile, new File(['\x89PNG'], 'sunflower.png', { type: 'image/png' }))
    await pick(onFile, new File(['notes'], 'notes.txt', { type: 'text/plain' }))

    expect(vi.mocked(deps.showToast).mock.calls.map((call) => call[1])).toEqual([en.transfer.pictureFile, en.transfer.notProjectFile])
  })
})
