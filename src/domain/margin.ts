import { coversOf, MARGIN, MARGIN_TOP } from './sheets'
import { forEachChangedPosition, frameContains, withColors, type BeadChange, type BeadMap, type Rect } from './canvas'
import { isFrameLayer, type GridPosition } from './grid'
import { isInFinishedRow } from './rowProgress'
import { sameBeads } from './layerBeads'
import { beadsOfLayer, frameIdOf, framesOf, type Layered, withLayer } from './layerRecord'
import type { Project } from './project'
import type { Selection } from './selection'

export { MARGIN, MARGIN_TOP }

/** Nothing can be drawn on the Canvas within `MARGIN` of the Frame's own bead positions outside its line, `MARGIN_TOP`
 * on the side on top as seen (ADR 0066), but Erase works. A Frame change leaves beads already there in place. Every
 * rule here holds for each Frame in turn. */

/** The Canvas positions under the Frame itself, and those under it with its margin, its sheet. */
export interface Cover {
  frame: Rect
  sheet: Rect
}

/** One Frame's, every Frame's in a list, or none. */
export type Covers = Cover | readonly Cover[] | undefined

export function coverList(covers: Covers): readonly Cover[] {
  return covers === undefined ? [] : 'sheet' in covers ? [covers] : covers
}

/** `margin` is in positions. */
export function coverOf(frame: Rect, margin: number = MARGIN): Cover {
  return { frame, sheet: withMargin(frame, margin) }
}

/** On every side. @internal Tests check it on its own; the app asks `coverOf`. */
export function withMargin(frame: Rect, margin: number = MARGIN): Rect {
  return { row: frame.row - margin, column: frame.column - margin, rows: frame.rows + 2 * margin, columns: frame.columns + 2 * margin }
}

const shownMemo = new WeakMap<BeadMap, { key: string; shown: BeadMap }>()

/** Those no Frame's sheet covers. `beads` itself where nothing is covered; else a copy kept per `beads` and sheets,
 * sharing the rows it leaves be. Only the covered rows are read, so it costs the cover, not the layer. */
export function beadsShown(beads: BeadMap, frames: Covers): BeadMap {
  const covers = coverList(frames).map(({ sheet }) => sheet)
  if (covers.length === 0) return beads
  const key = covers.map((covered) => `${covered.row},${covered.column},${covered.rows},${covered.columns}`).join(';')
  const known = shownMemo.get(beads)
  if (known?.key === key) return known.shown
  let shown = beads
  for (const covered of covers) {
    for (let row = covered.row; row < covered.row + covered.rows; row += 1) {
      const stored = shown[row]
      if (!stored) continue
      const kept = Object.keys(stored).filter((column) => !frameContains(covered, { row, column: Number(column) }))
      if (kept.length === Object.keys(stored).length) continue
      if (shown === beads) shown = { ...beads }
      if (kept.length === 0) delete shown[row]
      else shown[row] = Object.fromEntries(kept.map((column) => [column, stored[Number(column)]!]))
    }
  }
  shownMemo.set(beads, { key, shown })
  return shown
}

/** Not in a row finished on any Frame, and not in any Frame's margin. The one statement of the rule, which an Edit
 * enforces and a press asks to show it is refused. */
export function mayPlace(project: Layered, position: GridPosition): boolean {
  return !(isFrameLayer(position.layer) && framesOf(project).some((frame) => isInFinishedRow(project, position, frameIdOf(frame)))) && !inMargin(coversOf(project), position)
}

/** Under its sheet but not under the Frame. A position that names a Frame's layer is in that Frame, whatever its
 * number says. */
export function inMargin(frames: Covers, position: GridPosition): boolean {
  return !isFrameLayer(position.layer) && coverList(frames).some((cover) => frameContains(cover.sheet, position) && !frameContains(cover.frame, position))
}

/** For a Piece tap: for each Frame, wholly inside it, clear of its margin band, or round the whole Frame and band. A
 * drag lies anywhere. @internal Tests check the rule on its own; `trimToAllowed` is how the app asks it. */
