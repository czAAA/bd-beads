import { isFrameLayer, type FrameRef, type GridDimensions, type GridPosition } from './grid'
import { canvasMirrors, counterparts, MIRROR_OFF, type MirrorSetting } from './mirror'
import { beadBounds, beadCount, colorAt, frameContains, withColors, type BeadMap, type Rect } from './canvas'
import type { FrameEdge } from './frame'
import type { Weave } from './weave'
import { laidFrame, seenSize } from './frameOrientation'
import { layerAt, layerSheet, onLayer, shownBeads, type Layer, type LayerSheet } from './layers'
import { coversOf } from './sheets'
import { beadsOfLayer, frameById, framesOf, heldWeave, type Layered } from './layerRecord'
import { coverList, coverOf, inMargin, trimToAllowed, type Covers } from './margin'
import { pieceBeadsAt } from './pieces'
import { paintCells } from './drawing'
import type { Project } from './project'
import { isInFinishedRow } from './rowProgress'
import { blockOnGrid, layerTurn, onScreen, turnedKind, type BlockTurn } from './pasteTurn'
import { restaggered, staggerOf, staggerStartOf, type BlockStagger, type Stagger } from './stagger'
import { aimOf, cellOfBead, copiedFromCustom, inPart, landOnLayout, partAim, partBeads, partGridOf, partPoints, partPositions, pointsOfCells, positionsInRectangle, type PlacedColor } from './customSelection'
import { beadKind, type BeadKind, type PartGrid } from './partGrid'

/** A rectangular area of a Project's grid, marked out with the Select tool (CONTEXT.md's Selection): top-left corner
 * plus size in cells. */
export interface Selection {
  top: number
  left: number
  rows: number
  columns: number
  /** The layer the drag or tap began on (ADR 0066, ticket 491); absent: the one its top-left bead is on. */
  layer?: Layer
  /** A Piece-tool tap's exact shape (ticket 547, ADR 0051): the Piece's own bead positions, which lie inside the
   * rectangle above (its bounding box). Absent: every position of the rectangle. */
  cells?: readonly GridPosition[]
}

/** The cells one Copy snapshotted (CONTEXT.md's Copy): colors, not grid positions, stamped wherever Paste is aimed. */
export interface CopiedBlock {
  rows: number
  columns: number
  /** Row-major cell colors relative to the block's top-left. `null` is a hole that Paste skips (see pastedCells). */
  colors: (string | null)[][]
  /** First drawn bead in reading order, relative to the top-left: where the pointer's bead lands (ticket 437, ADR
   * 0016). */
  anchor: { row: number; column: number }
  /** Copied from a Custom frame (ticket 0594): each bead's centre on screen from the anchor bead's, which a Paste onto a
   * Custom frame lands as they lay; `colors` holds the same beads in the Frame's cells, for a Paste onto a rectangle. */
  points?: readonly PlacedColor[]
  /** The quarter turn on screen of the rows and columns `colors` holds (ticket 1272); absent: upright. */
  turn?: BlockTurn
  /** The quarter turns clockwise the maker gave it in Paste mode (ticket 1376), on top of lying as seen; absent: none.
   * Every landing turns from the beads as copied. */
  turned?: BlockTurn
  /** The lines of `colors` that sat half a bead along where they were copied (spec 1374), which every landing keeps to;
   * absent on loom and on a block that came from no one grid. */
  stagger?: BlockStagger
  /** The Technique and bead direction of the beads it was copied from (ticket 1370): a part of a Custom frame takes
   * only its own. None for a block that came from no one grid. */
  kind?: BeadKind
  /** A Motif's (spec 1284): kept in a layer's own rows and columns, so it is never turned to the layer it lands on. */
  onGrid?: boolean
}

/** One cell a Paste would land on, with the color it would get — what both the paste preview and the paste itself
 * are built from. */
export interface PastedCell extends GridPosition {
  color: string
}

/** The Selection a drag from `anchor` to `focus` marks out, from either corner. The Canvas has no edge to clamp to
 * (ADR 0026). */
