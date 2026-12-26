import { colorAt, forEachChangedPosition, withColors, type BeadChange, type BeadMap, type RowStart } from './canvas'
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

/** What the Progress bar's arrows point along. */
export type SeenWay = 'down' | 'right' | 'up' | 'left'

/** The order a quarter turn clockwise takes each to the next. */
const CLOCKWISE: readonly SeenWay[] = ['down', 'left', 'up', 'right']

/** Every pass before it is finished; a Canvas without a Frame is at the first. */
export function rowProgressOf(project: Layered, ref: FrameRef): number {
  return frameById(project, ref)?.rowProgress ?? 0
}

/** Stamped as a change; the same Project without a Frame. The Row order's start is chosen with the first row marked
 * done and freed once none is. */
function withRowProgress(project: Project, ref: FrameRef, rowProgress: number): Project {
  const frame = frameById(project, ref)
  if (!frame) return project
  const rowStart = rowProgress > 0 ? (frame.rowStart ?? frameRowOrder(project, ref).rowStart) : undefined
  return touchFrameSheet(project, { ...frame, rowProgress, rowStart }, { frame: ref })
}

/** A file's, for a Frame with rows done. One saved without it (before file version 22) was started over the whole
 * Frame, and keeps that order until its progress is reset. */
export function readRowStart(stored: unknown, sheet: ShapedSheet): RowStart | undefined {
  if (frameShapeOf(sheet)) return undefined
  const { row, fromLast, backward, whole } = (stored ?? {}) as Partial<RowStart>
  if (Number.isInteger(row) && row! >= 0 && row! < sheet.rows && typeof fromLast === 'boolean' && typeof backward === 'boolean') {
    return { row: row!, fromLast, backward, ...(whole === true ? { whole } : {}) }
  }
  return rowOrderOf({ ...sheet, rowStart: { whole: true } }).rowStart
}

/** Exactly when there is a Frame to count rows on (ADR 0055). Derived, never stored, so setting a Frame needn't
 * remember it; an old file's saved flag is ignored. */
export const rowProgressOn = (project: Layered, ref: FrameRef): boolean => frameById(project, ref) !== undefined

/** One past the last pass means every pass is done, which fills the track. The one clamp a Frame change and an
 * opened file use. */
export function clampProgress(pass: number, sheet: ShapedSheet): number {
  return Math.max(0, Math.min(rowOrderOf(sheet).count, pass))
}

/** A number since file version 19; older ones held a way and a count per way. */
export type StoredRowProgress = number | OwnRowProgress | SeenRowProgress

/** File versions 15 to 18: a way as seen and a count for each. @internal Its test writes such a file. */
export type SeenRowProgress = { way: SeenWay } & Partial<Record<SeenWay, number>>

/** Before file version 15: a direction along the Frame's own rows or columns and an end, with a count for each of
 * its own four ways. */
export interface OwnRowProgress {
  direction?: 'rows' | 'columns'
  reversed?: boolean
  currentRow: number
  currentColumn?: number
  currentRowBack?: number
  currentColumnBack?: number
}

/** On a Frame lying `quarters` quarter turns round. */
function seenFrom(fromLast: boolean, quarters: number): SeenWay {
  return CLOCKWISE[((fromLast ? 2 : 0) + quarters) % 4]!
}

/** Kept only where the older file's saved way runs the one way the Frame is now woven as it lies; any other count is
 * dropped, so the Frame starts at the first pass. `quarters` is the Frame's turn. */
function countKept(held: Partial<OwnRowProgress & SeenRowProgress> | undefined, sheet: ShapedSheet, quarters: number): unknown {
  // A Custom frame's order is its shape's own, so its one count along its rows stays whatever its Technique.
  if (frameShapeOf(sheet)) return held && 'way' in held ? held.down : held?.currentRow
  // Such a count is of a Frame woven whole (readRowStart).
  const { fromLast } = rowOrderOf({ ...sheet, rowStart: { whole: true } })
  if (held && 'way' in held) {
    const woven = seenFrom(fromLast, quarters)
    return held.way === woven ? held[woven] : 0
  }
  // Before version 15 the way is the Frame's own, whichever way it lies.
  if (held?.direction === 'columns' || (held?.reversed === true) !== fromLast) return 0
  return fromLast ? held?.currentRowBack : held?.currentRow
}

