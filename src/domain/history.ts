/** Never saved with the Project; reset when the open Project changes; App.vue decides what counts as a step. */
export interface History<T> {
  readonly undoStack: readonly T[]
  readonly redoStack: readonly T[]
  /** Each Undo step's estimated size but the newest's, oldest first: a step's size is measured against the step
   * after it, so the newest's is measured once another is pushed on it. */
  readonly undoSizes: readonly number[]
}

/** Past it, the oldest steps are dropped. */
export interface HistoryCap<T> {
  bytes: number
  /** About how many bytes `older` holds that `newer`, the step after it, does not share. */
  sizeOf: (older: T, newer: T) => number
}

export function emptyHistory<T>(): History<T> {
  return { undoStack: [], redoStack: [], undoSizes: [] }
}

export function canUndo<T>(history: History<T>): boolean {
  return history.undoStack.length > 0
}

export function canRedo<T>(history: History<T>): boolean {
  return history.redoStack.length > 0
}

/** Drops the oldest steps while their sizes pass the cap; the newest is always kept. */
function onUndoStack<T>(history: History<T>, snapshot: T, cap: HistoryCap<T> | undefined): Pick<History<T>, 'undoStack' | 'undoSizes'> {
  const below = history.undoStack.at(-1)
  if (!cap || below === undefined) {
    return { undoStack: [...history.undoStack, snapshot], undoSizes: history.undoSizes }
  }
  const sizes = [...history.undoSizes, cap.sizeOf(below, snapshot)]
  let total = sizes.reduce((sum, size) => sum + size, 0)
  let dropped = 0
  while (total > cap.bytes && dropped < sizes.length) {
    total -= sizes[dropped]!
    dropped += 1
  }
  return { undoStack: [...history.undoStack.slice(dropped), snapshot], undoSizes: sizes.slice(dropped) }
}

/** `snapshot` is the state the edit started from. Call only for an edit that changed something: a no-op edit isn't a
 * step and must leave Redo alone. */
export function pushHistory<T>(history: History<T>, snapshot: T, cap?: HistoryCap<T>): History<T> {
  return { ...onUndoStack(history, snapshot, cap), redoStack: [] }
}

export interface HistoryStep<T> {
  history: History<T>
  /** To restore. */
  snapshot: T
}

export function undoStep<T>(history: History<T>, current: T): HistoryStep<T> | undefined {
  const snapshot = history.undoStack.at(-1)
  if (snapshot === undefined) {
    return undefined
  }

  return {
    snapshot,
    history: { undoStack: history.undoStack.slice(0, -1), undoSizes: history.undoSizes.slice(0, -1), redoStack: [...history.redoStack, current] },
  }
}

/** `current` goes back on the undo stack under the cap, as a pushed step does. */
export function redoStep<T>(history: History<T>, current: T, cap?: HistoryCap<T>): HistoryStep<T> | undefined {
  const snapshot = history.redoStack.at(-1)
  if (snapshot === undefined) {
    return undefined
  }

  return {
    snapshot,
    history: { ...onUndoStack(history, current, cap), redoStack: history.redoStack.slice(0, -1) },
  }
}