export function selectionBetween(anchor: GridPosition, focus: GridPosition, layer?: Layer): Selection {
  const rowsSpanned = [anchor.row, focus.row]
  const columnsSpanned = [anchor.column, focus.column]
  const top = Math.min(...rowsSpanned)
  const left = Math.min(...columnsSpanned)

  return {
    top,
    left,
    rows: Math.max(...rowsSpanned) - top + 1,
    columns: Math.max(...columnsSpanned) - left + 1,
    ...(layer ? { layer } : {}),
  }
}

/** A position as a set key. */
export const cellKey = (row: number, column: number): string => `${row},${column}`

/** Whether a position is in the Selection's own cells: the whole rectangle, or for a shape only its Piece's beads
 * (ticket 547). Undefined for a rectangle, which needs no test beyond its bounds. */
export function selectionMask(selection: Selection): ((row: number, column: number) => boolean) | undefined {
  if (!selection.cells) return undefined
  const keys = new Set(selection.cells.map((cell) => cellKey(cell.row, cell.column)))
  return (row, column) => keys.has(cellKey(row, column))
}

/** Whether the Selection has the Frame's eight handles: a rectangle big enough for guides. A shape has none and can't
 * be resized (ticket 547); its bar's move grip moves it with its beads (ticket 1013). */
export function selectionHasHandles(selection: Selection): boolean {
  return !selection.cells && hasGuides(selection)
}

/** A box of beads carries guides (rulers, selection handles) once it spans at least this many beads in total, i.e.
 * more than 4 (tickets 377, 435); a single row of five does. */
const GUIDED_MIN_BEADS = 5

/** Whether a box of this many rows and columns is big enough for guides: the one rule behind a Piece area's rulers
 * and a Selection's handles. */
export function hasGuides(box: { rows: number; columns: number }): boolean {
  return box.rows * box.columns >= GUIDED_MIN_BEADS
}

/** The Selection's rectangle as a Frame-shaped box, for what measures a block of beads on screen (its border, its
 * handles). */
export function selectionFrame(selection: Selection): Rect {
  return { row: selection.top, column: selection.left, rows: selection.rows, columns: selection.columns }
}

/** The Selection over a rectangle of beads given as a Frame-shaped box (a Piece's area, the box round every bead). */
function selectionOfBox(box: Rect): Selection {
  return { top: box.row, left: box.column, rows: box.rows, columns: box.columns }
}

/** The Selection a Piece tool tap makes (ticket 414): the tapped bead's Piece, its rectangle carrying its exact cells
 * (ticket 547), or none. With Frames (433, 1218), only its part on the bead's side of each, trimmed; none in a margin.
 * @internal Tests check the Piece tool's Selection on its own. */
export function pieceSelectionAt(beads: BeadMap, weave: Weave, at: GridPosition, frames?: Covers): Selection | undefined {
  const list = coverList(frames)
  const inside = list.find((cover) => frameContains(cover.frame, at))
  const members = pieceBeadsAt(beads, weave, at).filter((member) => {
    if (inside) return frameContains(inside.frame, member)
    return !list.some((cover) => frameContains(cover.sheet, member))
  })
  if (members.length === 0 || inMargin(list, at)) {
    return undefined
  }
  const rows = members.map((member) => member.row)
  const columns = members.map((member) => member.column)
  const top = Math.min(...rows)
  const left = Math.min(...columns)
  const box = trimToAllowed(list, { top, left, rows: Math.max(...rows) - top + 1, columns: Math.max(...columns) - left + 1 }, at)
  const cells = box && members.filter((member) => frameContains(selectionFrame(box), member))
  return box && cells && { ...box, cells }
}

/** The rectangle of a Frame a Selection over the whole of it takes: its own rows and columns, or on a Custom frame,
 * which has none, the rectangle it lies in; none without the Frame. */
export function frameSelectionArea(project: Project, ref: FrameRef): Rect | undefined {
  if (!frameById(project, ref)) return undefined
  const { geometry, edge } = layerSheet(project, ref)
  return geometry.inRows ? edge : laidFrame(project, ref)
}

