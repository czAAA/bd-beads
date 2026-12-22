import { computed, shallowRef } from 'vue'
import {
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  emptyHistory,
  pushHistory,
  redoStep,
  undoStep,
  type History,
  type HistoryStep,
} from '../../domain/history'
import { snapshotOf, UNDO_CAP, type UndoEntry } from '../../domain/undoSnapshot'
import type { Project } from '../../domain/project'
import type { Layered } from '../../domain/layerRecord'
import type { FlowDeps } from '../shell/flowDeps'

export interface UndoHistoryDeps extends Pick<FlowDeps, 'currentProject'> {
  /** Without Edit's guards (ADR 0036). */
  restore: (snapshot: UndoEntry) => void
  /** A held Frame change takes its step before Undo or Redo reads the stack. */
  settle: () => void
  /** Undo is -1 and Redo 1, with the states they go from and to. */
  countChange?: (from: Layered, to: Layered, sign: 1 | -1) => void
}

// Not saved with the Project, so the shell reset()s on a change. Deps are read lazily, so the shell can pass this and
// Edit to each other.
export function useUndoHistory(deps: UndoHistoryDeps) {
  // Shallow (ticket 0616): a step is replaced whole, and what Undo puts back must be the Project's own data, not a proxy.
  const history = shallowRef<History<UndoEntry>>(emptyHistory())

  const canUndo = computed(() => historyCanUndo(history.value))
  const canRedo = computed(() => historyCanRedo(history.value))

  function record(entry: UndoEntry) {
    history.value = pushHistory(history.value, entry, UNDO_CAP)
  }

  function reset() {
    history.value = emptyHistory()
  }

  /** A step that puts the Mirror bar's settings back keeps the ones it replaces, so its way back does too. */
  function pairedSnapshot(project: Project, swapped: UndoEntry | undefined): UndoEntry {
    return snapshotOf(project, { mirrorBar: swapped?.mirrorBar !== undefined })
  }

  function applyHistoryStep(project: Project, step: HistoryStep<UndoEntry>, sign: 1 | -1) {
    history.value = step.history
    deps.countChange?.(project, step.snapshot, sign)
    deps.restore(step.snapshot)
  }

  function onUndo() {
    deps.settle()
    const project = deps.currentProject()
    const step = project && undoStep(history.value, pairedSnapshot(project, history.value.undoStack.at(-1)))
    if (step) {
      applyHistoryStep(project, step, -1)
    }
  }

  /** Replays history rather than drawing, so it's not blocked by the Row progress lock. */
  function onRedo() {
    deps.settle()
    const project = deps.currentProject()
    const step = project && redoStep(history.value, pairedSnapshot(project, history.value.redoStack.at(-1)), UNDO_CAP)
    if (step) {
      applyHistoryStep(project, step, 1)
    }
  }

  return { canUndo, canRedo, record, reset, onUndo, onRedo }
}
