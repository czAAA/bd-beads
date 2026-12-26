import { withLayers } from '../../testUtils/layerFields'
import { frameIdIn } from '../../testUtils/frameId'
import { firstOf, SECOND, twoFrames } from '../../testUtils/twoFrames'
import { frameById } from '../../domain/layerRecord'
import { describe, expect, it } from 'vitest'
import { createProject } from '../../domain/createProject'
import { moveToRow, rowProgressOf } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import type { Selection } from '../../domain/selection'
import { editHarness } from '../../testUtils/editHarness'
import { useDialogs } from '../shell/useDialogs'
import { en } from '../../i18n/en'
import { useRemoveLineFlow } from './useRemoveLineFlow'
import { frameOf } from '../../domain/layerRecord'
import { frameSheetOf } from '../../testUtils/layerFields'

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 3, unit: 'beads' } })
const secondRow: Selection = { top: 1, left: 0, rows: 1, columns: 4 }

function setup(options: { project?: Project | null; selection?: Selection } = {}) {
  const project = options.project === null ? undefined : (options.project ?? base)
  const harness = editHarness(project)
  const dialogs = useDialogs()
  const flow = useRemoveLineFlow({ currentProject: harness.currentProject, edit: harness.edit, selection: () => options.selection, dialogs, messages: () => en, locale: () => 'en' })
  return { harness, dialogs, ...flow }
}

describe('useRemoveLineFlow', () => {
  it('is available only when the Selection marks out a whole line of the Frame', () => {
    expect(setup({ selection: secondRow }).canRemoveSelectedLine.value).toBe(true)
    expect(setup().canRemoveSelectedLine.value).toBe(false)
    expect(setup({ project: null, selection: secondRow }).canRemoveSelectedLine.value).toBe(false)
  })

  it('removes a line clear of finished passes without asking once rows are marked done (ticket 0647)', () => {
    const woven = moveToRow(base, 1, frameIdIn(base))
    const { harness, dialogs, canRemoveSelectedLine, onRemoveSelectedLine } = setup({ project: woven, selection: secondRow })
    expect(canRemoveSelectedLine.value).toBe(true)
    onRemoveSelectedLine()
    expect(dialogs.open.value).toBeUndefined()
    expect(frameOf(harness.project)).toMatchObject({ rows: 2 })
    expect((rowProgressOf(harness.project, frameIdIn(harness.project)))).toBe(1)
  })

  it('asks before a finished row, then takes it and moves the pointer back, one Undo bringing both back (ticket 0647)', () => {
    const woven = moveToRow(base, 2, frameIdIn(base))
    const { harness, dialogs, onRemoveSelectedLine, confirmRemoveLine } = setup({ project: woven, selection: secondRow })
    onRemoveSelectedLine()
    expect(dialogs.open.value).toBe('remove-line')
    expect(dialogs.question('remove-line').value).toEqual({ kind: 'finished-row', rows: { first: 2, last: 2 }, backTo: 2, shifts: false })
    expect(harness.replaceProject).not.toHaveBeenCalled()

    confirmRemoveLine()
    expect(dialogs.open.value).toBeUndefined()
    expect(frameOf(harness.project)).toMatchObject({ rows: 2 })
    expect((rowProgressOf(harness.project, frameIdIn(harness.project)))).toBe(1)

    harness.history.onUndo()
    expect(frameSheetOf(harness.project)).toEqual(frameSheetOf(woven))
    expect(rowProgressOf(harness.project, frameIdIn(harness.project))).toEqual(rowProgressOf(woven, frameIdIn(woven)))
  })

  it('words the question for the line it asks about, rows or columns as the rows run (ticket 0647)', () => {
    const { removeLinePrompt, onRemoveSelectedLine } = setup({ project: moveToRow(base, 2, frameIdIn(base)), selection: secondRow })
    onRemoveSelectedLine()
    expect(removeLinePrompt.value).toEqual({ title: 'Remove row?', message: 'Row 2 is marked done. Removing it moves Row progress back to row 2.' })

    // Brick stitch's rows alternate, so the question says the rows after it shift; it is woven from its last row.
    const brick = withLayers(base, { technique: 'brick', frame: { ...frameOf(base)!, technique: 'brick' } })
    const shifting = setup({ project: moveToRow(brick, 2, frameIdIn(brick)), selection: secondRow })
    shifting.onRemoveSelectedLine()
    expect(shifting.removeLinePrompt.value).toEqual({ title: 'Remove row?', message: 'Row 2 is marked done. Removing it moves Row progress back to row 2. The rows after it shift.' })

    const across = setup({ project: moveToRow(base, 2, frameIdIn(base)), selection: { top: 0, left: 1, rows: 3, columns: 1 } })
    across.onRemoveSelectedLine()
    expect(across.removeLinePrompt.value).toEqual({ title: 'Remove column?', message: 'This takes a bead out of each of the 2 rows marked done.' })
  })

  it('says Row progress will be reset where the narrower peyote Frame is woven from its other end (ticket 1488)', () => {
    const peyote = createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 8, height: 3, unit: 'beads' } })
    const { harness, removeLinePrompt, onRemoveSelectedLine, confirmRemoveLine } = setup({ project: moveToRow(peyote, 2, frameIdIn(peyote)), selection: { top: 0, left: 1, rows: 3, columns: 1, layer: frameIdIn(peyote) } })
    onRemoveSelectedLine()
    expect(removeLinePrompt.value).toEqual({ title: 'Remove column?', message: 'Row progress will be reset: no row will be marked done.' })
    confirmRemoveLine()
    expect(frameOf(harness.project)).toMatchObject({ columns: 7 })
    expect(rowProgressOf(harness.project, frameIdIn(harness.project))).toBe(0)
  })

  it('leaves everything as it was when the question is answered No (ticket 0647)', () => {
    const { harness, dialogs, onRemoveSelectedLine, cancelRemoveLine } = setup({ project: moveToRow(base, 2, frameIdIn(base)), selection: secondRow })
    onRemoveSelectedLine()
    cancelRemoveLine()
    expect(dialogs.open.value).toBeUndefined()
    expect(harness.replaceProject).not.toHaveBeenCalled()
  })

  it('removes the line, resets the session, and Undo brings the Frame back', () => {
    const { harness, onRemoveSelectedLine } = setup({ selection: secondRow })
    onRemoveSelectedLine()

    expect(frameOf(harness.project)).toMatchObject({ columns: 4, rows: 2 })
    expect(harness.resetAfterFrameChange).toHaveBeenCalledTimes(1)

    harness.history.onUndo()
    expect(frameSheetOf(harness.project)).toEqual(frameSheetOf(base))
  })

  it('does nothing without a line selected', () => {
    const { harness, onRemoveSelectedLine } = setup()
    onRemoveSelectedLine()
    expect(harness.history.canUndo.value).toBe(false)
    expect(harness.replaceProject).not.toHaveBeenCalled()
  })
})

describe('Remove line names its Frame (ticket 1218)', () => {
  it('takes the line out of the Frame the Selection is on, and Undo puts back only that', () => {
    const project = twoFrames()
    const { harness, onRemoveSelectedLine } = setup({ project, selection: { top: 1, left: 0, rows: 1, columns: 4, layer: SECOND } })
    onRemoveSelectedLine()
    expect(frameById(harness.project, SECOND)).toMatchObject({ rows: 5, columns: 4 })
    expect(frameById(harness.project, firstOf(project))).toEqual(frameById(project, firstOf(project)))
    harness.history.onUndo()
    expect(frameById(harness.project, SECOND)).toEqual(frameById(project, SECOND))
  })
})