/** A Selection's columns and rows as seen: a turned Frame's own lie across (ticket 1279). */
export function seenSelectionSize(project: Layered, selection: Selection): GridDimensions {
  const { rows, columns } = selection
  return seenSize({ ...frameById(project, selectionLayer(selection)), rows, columns })
}

/** The Selection Select all makes (tickets 414, 428): the Frame's inside when there is a Frame, else the rectangle
 * round every placed bead, or none on an empty canvas. */
export function selectAllSelection(beads: BeadMap, frame: Rect | undefined, layer: Layer): Selection | undefined {
  if (frame) return { top: 0, left: 0, rows: frame.rows, columns: frame.columns, layer }
  const all = allBeadsSelection(beads)
  return all && { ...all, layer: 'canvas' }
}

/** The rectangle round every placed bead (ticket 414), or none on an empty canvas.
 * @internal Tests check the select-all rectangle on its own. */
export function allBeadsSelection(beads: BeadMap): Selection | undefined {
  const bounds = beadBounds(beads)
  return bounds ? selectionOfBox(bounds) : undefined
}

/** Whether the Selection holds every bead you see (ticket 415): the Select all case, where Clear selection means Delete
 * all. Only what its layer shows counts (ticket 0659), so a rectangle round a bead of the other layer does not. */
export function selectionHoldsAllBeads(project: Project, selection: Selection): boolean {
  const beadsLeft = (target: Project) => beadCount(shownBeads(target)) + framesOf(target).reduce((count, frame) => count + beadCount(frame.beads), 0)
  return beadsLeft(project) > 0 && beadsLeft(paintLayerSelection(project, selection, null)) === 0
}

/** The Selection with the sides a handle drags (`edges`, two for a corner) moved to `cell` (ticket 414); a side
 * never passes its opposite. */
export function selectionWithEdges(selection: Selection, edges: readonly FrameEdge[], cell: GridPosition): Selection {
  let top = selection.top
  let bottom = selection.top + selection.rows - 1
  let left = selection.left
  let right = selection.left + selection.columns - 1

  if (edges.includes('top')) top = Math.min(cell.row, bottom)
  if (edges.includes('bottom')) bottom = Math.max(cell.row, top)
  if (edges.includes('left')) left = Math.min(cell.column, right)
  if (edges.includes('right')) right = Math.max(cell.column, left)

  return { ...selection, top, left, rows: bottom - top + 1, columns: right - left + 1 }
}

/** The Selection moved by whole beads, its size kept; its beads stay where they are. */
export function movedSelection(selection: Selection, rows: number, columns: number): Selection {
  return { ...selection, top: selection.top + rows, left: selection.left + columns }
}

/** Whether a Selection on a layer acts on a position of that layer (ticket 0659): on the Frame, a cell inside it; on the
 * Canvas, one clear of the Frame and its margin, as the Canvas beads there are not drawn. A Selection's rectangle may
 * lie anywhere; only these positions of it are selected. */
export function selectableOn(project: Layered, sheet: LayerSheet): (row: number, column: number) => boolean {
  const { edge } = sheet
  if (edge) return (row, column) => frameContains(edge, { row, column })
  const covered = coversOf(project)
  return covered.length > 0 ? (row, column) => !covered.some(({ sheet }) => frameContains(sheet, { row, column })) : () => true
}

/** Snapshots a Selection's drawn beads on a layer laid on a grid into a block (ticket 437, ADR 0016): trimmed to the
 * bounding box, anchored on the first bead. */
