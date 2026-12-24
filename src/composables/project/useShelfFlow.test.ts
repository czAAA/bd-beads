import { describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { createProject } from '../../domain/createProject'
import { colorAt } from '../../domain/canvas'
import { beadsOfLayer, firstFrameId, withLayer } from '../../domain/layerRecord'
import { paintAt } from '../../testUtils/layers'
import { editHarness } from '../../testUtils/editHarness'
import { memoryShelfStore } from '../../services/shelfStore'
import { useSelectionGesture } from '../tools/useSelectionGesture'
import type { Selection } from '../../domain/selection'
import { MAX_MOTIF_BEADS, type Motif } from '../../domain/shelf'
import type { Project } from '../../domain/project'
import { useShelfFlow, type ShelfFlowDeps } from './useShelfFlow'
import { useDialogs } from '../shell/useDialogs'

const RED = '#e63746'
const SELECTION: Selection = { top: 20, left: 20, rows: 2, columns: 2 }

function setup(technique: 'loom' | 'peyote' = 'loom') {
  const source = paintAt(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }), [{ row: 20, column: 20 }], RED)
  return setupWith(source, technique)
}

function setupWith(source: Project, technique: 'loom' | 'peyote' = 'loom', place?: ShelfFlowDeps['place']) {
  const harness = editHarness(source)
  const gesture = useSelectionGesture(harness.currentProject, harness.edit, () => {})
  const showToast = vi.fn()
  const addProject = vi.fn()
  const saveMotifs = vi.fn((_motifs: readonly Motif[], _fileName: string) => Promise.resolve(true))
  const deleted = { keep: vi.fn(), undo: vi.fn() }
  const flow = useShelfFlow({
    store: memoryShelfStore(),
    currentProject: harness.currentProject,
    selection: () => SELECTION,
    arm: gesture.armRuled,
    showToast,
    messages: () => en,
    locale: () => 'en',
    dialogs: useDialogs(),
    addProject,
    saveMotifs,
    deleted,
    place,
  })
  /** Another Project of `technique`, opened in the same editor. */
  const open = () => harness.replaceProject({ ...createProject({ technique, beadId: 'toho-cube-1.5mm' }), palette: [] })
  const stamp = () => {
    gesture.beginPress(5, 5)
    gesture.endPress()
  }
  return { harness, gesture, flow, showToast, open, stamp, addProject, saveMotifs, deleted }
}

