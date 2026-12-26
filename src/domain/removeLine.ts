import type { FrameRef } from './grid'
import type { Rect } from './canvas'
import { pieceAreasOf } from './pieceAreas'
import { beadsWithoutLine, changeFrame, frameChangeRefusal, type FrameChangeResult } from './changeFrame'
import { finishedOnLine, frameRowOrder, rowProgressOf, rowProgressPosition } from './rowProgress'
import { joinedNumbers, type RowNumbers } from './rowNumbers'
import { frameWeave } from './layerWeave'
import { beadsOfLayer, heldWeave, withLayer, frameById } from './layerRecord'
import { describeWeave } from './weave'
import type { Project } from './project'
import type { Selection } from './selection'

/** The axis the line runs along, and its index from the area's first row or column. */
export interface AreaLine {
  axis: 'row' | 'column'
  index: number
}

/** The Frame (in its own rows and columns), or with no Frame the Piece area. */
interface ProjectLine extends AreaLine {
  area: Rect
}

/** Exactly one whole line; a one-bead area counts as a row (fixed tiebreak). @internal Its test checks which line a
 * Selection covers on its own. */
export function selectedAreaLine(frame: Rect | undefined, selection: Selection | undefined): AreaLine | undefined {
  if (!frame || !selection) {
    return undefined
  }
  if (selection.rows === 1 && selection.left === frame.column && selection.columns === frame.columns && selection.top >= frame.row && selection.top < frame.row + frame.rows) {
    return { axis: 'row', index: selection.top - frame.row }
  }
  if (selection.columns === 1 && selection.top === frame.row && selection.rows === frame.rows && selection.left >= frame.column && selection.left < frame.column + frame.columns) {
    return { axis: 'column', index: selection.left - frame.column }
  }
  return undefined
}

/** In the Frame or, with no Frame, in whichever Piece area it is a whole line of. */
function selectedProjectLine(project: Project, selection: Selection | undefined, ref: FrameRef): ProjectLine | undefined {
  // Only a Selection one bead thin is a line: the Piece areas go uncounted otherwise, as after every stroke step.
  if (!selection || (selection.rows !== 1 && selection.columns !== 1)) {
    return undefined
  }
  const frame = frameById(project, ref)
  // A Frame's line is read in its own rows and columns, the Selection being the Frame's (a Canvas one is none of its).
  if (frame && selection.layer === 'canvas') {
    return undefined
  }
  const areas = frame ? [{ row: 0, column: 0, rows: frame.rows, columns: frame.columns }] : pieceAreasOf(beadsOfLayer(project, 'canvas'), heldWeave(project, 'canvas'))
  for (const area of areas) {
    const line = selectedAreaLine(area, selection)
    if (line) {
      return { ...line, area }
    }
  }
  return undefined
}

export type RemoveLineRefusal =
  /** Not exactly one whole row or column of the Frame, or with no Frame of a Piece area. */
  | 'no-line'
  /** A Frame is never empty. */
  | 'only-line'

/** With a Frame the refusals are changeFrame's, so Remove line and the Frame's other changes agree on them. */
export function removeLineRefusal(project: Project, selection: Selection | undefined, ref: FrameRef): RemoveLineRefusal | undefined {
  const line = selectedProjectLine(project, selection, ref)
  if (!line) {
    return 'no-line'
  }
  if (!frameById(project, ref)) {
    return undefined
  }
  const refusal = frameChangeRefusal(project, { removeLine: line }, ref)
  // A Custom frame, or one lying turned, has no line to remove.
  if (refusal === 'not-offered') return 'no-line'
  return refusal === 'only-line' ? 'only-line' : undefined
}

export type RemoveLineQuestion =
  /** `rows` are the numbers of the removed line that are marked done; `backTo` is the number of the row Row progress
   * shows once it has gone back by that line's passes; `shifts` where the removed line is the one that alternates
   * (brick stitch's rows). */
  | { kind: 'finished-row'; rows: RowNumbers; backTo: number; shifts: boolean }
  /** `rows` finished rows each lose a bead and stay finished. */
  | { kind: 'across-rows'; rows: number }
  /** The narrower Frame is woven from its other end, so no row stays finished. */
  | { kind: 'progress-reset' }

/** Undefined where it goes without asking: a Piece area's line, or a Frame line that touches no finished pass. The
 * one place the rule lives; the flow knows only the prompt. */
export function removeLineQuestion(project: Project, selection: Selection | undefined, ref: FrameRef): RemoveLineQuestion | undefined {
  const line = selectedProjectLine(project, selection, ref)
  if (!line || !frameById(project, ref) || removeLineRefusal(project, selection, ref)) {
    return undefined
  }
  const { beads } = finishedOnLine(project, line, ref)
  if (beads === 0) {
    return undefined
  }
  const removed = changeFrame(project, { removeLine: line }, ref)
  const after = rowProgressPosition(removed.kind === 'changed' ? removed.project : project, ref)
  if (line.axis === 'column') {
    return after.current === 0 ? { kind: 'progress-reset' } : { kind: 'across-rows', rows: beads }
  }
  // As Row progress shows it: the row being woven, the last once every pass is done.
  const backTo = frameRowOrder(removed.kind === 'changed' ? removed.project : project, ref).numbersOf(Math.min(after.current, after.total - 1))!.first
  const { shifted, staggers } = describeWeave(frameWeave(project, ref))
  const done = frameRowOrder(project, ref).marksOf({ row: line.index, column: 0 }).filter((mark) => mark.pass < rowProgressOf(project, ref))
  return { kind: 'finished-row', rows: joinedNumbers(done)!, backTo, shifts: shifted && staggers === 'rows' }
}

/** With a Frame, changeFrame's result, else an edit of a Piece area's beads only. */
export function removeSelectedLine(project: Project, selection: Selection | undefined, ref: FrameRef): FrameChangeResult {
  const line = selectedProjectLine(project, selection, ref)
  if (!line) {
    return { kind: 'refused', reason: 'no-line' }
  }
  if (frameById(project, ref)) {
    return changeFrame(project, { removeLine: line }, ref)
  }
  const shifted = withLayer(project, 'canvas', { beads: beadsWithoutLine(beadsOfLayer(project, 'canvas'), line.area, line) })
  return { kind: 'changed', project: shifted }
}
