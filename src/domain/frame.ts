import { beadBounds, sameFrame, type FrameSheet, type Rect } from './canvas'
import { refitSheet, type SheetBeads } from './folding'
import type { GridPosition, FrameRef } from './grid'
import { mod, staggerOf, stitchOf } from './stagger'
import type { Weave } from './weave'
import { frameShapeOf, isAcross, shapeSide } from './frameShape'
import { heldWeave, type Layered, frameById } from './layerRecord'
import { shownBeads } from './layers'
import { canvasRectCentre, extentMmOf } from './sheets'
import { touchFrameSheet } from './frameSheet'
import type { FrameLayer, Project } from './project'
import { clampProgress } from './rowProgress'
import { type TablePoint } from './table'

// The Frame starts on the line picked and holds which line of the stagger that is (`Weave.staggerStart`); its edges go
// by a stitch of its own lines.

export type FrameEdge = 'top' | 'bottom' | 'left' | 'right'

/** In the order Edit Frame's controls list them. */
export const FRAME_EDGES: readonly FrameEdge[] = ['top', 'bottom', 'left', 'right']

/** The edges as seen that step one by one: all of a Frame's; of a Custom frame the two ends of its Width, its other
 * sides having a setting each. */
export function steppedEdges(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>): readonly FrameEdge[] {
  const shape = frameShapeOf(frame)
  return shape ? FRAME_EDGES.filter((edge) => shape.sides && isAcross(shapeSide(edge, frame.quarterTurns))) : FRAME_EDGES
}

/** So the beads it holds keep their stagger. */
export function weaveStartedAt(weave: Weave, row: number, column: number): Weave {
  const stagger = staggerOf(weave)
  const { staggerStart: held = 0, ...rest } = weave
  if (!stagger) return rest
  const start = mod(held + (stagger.along === 'rows' ? row : column), 2 * stagger.drop)
  return start ? { ...rest, staggerStart: start } : rest
}

/** Top and left move back to a whole stitch where lines stagger (a stitch is a line, with a Drop of 1), bottom and
 * right stay. */
export function wholeStitches(weave: Weave, frame: Rect): Rect {
  const { rows, columns } = stitchOf(weave)
  const top = frame.row - mod(frame.row, rows)
  const left = frame.column - mod(frame.column, columns)
  return { row: top, column: left, rows: frame.row + frame.rows - top, columns: frame.column + frame.columns - left }
}

// `edges` are the sides a handle moves (a corner moves two), `cell` the bead under the pointer. An edge never passes
// the opposite one. In the Frame's own rows and columns; the rectangle's first row and column are how far its own first
// moved.
export function frameWithEdges(weave: Weave, frame: Pick<Rect, 'rows' | 'columns'>, edges: readonly FrameEdge[], cell: GridPosition): Rect {
  let top = 0
  let bottom = frame.rows - 1
  let left = 0
  let right = frame.columns - 1
  const at = cell
  const stitch = stitchOf(weave)

  if (edges.includes('top')) top = Math.min(at.row - mod(at.row, stitch.rows), bottom)
  if (edges.includes('bottom')) bottom = Math.max(at.row, top)
  if (edges.includes('left')) left = Math.min(at.column - mod(at.column, stitch.columns), right)
  if (edges.includes('right')) right = Math.max(at.column, left)

  return { row: top, column: left, rows: bottom - top + 1, columns: right - left + 1 }
}

/** Alt on a corner drag: each side moves as far as the one dragged, by whole stitches where lines stagger, and never
 * under a bead each way. */
export function frameAboutCentre(weave: Weave, frame: Pick<Rect, 'rows' | 'columns'>, dragged: Rect): Rect {
  const side = (count: number, grown: number, cycle: number) => Math.max(cycle * Math.ceil(grown / cycle), -cycle * Math.floor((count - 1) / (2 * cycle)))
  const stitch = stitchOf(weave)
  const down = side(frame.rows, dragged.rows - frame.rows, stitch.rows)
  const across = side(frame.columns, dragged.columns - frame.columns, stitch.columns)
  return { row: -down || 0, column: -across || 0, rows: frame.rows + 2 * down, columns: frame.columns + 2 * across }
}

/** When stepped or typed. */
export const FEWEST_SIDE = 4
export const MAX_TYPED_SIDE = 999

// Out (`step` 1) or in (-1). The top edge goes by a stitch of rows (brick stitch) and the left by one of columns
// (peyote), as dragging does. A step that would leave less than four beads each way changes nothing.
export function frameWithEdgeStep<T extends Pick<Rect, 'rows' | 'columns'>>(weave: Weave, frame: T, edge: FrameEdge, step: 1 | -1): T | Rect {
  const stitch = stitchOf(weave)
  const [rowStep, columnStep] = [stitch.rows * step, stitch.columns * step]
  const own: Rect = { row: 0, column: 0, rows: frame.rows, columns: frame.columns }
  switch (edge) {
    case 'left':
      return step < 0 && frame.columns + columnStep < FEWEST_SIDE ? frame : { ...own, column: -columnStep, columns: frame.columns + columnStep }
    case 'right':
      return step < 0 && frame.columns + step < FEWEST_SIDE ? frame : { ...own, columns: frame.columns + step }
    case 'top':
      return step < 0 && frame.rows + rowStep < FEWEST_SIDE ? frame : { ...own, row: -rowStep, rows: frame.rows + rowStep }
    case 'bottom':
      return step < 0 && frame.rows + step < FEWEST_SIDE ? frame : { ...own, rows: frame.rows + step }
  }
}