describe('useShelfFlow (spec 1284)', () => {
  it('shelves a whole Frame from its margin under the Frame’s own name, a taken one getting " 2" (ticket 1342)', async () => {
    const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const ref = firstFrameId(base)
    const painted = withLayer(base, ref, { name: 'Sun band', beads: { 0: { 0: RED }, 1: { 2: RED } } })
    const { flow, showToast } = setupWith(painted)
    await flow.addFrame(ref)
    await flow.addFrame(ref)
    expect(flow.shelf.value.map((motif) => motif.name)).toEqual(['Sun band', 'Sun band 2'])
    expect(showToast).toHaveBeenCalledWith('motif-added', 'Sun band is on the Shelf.', 'success')
  })

  it('names a Frame with no name "Motif 1" and says when a section is full', async () => {
    const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const ref = firstFrameId(base)
    const { flow, showToast } = setupWith(withLayer(base, ref, { name: '', beads: { 0: { 0: RED } } }))
    await flow.addFrame(ref)
    expect(flow.shelf.value.map((motif) => motif.name)).toEqual(['Motif 1'])
    for (let n = 0; n < 12; n++) await flow.addFrame(ref)
    expect(flow.shelf.value).toHaveLength(10)
    expect(showToast).toHaveBeenCalledWith('motif-shelf-full', expect.stringContaining('full'), 'warning')
  })

  it('shelves nothing for a Frame with no bead, and says so', async () => {
    const empty = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const { flow, showToast } = setupWith(empty)
    await flow.addFrame(firstFrameId(empty))
    expect(flow.shelf.value).toEqual([])
    expect(showToast).toHaveBeenCalledWith('motif-no-beads', en.projects.addFrameToShelfNoBeads, 'warning')
  })

  it('shelves the drawn beads at once as "Motif 1", leaving the Project alone', async () => {
    const { flow, harness, gesture, showToast } = setup()
    await flow.add()
    expect(flow.shelf.value.map((motif) => motif.name)).toEqual(['Motif 1'])
    expect(harness.replaceProject).not.toHaveBeenCalled()
    expect(gesture.hasClipboard()).toBe(false)
    expect(showToast).toHaveBeenCalledWith('motif-added', 'Motif 1 is on the Shelf.', 'success')
  })

  it('stamps into another Project with its colors, as one Undo step', async () => {
    const { flow, harness, open, stamp } = setup()
    await flow.add()
    open()
    expect(flow.paste(flow.shelf.value[0]!.id)).toBe(true)
    stamp()
    expect(colorAt(beadsOfLayer(harness.project, 'canvas'), 5, 5)).toBe(RED)
    expect(harness.project.palette).toHaveLength(1)
    harness.history.onUndo()
    expect(colorAt(beadsOfLayer(harness.project, 'canvas'), 5, 5)).toBeNull()
    expect(harness.project.palette).toHaveLength(0)
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('stamps onto another Technique’s layer, as Paste does (ticket 1293)', async () => {
    const { flow, harness, gesture, open, stamp } = setup('peyote')
    await flow.add()
    open()
    flow.paste(flow.shelf.value[0]!.id)
    expect(gesture.pastePreviewStamp(harness.project, { row: 5, column: 5 })).toBeDefined()
    stamp()
    expect(colorAt(beadsOfLayer(harness.project, 'canvas'), 5, 5)).toBe(RED)
  })

  it('deletes at once to Recently deleted, with Undo in its toast that takes it back out (ticket 1318)', async () => {
    const { flow, showToast, deleted } = setup()
    await flow.add()
    const motif = flow.shelf.value[0]!
    await flow.remove(motif.id)
    expect(flow.shelf.value).toEqual([])
    expect(deleted.keep).toHaveBeenCalledExactlyOnceWith(motif)
    expect(showToast.mock.calls.at(-1)![1]).toBe('“Motif 1” moved to Recently deleted.')
    showToast.mock.calls.at(-1)![3].run()
    await vi.waitFor(() => expect(flow.shelf.value).toHaveLength(1))
    expect(deleted.undo).toHaveBeenCalledExactlyOnceWith(motif.id)
  })

  it('restores a Motif from Recently deleted to the end of its section, and says so when that section is full (ticket 1318)', async () => {
    const { flow, showToast } = setup()
    await flow.add()
    const motif = flow.shelf.value[0]!
    await flow.remove(motif.id)
    expect(await flow.restoreDeleted(motif)).toBe(true)
    expect(flow.shelf.value).toEqual([motif])

    for (let at = 0; at < 9; at += 1) await flow.importMotifFile([{ ...motif, id: `m${at}`, name: `m${at}`, cells: [{ row: 0, column: at + 1, color: RED }] }])
    expect(flow.shelf.value).toHaveLength(10)
    const extra = { ...motif, id: 'extra', name: 'Extra' }
    expect(await flow.restoreDeleted(extra)).toBe(false)
    expect(flow.shelf.value).toHaveLength(10)
    expect(showToast.mock.calls.at(-1)![1]).toBe('Loom is full: 10 of 10 Motifs. “Extra” stays in Recently deleted.')
  })

  it('takes a file’s Shelf into an empty one, and asks over one that holds Motifs', async () => {
    const { flow } = setup()
    await flow.add()
    const mine = flow.shelf.value
    await flow.importShelf([{ ...mine[0]!, id: 'theirs', name: '', cells: [{ row: 0, column: 0, color: RED }, { row: 0, column: 1, color: RED }] }])
    expect(flow.pendingImport.value?.mine).toBe(1)
    await flow.onImportAnswer('merge')
    expect(flow.shelf.value.map((motif) => motif.id)).toEqual([mine[0]!.id, 'theirs'])
    await flow.remove('theirs')
    await flow.remove(mine[0]!.id)
    await flow.importShelf(mine)
    expect(flow.pendingImport.value).toBeUndefined()
    expect(flow.shelf.value).toEqual(mine)
  })

  describe('a Motif file (ticket 1309)', () => {
    const fromFile = (id: string, extra: Partial<Motif> = {}): Motif => ({ id, name: id, technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#3a7bd5' }], codes: {}, addedAt: 1, ...extra })

    it('goes onto the Shelf, and one Motif offers Open as Project with its exact hex', async () => {
      const { flow, showToast, addProject } = setup()
      await flow.importMotifFile([fromFile('daisy')])
      expect(flow.shelf.value.map((motif) => motif.name)).toEqual(['daisy'])
      const [id, text, tone, action] = showToast.mock.calls.at(-1)!
      expect([id, text, tone, action.label]).toEqual(['motif-file-imported', 'daisy is on the Shelf.', 'success', 'Open as Project'])
      action.run()
      expect(addProject).toHaveBeenCalledOnce()
      expect(beadsOfLayer(addProject.mock.calls[0]![0], 'canvas')).toEqual({ 0: { 0: '#3a7bd5' } })
    })

    it('asks where a lone Motif goes in the open Project, once it is on the Shelf, and hands the answer over (ticket 1465)', async () => {
      const place = { asBeads: vi.fn(), asFrame: vi.fn(), asProject: vi.fn() }
      const { flow, showToast } = setupWith(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }), 'loom', place)
      const daisy = fromFile('daisy')
      const ask = () => flow.importMotifFile([daisy])
      await ask()
      expect(flow.pendingPlace.value).toEqual({ motif: daisy, report: 'daisy is on the Shelf.' })
      flow.onPlaceAnswer()
      expect(flow.pendingPlace.value).toBeUndefined()
      expect(flow.shelf.value).toEqual([daisy])
      await ask()
      expect(flow.pendingPlace.value?.report).toBe('Already on the Shelf: daisy.')
      flow.onPlaceAnswer('beads')
      expect(place.asBeads).toHaveBeenCalledExactlyOnceWith(daisy)
      await ask()
      flow.onPlaceAnswer('frame')
      expect(place.asFrame).toHaveBeenCalledExactlyOnceWith(daisy)
      await ask()
      flow.onPlaceAnswer('project')
      expect(beadsOfLayer(place.asProject.mock.calls[0]![0], 'canvas')).toEqual({ 0: { 0: '#3a7bd5' } })
      expect(showToast).not.toHaveBeenCalled()
      await flow.importMotifFile([fromFile('b', { cells: [{ row: 0, column: 3, color: '#3a7bd5' }] }), fromFile('c', { cells: [{ row: 0, column: 4, color: '#3a7bd5' }] })])
      expect(flow.pendingPlace.value).toBeUndefined()
      expect(showToast).toHaveBeenCalledOnce()
    })

    it('asks nothing for a lone Motif among other files (ticket 1474)', async () => {
      const place = { asBeads: vi.fn(), asFrame: vi.fn(), asProject: vi.fn() }
      const { flow, showToast } = setupWith(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }), 'loom', place)
      await flow.importMotifFile([fromFile('daisy')], true)
      expect(flow.pendingPlace.value).toBeUndefined()
      expect(showToast.mock.calls.at(-1)![1]).toBe('daisy is on the Shelf.')
    })

    it('joins only once the Shelf question asked beside it is answered, so no answer loses it (ticket 1474)', async () => {
      const at = (id: string, column: number) => fromFile(id, { cells: [{ row: 0, column, color: '#3a7bd5' }] })
      for (const [answer, names] of [['mine', ['mine', 'daisy']], ['imported', ['theirs', 'daisy']], ['merge', ['mine', 'theirs', 'daisy']]] as const) {
        const { flow } = setup()
        await flow.importShelf([at('mine', 1)])
        await flow.importShelf([at('theirs', 2)])
        const joining = flow.importMotifFile([at('daisy', 3)], true)
        await flow.onImportAnswer(answer)
        await joining
        expect(flow.shelf.value.map((motif) => motif.name)).toEqual(names)
      }
    })

    it('says which Motifs of several Shelves together did not fit, taken as they are or in place of this one (ticket 1474)', async () => {
      const { flow, showToast } = setup()
      const eleven = Array.from({ length: 11 }, (_each, column) => fromFile(`m${column}`, { cells: [{ row: 0, column, color: '#3a7bd5' }] }))
      expect(await flow.importShelf(eleven)).toBe(10)
      await flow.importShelf(eleven)
      await flow.onImportAnswer('imported')
      expect(showToast.mock.calls).toEqual(Array(2).fill(['motifs-left-out', 'Didn’t fit: m10.', 'warning']))
    })

    it('skips a Motif the Shelf holds and says so, counting several as one line with no Open as Project', async () => {
      const { flow, showToast } = setup()
      await flow.importMotifFile([fromFile('a')])
      await flow.importMotifFile([fromFile('b'), fromFile('c', { cells: [{ row: 0, column: 3, color: '#3a7bd5' }] }), fromFile('d', { cells: [{ row: 0, column: 4, color: '#3a7bd5' }] })])
      expect(flow.shelf.value.map((motif) => motif.name)).toEqual(['a', 'c', 'd'])
      expect(showToast.mock.calls.at(-1)![1]).toBe('Added 2 Motifs to the Shelf. Already on the Shelf: b.')
      expect(showToast.mock.calls.at(-1)![3]).toBeUndefined()
    })

    it('lists what a full section left out', async () => {
      const { flow, showToast } = setup()
      const ten = Array.from({ length: 10 }, (_each, column) => fromFile(`m${column}`, { cells: [{ row: 0, column, color: '#3a7bd5' }] }))
      await flow.importMotifFile(ten)
      await flow.importMotifFile([fromFile('extra', { cells: [{ row: 5, column: 5, color: '#3a7bd5' }] }), fromFile('more', { cells: [{ row: 6, column: 6, color: '#3a7bd5' }] })])
      expect(flow.shelf.value).toHaveLength(10)
      expect(showToast.mock.calls.at(-1)![1]).toBe('Didn’t fit: extra, more.')
      expect(showToast.mock.calls.at(-1)![2]).toBe('warning')
    })

    it('keeps a Motif over the Shelf’s size off it, says why and still offers Open as Project', async () => {
      const { flow, showToast } = setup()
      const cells = Array.from({ length: MAX_MOTIF_BEADS + 1 }, (_each, column) => ({ row: 0, column, color: '#3a7bd5' }))
      await flow.importMotifFile([fromFile('big', { cells })])
      expect(flow.shelf.value).toEqual([])
      expect(showToast.mock.calls.at(-1)![1]).toContain('big is too big for the Shelf')
      expect(showToast.mock.calls.at(-1)![3].label).toBe('Open as Project')
    })

    it('saves a Selection, a Shelf Motif and the whole Shelf as files, without touching the Shelf for the first', async () => {
      const { flow, saveMotifs } = setup()
      await flow.saveSelection()
      expect(saveMotifs.mock.calls[0]![0]).toHaveLength(1)
      expect(saveMotifs.mock.calls[0]![1]).toBe('motif-1.openbeads')
      expect(flow.shelf.value).toEqual([])
      await flow.add()
      await flow.saveMotif(flow.shelf.value[0]!.id)
      expect(saveMotifs.mock.calls[1]![1]).toBe('motif-1.openbeads')
      await flow.saveShelf()
      expect(saveMotifs.mock.calls[2]).toEqual([flow.shelf.value, 'openbeads_shelf.openbeads'])
    })

    it('saves nothing for an empty Shelf', async () => {
      const { flow, saveMotifs } = setup()
      expect(await flow.saveShelf()).toBe(false)
      expect(saveMotifs).not.toHaveBeenCalled()
    })
  })
})
