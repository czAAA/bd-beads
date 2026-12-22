import { colorAt, forEachChangedPosition, withColors, type BeadChange } from './canvas'
import { frameShapeOf, rowOrderOf, type ShapedSheet } from './frameShape'
import { isFrameLayer, type FrameRef, type GridPosition } from './grid'
import { sameBeads } from './layerBeads'
import { beadsOfLayer, frameById, framesOf, frameIdOf, type Layered, withLayer } from './layerRecord'
import { touchFrameSheet } from './frameSheet'
import { frameGeometryOf } from './frameGeometryOf'
import type { LayerGeometry } from './layerGeometry'
import { frameWeave } from './layerWeave'
import { describeWeave } from './weave'
import type { Project } from './project'
import type { RowOrder } from './rowOrder'
import { nearestQuarterTurn } from './canvasOrientation'
import { frameAngleOf, frameQuarterTurnOf } from './table'
import type { AreaLine } from './removeLine'

// Row progress (CONTEXT.md): which pass of the Frame's Row order the weaver is on, the lock on finished rows, and
// reading the count back from a stored Project.

/** The way the rows run as seen: what the Progress bar's arrows point along. */
export type SeenWay = 'down' | 'right' | 'up' | 'left'

/** The ways in the order a quarter turn clockwise takes each to the next. */
const CLOCKWISE: readonly SeenWay[] = ['down', 'left', 'up', 'right']

/** The Frame's Row progress (ADR 0079): the pass its weaver is on, every pass before it finished; a Canvas without a
 * Frame is at the first. */
export function rowProgressOf(project: Layered, ref: FrameRef): number {
  return frameById(project, ref)?.rowProgress ?? 0
}

/** The Project with its Frame's Row progress set, stamped as a change; the same Project without a Frame. */
function withRowProgress(project: Project, ref: FrameRef, rowProgress: number): Project {
  const frame = frameById(project, ref)
  return frame ? touchFrameSheet(project, { ...frame, rowProgress }, { frame: ref }) : project
}

/** Whether Row progress is on: exactly when there is a Frame to count rows on (ticket 434, ADR 0055), of any kind (a
 * Custom frame's Row order, ticket 0594). Derived, never stored, so setting a Frame needn't remember it; an old file's
 * saved flag is ignored. */
export const rowProgressOn = (project: Layered, ref: FrameRef): boolean => frameById(project, ref) !== undefined

/** Keeps a count inside the Frame's passes: one past the last pass means every pass is done (ticket 411), which fills
 * the track. The one clamp a Frame change and an opened file use. */
export function clampProgress(pass: number, sheet: ShapedSheet): number {
  return Math.max(0, Math.min(rowOrderOf(sheet).count, pass))
}

/** Row progress as a stored Project holds it since file version 19; older ones held a way and a count per way. */
export type StoredRowProgress = number | OwnRowProgress | SeenRowProgress

/** Row progress as files of versions 15 to 18 held it (ticket 1185): a way as seen and a count for each.
 * @internal Its test writes such a file. */
export type SeenRowProgress = { way: SeenWay } & Partial<Record<SeenWay, number>>

/** Row progress as an older file held it (before file version 15): a direction along the Frame's own rows or columns
 * and an end, with a count for each of its own four ways. */
export interface OwnRowProgress {
  direction?: 'rows' | 'columns'
  reversed?: boolean
  currentRow: number
  currentColumn?: number
  currentRowBack?: number
  currentColumnBack?: number
}

/** Whether a Frame is woven from its last row: as its Technique is, a Custom frame never (its order is its shape's). */
function wovenFromLast(sheet: ShapedSheet): boolean {
  return !frameShapeOf(sheet) && describeWeave(sheet).weavesFrom === 'lastRow'
}

/** The way rows woven from one end run as seen on a Frame lying `quarters` quarter turns round. */
function seenFrom(fromLast: boolean, quarters: number): SeenWay {
  return CLOCKWISE[((fromLast ? 2 : 0) + quarters) % 4]!
}

/** The count an older file's saved current way held, where that way runs the one way the Frame is now woven as it lies
 * (ticket 1292); any other count is dropped, so the Frame starts at the first pass. `quarters` is the Frame's turn. */