/** For a count saved when each row of a brick stitch top was a pass of its own. One inside a block goes back to the
 * block's start, so no bead reads as woven that is not. */
function countInBlocks(count: number, { count: passes, stepOf, positionsOf }: RowOrder): number {
  if (!stepOf) return count
  let counted = 0
  for (let pass = 0; pass < passes; pass += 1) {
    counted += stepOf(pass)?.kind === 'row' ? new Set(positionsOf(pass).map(({ row }) => row)).size : 1
    if (counted > count) return pass
  }
  return passes
}

/** Clamped to the passes; what is no number is the first pass. `byDrop`: saved counting a brick stitch top's block
 * of Drop rows as one pass. */
export function readRowProgress(stored: unknown, sheet: ShapedSheet, quarters: number, byDrop: boolean): number {
  const held = typeof stored === 'object' && stored !== null ? countKept(stored, sheet, quarters) : stored
  if (typeof held !== 'number' || !Number.isFinite(held)) return 0
  const count = Math.round(held)
  return clampProgress(byDrop ? count : countInBlocks(count, rowOrderOf(sheet)), sheet)
}

/** The Frame is then held still, since the passes belong to it. */
export function rowProgressStarted(project: Layered, ref: FrameRef): boolean {
  return rowProgressOf(project, ref) > 0
}

/** In finished passes: how many beads, and how many passes they make up. */
export function finishedOnLine(project: Layered, line: AreaLine, ref: FrameRef): { beads: number; passes: number } {
  const { rows = 0, columns = 0 } = frameById(project, ref) ?? {}
  const pointer = rowProgressOf(project, ref)
  const order = frameRowOrder(project, ref)
  const length = line.axis === 'row' ? columns : rows
  const at = (along: number) => (line.axis === 'row' ? { row: line.index, column: along } : { row: along, column: line.index })
  const finished = Array.from({ length }, (_bead, along) => order.passAt(at(along))).filter((pass) => pass < pointer)
  return { beads: finished.length, passes: new Set(finished).size }
}

/** What the Frame holds of its Row progress once `line` is gone, `beads` being its own then. A row goes with its
 * finished passes, so the rows after it, moved up, stay finished; a column leaves them finished, a bead short (ADR
 * 0055), or starts over where the narrower Frame is woven from its other end. */
export function progressWithoutLine(project: Layered, line: AreaLine, ref: FrameRef, beads: BeadMap): { rowProgress: number; rowStart: RowStart | undefined } {
  const frame = frameById(project, ref)
  if (!frame) return { rowProgress: 0, rowStart: undefined }
  const held = frame.rowStart
  if (line.axis === 'row') {
    const rowProgress = rowProgressOf(project, ref) - finishedOnLine(project, line, ref).passes
    if (rowProgress <= 0 || !held) return { rowProgress, rowStart: undefined }
    // Where the line is the start, it goes to the row woven next; then up with the rows after the line.
    const start = line.index === held.row ? (frameRowOrder(project, ref).wovenRows![1] ?? held.row) : held.row
    return { rowProgress, rowStart: { ...held, row: Math.min(frame.rows - 2, Math.max(0, start - (start > line.index ? 1 : 0))) } }
  }
  // Only two passes a line make the end follow the width; brick stitch's widest row may move, the start is held.
  // As each would be started now: only the removal moves the end, not what was painted since the start.
  const startedFrom = (columns: number, its: BeadMap) => rowOrderOf({ ...frame, ...frameWeave(project, ref), columns, beads: its, rowStart: held?.whole ? { whole: true } : undefined }).fromLast
  const sameEnd = !describeWeave(frameWeave(project, ref)).twoPasses || startedFrom(frame.columns, frame.beads) === startedFrom(frame.columns - 1, beads)
  return sameEnd ? { rowProgress: rowProgressOf(project, ref), rowStart: held } : { rowProgress: 0, rowStart: undefined }
}

