import type { FrameChangeRefusal, FrameChangeResult } from '../../domain/changeFrame'
import { keepAllowedEdits } from '../../domain/allowedEdits'
import { finishedRowsHold } from '../../domain/rowProgress'
import { sameFrame } from '../../domain/canvas'
import { restoreSnapshot, snapshotOf, type UndoEntry } from '../../domain/undoSnapshot'
import { sameBeads, sameLayers } from '../../domain/layerBeads'
import { frameOf, layerOf, type Layered, firstFrameId, withLastEdited } from '../../domain/layerRecord'
import { sameMirrorBar } from '../../domain/mirror'
import { withColorsInPalette } from '../../domain/paletteEdits'
import type { FrameRef, Layer } from '../../domain/grid'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import type { ReplaceOptions } from './useProjectLibrary'
import type { FlowDeps } from '../shell/flowDeps'

// The three kinds of undoable change (ADR 0036): drawing (Paint, Fill, Paste, Eraser, Rotate: lock applied silently,
// a no-op is no step), frame (through changeFrame, which refuses; the session resets after), exempt (Delete all,
// Replace Bead, Rotate Frame, whose passes turn with its beads: no guards).
type EditKind = 'drawing' | 'frame' | 'exempt'

/** What a command of each kind hands back: the Project it makes, or for a Frame change changeFrame's result. */
export interface EditCommands {
  drawing: (project: Project) => Project
  frame: (project: Project) => FrameChangeResult
  exempt: (project: Project) => Project
}

/** What an Edit came to. */
export type EditOutcome =
  | { kind: 'unchanged' }
  /** `met` is the Frame a change would have run into (reason 'meets-frame'). */
  | { kind: 'refused'; reason: FrameChangeRefusal; met?: FrameRef }
  | { kind: 'applied' }

/** A layer's Technique (ADR 0079), none for a Frame the Project lacks: an edit that changes it resets the session built
 * on the old one. */
function techniqueOf(project: Project, layer: Layer): Technique | undefined {
  return layerOf(project, layer)?.weave.technique
}

/** `edit(kind, project => result)`: the one way an undoable change reaches the open Project. */
export type EditFn = <K extends EditKind>(kind: K, command: EditCommands[K]) => EditOutcome

/** What Edit needs from the app shell: the open Project and its write path, the history's record, and the session
 * state a change resets. */
export interface EditDeps extends Pick<FlowDeps, 'currentProject'> {
  replaceProject: (project: Project, options?: ReplaceOptions) => void
  /** useUndoHistory's record: pushes one Undo step. */
  recordHistory: (entry: UndoEntry) => void
  /** What a change of the Frame invalidates: the Selection and the hover, all built against the old Frame. */
  resetAfterFrameChange: () => void
  /** Writes the save every stroke step deferred. */
  flushPendingSave: () => void
  /** Hears each Undo step taken with the state it led to: Beads since last file counts it (ticket 0796). */
  countChange?: (before: Layered, after: Layered, sign: 1) => void
  /** Hears a drawing command that rows marked done took beads back from, once an edit or a stroke (ticket 0848). */
  onRowsHeld?: (project: Project) => void
  /** Whether the open Project takes no change here (open in another tab, ticket 0937): every Edit is then unchanged. */
  readOnly?: () => boolean
}