function countKept(held: Partial<OwnRowProgress & SeenRowProgress> | undefined, sheet: ShapedSheet, quarters: number): unknown {
  // A Custom frame's order is its shape's own, so its one count along its rows stays whatever its Technique.
  if (frameShapeOf(sheet)) return held && 'way' in held ? held.down : held?.currentRow
  const fromLast = wovenFromLast(sheet)
  if (held && 'way' in held) {
    const woven = seenFrom(fromLast, quarters)
    return held.way === woven ? held[woven] : 0
  }
  // Before version 15 the way is the Frame's own, whichever way it lies.
  if (held?.direction === 'columns' || (held?.reversed === true) !== fromLast) return 0
  return fromLast ? held?.currentRowBack : held?.currentRow
}

/** A count saved when each row of a brick stitch top was a pass of its own, in the passes that weave its Drop rows together
 * (ticket 1438): the passes whose every row it had done, so one inside a block goes back to the block's start. Any other
 * Frame's passes hold a row, a strand or a join each, as they did, and keep their count. */
function countInBlocks(count: number, { count: passes, stepOf, positionsOf }: RowOrder): number {
  if (!stepOf) return count
  let counted = 0
  for (let pass = 0; pass < passes; pass += 1) {
    counted += stepOf(pass)?.kind === 'row' ? new Set(positionsOf(pass).map(({ row }) => row)).size : 1
    if (counted > count) return pass
  }
  return passes
}

/** Row progress as a stored Project holds it, read inside its Frame lying `quarters` quarter turns round and clamped to
 * the passes; what is no number is the first pass. `byDrop`: saved counting a brick stitch top's block of Drop rows as
 * one pass (ticket 1438). */
export function readRowProgress(stored: unknown, sheet: ShapedSheet, quarters: number, byDrop: boolean): number {
  const held = typeof stored === 'object' && stored !== null ? countKept(stored, sheet, quarters) : stored
  if (typeof held !== 'number' || !Number.isFinite(held)) return 0
  const count = Math.round(held)
  return clampProgress(byDrop ? count : countInBlocks(count, rowOrderOf(sheet)), sheet)
}

/** Whether Row progress is on and a pass is done: the Frame is then held still, since the passes belong to it
 * (ticket 411). */
export function rowProgressStarted(project: Layered, ref: FrameRef): boolean {
  return rowProgressOf(project, ref) > 0
}

/** The beads of a Frame line in finished passes: how many, and how many passes they make up. */
export function finishedOnLine(project: Layered, line: AreaLine, ref: FrameRef): { beads: number; passes: number } {
  const { rows = 0, columns = 0 } = frameById(project, ref) ?? {}
  const pointer = rowProgressOf(project, ref)
  const order = frameRowOrder(project, ref)
  const length = line.axis === 'row' ? columns : rows
  const at = (along: number) => (line.axis === 'row' ? { row: line.index, column: along } : { row: along, column: line.index })
  const finished = Array.from({ length }, (_bead, along) => order.passAt(at(along))).filter((pass) => pass < pointer)
  return { beads: finished.length, passes: new Set(finished).size }
}

/** Row progress once a line of the Frame is taken out (Remove line, ticket 0647, ADR 0055): a row goes with its
 * finished passes, so the rows after it, moved up, stay finished; a column leaves them finished, a bead short. */
export function progressWithoutLine(project: Layered, line: AreaLine, ref: FrameRef): number {
  return rowProgressOf(project, ref) - (line.axis === 'row' ? finishedOnLine(project, line, ref).passes : 0)
}

/** Takes Row progress back to the first pass (ticket 455); the grid is untouched. */
export function resetRowProgress(project: Project, ref: FrameRef): Project {
  return withRowProgress(project, ref, 0)
}

/** The way the Frame's rows run when it lies `quarters` quarter turns round. */
function wayAt(project: Layered, ref: FrameRef, quarters: number): SeenWay {
  const frame = frameById(project, ref)
  return seenFrom(!!frame && wovenFromLast({ ...frame, ...frameWeave(project, ref) }), quarters)
}

/** Which way the Frame's rows run as seen (spec 1182): from the end its Technique is woven from (a Custom frame's from
 * its first row), turned as the Frame lies on its nearest quarter turn, the Table's twist not counted.
 * @internal Tests ask it in Table terms; the arrows take `arrowWayOf`. */
export function seenWayOf(project: Layered, ref: FrameRef): SeenWay {
  return wayAt(project, ref, frameQuarterTurnOf(project, ref) / 90)
}

/** The Progress bar's arrows (ticket 1305): top to bottom, then right to left, bottom to top, left to right, a quarter
 * turn on screen at a time, the Frame's and the Table's together, whatever the Technique. */
export function arrowWayOf(project: Layered, ref: FrameRef): SeenWay {
  return CLOCKWISE[nearestQuarterTurn(frameAngleOf(project, ref)) / 90]!
}