function copySelection({ beads, weave }: Pick<LayerSheet, 'beads' | 'weave'>, selection: Selection, selectable: (row: number, column: number) => boolean): CopiedBlock | undefined {
  const mask = selectionMask(selection)
  const colorIn = (row: number, column: number) => ((!mask || mask(row, column)) && selectable(row, column) ? colorAt(beads, row, column) : null)
  const drawn: GridPosition[] = []
  for (let row = selection.top; row < selection.top + selection.rows; row++) {
    for (let column = selection.left; column < selection.left + selection.columns; column++) {
      if (colorIn(row, column)) drawn.push({ row, column })
    }
  }
  if (drawn.length === 0) return undefined

  const top = drawn[0].row
  const bottom = Math.max(...drawn.map((cell) => cell.row))
  const left = Math.min(...drawn.map((cell) => cell.column))
  const right = Math.max(...drawn.map((cell) => cell.column))
  const colors = Array.from({ length: bottom - top + 1 }, (_row, rowOffset) =>
    Array.from({ length: right - left + 1 }, (_column, columnOffset) => colorIn(top + rowOffset, left + columnOffset)),
  )

  const stagger = staggerOf(weave)
  const taken = stagger && { ...stagger, start: staggerStartOf(weave) + (stagger.along === 'rows' ? top : left) }

  return { rows: colors.length, columns: colors[0].length, colors, anchor: { row: drawn[0].row - top, column: drawn[0].column - left }, ...(taken ? { stagger: taken } : {}) }
}

/** Where a block's painted cells land with its top-left at `at`; empty cells are holes, nothing is clipped (ADR
 * 0026).
 * @internal Tests check where a pasted block lands on its own. */
export function pastedCells(block: CopiedBlock, at: GridPosition): PastedCell[] {
  const cells: PastedCell[] = []

  for (let rowOffset = 0; rowOffset < block.rows; rowOffset++) {
    for (let columnOffset = 0; columnOffset < block.columns; columnOffset++) {
      const color = block.colors[rowOffset]?.[columnOffset]
      const row = at.row + rowOffset
      const column = at.column + columnOffset

      if (color) {
        cells.push({ row, column, color })
      }
    }
  }

  return cells
}

/** Every cell `block` lands on when aimed at `at` (CONTEXT.md's Paste entry): its anchor bead on `at` (ticket 437).
 * @internal Tests check where a block is aimed on its own. */
export function stampedCells(block: CopiedBlock, at: GridPosition): PastedCell[] {
  return pastedCells(block, { row: at.row - block.anchor.row, column: at.column - block.anchor.column })
}

/** The block as it lands on a layer laid on a grid aimed at `at`: turned to lie as it was seen (ticket 1272) and
 * re-staggered for the line it lands on (spec 1374). */
function landing(project: Project, block: CopiedBlock, layer: Layer, sheet: LayerSheet, at: GridPosition): { block: CopiedBlock; at: GridPosition } {
  return restaggered(blockOnGrid(block, layerTurn(project, layer, sheet), sheet.weave), sheet.weave, at)
}

/** The stagger of beads pasted crosswise to their layer's (spec 1374): no landing could keep their shape, so it is
 * kept for Rotate, whose quarter turn lines them up with the layer's. */
export interface PastedStagger {
  layer: Layer
  along: Stagger['along']
  drop: number
  /** The line, in the layer the beads were copied from, of this layer's first line along `along`. */
  origin: number
  /** The positions the Paste drew, by `cellKey`. */
  cells: ReadonlySet<string>
  /** The layer's beads as the Paste left them: any later change forgets it. */
  beads: BeadMap
}

/** What a Paste at `at` leaves for Rotate; none where the block lands with its shape, or has no stagger to keep. */
export function pastedCrosswise(project: Project, block: CopiedBlock, at: GridPosition): Omit<PastedStagger, 'beads'> | undefined {
  const layer = layerAt(project, at)
  const sheet = layerSheet(project, layer)
  const target = sheet.geometry.inRows ? staggerOf(sheet.weave) : undefined
  if (!target) return undefined
  const { block: laid, at: aimed } = landing(project, block, layer, sheet, at)
  const from = laid.stagger
  if (!from || from.along === target.along || from.drop !== target.drop) return undefined
  const corner = { row: aimed.row - laid.anchor.row, column: aimed.column - laid.anchor.column }
  const selectable = selectableOn(project, sheet)
  const cells = pastedCells(laid, corner).filter(({ row, column }) => selectable(row, column))
  return { layer, along: from.along, drop: from.drop, origin: from.start - (from.along === 'rows' ? corner.row : corner.column), cells: new Set(cells.map(({ row, column }) => cellKey(row, column))) }
}

