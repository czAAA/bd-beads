import type { GridDimensions, GridPosition, FrameRef } from './grid'
import type { FrameShapeId, FrameSettings, QuarterTurns } from './frameShape'
import type { Project } from './project'
import type { PlacedNumbers } from './rowNumbers'
import type { Weave } from './weave'
import { beadsOfLayer, type Layered, frameById } from './layerRecord'

// By row, then column, then the color's hex. Only painted positions are stored; rows and columns may be negative.
// Nested plain objects, so an edit copies only the rows it touched and shares the rest (Undo's snapshots and the
// renderer rely on it, ADR 0019).
export type BeadMap = Record<number, Record<number, string>>

/** Whole bead positions. Not a Frame itself: that is `FrameSheet`. */
export interface Rect {
  row: number
  column: number
  columns: number
  rows: number
}

/** Where a Frame's Row order starts, as chosen when its first row was marked done. */
export interface RowStart {
  /** The first row woven, counted from the Frame's first. */
  row: number
  fromLast: boolean
  /** That row is picked up from the Frame's last column. */
  backward: boolean
  /** Saved with rows done before empty edges were left out (file version 21): the whole Frame is woven. */
  whole?: true
}

/** `beads` are counted from the Frame's own first row and column, so moving the Frame moves them with it and changes
 * nothing else (ADR 0066). */
export interface FrameSheet extends Pick<Rect, 'rows' | 'columns'>, Weave {
  beads: BeadMap
  /** Those it gave up when made smaller, beyond its edge in the same own rows and columns, out of sight until it
   * grows back over them. */
  folded?: BeadMap
  name?: string
  shape?: FrameShapeId
  settings?: FrameSettings
  /** Held while rows are marked done; a Custom frame's order is its shape's own, so it holds none. */
  rowStart?: RowStart
  /** Clockwise. Absent: none. */
  quarterTurns?: QuarterTurns
  /** Only on a Frame made to export a Selection: the displayed row and column the whole chart counts as 1 lie this
   * far before the Frame's own first, so the part's numbers go on from the chart's; `rows` are the whole chart's
   * numbers beside each of the Frame's own rows. Never saved. */
  numberFrom?: { across: number; down: number; rows?: readonly (readonly PlacedNumbers[])[] }
}

export function colorAt(beads: BeadMap, row: number, column: number): string | null {
  return beads[row]?.[column] ?? null
}

/** Null leaves it empty. */
export interface BeadChange extends GridPosition {
  color: string | null
}

// The same map back when nothing would differ. A row emptied by erasing is dropped, so a map never holds an empty row.
export function withColors(beads: BeadMap, changes: Iterable<BeadChange>): BeadMap {
  let next: BeadMap | undefined
  const copiedRows = new Set<number>()

  for (const { row, column, color } of changes) {
    if ((next ?? beads)[row]?.[column] === (color ?? undefined)) {
      continue
    }
    next ??= { ...beads }
    if (!copiedRows.has(row)) {
      next[row] = { ...beads[row] }
      copiedRows.add(row)
    }
    const copy = next[row]!
    if (color === null) {
      delete copy[column]
    } else {
      copy[column] = color
    }
  }

  if (!next) {
    return beads
  }
  for (const row of copiedRows) {
    if (Object.keys(next[row]!).length === 0) {
      delete next[row]
    }
  }
  return next
}

/** Row by row and left to right within a row. */
export function forEachBead(beads: BeadMap, visit: (row: number, column: number, color: string) => void): void {
  for (const row of sortedKeys(beads)) {
    const cells = beads[row]!
    for (const column of sortedKeys(cells)) {
      visit(row, column, cells[column]!)
    }
  }
}

export function sortedKeys(record: Record<number, unknown>): number[] {
  const keys = Object.keys(record).map(Number)
  // Keys from 0 up come out in order already; only a negative row or column puts them out of it.
  for (let at = 1; at < keys.length; at += 1) {
    if (keys[at]! < keys[at - 1]!) return keys.sort((a, b) => a - b)
  }
  return keys
}

export function hasBeads(beads: BeadMap): boolean {
  return Object.values(beads).some((row) => Object.keys(row).length > 0)
}

/** @internal Tests count a map's beads with it. */
export function beadCount(beads: BeadMap): number {
  let count = 0
  for (const row of Object.values(beads)) {
    count += Object.keys(row).length
  }
  return count
}

/** Of every layer. */
export function projectBeadCount(project: Project): number {
  return project.layers.reduce((sum, layer) => sum + beadCount(layer.beads), 0)
}

const boundsCache = new WeakMap<BeadMap, { box: Rect | undefined }>()
/** The last sets asked about, the latest first: an edit's next set shares every row it did not touch, so its box is
 * grown from the one it shares them with by the changed rows alone (ADR 0080). */