/** Where the weaving has got to: the row being woven now, and how many passes the Frame has. */
export function rowProgressPosition(project: Layered, ref: FrameRef): { current: number; total: number } {
  return { current: rowProgressOf(project, ref), total: frameRowOrder(project, ref).count }
}

/** The Frame row the current pass works on, numbered as the rulers do from the left and top as seen (ticket 1165), where
 * a row takes more than one pass (peyote, ticket 0849) and the counter counts passes; none where a pass is a row, for a
 * Custom frame, and once all are done. */
export function passLine(project: Layered, ref: FrameRef): { line: number; lines: number } | undefined {
  const frame = frameById(project, ref)
  const order = frameRowOrder(project, ref)
  const pass = rowProgressOf(project, ref)
  if (!frame || order.stepOf || pass >= order.count) return undefined
  const lines = frame.rows
  const line = order.lineOf(pass)
  // The Frame's own rows as seen: where they lie running up or to the left, the rulers count from the far end.
  const turn = frameQuarterTurnOf(project, ref)
  const fromEnd = turn === 90 || turn === 180
  return order.count === lines || line === undefined ? undefined : { line: fromEnd ? lines - line : line + 1, lines }
}

/** The Frame's Row order (spec 0590): the one thing Row progress asks how passes go. A Canvas with no Frame has no
 * passes, counted in its own Weave. */
export function frameRowOrder(project: Layered, ref: FrameRef): RowOrder {
  const frame = frameById(project, ref)
  const { rows = 0, columns = 0 } = frame ?? {}
  return rowOrderOf({ ...frameWeave(project, ref), shape: frame?.shape, settings: frame?.settings, quarterTurns: frame?.quarterTurns, rows, columns })
}
/** The pass that weaves a bead of the Frame, or undefined for a position outside it or on the Canvas. `order` is the
 * Frame's Row order, for a caller that has it already. */
function framePassAt(project: Layered, position: GridPosition, order: (() => RowOrder) | undefined, frameRef: FrameRef): number | undefined {
  const ref = isFrameLayer(position.layer) ? position.layer : frameRef
  const frame = frameById(project, ref)
  // Row progress covers the Frame only: beads outside it stay editable whatever row the weaver is on. A position names its
  // layer (the Frame's cells by their own row and column); one that names none is `frameRef`'s.
  if (!frame || position.layer === 'canvas') {
    return undefined
  }
  const inside = position.row >= 0 && position.row < frame.rows && position.column >= 0 && position.column < frame.columns
  // Its rectangle and its positions: a Custom frame's are named by round and place and reach past it
  // (ticket 0594); its Row order puts none of the rectangle's others in a pass.
  if (!inside && !frameGeometryOf(project, ref).hasPosition(position)) {
    return undefined
  }
  return (order ?? (() => frameRowOrder(project, ref)))().passAt(position)
}

/** Whether a bead sits in a row the weaver has already finished: its pass (a whole line, or half of one on peyote)
 * is before the pointer, lines counted the way rows run from the Frame's first. Only while the overlay is on and a
 * Frame is set. */
export function isInFinishedRow(project: Layered, position: GridPosition, ref: FrameRef): boolean {
  const pass = framePassAt(project, position, undefined, ref)
  return pass !== undefined && pass < rowProgressOf(project, ref)
}

/** `isInFinishedRow` for many positions at once (ticket 0675): the Frame's Row order worked out once, not for each, for
 * a paste preview that asks of every bead it shows.
 * @internal Tests check one Frame's on its own; the app asks `finishedRowsOfFrames`. */
export function finishedRowsOf(project: Layered, ref: FrameRef): (position: GridPosition) => boolean {
  const current = rowProgressOf(project, ref)
  if (!frameById(project, ref) || current === 0) return () => false
  let order: RowOrder | undefined
  return (position) => {
    const pass = framePassAt(project, position, () => (order ??= frameRowOrder(project, ref)), ref)
    return pass !== undefined && pass < current
  }
}

/** `finishedRowsOf` for every Frame at once (ticket 1218): whether a position sits in a row the weaver has finished on
 * whichever Frame holds it, for what a press or a preview asks of a position before it knows the Frame. */
export function finishedRowsOfFrames(project: Layered): (position: GridPosition) => boolean {
  const each = framesOf(project).map((frame) => finishedRowsOf(project, frameIdOf(frame)))
  // Only a position that names a Frame can be in its rows: the same numbers, unnamed, are the Canvas's.
  return (position) => isFrameLayer(position.layer) && each.some((finished) => finished(position))
}