/** The paste stamp: `block` at `at` on a layer laid on a grid, as one edit (one undo step): the beads put down, and
 * the block's own cells, whose counterparts under Mirror are the rest. */
function stampBlock(sheet: LayerSheet, { block, at }: ReturnType<typeof landing>, mirror: MirrorSetting): { beads: BeadMap; sources: readonly GridPosition[] } {
  const { edge } = sheet
  // A Frame holds only its own cells: what a stamp puts outside it is dropped (ADR 0066).
  const cells = stampedCells(block, at).filter((cell) => !edge || frameContains(edge, cell))
  return { beads: withColors(sheet.beads, counterparts(sheet, mirror, cells).positions.map(({ row, column, color }) => ({ row, column, color }))), sources: cells }
}

/** The layer a Selection acts on (ADR 0066): the one it names, its top and left that layer's own row and column; a
 * Selection naming none is the Canvas's. */
export function selectionLayer(selection: Selection): Layer {
  return selection.layer ?? 'canvas'
}

/** Snapshots the drawn beads of a Selection on its layer (Copy). */
export function copyLayerSelection(project: Project, selection: Selection): CopiedBlock | undefined {
  const layer = selectionLayer(selection)
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) return copyCustomSelection(sheet, selection)
  const block = copySelection(sheet, selection, selectableOn(project, sheet))
  const turn = layerTurn(project, layer, sheet)
  return block && { ...block, ...(turn ? { turn } : {}), kind: beadKind(sheet.weave.technique, turn) }
}

/** Whether Copy would take any bead from a Selection (ticket 0675): `copyLayerSelection`'s answer, found by stopping at
 * the first bead, so the Copy and Cut controls never copy a big Selection just to ask. */
export function selectionHasBeads(project: Project, selection: Selection): boolean {
  const layer = selectionLayer(selection)
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) return copyCustomSelection(sheet, selection) !== undefined
  const selectable = selectableOn(project, sheet)
  const holds = ({ row, column }: GridPosition) => selectable(row, column) && !!colorAt(sheet.beads, row, column)
  if (selection.cells) return selection.cells.some((cell) => holds(cell))
  // Only the stored beads are read, so an empty stretch costs nothing however big the rectangle is.
  const { top, left } = selection
  return Object.keys(sheet.beads).some((key) => {
    const row = Number(key)
    if (row < top || row >= top + selection.rows) return false
    return Object.keys(sheet.beads[row]!).some((at) => {
      const column = Number(at)
      return column >= left && column < left + selection.columns && holds({ row, column })
    })
  })
}

/** Whether a Selection holds more than `limit` drawn beads (spec 1284's Motif size), reading only stored beads and
 * stopping once past it; a Selection no bigger than that is never read. */
export function selectionBeadsOver(project: Project, selection: Selection, limit: number): boolean {
  const layer = selectionLayer(selection)
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) return (copyCustomSelection(sheet, selection)?.points?.length ?? 0) > limit
  if (selection.rows * selection.columns <= limit) return false
  const selectable = selectableOn(project, sheet)
  const mask = selectionMask(selection)
  const { top, left } = selection
  let count = 0
  for (const rowKey in sheet.beads) {
    const row = Number(rowKey)
    if (row < top || row >= top + selection.rows) continue
    for (const columnKey in sheet.beads[row]) {
      const column = Number(columnKey)
      if (column < left || column >= left + selection.columns) continue
      if ((mask && !mask(row, column)) || !selectable(row, column) || !colorAt(sheet.beads, row, column)) continue
      if (++count > limit) return true
    }
  }
  return false
}

