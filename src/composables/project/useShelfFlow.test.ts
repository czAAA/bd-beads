import { describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { createProject } from '../../domain/createProject'
import { colorAt } from '../../domain/canvas'
import { beadsOfLayer } from '../../domain/layerRecord'
import { paintAt } from '../../testUtils/layers'
import { editHarness } from '../../testUtils/editHarness'
import { memoryShelfStore } from '../../services/shelfStore'
import { useSelectionGesture } from '../tools/useSelectionGesture'
import type { Selection } from '../../domain/selection'
import { useShelfFlow } from './useShelfFlow'

const RED = '#e63746'
const SELECTION: Selection = { top: 20, left: 20, rows: 2, columns: 2 }

function setup(technique: 'loom' | 'peyote' = 'loom') {
  const source = paintAt(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }), [{ row: 20, column: 20 }], RED)
  const harness = editHarness(source)
  const gesture = useSelectionGesture(harness.currentProject, harness.edit, () => {})
  const showToast = vi.fn()
  const flow = useShelfFlow({
    store: memoryShelfStore(),
    currentProject: harness.currentProject,
    selection: () => SELECTION,
    arm: gesture.armRuled,
    showToast,
    messages: () => en,
    locale: () => 'en',
  })
  /** Another Project of `technique`, opened in the same editor. */
  const open = () => harness.replaceProject({ ...createProject({ technique, beadId: 'toho-cube-1.5mm' }), palette: [] })
  const stamp = () => {
    gesture.beginPress(5, 5)
    gesture.endPress()
  }
  return { harness, gesture, flow, showToast, open, stamp }
}

describe('useShelfFlow (spec 1284)', () => {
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

  it('places nothing on another Technique’s layer, says so and shows no preview', async () => {
    const { flow, harness, gesture, showToast, open, stamp } = setup('peyote')
    await flow.add()
    open()
    flow.paste(flow.shelf.value[0]!.id)
    expect(gesture.pastePreviewStamp(harness.project, { row: 5, column: 5 })).toBeUndefined()
    harness.replaceProject.mockClear()
    stamp()
    expect(harness.replaceProject).not.toHaveBeenCalled()
    expect(showToast).toHaveBeenCalledWith('motif-refused', 'This Motif pastes onto Loom only.', 'warning')
  })

  it('deletes at once, with Undo in its toast', async () => {
    const { flow, showToast } = setup()
    await flow.add()
    await flow.remove(flow.shelf.value[0]!.id)
    expect(flow.shelf.value).toEqual([])
    showToast.mock.calls.at(-1)![3].run()
    await vi.waitFor(() => expect(flow.shelf.value).toHaveLength(1))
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
})