/** The grid is untouched. */
export function resetRowProgress(project: Project, ref: FrameRef): Project {
  return withRowProgress(project, ref, 0)
}

/** When the Frame lies `quarters` quarter turns round. */
function wayAt(project: Layered, ref: FrameRef, quarters: number): SeenWay {
  if (!frameById(project, ref)) return seenFrom(false, quarters)
  const { fromLast, otherEndFrom = Number.POSITIVE_INFINITY } = frameRowOrder(project, ref)
  // The rows behind the first run the other way, the last row before them already pointing to them.
  const turnedBack = rowProgressOf(project, ref) + 1 >= otherEndFrom
  return seenFrom(fromLast !== turnedBack, quarters)
}

/** The way from the current row to the next, turned as the Frame lies on its nearest quarter turn, the Table's twist
 * not counted. @internal Tests ask it in Table terms; the arrows take `arrowWayOf`. */
export function seenWayOf(project: Layered, ref: FrameRef): SeenWay {
  return wayAt(project, ref, frameQuarterTurnOf(project, ref) / 90)
}

/** From the current row to the next on screen: `seenWayOf` with the Table's quarter turns counted too. */
export function arrowWayOf(project: Layered, ref: FrameRef): SeenWay {
  return wayAt(project, ref, nearestQuarterTurn(frameAngleOf(project, ref)) / 90)
}

/** In passes. */
export function rowProgressPosition(project: Layered, ref: FrameRef): { current: number; total: number } {
  return { current: rowProgressOf(project, ref), total: frameRowOrder(project, ref).count }
}

/** Numbered as the rulers do from the left and top as seen, where a row takes more than one pass (peyote) and the
 * counter counts passes; none where a pass is a row, for a Custom frame, and once all are done. */
export function passLine(project: Layered, ref: FrameRef): { line: number; lines: number } | undefined {
  const frame = frameById(project, ref)
  const order = frameRowOrder(project, ref)
  const pass = rowProgressOf(project, ref)
  if (!frame || order.stepOf || pass >= order.count) return undefined
  const lines = frame.rows
  const line = order.lineOf(pass)
  // Where the Frame's own rows lie running up or to the left, the rulers count from the far end.
  const turn = frameQuarterTurnOf(project, ref)
  const fromEnd = turn === 90 || turn === 180
  return order.count === order.wovenRows?.length || line === undefined ? undefined : { line: fromEnd ? lines - line : line + 1, lines }
}

/** A Canvas with no Frame has no passes, counted in its own Weave. */
export function frameRowOrder(project: Layered, ref: FrameRef): RowOrder {
  const frame = frameById(project, ref)
  const { rows = 0, columns = 0, shape, settings, quarterTurns, angle, beads, rowStart } = frame ?? {}
  return rowOrderOf({ ...frameWeave(project, ref), shape, settings, quarterTurns, angle, beads, rowStart, rows, columns })
}
/** Undefined for a position outside the Frame or on the Canvas. `order` is for a caller that has it already. */
function framePassAt(project: Layered, position: GridPosition, order: (() => RowOrder) | undefined, frameRef: FrameRef): number | undefined {
  const ref = isFrameLayer(position.layer) ? position.layer : frameRef
  const frame = frameById(project, ref)
  // Beads outside the Frame stay editable whatever row the weaver is on. A position that names no layer is
  // `frameRef`'s.
  if (!frame || position.layer === 'canvas') {
    return undefined
  }
  const inside = position.row >= 0 && position.row < frame.rows && position.column >= 0 && position.column < frame.columns
  // A Custom frame's positions are named by round and place and reach past its rectangle; its Row order puts none of
  // the rectangle's others in a pass.
  if (!inside && !frameGeometryOf(project, ref).hasPosition(position)) {
    return undefined
  }
  return (order ?? (() => frameRowOrder(project, ref)))().passAt(position)
}