/** Snapshots a Custom frame's Selection (ticket 0594): its beads' places on screen, and the same beads in its cells. */
function copyCustomSelection(sheet: LayerSheet, selection: Selection): CopiedBlock | undefined {
  const part = partGridOf(sheet, selection.left)
  if (part) return copyPartSelection(sheet, part, selection)
  const copied = copiedFromCustom(sheet, selection)
  return copied && { ...blockOfBeads(copied.cells), points: copied.points }
}

/** Snapshots a part's Selection (ticket 1370): its beads in the part's own rows and columns. */
function copyPartSelection(sheet: LayerSheet, part: PartGrid, selection: Selection): CopiedBlock | undefined {
  const beads = withColors({}, partBeads(sheet, part))
  const block = copySelection({ beads, weave: part.weave }, inPart(part, selection), () => true)
  const points = block && partPoints(sheet, partPositions(part, selection))
  return block && { ...block, ...(part.turns ? { turn: part.turns as BlockTurn } : {}), kind: part.kind, points }
}

/** Where a block's beads land on a part aimed at its cell `at` (ticket 1370): the block's cells on the part's, turned to
 * lie as they were seen; one with no bead under it is dropped. A part of another Technique or bead direction takes
 * none. */
function landedOnPart({ part, cell }: { part: PartGrid; cell: GridPosition }, block: CopiedBlock): ReturnType<typeof landOnLayout> & { refused?: true } {
  const kind = turnedKind(block)
  if (kind && (kind.technique !== part.kind.technique || kind.direction !== part.kind.direction)) return { landed: [], dropped: 0, refused: true }
  const laid = restaggered(blockOnGrid(block, part.turns as BlockTurn, part.weave), part.weave, cell)
  const cells = stampedCells(laid.block, laid.at)
  const landed = cells.flatMap(({ color, ...at }) => {
    const name = part.nameAt(at)
    return name ? [{ ...name, color }] : []
  })
  return { landed, dropped: cells.length - landed.length }
}

/** Beads as a block trimmed to the box round them, anchored on the first. */
function blockOfBeads(beads: readonly PastedCell[]): CopiedBlock {
  const top = Math.min(...beads.map(({ row }) => row))
  const left = Math.min(...beads.map(({ column }) => column))
  const rows = Math.max(...beads.map(({ row }) => row)) - top + 1
  const columns = Math.max(...beads.map(({ column }) => column)) - left + 1
  const colors: (string | null)[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => null))
  for (const { row, column, color } of beads) colors[row - top]![column - left] = color
  const first = beads[0]!
  return { rows, columns, colors, anchor: { row: first.row - top, column: first.column - left } }
}

/** Where a block's beads land on a Custom frame aimed at its cell `at`: its anchor bead on that cell's centre, each other
 * bead as it lay on screen, and how many fell on a Seam or Off-shape (ticket 0594). */
function landedOnCustom(sheet: LayerSheet, block: CopiedBlock, at: GridPosition): ReturnType<typeof landedOnPart> {
  // A copy of no one grid (several parts, another Custom frame) has no kind to match: it lands by its screen places.
  const aimed = block.points && !block.kind ? undefined : partAim(sheet, at)
  if (aimed) return landedOnPart(aimed, block)
  // Its cells are placed from the first line, so they are staggered for it (spec 1374).
  const laid = block.points ? block : restaggered(block, sheet.weave, block.anchor).block
  const asSeen = block.points ?? onScreen(pointsOfCells(sheet, pastedCells(laid, { row: 0, column: 0 }), laid.anchor), block.turn)
  const points = onScreen(asSeen, block.turned)
  const aim = aimOf(sheet, at)
  return landOnLayout(sheet, points.map(({ x, y, color }) => ({ x: aim.x + x, y: aim.y + y, color })), at.column)
}

/** Every position in a Selection on its layer: the Selection's rectangle (a shape's own cells), cut to what the layer
 * shows (`selectableOn`); on a Custom frame every bead whose centre lies in it (ticket 0594). */