/** Whether each Frame bead of a draw, at its own row and column, sits in a finished pass or the current one (ticket
 * 0676): `isInFinishedRow` and `isInCurrentRow` with the Frame's Row order worked out once, not for each of the
 * thousands of beads drawn, and what framePassAt reads of the Project read once (ticket 0677). */
export function rowPassesOf(project: Layered, ref: FrameRef): (row: number, column: number) => 'finished' | 'current' | undefined {
  const current = rowProgressOf(project, ref)
  const frame = frameById(project, ref)
  if (!frame) return () => undefined
  let order: RowOrder | undefined
  let geometry: LayerGeometry | undefined
  return (row, column) => {
    const inside = row >= 0 && row < frame.rows && column >= 0 && column < frame.columns
    if (!inside && !(geometry ??= frameGeometryOf(project, ref)).hasPosition({ row, column })) return undefined
    const pass = (order ??= frameRowOrder(project, ref)).passAt({ row, column })
    return pass < current ? 'finished' : pass === current ? 'current' : undefined
  }
}

/** The Frame rows whose Row progress look differs from what the count `before` showed (ticket 1038): those the passes a
 * step crossed work on. Undefined where that is no set of rows (a Custom frame).
 * @internal Only tests and the visual check ask which rows a step changed. */
export function stepLines(project: Layered, before: number, ref: FrameRef): number[] | undefined {
  if (!frameById(project, ref)) return undefined
  const order = frameRowOrder(project, ref)
  const [from, to] = [before, rowProgressOf(project, ref)].sort((a, b) => a - b) as [number, number]
  const lines = new Set<number>()
  for (let pass = from; pass <= Math.min(to, order.count - 1); pass += 1) {
    const line = order.lineOf(pass)
    if (line === undefined) return undefined
    lines.add(line)
  }
  return [...lines].sort((a, b) => a - b)
}

/** Whether a bead sits in the pass the weaver is on now (ticket 352): the same pass the pointer points at, so the
 * current row is raised. Only while the overlay is on and a Frame is set.
 * @internal The renderer asks `rowPassesOf` (ticket 0676); tests and the visual check ask of one bead. */
export function isInCurrentRow(project: Layered, position: GridPosition, ref: FrameRef): boolean {
  const pass = framePassAt(project, position, undefined, ref)
  return pass !== undefined && pass === rowProgressOf(project, ref)
}

/** Takes back what a drawing command did to finished rows (ticket 33): those beads are already woven, and they are the
 * Frame's, since the Canvas has no rows to finish (ADR 0066). Nothing left to change returns `before` itself, the
 * drawing commands' "unchanged" signal, so no undo step is recorded. */
export function keepFinishedRows(before: Project, after: Project): Project {
  const kept = framesOf(before).reduce((project, frame) => keptFinishedRows(before, project, frameIdOf(frame)), after)
  return sameBeads(before, kept) ? before : kept
}

/** `keepFinishedRows` on one Frame: `after` with that Frame's beads in finished passes put back as `before` had them. */
function keptFinishedRows(before: Project, after: Project, ref: FrameRef): Project {
  const frame = frameById(before, ref)
  const [was, now] = [beadsOfLayer(before, ref), beadsOfLayer(after, ref)]
  // With no pass finished there is nothing to take back, and no bead is read (a Fill changes them all, ticket 0677).
  if (!frame || !was || !now || now === was || rowProgressOf(before, ref) === 0) return after
  // The Row order is worked out once for every changed bead, not for each.
  const finished = finishedRowsOf(before, ref)
  const reverts: BeadChange[] = []
  forEachChangedPosition(was, now, (row, column) => {
    if (finished({ row, column, layer: ref })) reverts.push({ row, column, color: colorAt(was, row, column) })
  })
  return reverts.length === 0 ? after : withLayer(after, ref, { beads: withColors(now, reverts) })
}

/** Whether rows marked done take back some of what an edit changed (ticket 0848), so the beader can be told why. */
export function finishedRowsHold(before: Project, after: Project): boolean {
  return !sameBeads(keepFinishedRows(before, after), after)
}

/** Points row progress at the given pass, clamped to the Frame's — used to advance a finished row and to go back to an
 * earlier one. */
export function moveToRow(project: Project, row: number, ref: FrameRef): Project {
  const { total } = rowProgressPosition(project, ref)
  return withRowProgress(project, ref, Math.max(0, Math.min(total, row)))
}