/** Its pass (a whole line, or half of one on peyote) is before the pointer, lines counted the way rows run from the
 * Frame's first. */
export function isInFinishedRow(project: Layered, position: GridPosition, ref: FrameRef): boolean {
  const pass = framePassAt(project, position, undefined, ref)
  return pass !== undefined && pass < rowProgressOf(project, ref)
}

/** The Frame's Row order is worked out once, not for each position, for a paste preview that asks of every bead it
 * shows. @internal Tests check one Frame's on its own; the app asks `finishedRowsOfFrames`. */
export function finishedRowsOf(project: Layered, ref: FrameRef): (position: GridPosition) => boolean {
  const current = rowProgressOf(project, ref)
  if (!frameById(project, ref) || current === 0) return () => false
  let order: RowOrder | undefined
  return (position) => {
    const pass = framePassAt(project, position, () => (order ??= frameRowOrder(project, ref)), ref)
    return pass !== undefined && pass < current
  }
}

/** On whichever Frame holds the position, for a press or a preview that doesn't know the Frame yet. */
export function finishedRowsOfFrames(project: Layered): (position: GridPosition) => boolean {
  const each = framesOf(project).map((frame) => finishedRowsOf(project, frameIdOf(frame)))
  // Only a position that names a Frame can be in its rows: the same numbers, unnamed, are the Canvas's.
  return (position) => isFrameLayer(position.layer) && each.some((finished) => finished(position))
}

/** By the bead's own row and column. The Row order, and what framePassAt reads of the Project, are worked out once,
 * not for each of the thousands of beads drawn. */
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

/** Those the passes a step from `before` crossed work on. Undefined where that is no set of rows (a Custom frame).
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

/** @internal The renderer asks `rowPassesOf`; tests and the visual check ask of one bead. */
export function isInCurrentRow(project: Layered, position: GridPosition, ref: FrameRef): boolean {
  const pass = framePassAt(project, position, undefined, ref)
  return pass !== undefined && pass === rowProgressOf(project, ref)
}

/** Those beads are already woven, and only the Frame has rows to finish (ADR 0066). Nothing left to change returns
 * `before` itself, the drawing commands' "unchanged" signal, so no undo step is recorded. */
export function keepFinishedRows(before: Project, after: Project): Project {
  const kept = framesOf(before).reduce((project, frame) => keptFinishedRows(before, project, frameIdOf(frame)), after)
  return sameBeads(before, kept) ? before : kept
}

function keptFinishedRows(before: Project, after: Project, ref: FrameRef): Project {
  const frame = frameById(before, ref)
  const [was, now] = [beadsOfLayer(before, ref), beadsOfLayer(after, ref)]
  // With no pass finished no bead is read: a Fill changes them all.
  if (!frame || !was || !now || now === was || rowProgressOf(before, ref) === 0) return after
  // The Row order is worked out once for every changed bead, not for each.
  const finished = finishedRowsOf(before, ref)
  const reverts: BeadChange[] = []
  forEachChangedPosition(was, now, (row, column) => {
    if (finished({ row, column, layer: ref })) reverts.push({ row, column, color: colorAt(was, row, column) })
  })
  return reverts.length === 0 ? after : withLayer(after, ref, { beads: withColors(now, reverts) })
}

/** So the beader can be told why an edit was partly taken back. */
export function finishedRowsHold(before: Project, after: Project): boolean {
  return !sameBeads(keepFinishedRows(before, after), after)
}

/** Clamped to the Frame's passes. */
export function moveToRow(project: Project, row: number, ref: FrameRef): Project {
  const { total } = rowProgressPosition(project, ref)
  return withRowProgress(project, ref, Math.max(0, Math.min(total, row)))
}
