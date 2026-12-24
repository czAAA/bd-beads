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
import { paintAt } from '../../testUtils/layers'
import { settleImport } from '../../testUtils/settleImport'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
const makeProject = (name: string): Project => createProject({ name, technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 15, unit: 'mm' } })
const motif = { id: 'a', name: 'Daisy', technique: 'loom' as const, gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#3a7bd5' }], codes: {}, addedAt: 1 }

async function openbeads(contents: string, name = 'import.openbeads'): Promise<File> {
  return new File([await gzipJson(contents)], name, { type: 'application/json' })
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
  return { deps, onFiles: flow.current.onFiles, flow: flow.current }
}

async function pick(onFiles: (files: File[]) => Promise<void>, ...files: File[]) {
  await onFiles(files)
  await settleImport()
  await flushPromises()
}

describe('useImportFileFlow', () => {
  it('says where one Project landed, with Open', async () => {
    const fox = makeProject('Fox')
    const { deps, onFiles } = setup()

    await pick(onFiles, await openbeads(serializeProject(fox)))

    const [id, text, tone, action] = vi.mocked(deps.showToast).mock.calls[0]!
    expect([id, text, tone]).toEqual(['import-file-result', 'Imported “Fox” to Projects.', 'success'])
    action!.run()
    expect(deps.openProject).toHaveBeenCalledWith(fox.id)
  })

  it('counts several Projects, and names the Motifs a library file put on the Shelf', async () => {
    const { deps, onFiles } = setup(2)

    await pick(onFiles, await openbeads(serializeLibrary([makeProject('Fox'), makeProject('Owl')], [], {}, [motif, { ...motif, id: 'b' }])))

    const [, text, , action] = vi.mocked(deps.showToast).mock.calls[0]!
    expect(text).toBe('Projects added: 2. 2 Motifs added to the Shelf.')
    expect(action).toBeUndefined()
  })

  it('names the one Project and its Motifs in one toast', async () => {
    const { deps, onFiles } = setup(2)

    await pick(onFiles, await openbeads(serializeLibrary([makeProject('Owl choker')], [], {}, [motif, { ...motif, id: 'b' }])))

    expect(vi.mocked(deps.showToast).mock.calls[0]![1]).toBe('Imported “Owl choker” to Projects. 2 Motifs added to the Shelf.')
  })

  it('names a Project whose name is only spaces as a Project left unnamed is named (ticket 0988)', async () => {
    const { deps, onFiles } = setup()

    await pick(onFiles, await openbeads(serializeProject(withLayer(makeProject('Fox'), 'canvas', { name: '     ' }))))

    const [[projects]] = vi.mocked(deps.importProjects).mock.calls
    expect(projects!.map(projectNameOf)).toEqual([fillBlanks(en.form.unnamedProject, { number: 1 })])
  })

  it('hands a library file\'s Activity log on (ticket 1321), and an empty one for a Project file', async () => {
    const { deps, onFiles } = setup()
    const owl = makeProject('Owl')

    await pick(onFiles, await openbeads(serializeLibrary([owl], [], {}, [], { '2026-12-07': { [owl.id]: 9 } })))
    await pick(onFiles, await openbeads(serializeProject(makeProject('Fox'))))

    expect(vi.mocked(deps.importActivity).mock.calls).toEqual([[{ '2026-12-07': { [owl.id]: 9 } }], [{}]])
  })

  it('leaves a Motif file to its own toast', async () => {
    const { deps, onFiles } = setup()

    await pick(onFiles, await openbeads(serializeMotifs([motif])))

    expect(deps.importMotifFile).toHaveBeenCalledWith([motif], false)
    expect(deps.importProjects).not.toHaveBeenCalled()
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says nothing for Projects added another way, such as Make Project, even after an import that landed nothing', async () => {
    const { deps, onFiles, flow } = setup(2)
    deps.importProjects = vi.fn()
    await pick(onFiles, await openbeads(serializeProject(makeProject('Fox'))))

    flow.forget()
    flow.landed([makeProject('Owl')])
    await flushPromises()

    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says a damaged Project file is damaged, in a danger toast, and imports nothing', async () => {
    const { deps, onFiles } = setup()

    await pick(onFiles, await openbeads('this is not a project'))

    expect(deps.showToast).toHaveBeenCalledWith('import-file-failed', en.transfer.damagedFile, 'danger')
    expect(deps.importProjects).not.toHaveBeenCalled()
  })

  it('points a picture at Convert image, and says anything else is not a Project file (ticket 0859)', async () => {
    const { deps, onFiles } = setup()

    await pick(onFiles, new File(['\x89PNG'], 'sunflower.png', { type: 'image/png' }))
    await pick(onFiles, new File(['notes'], 'notes.txt', { type: 'text/plain' }))

    expect(vi.mocked(deps.showToast).mock.calls.map((call) => call[1])).toEqual([en.transfer.pictureFile, en.transfer.notProjectFile])
  })

  describe('several files at once (ticket 1474)', () => {
    it('imports them as one, with one toast', async () => {
      const { deps, onFiles } = setup()

      await pick(onFiles, await openbeads(serializeProject(makeProject('Fox'))), await openbeads(serializeProject(makeProject('Owl'))))

      const [[projects]] = vi.mocked(deps.importProjects).mock.calls
      expect(projects!.map(projectNameOf)).toEqual(['Fox', 'Owl'])
      expect(vi.mocked(deps.showToast).mock.calls.map((call) => call[1])).toEqual(['Projects added: 2.'])
    })

    it('names the files that failed and imports the others', async () => {
      const { deps, onFiles } = setup()

      await pick(onFiles, await openbeads('broken', 'moth.openbeads'), await openbeads(serializeProject(makeProject('Fox'))), new File(['notes'], 'notes.txt'))

      expect(deps.showToast).toHaveBeenCalledWith('import-file-failed', fillBlanks(en.transfer.filesNotImported, { names: 'moth.openbeads, notes.txt' }), 'danger')
      expect(deps.importProjects).toHaveBeenCalledOnce()
    })

    it('holds them together to the bead cap, and still takes a smaller one after the one that went past', async () => {
      const { deps, onFiles } = setup()
      const beads = (name: string, count: number) =>
        openbeads(serializeProject(paintAt(makeProject(name), Array.from({ length: count }, (_each, column) => ({ row: 1, column })), '#e63746')), `${name}.openbeads`)

      await onFiles([await beads('Fox', 2), await beads('Owl', 2), await beads('Moth', 1)], 3)

      expect(vi.mocked(deps.importProjects).mock.calls[0]![0].map(projectNameOf)).toEqual(['Fox', 'Moth'])
      expect(vi.mocked(deps.showToast).mock.calls[0]![1]).toContain('Owl.openbeads')
    })

    it('puts a Motif file on the Shelf without asking where it goes, beside a Project file or another Motif file', async () => {
      const { deps, onFiles } = setup()
      const rose = { ...motif, id: 'b', cells: [{ row: 1, column: 1, color: '#3a7bd5' }] }

      await pick(onFiles, await openbeads(serializeMotifs([motif])), await openbeads(serializeProject(makeProject('Fox'))))
      expect(deps.importProjects).toHaveBeenCalledOnce()
      await pick(onFiles, await openbeads(serializeMotifs([motif])), await openbeads(serializeMotifs([rose])))

      expect(vi.mocked(deps.importMotifFile).mock.calls).toEqual([[[motif], true], [[motif, rose], true]])
      expect(deps.importProjects).toHaveBeenCalledOnce()
    })
  })
})