/** Each side changes evenly on both edges, the right or bottom taking an odd change's extra bead. The top edge moves
 * by whole stitches, and where columns stagger the left edge does. A side keeps between FEWEST_SIDE and
 * MAX_TYPED_SIDE beads. */
export function frameResizedAround(weave: Weave, frame: Pick<Rect, 'rows' | 'columns'>, columns: number, rows: number): Rect {
  const side = (n: number) => Math.min(MAX_TYPED_SIDE, Math.max(FEWEST_SIDE, Math.round(n)))
  const wide = side(columns)
  const tall = side(rows)
  const { rows: down, columns: across } = stitchOf(weave)
  const left = across * Math.trunc((wide - frame.columns) / (2 * across))
  const top = down * Math.trunc((tall - frame.rows) / (2 * down))
  return { row: -top || 0, column: -left || 0, rows: tall, columns: wide }
}

/** Undefined when there is no bead. Canvas beads under a Frame's sheet are not drawn, so they are not wrapped. */
export function fitToDrawing(project: Layered): Rect | undefined {
  const bounds = beadBounds(shownBeads(project))
  if (!bounds) {
    return undefined
  }
  return wholeStitches(heldWeave(project, 'canvas'), bounds)
}

/** In mm. Along each side as seen, the edge that did not move stays; where both did (a typed size), the change is
 * shared as they grew. */
function resizedCentre(project: Project, current: FrameLayer, rectangle: Rect, ref: FrameRef): TablePoint {
  const turns = current.quarterTurns ?? 0
  const grew: Record<FrameEdge, number> = {
    top: -rectangle.row,
    left: -rectangle.column,
    bottom: rectangle.row + rectangle.rows - current.rows,
    right: rectangle.column + rectangle.columns - current.columns,
  }
  const [was, now] = [extentMmOf(project, ref, current), extentMmOf(project, ref, { ...current, rows: rectangle.rows, columns: rectangle.columns })]
  const share = (first: FrameEdge, last: FrameEdge) => {
    const [before, after] = [Math.abs(grew[shapeSide(first, turns)]), Math.abs(grew[shapeSide(last, turns)])]
    return before + after === 0 ? 0.5 : before / (before + after)
  }
  const [left, top] = [current.centre.x - was.x / 2, current.centre.y - was.y / 2]
  return { x: left - (now.x - was.x) * share('left', 'right') + now.x / 2, y: top - (now.y - was.y) * share('top', 'bottom') + now.y / 2 }
}

/** Its passes go with it, Row progress being the Frame's (ADR 0079). The Canvas is never touched. */
export function withoutFrame(project: Project, ref: FrameRef): Project {
  return touchFrameSheet(project, undefined, { frame: ref })
}

/** In its own rows and columns. Beads outside a smaller Frame fold and show again on growing back (ADR 0066); Row
 * progress stays inside it; an unchanged Frame is the same Project. */
export function withFrameResized(project: Project, rectangle: Rect, ref: FrameRef): Project {
  const current = frameById(project, ref)
  if (!current || sameFrame({ rows: current.rows, columns: current.columns }, rectangle)) {
    return project
  }
  const { rows, columns } = rectangle
  const holds = (at: GridPosition) => at.row >= 0 && at.row < rows && at.column >= 0 && at.column < columns
  const refit: SheetBeads = refitSheet(current, { row: rectangle.row, column: rectangle.column }, holds)
  const frame: FrameSheet & { centre: TablePoint } = {
    centre: resizedCentre(project, current, rectangle, ref),
    rows,
    columns,
    beads: refit.beads,
    ...(refit.folded ? { folded: refit.folded } : {}),
    ...weaveStartedAt(heldWeave(project, ref)!, rectangle.row, rectangle.column),
    ...(current.name ? { name: current.name } : {}),
    ...(current.shape ? { shape: current.shape } : {}),
    ...(current.settings ? { settings: current.settings } : {}),
    ...(current.quarterTurns ? { quarterTurns: current.quarterTurns } : {}),
  }
  // Rows stay done through a resize only as a line is removed, which has already moved the start.
  const rowStart = current.rowProgress > 0 ? current.rowStart : undefined
  const rowProgress = clampProgress(current.rowProgress, { ...frame, rowStart })
  return touchFrameSheet(project, { ...frame, rowStart, rowProgress }, { frame: ref })
}

/** Woven as the Canvas and lying where those positions lie on the Table, so it starts where its copied beads are.
 * Any Frame of that name is replaced. */
export function withFrameMadeOn(project: Project, rectangle: Rect, ref: FrameRef): Project {
  const { rows, columns } = rectangle
  const frame: FrameSheet & { centre: TablePoint } = { centre: canvasRectCentre(project, rectangle), rows, columns, beads: {}, ...weaveStartedAt(heldWeave(project, 'canvas'), rectangle.row, rectangle.column) }
  return touchFrameSheet(project, { ...frame, rowProgress: 0 }, { anew: true, frame: ref })
}
