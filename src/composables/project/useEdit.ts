import type { FrameChangeRefusal, FrameChangeResult } from '../../domain/changeFrame'
import { keepAllowedEdits } from '../../domain/allowedEdits'
import { finishedRowsHold } from '../../domain/rowProgress'
import { sameFrame } from '../../domain/canvas'
import { restoreSnapshot, snapshotOf, type UndoEntry } from '../../domain/undoSnapshot'
import { sameBeads, sameLayers } from '../../domain/layerBeads'
import { frameOf, layerOf, type Layered, firstFrameId, withLastEdited } from '../../domain/layerRecord'
import { sameMirrorBar } from '../../domain/mirror'
import { samePalette, withColorsInPalette } from '../../domain/paletteEdits'
import type { FrameRef, Layer } from '../../domain/grid'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import type { ReplaceOptions } from './useProjectLibrary'
import type { FlowDeps } from '../shell/flowDeps'

// ADR 0036: drawing applies the row lock silently, and a no-op is no step; frame goes through changeFrame, which
// refuses, and the session resets after; exempt (Delete all, Replace Bead, Replace color, Rotate Frame, whose passes
// turn with its beads) has no guards.
type EditKind = 'drawing' | 'frame' | 'exempt'

export interface EditCommands {
  drawing: (project: Project) => Project
  frame: (project: Project) => FrameChangeResult
  exempt: (project: Project) => Project
}

export type EditOutcome =
  | { kind: 'unchanged' }
  /** `met` is the Frame a change would have run into (reason 'meets-frame'). */
  | { kind: 'refused'; reason: FrameChangeRefusal; met?: FrameRef }
  | { kind: 'applied' }

function techniqueOf(project: Project, layer: Layer): Technique | undefined {
  return layerOf(project, layer)?.weave.technique
}

export type EditFn = <K extends EditKind>(kind: K, command: EditCommands[K]) => EditOutcome

export interface EditDeps extends Pick<FlowDeps, 'currentProject'> {
  replaceProject: (project: Project, options?: ReplaceOptions) => void
  recordHistory: (entry: UndoEntry) => void
  /** The Selection and the hover, built against the old Frame. */
  resetAfterFrameChange: () => void
  /** Writes the save every stroke step deferred. */
  flushPendingSave: () => void
  /** Hears each Undo step taken with the state it led to. */
  countChange?: (before: Layered, after: Layered, sign: 1) => void
  /** Hears a drawing command that rows marked done took beads back from, once an edit or a stroke. */
  onRowsHeld?: (project: Project) => void
  readOnly?: () => boolean
}

// Every undoable change to the open Project goes through here (ADR 0036). Outside Edit: Row progress toggles and the
// pointer. Deps are read lazily.
export function useEdit(deps: EditDeps) {
  /** Undefined when no stroke is in progress. */
  let strokeBaseline: UndoEntry | undefined
  /** With the Project it belongs to; undefined while no Frame change is held. */
  let held: { id: string; baseline: UndoEntry } | undefined
  /** A stroke tells of rows marked done once, not at every bead. */
  let toldRowsHeld = false

  /** Returns whether rows marked done took back some of `made`, which it then told. */
  function tellRowsHeld(project: Project, made: Project): boolean {
    if (!deps.onRowsHeld || !finishedRowsHold(project, made)) return false
    deps.onRowsHeld(project)
    return true
  }

  function step(before: UndoEntry, after: Layered) {
    deps.recordHistory(before)
    deps.countChange?.(before, after, 1)
  }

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
    // A color the beads now show and the Palette lacks (a Paste from another Project) joins it.
    const kept = kind === 'drawing' ? keepAllowedEdits(project, made) : made
    if (kept === project) {
      return { kind: 'unchanged' }
    }
    const updated = withColorsInPalette(kept)
    // A change that took the Mirror bar's settings too (an Area grown to fit them) puts them back with it.
    step(snapshotOf(project, { mirrorBar: !sameMirrorBar(project.mirror, updated.mirror) }), updated)
    deps.replaceProject(withLastEdited(project, updated))
    // A command that turned the Frame too (Rotate Frame) leaves the session built on the old one.
    if (!sameFrame(frameOf(project), frameOf(updated)) || techniqueOf(project, 'canvas') !== techniqueOf(updated, 'canvas')) {
      deps.resetAfterFrameChange()
    }
    return { kind: 'applied' }
  }

  /** Lands on screen and is saved at once, but its Undo step waits for `settle`, so however many held changes follow
   * make one step. */
  function hold(command: EditCommands['frame']): EditOutcome {
    const project = editable()
    if (!project) {
      return { kind: 'unchanged' }
    }
    return applyFrame(project, command(project), () => holdFrom(project))
  }

  /** `hold` for an exempt change (Replace color). */
  function holdExempt(command: EditCommands['exempt']): EditOutcome {
    const project = editable()
    if (!project) {
      return { kind: 'unchanged' }
    }
    const made = command(project)
    if (made === project) {
      return { kind: 'unchanged' }
    }
    holdFrom(project)
    deps.replaceProject(withLastEdited(project, made))
    return { kind: 'applied' }
  }

  function holdFrom(project: Project) {
    if (held?.id === project.id) return
    settle()
    held = { id: project.id, baseline: snapshotOf(project) }
  }

  /** `before` takes the Undo step or holds it. The Frame changed is then the Last edited Frame. */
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

  /** No Undo step if the change came back to where it began or its Project is no longer open. Every other Edit, a
   * stroke, Undo and Redo settle first, so the steps stay in order. */
  function settle() {
    const was = held
    held = undefined
    const project = deps.currentProject()
    if (was && project?.id === was.id && !(sameLayers(project, was.baseline) && samePalette(project, was.baseline))) {
      step(was.baseline, project)
    }
  }

  function beginStroke() {
    settle()
    const project = editable()
    strokeBaseline = project && snapshotOf(project)
    toldRowsHeld = false
  }

  /** Lands on screen at once but defers its save and Undo step to endStroke. Several commands (the beads one pointer
   * move crossed) are each kept or refused by the rules in turn and land together, once. */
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

  /** One Undo step if the stroke changed anything, and its one write. */
  function endStroke() {
    const project = deps.currentProject()
    if (strokeBaseline && project && !sameBeads(project, strokeBaseline)) {
      step(strokeBaseline, project)
    }
    strokeBaseline = undefined
    deps.flushPendingSave()
  }

  /** The baseline goes back, with no Undo step. */
  function cancelStroke() {
    const baseline = strokeBaseline
    const project = deps.currentProject()
    strokeBaseline = undefined
    if (baseline && project && !sameBeads(project, baseline)) {
      restore(baseline)
    }
    deps.flushPendingSave()
  }

  /** Replays history, so no guard applies. */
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

  return { edit, hold, holdExempt, settle, beginStroke, strokeStep, endStroke, cancelStroke, restore }
}

export type Edit = ReturnType<typeof useEdit>