let recentBounds: { beads: BeadMap; box: Rect | undefined }[] = []
/** The Canvas's and a Frame's sets are asked about in turn, so one is not enough. */
const MOST_RECENT_BOUNDS = 4

function rememberBounds(beads: BeadMap, box: Rect | undefined): void {
  if (recentBounds[0]?.beads === beads) return
  recentBounds = [{ beads, box }, ...recentBounds.filter((each) => each.beads !== beads)].slice(0, MOST_RECENT_BOUNDS)
}

/** Decoding knows the box from the stored runs, so a huge layer is never walked for it. */
export function knownBounds(beads: BeadMap, box: Rect | undefined): void {
  boundsCache.set(beads, { box })
  rememberBounds(beads, box)
}

/** Past this many changed rows a set is measured afresh. */
const MOST_ROWS_TO_GROW_BOUNDS = 64

export function beadBounds(beads: BeadMap): Rect | undefined {
  const known = boundsCache.get(beads)
  if (known) {
    rememberBounds(beads, known.box)
    return known.box
  }
  const from = recentBounds.find((each) => sharesARow(each.beads, beads)) ?? recentBounds[0]
  const grown = from && grownBounds(from.beads, from.box, beads)
  const box = grown === undefined ? measuredBounds(beads) : grown.box
  boundsCache.set(beads, { box })
  rememberBounds(beads, box)
  return box
}

function sharesARow(was: BeadMap, now: BeadMap): boolean {
  for (const row in now) {
    if (now[row] === was[row]) return true
  }
  return false
}

/** A column at an edge that lost a bead is looked up in every row. Undefined when that would not be cheaper than
 * measuring afresh. */
function grownBounds(was: BeadMap, box: Rect | undefined, now: BeadMap): { box: Rect | undefined } | undefined {
  const rows = Object.keys(now)
  if (rows.length === 0) {
    return { box: undefined }
  }
  let changed = 0
  const changedRows = new Set<string>()
  for (const key of new Set([...Object.keys(was), ...rows])) {
    if (was[Number(key)] !== now[Number(key)]) {
      changed += 1
      changedRows.add(key)
    }
  }
  if (changed > MOST_ROWS_TO_GROW_BOUNDS) {
    return undefined
  }
  const oldLeft = box ? box.column : Infinity
  const oldRight = box ? box.column + box.columns - 1 : -Infinity
  let left = oldLeft
  let right = oldRight
  let leftLost = false
  let rightLost = false
  for (const key of changedRows) {
    const before = was[Number(key)]
    const after = now[Number(key)]
    for (const columnKey of Object.keys(after ?? {})) {
      left = Math.min(left, Number(columnKey))
      right = Math.max(right, Number(columnKey))
    }
    leftLost ||= before?.[oldLeft] !== undefined && after?.[oldLeft] === undefined
    rightLost ||= before?.[oldRight] !== undefined && after?.[oldRight] === undefined
  }
  const stillAt = (column: number) => rows.some((key) => now[Number(key)]![column] !== undefined)
  if ((leftLost && left === oldLeft && !stillAt(oldLeft)) || (rightLost && right === oldRight && !stillAt(oldRight))) {
    return undefined
  }
  let top = Infinity
  let bottom = -Infinity
  for (const key of rows) {
    top = Math.min(top, Number(key))
    bottom = Math.max(bottom, Number(key))
  }
  return { box: { row: top, column: left, rows: bottom - top + 1, columns: right - left + 1 } }
}

function measuredBounds(beads: BeadMap): Rect | undefined {
  let top = Infinity
  let bottom = -Infinity
  let left = Infinity
  let right = -Infinity
  forEachBead(beads, (row, column) => {
    top = Math.min(top, row)
    bottom = Math.max(bottom, row)
    left = Math.min(left, column)
    right = Math.max(right, column)
  })
  return top === Infinity ? undefined : { row: top, column: left, rows: bottom - top + 1, columns: right - left + 1 }
}

export function frameContains(frame: Rect, { row, column }: GridPosition): boolean {
  return row >= frame.row && row < frame.row + frame.rows && column >= frame.column && column < frame.column + frame.columns
}

type Placed = Pick<Rect, 'rows' | 'columns'> & Partial<Pick<Rect, 'row' | 'column'>> & { centre?: { x: number; y: number }; angle?: number }

function sameWhere(a: Placed, b: Placed): boolean {
  return (!a.centre || !b.centre || (a.centre.x === b.centre.x && a.centre.y === b.centre.y)) && (a.angle === undefined || b.angle === undefined || a.angle === b.angle)
}