export function selectionCells(sheet: LayerSheet, selection: Selection, selectable: (row: number, column: number) => boolean): GridPosition[] {
  if (!sheet.geometry.inRows) {
    const part = partGridOf(sheet, selection.left)
    return part ? partPositions(part, selection) : positionsInRectangle(sheet, selection).map(({ row, column }) => ({ row, column }))
  }
  const mask = selectionMask(selection)
  const cells: GridPosition[] = []
  for (let row = selection.top; row < selection.top + selection.rows; row++) {
    for (let column = selection.left; column < selection.left + selection.columns; column++) {
      if ((!mask || mask(row, column)) && selectable(row, column)) {
        cells.push({ row, column })
      }
    }
  }
  return cells
}

/** Whether a Selection holds a position of a finished pass (ticket 0647, ADR 0052): Rotate is then held back, as the
 * turn would leave those locked beads in place and draw their turned copies too. Never on the Canvas, which Row
 * progress does not cover. */
export function selectionInFinishedRows(project: Project, selection: Selection): boolean {
  const layer = selectionLayer(selection)
  if (!isFrameLayer(layer)) return false
  const sheet = layerSheet(project, layer)
  const cells = selectionCells(sheet, selection, selectableOn(project, sheet))
  return cells.some((cell) => isInFinishedRow(project, { ...cell, layer }, layer))
}

/** Every position of a Selection takes `color` (empty ones too; null clears them), on the
 * Selection's layer: Fill (Selection) and Clear selection. */
export function paintLayerSelection(project: Project, selection: Selection, color: string | null): Project {
  const layer = selectionLayer(selection)
  return onLayer(project, layer, (sheet) => paintCells(sheet, selectionCells(sheet, selection, selectableOn(project, sheet)), color))
}

/** Paste on the layer the pointer is at: the block at `at`, cut to the Frame when it lands in it, and under Mirror at
 * its counterparts too (tickets 0703, 1437); on a Custom frame each bead on the nearest free position of the panel under
 * it (ticket 0594). */
export function pasteOnLayer(project: Project, block: CopiedBlock, at: GridPosition, mirror: MirrorSetting = MIRROR_OFF): Project {
  const layer = layerAt(project, at)
  /** The block's own cells, which the Frame keeps clear of as ever; only their counterparts land under it, hidden
   * (spec 0702's Edges). */
  let sources: readonly GridPosition[] = []
  const stamped = (sheet: LayerSheet): BeadMap => {
    if (!sheet.geometry.inRows) return withColors(sheet.beads, counterparts(sheet, mirror, landedOnCustom(sheet, block, at).landed).positions)
    const stamp = stampBlock(sheet, landing(project, block, layer, sheet, at), mirror)
    sources = stamp.sources
    return stamp.beads
  }
  const through = canvasMirrors(mirror) ? { underFrame: (position: GridPosition) => !sources.some((source) => source.row === position.row && source.column === position.column) } : {}
  return onLayer(project, layer, stamped, through)
}

/** The Selection a tap with the Piece tool makes at a position, on the layer the tap is on (ticket 414): the Piece of
 * the Canvas's bead there, or of the Frame's own. In Canvas positions. */
export function pieceSelectionOnLayer(project: Project, at: GridPosition): Selection | undefined {
  const layer = layerAt(project, at)
  if (layer === 'canvas') {
    const picked = pieceSelectionAt(beadsOfLayer(project, 'canvas'), heldWeave(project, 'canvas'), at, coversOf(project))
    return picked && { ...picked, layer }
  }
  const sheet = layerSheet(project, layer)
  const picked = pieceSelectionAt(sheet.beads, sheet.weave, { row: at.row, column: at.column }, sheet.edge && coverOf(sheet.edge))
  return picked && { ...picked, layer }
}

/** A Paste's preview on a layer laid on a grid (ticket 0675): the copied block aimed at a Canvas position. Its cells are
 * read only where they are drawn, so a hover costs what is on screen, not the whole block. */
export interface PasteStamp {
  /** The layer it lands on: its positions are that layer's own (a Frame's by its own row and column). */
  layer: Layer
  /** The block's colors, row-major from its top-left: the copied block's own array, never copied again. */
  colors: CopiedBlock['colors']
  /** The position the block's top-left lands on, in the layer's own. */
  top: number
  left: number
  rows: number
  columns: number
  /** Whether a cell of the block lands at this position: one past the Frame's edge is clipped (ADR 0066). */
  lands: (row: number, column: number) => boolean
}