// Edit (ADR 0036): every undoable change to the open Project goes through here, which applies the rules (row lock,
// beads where the Weave has none, their colors in the Palette, one Undo step, session resets). Outside Edit: Row progress toggles and the pointer.
// Deps are read lazily.
export function useEdit(deps: EditDeps) {
  /** What a stroke started from, taken at its start; undefined when none is in progress. */
  let strokeBaseline: UndoEntry | undefined
  /** What a held Frame change started from, and the Project it belongs to; undefined while none is held. */
  let held: { id: string; baseline: UndoEntry } | undefined
  /** Whether the stroke running has told of rows marked done already: it says so once, not at every bead. */
  let toldRowsHeld = false

  /** Tells the shell when rows marked done took back some of `made` (ticket 0848); whether it told. */
  function tellRowsHeld(project: Project, made: Project): boolean {
    if (!deps.onRowsHeld || !finishedRowsHold(project, made)) return false
    deps.onRowsHeld(project)
    return true
  }

  /** One Undo step, `before` the state it goes back to and `after` the state it led to. */
  function step(before: UndoEntry, after: Layered) {
    deps.recordHistory(before)
    deps.countChange?.(before, after, 1)
  }

  /** The open Project, unless it takes no change here. */
  const editable = () => (deps.readOnly?.() ? undefined : deps.currentProject())

  const edit: EditFn = (kind, command) => {
    settle()
    const project = editable()
    if (!project) {
      return { kind: 'unchanged' }
    }

    if (kind === 'frame') {
      const result = (command as EditCommands['frame'])(project)
      return applyFrame(project, result, () => step(snapshotOf(project), result.kind === 'changed' ? result.project : project))
    }

    const made = (command as EditCommands['drawing'])(project)
    if (kind === 'drawing') tellRowsHeld(project, made)
    // A color the beads now show and the Palette lacks (a Paste from another Project) joins it (ticket 1124).
    const kept = kind === 'drawing' ? keepAllowedEdits(project, made) : made
    if (kept === project) {
      return { kind: 'unchanged' }
    }
    const updated = withColorsInPalette(kept)
    // A change that took the Mirror bar's settings too (an Area grown to fit them, ticket 1027) puts them back with it.
    step(snapshotOf(project, { mirrorBar: !sameMirrorBar(project.mirror, updated.mirror) }), updated)
    deps.replaceProject(withLastEdited(project, updated))
    // A command that turned the Frame too (Rotate Frame, ticket 471) leaves the session built on the old one.
    if (!sameFrame(frameOf(project), frameOf(updated)) || techniqueOf(project, 'canvas') !== techniqueOf(updated, 'canvas')) {
      deps.resetAfterFrameChange()
    }
    return { kind: 'applied' }
  }

  /** A Frame change held open (ticket 0640, ADR 0066): it lands on screen and is saved at once, as a frame edit is,
   * but its Undo step waits for `settle`, so however many held changes follow make one step. How a Custom frame's
   * steppers commit once, when the Frame panel closes. */
  function hold(command: EditCommands['frame']): EditOutcome {
    const project = editable()
    if (!project) {
      return { kind: 'unchanged' }
    }
    return applyFrame(project, command(project), () => {
      if (held?.id === project.id) return
      settle()
      held = { id: project.id, baseline: snapshotOf(project) }
    })
  }

  /** A Frame change's result put on the open Project, after `before` takes its Undo step or holds it; the Frame it
   * changed is then the Last edited Frame (ticket 1220). */
  function applyFrame(from: Project, result: FrameChangeResult, before: () => void): EditOutcome {
    if (result.kind === 'refused') {
      return { kind: 'refused', reason: result.reason, met: result.met }
    }
    if (result.kind === 'unchanged') {
      return { kind: 'unchanged' }
    }
    before()
    deps.replaceProject(withLastEdited(from, withColorsInPalette(result.project)))
    deps.resetAfterFrameChange()
    return { kind: 'applied' }
  }

  /** Ends a held Frame change: its one Undo step, unless it came back to where it began or its Project is no longer
   * open. Every other Edit, a stroke, Undo and Redo settle first, so the steps stay in order. A no-op when none is held. */
  function settle() {
    const was = held
    held = undefined
    const project = deps.currentProject()
    if (was && project?.id === was.id && !sameLayers(project, was.baseline)) {
      step(was.baseline, project)
    }
  }

  /** Starts a Paint/Eraser stroke: the baseline its one Undo step will go back to (ticket 55). */
  function beginStroke() {
    settle()
    const project = editable()
    strokeBaseline = project && snapshotOf(project)
    toldRowsHeld = false
  }

  /** One step of a stroke: drawing edits that land on screen at once but defer their save and their Undo step to
   * endStroke. Several commands (the beads one pointer move crossed, ticket 0674) are each kept or refused by the rules
   * in turn and land together, once. */
  function strokeStep(...commands: EditCommands['drawing'][]) {
    const project = editable()
    if (!project) {
      return
    }
    const updated = commands.reduce((current, command) => {
      const made = command(current)
      toldRowsHeld ||= tellRowsHeld(current, made)
      return keepAllowedEdits(current, made)
    }, project)
    if (updated !== project) {
      deps.replaceProject(withLastEdited(project, updated), { deferSave: true })
    }
  }

  /** Ends a stroke: one Undo step if it changed anything, and the one write of the whole stroke. A no-op when no
   * stroke was running. */
  function endStroke() {
    const project = deps.currentProject()
    if (strokeBaseline && project && !sameBeads(project, strokeBaseline)) {
      step(strokeBaseline, project)
    }
    strokeBaseline = undefined
    deps.flushPendingSave()
  }

  /** Drops a stroke as if it never began: the baseline goes back, with no Undo step. A no-op when no stroke was
   * running. */
  function cancelStroke() {
    const baseline = strokeBaseline
    const project = deps.currentProject()
    strokeBaseline = undefined
    if (baseline && project && !sameBeads(project, baseline)) {
      restore(baseline)
    }
    deps.flushPendingSave()
  }

  /** Puts a snapshot back for Undo/Redo: replays history, so no guard applies. A Frame or Technique that differs
   * resets the rest. */
  function restore(snapshot: UndoEntry) {
    const project = deps.currentProject()
    if (!project) {
      return
    }
    const restored = withLastEdited(project, restoreSnapshot(project, snapshot))
    deps.replaceProject(restored)
    if (!sameFrame(frameOf(restored), frameOf(project)) || techniqueOf(restored, 'canvas') !== techniqueOf(project, 'canvas') || techniqueOf(restored, firstFrameId(restored)) !== techniqueOf(project, firstFrameId(project))) {
      deps.resetAfterFrameChange()
    }
  }

  return { edit, hold, settle, beginStroke, strokeStep, endStroke, cancelStroke, restore }
}

export type Edit = ReturnType<typeof useEdit>