export function sameFrame(a: Placed | undefined, b: Placed | undefined): boolean {
  return (
    a === b ||
    (!!a && !!b && (a.row ?? 0) === (b.row ?? 0) && (a.column ?? 0) === (b.column ?? 0) && a.rows === b.rows && a.columns === b.columns && sameWhere(a, b))
  )
}

export type Sized = GridDimensions | Layered

/** With no Frame, the box round the beads, or 0 × 0 for an empty canvas. */
export function sizeOf(sized: Sized, frame: FrameRef): GridDimensions {
  if ('columns' in sized) {
    return { columns: sized.columns, rows: sized.rows }
  }
  const box = frameById(sized, frame) ?? beadBounds(beadsOfLayer(sized, 'canvas'))
  return box ? { columns: box.columns, rows: box.rows } : { columns: 0, rows: 0 }
}

export function frameDimensions(frame: Pick<Rect, 'rows' | 'columns'>): GridDimensions {
  return { columns: frame.columns, rows: frame.rows }
}

/** @internal The test helpers' frame grid (`src/testUtils/frameGrid.ts`) reads the Frame with it. */
export function colorsInFrame(beads: BeadMap, frame: Rect): (string | null)[][] {
  return Array.from({ length: frame.rows }, (_row, rowOffset) =>
    Array.from({ length: frame.columns }, (_column, columnOffset) =>
      colorAt(beads, frame.row + rowOffset, frame.column + columnOffset),
    ),
  )
}

export function beadsFromColors(colors: readonly (readonly (string | null)[])[], origin: GridPosition = { row: 0, column: 0 }): BeadMap {
  const beads: BeadMap = {}
  colors.forEach((cells, rowOffset) => {
    cells.forEach((color, columnOffset) => {
      if (color !== null) {
        const row = origin.row + rowOffset
        beads[row] ??= {}
        beads[row][origin.column + columnOffset] = color
      }
    })
  })
  return beads
}

export function beadsInFrame(beads: BeadMap, frame: Rect): BeadMap {
  const inside: BeadMap = {}
  forEachBead(beads, (row, column, color) => {
    if (frameContains(frame, { row, column })) {
      inside[row] ??= {}
      inside[row][column] = color
    }
  })
  return inside
}

/** Beads that land outside `within` (rows × columns from 0, 0) are dropped. The same map back when nothing moves or
 * drops. */
export function shiftedBeads(beads: BeadMap, rows: number, columns: number, within?: GridDimensions): BeadMap {
  if (rows === 0 && columns === 0 && !within) {
    return beads
  }
  const shifted: BeadMap = {}
  forEachBead(beads, (row, column, color) => {
    const to = { row: row + rows, column: column + columns }
    if (within && (to.row < 0 || to.row >= within.rows || to.column < 0 || to.column >= within.columns)) {
      return
    }
    shifted[to.row] ??= {}
    shifted[to.row]![to.column] = color
  })
  return shifted
}

/** An edit copies the rows it touches and shares the rest (ADR 0019), so these are found without reading a bead. In
 * no order. */
export function changedRows(before: BeadMap, after: BeadMap): number[] {
  if (before === after) return []
  const rows: number[] = []
  for (const key of Object.keys(after)) {
    const row = Number(key)
    if (before[row] !== after[row]) rows.push(row)
  }
  for (const key of Object.keys(before)) {
    const row = Number(key)
    if (after[row] === undefined) rows.push(row)
  }
  return rows
}

/** In row then column order. For a Fill's tens of thousands, use `forEachChangedPosition`, which lists nothing. */
export function changedPositions(before: BeadMap, after: BeadMap): GridPosition[] {
  const changed: GridPosition[] = []
  forEachChangedPosition(before, after, (row, column) => {
    changed.push({ row, column })
  })
  return changed.sort((a, b) => a.row - b.row || a.column - b.column)
}

/** A changed row's beads together, the rows in no order. */
export function forEachChangedPosition(before: BeadMap, after: BeadMap, visit: (row: number, column: number) => void): void {
  for (const row of changedRows(before, after)) {
    const [was, now] = [before[row], after[row]]
    for (const key of Object.keys(now ?? {})) {
      const column = Number(key)
      if (was?.[column] !== now![column]) visit(row, column)
    }
    for (const key of Object.keys(was ?? {})) {
      const column = Number(key)
      if (now?.[column] === undefined) visit(row, column)
    }
  }
}

/** Stops at the first that does, where a whole-sheet repaint would otherwise be listed. */
export function anyChangedPosition(before: BeadMap, after: BeadMap): boolean {
  for (const row of changedRows(before, after)) {
    const [was, now] = [before[row], after[row]]
    for (const key in now) {
      const column = Number(key)
      if (was?.[column] !== now[column]) return true
    }
    for (const key in was) {
      const column = Number(key)
      if (now?.[column] === undefined) return true
    }
  }
  return false
}
