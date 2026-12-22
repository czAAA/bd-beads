import { frameIdIn } from '../../testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { createProject } from '../../domain/createProject'
import { moveToRow, resetRowProgress, rowProgressOf } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import { en } from '../../i18n/en'
import { useRowOps } from './useRowOps'
import { withLayers } from '../../testUtils/layerFields'
import { frameOf } from '../../domain/layerRecord'
import { editHarness } from '../../testUtils/editHarness'
import { frameGrid, withFrameGrid } from '../../testUtils/frameGrid'
import { useDialogs } from '../shell/useDialogs'

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 5, unit: 'beads' } })
const tracking = base

function setup(project: Project | null = base) {
  const deps = {
    currentProject: () => project ?? undefined,
    replaceProject: vi.fn(),
    showToast: vi.fn(),
    messages: () => en,
    dialogs: useDialogs(),
  }
  return { deps, ...useRowOps(deps) }
}

const replaced = (deps: { replaceProject: ReturnType<typeof vi.fn> }) => deps.replaceProject.mock.calls[0]![0] as Project

describe('useRowOps', () => {
  // The flow and the expected Project each stamp `updatedAt`: a clock that ticks between them fails the comparison.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('says the row it reaches in the counter\'s words, once per move (ticket 0934)', () => {
    const framed = withLayers(base, { frame: { technique: 'loom' as const, row: 0, column: 0, rows: 10, columns: 3, beads: {} } })
    const announce = vi.fn()
    const at = (row: number) => useRowOps({ currentProject: () => moveToRow(framed, row, frameIdIn(framed)), replaceProject: vi.fn(), showToast: vi.fn(), messages: () => en, dialogs: useDialogs(), announce })

    at(5).onMoveRow(1)
    expect(announce).toHaveBeenLastCalledWith('Row 7 of 10')
    at(5).onMoveRow(-1)
    at(0).onMoveRow(1)
    at(9).onMoveRow(1)
    expect(announce).toHaveBeenLastCalledWith(en.rowProgress.patternDone)
    expect(announce).toHaveBeenCalledTimes(4)

    // A move that goes nowhere says nothing.
    at(0).onMoveRow(-1)
    expect(announce).toHaveBeenCalledTimes(4)
  })

  it('moves the Row progress pointer by the given step', () => {
    const { deps, onMoveRow } = setup(tracking)
    onMoveRow(1)
    expect((rowProgressOf(replaced(deps), frameIdIn(replaced(deps))))).toBe((rowProgressOf(tracking, frameIdIn(tracking))) + 1)
  })

  it('does nothing with no Project open', () => {
    const { deps, onMoveRow } = setup(null)
    onMoveRow(1)
    expect(deps.replaceProject).not.toHaveBeenCalled()
  })

  it('asks before Reset progress, and only once a row is done (ticket 455)', () => {
    const framed = withLayers(base, { frame: { technique: 'loom' as const, row: 0, column: 0, rows: 3, columns: 3, beads: {} } })
    const fresh = setup(framed)
    fresh.onResetProgress()
    expect(fresh.resetProgressConfirmOpen.value).toBe(false)

    const started = setup(moveToRow(framed, 2, frameIdIn(framed)))
    started.onResetProgress()
    expect(started.resetProgressConfirmOpen.value).toBe(true)
    expect(started.deps.replaceProject).not.toHaveBeenCalled()
    started.onCancelResetProgress()
    expect(started.resetProgressConfirmOpen.value).toBe(false)
  })

  it('commits Reset progress on confirm and closes the question (ticket 455)', () => {
    const started = moveToRow(tracking, 2, frameIdIn(tracking))
    const { deps, onResetProgress, onConfirmResetProgress, resetProgressConfirmOpen } = setup(started)
    onResetProgress()
    onConfirmResetProgress()
    expect(resetProgressConfirmOpen.value).toBe(false)
    expect(replaced(deps)).toEqual(resetRowProgress(started, frameIdIn(started)))
  })

  it('Reset progress is not undone by Undo (ticket 0979)', () => {
    const framed = withLayers(base, { frame: { technique: 'loom' as const, row: 0, column: 0, rows: 5, columns: 3, beads: {} } })
    const harness = editHarness(framed)
    const painted = (project: Project) => withFrameGrid(project, frameGrid(project).map((row) => row.map((cell) => ({ ...cell, color: '#ff0000' }))))
    harness.edit('drawing', painted)
    const rows = useRowOps({ currentProject: harness.currentProject, replaceProject: harness.replaceProject, showToast: vi.fn(), messages: () => en, dialogs: useDialogs() })
    rows.onMoveRow(1)
    rows.onMoveRow(1)
    rows.onResetProgress()
    rows.onConfirmResetProgress()
    expect(frameGrid(harness.project).flat().every((cell) => cell.color === '#ff0000')).toBe(true)

    // Undo takes back the last Edit, the beads drawn before the rows were marked; it brings no marks back.
    harness.history.onUndo()
    expect((rowProgressOf(harness.project, frameIdIn(harness.project)))).toBe(0)
    expect(harness.history.canUndo.value).toBe(false)
  })

  describe('the press the Pattern\'s motion plays from (ticket 0730)', () => {
    /** A Frame of three rows, worked from the row given, open in a flow whose writes become the open Project. */
    function working(row = 0) {
      const framed = withLayers(base, { frame: { technique: 'loom' as const, row: 0, column: 0, rows: 3, columns: 3, beads: {} } })
      const open = shallowRef<Project | undefined>(moveToRow(framed, row, frameIdIn(framed)))
      const ops = useRowOps({ currentProject: () => open.value, replaceProject: (next) => (open.value = next), showToast: vi.fn(), messages: () => en, dialogs: useDialogs() })
      return { open, ...ops }
    }

    it('records each Row done and Row not done that moves the pointer: the pass it left and the one it reached', () => {
      const { rowPress, onMoveRow } = working()
      expect(rowPress.value).toBeUndefined()
      onMoveRow(1)
      expect(rowPress.value).toMatchObject({ done: true, from: 0, to: 1, patternDone: false })
      const first = rowPress.value!.id
      onMoveRow(-1)
      expect(rowPress.value).toMatchObject({ done: false, from: 1, to: 0, patternDone: false })
      expect(rowPress.value!.id).not.toBe(first)
    })

    it('marks Pattern done on the press that finishes the last pass, and on no other', () => {
      const { rowPress, onMoveRow } = working(2)
      onMoveRow(1)
      expect(rowPress.value).toMatchObject({ done: true, from: 2, to: 3, patternDone: true })
      // Every pass is done: a press that moves nothing is no press, and Row not done leaves Pattern done.
      const finished = rowPress.value
      onMoveRow(1)
      expect(rowPress.value).toBe(finished)
      onMoveRow(-1)
      expect(rowPress.value).toMatchObject({ done: false, patternDone: false })
    })

    it('records nothing when the pointer changes without a press: a Project opened finished, or Undo', async () => {
      const { open, rowPress } = working()
      open.value = moveToRow(open.value!, 3, frameIdIn(open.value!))
      await nextTick()
      expect(rowPress.value).toBeUndefined()
    })

    it('stops on Reset progress, Remove Frame, leaving the Project, and when asked (Undo, Redo)', async () => {
      const reset = working(2)
      reset.onMoveRow(1)
      reset.onResetProgress()
      reset.onConfirmResetProgress()
      expect(reset.rowPress.value).toBeUndefined()

      const removed = working(2)
      removed.onMoveRow(1)
      removed.open.value = withLayers(removed.open.value!, { frame: undefined })
      await nextTick()
      expect(removed.rowPress.value).toBeUndefined()

      const left = working(2)
      left.onMoveRow(1)
      left.open.value = { ...left.open.value!, id: 'another' }
      await nextTick()
      expect(left.rowPress.value).toBeUndefined()

      const undone = working(2)
      undone.onMoveRow(1)
      undone.stopRowMotion()
      expect(undone.rowPress.value).toBeUndefined()
    })

    it('keeps playing through an edit that leaves the Project and its Frame in place', async () => {
      const { open, rowPress, onMoveRow } = working(2)
      onMoveRow(1)
      open.value = withLayers(open.value!, { name: 'Renamed' })
      await nextTick()
      expect(frameOf(open.value)).toBeDefined()
      expect(rowPress.value?.patternDone).toBe(true)
    })
  })

  it('says a drawing was held by a row marked done, naming Back a row (ticket 0848)', () => {
    const { deps, tellMarkedDone } = setup()
    tellMarkedDone()
    expect(deps.showToast).toHaveBeenLastCalledWith('marked-done', en.rowProgress.markedDoneToast, 'info')
  })
})