export function selectionAllowed(frames: Covers, selection: Selection): boolean {
  return coverList(frames).every((cover) => allowedBy(cover, selection))
}

function allowedBy({ frame, sheet: box }: Cover, selection: Selection): boolean {
  const overlaps =
    selection.top < box.row + box.rows &&
    selection.top + selection.rows > box.row &&
    selection.left < box.column + box.columns &&
    selection.left + selection.columns > box.column
  const inside =
    selection.top >= frame.row &&
    selection.left >= frame.column &&
    selection.top + selection.rows <= frame.row + frame.rows &&
    selection.left + selection.columns <= frame.column + frame.columns
  const encloses =
    selection.top <= box.row &&
    selection.left <= box.column &&
    selection.top + selection.rows >= box.row + box.rows &&
    selection.left + selection.columns >= box.column + box.columns
  return !overlaps || inside || encloses
}

/** To the largest allowed rectangle holding `anchor`, taking each Frame's band out on the axis that keeps more.
 * Unchanged if allowed; none if `anchor` is in a margin or no cut is left. */
export function trimToAllowed(frames: Covers, selection: Selection, anchor: GridPosition): Selection | undefined {
  const list = coverList(frames)
  if (inMargin(list, anchor)) return selectionAllowed(list, selection) ? selection : undefined
  let trimmed: Selection | undefined = selection
  // A cut for one Frame can leave a rectangle no longer round another, so cut again until none is needed.
  for (let pass = 0; trimmed && pass <= list.length && !selectionAllowed(list, trimmed); pass += 1) {
    for (const frame of list) trimmed = trimmed && trimmedFor(frame, trimmed, anchor)
  }
  return trimmed && selectionAllowed(list, trimmed) ? trimmed : undefined
}

/** The anchor must be clear of the margin. */
function trimmedFor(cover: Cover, selection: Selection, anchor: GridPosition): Selection | undefined {
  if (allowedBy(cover, selection)) return selection
  const bottom = selection.top + selection.rows
  const right = selection.left + selection.columns
  const band = cover.sheet
  const cut = (start: number, end: number, from: number, length: number, at: number): [number, number] => {
    if (at < from) return [start, Math.min(end, from)]
    if (at >= from + length) return [Math.max(start, from + length), end]
    return [start, end]
  }
  const [rowStart, rowEnd] = cut(selection.top, bottom, band.row, band.rows, anchor.row)
  const [columnStart, columnEnd] = cut(selection.left, right, band.column, band.columns, anchor.column)
  const box = (top: number, bot: number, left: number, rgt: number): Selection => ({ top, left, rows: bot - top, columns: rgt - left })
  const candidates = [
    box(rowStart, rowEnd, selection.left, right),
    box(selection.top, bottom, columnStart, columnEnd),
    box(rowStart, rowEnd, columnStart, columnEnd),
  ]
  return candidates
    .filter((c) => allowedBy(cover, c))
    .sort((x, y) => y.rows * y.columns - x.rows * x.columns)[0]
}

/** Takes back every bead newly painted in a margin (erasing there stays); nothing left to change returns `before`
 * itself, the drawing commands' "unchanged" signal. Only the positions the edit changed are looked at. */
export function keepMarginClear(before: Project, after: Project): Project {
  const frame = coversOf(before)
  if (frame.length === 0) {
    return after
  }
  const [was, now] = [beadsOfLayer(before, 'canvas'), beadsOfLayer(after, 'canvas')]
  const reverts: BeadChange[] = []
  forEachChangedPosition(was, now, (row, column) => {
    if (now[row]?.[column] !== undefined && inMargin(frame, { row, column })) reverts.push({ row, column, color: was[row]?.[column] ?? null })
  })
  if (reverts.length === 0) {
    return after
  }
  const kept = withLayer(after, 'canvas', { beads: withColors(now, reverts) })
  return sameBeads(before, kept) ? before : kept
}