/** Where a Paste at `at` would put the block, as a stamp; none on a Custom frame, whose beads are listed instead (see
 * pastedCellsOnLayer). */
export function pasteStampOnLayer(project: Project, block: CopiedBlock, at: GridPosition): PasteStamp | undefined {
  const layer = layerAt(project, at)
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) return undefined
  const { block: laid, at: aimed } = landing(project, block, layer, sheet, at)
  const corner = { row: aimed.row - laid.anchor.row, column: aimed.column - laid.anchor.column }
  const { edge } = sheet
  const lands = edge ? (row: number, column: number) => frameContains(edge, { row, column }) : () => true
  return { layer, colors: laid.colors, top: corner.row, left: corner.column, rows: laid.rows, columns: laid.columns, lands }
}

/** Every cell a stamp lands, in reading order: for a press that asks about all of them, never for each hover. */
export function stampCells(stamp: PasteStamp): PastedCell[] {
  const cells: PastedCell[] = []
  for (let rowOffset = 0; rowOffset < stamp.rows; rowOffset++) {
    for (let columnOffset = 0; columnOffset < stamp.columns; columnOffset++) {
      const color = stamp.colors[rowOffset]?.[columnOffset]
      const row = stamp.top + rowOffset
      const column = stamp.left + columnOffset
      if (color && stamp.lands(row, column)) cells.push({ row, column, color, ...(isFrameLayer(stamp.layer) ? { layer: stamp.layer } : {}) })
    }
  }
  return cells
}

/** The cells a Paste at `at` would fill, as Canvas positions (the paste preview). */
export function pastedCellsOnLayer(project: Project, block: CopiedBlock, at: GridPosition): PastedCell[] {
  const stamp = pasteStampOnLayer(project, block, at)
  if (stamp) return stampCells(stamp)
  // A Custom frame's positions are named by round and place, which only the Frame's layer reads (ticket 0594).
  const layer = layerAt(project, at)
  return landedOnCustom(layerSheet(project, layer), block, at).landed.map(({ row, column, color }) => ({ row, column, color: color!, layer }))
}

/** Where a Paste loses beads: past the Frame's edge (ticket 491), or on a Custom frame's Seams and Off-shape (ticket
 * 0594). `kind`: all of it, on a part of another Technique or bead direction (ticket 1370). */
export type PasteLoss = 'edge' | 'shape' | 'kind'

/** How many beads a Paste at `at` loses, and where: those of a block landing in the Frame that fall outside it, or on
 * a Custom frame those that land on a Seam or Off-shape. None on the Canvas, which has no edge. */
export function pasteLostCount(project: Project, block: CopiedBlock, at: GridPosition): { count: number; loss: PasteLoss } {
  const layer = layerAt(project, at)
  if (!isFrameLayer(layer)) return { count: 0, loss: 'edge' }
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) {
    const { dropped, refused } = landedOnCustom(sheet, block, at)
    return refused ? { count: 0, loss: 'kind' } : { count: dropped, loss: 'shape' }
  }
  const laid = landing(project, block, layer, sheet, at)
  const cells = stampedCells(laid.block, laid.at)
  return { count: cells.filter((cell) => !frameContains(sheet.edge!, cell)).length, loss: 'edge' }
}

/** Where Ctrl+V aims when the pointer is over a bead rather than a cell (a tool other than Select): on a Custom frame the
 * cell over that bead, its position being named by round and place (ticket 0594); elsewhere the position itself. */
export function pasteAimAtBead(project: Project, position: GridPosition): GridPosition {
  const layer = layerAt(project, position)
  if (!isFrameLayer(layer)) return position
  const sheet = layerSheet(project, layer)
  if (sheet.geometry.inRows) return position
  return { ...cellOfBead(sheet, position), layer }
}
