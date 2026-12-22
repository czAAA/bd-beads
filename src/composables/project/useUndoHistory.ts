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

/** What the history needs from the app shell: the open Project and Edit's way of putting a snapshot back. */
export interface UndoHistoryDeps extends Pick<FlowDeps, 'currentProject'> {
  /** Edit's restore: writes the snapshot back and runs the session resets, without Edit's guards (ADR 0036). */
  restore: (snapshot: UndoEntry) => void
  /** Edit's settle: a held Frame change (ticket 0640) takes its step before Undo or Redo reads the stack. */
  settle: () => void
  /** Hears Undo (-1) and Redo (1) with the states they go from and to: Beads since last file counts them (ticket 0796). */
  countChange?: (from: Layered, to: Layered, sign: 1 | -1) => void
}

// Undo/redo (tickets 34, 48; ADRs 0020, 0036): stacks of full snapshots (domain/history.ts) pushed by Edit through
// record(), the oldest dropped past UNDO_CAP (ticket 0677); not saved with the Project, so the shell reset()s on a
// change. Deps are read lazily, so the shell can pass this and Edit to each other.
export function useUndoHistory(deps: UndoHistoryDeps) {
  // Shallow (ticket 0616): a step is replaced whole, and what Undo puts back must be the Project's own data, not a proxy.
  const history = shallowRef<History<UndoEntry>>(emptyHistory())

  const canUndo = computed(() => historyCanUndo(history.value))
  const canRedo = computed(() => historyCanRedo(history.value))

  /** Pushes one undo step: the state an Edit is about to replace. */
  function record(entry: UndoEntry) {
    history.value = pushHistory(history.value, entry, UNDO_CAP)
  }

  function reset() {
    history.value = emptyHistory()
  }

  /** The state Undo or Redo leaves, as the entry it swaps with: a step that puts the Mirror bar's settings back keeps
   * the ones it replaces, so its way back does too (ticket 1027). */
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

  /** Re-applies whatever Undo most recently stepped back from (ticket 34); like Undo, replays history rather than
   * drawing, so it's not blocked by the Row progress lock. */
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
