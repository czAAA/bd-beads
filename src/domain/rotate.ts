import type { FrameRef, GridPosition, Layer } from './grid'
import { colorAt, forEachBead, frameContains, shiftedBeads, withColors, type BeadChange, type BeadMap, type FrameSheet, type Rect } from './canvas'
import type { QuarterTurns } from './frameShape'
import { turnedOrientation } from './canvasOrientation'
import { layerSheet, onLayer, type LayerSheet } from './layers'
import { beadsOfLayer, heldWeave, orientationOf, withLayer, frameById } from './layerRecord'
import { touchFrameSheet } from './frameSheet'
import { touch, type Project } from './project'
import { withCanvasTurned, withTableTurned } from './framePlacement'
import { frameMet } from './frameSpacing'
import type { TablePoint } from './table'
import { turnedCustomFrame } from './changeFrame'
import { coveredOnLayout, inPart, partBeads, partGridOf, turnedOnLayout } from './customSelection'
import type { PartGrid } from './partGrid'
import { cellKey, pastedCells, selectableOn, selectionFrame, selectionLayer, selectionMask, type PastedStagger, type Selection } from './selection'
import { turnedBlock } from './pasteTurn'
import { mod, restaggered, staggerOf, staggerStartOf, type BlockStagger } from './stagger'
import { describeWeave, type Weave, type WeaveDescription } from './weave'

// Rotate (CONTEXT.md, ADR 0052): a quarter turn clockwise of the Selection's beads about its centre, changing the data.
// Every turn of a run is worked out from the beads as first selected (spec 1374). Frame, rulers and Row progress are
// untouched; beads under the turned footprint are replaced, nothing is pushed away.

interface RotatedSelection {
  project: Project
  /** The turned rectangle, which becomes the Selection. */
  selection: Selection
}

/** A Selection turned on its layer: how many beads it covered and dropped, and the run the next turn goes on with. */
export interface RotatedLayerSelection extends RotatedSelection {
  covered: number
  dropped: number
  /** None on a Custom frame outside its parts, which has no grid to turn on. */
  run?: TurnRun
}

/** The Selection's rectangle turned a quarter about its centre: rows and columns swap.
 * @internal Its test checks the turned rectangle on its own. */
export function rotatedSelection(selection: Selection): Selection {
  const frame = selectionFrame(selection)
  // Rows and columns swap about the middle. When they differ by an odd number the middle falls between beads, and which
  // way it rounds depends on which side is longer, so that four turns come back to where they began.
  const difference = frame.rows - frame.columns
  const rowShift = difference >= 0 ? Math.floor(difference / 2) : -Math.floor(-difference / 2)
  const columnShift = difference >= 0 ? -Math.ceil(difference / 2) : Math.ceil(-difference / 2)
  return { top: frame.row + rowShift, left: frame.column + columnShift, rows: frame.columns, columns: frame.rows }
}

/** Every position of a rectangle that holds a bead (of a shape, only its own cells: ticket 547). */
function beadsIn(beads: BeadMap, area: Rect, mask?: (row: number, column: number) => boolean): BeadChange[] {
  const found: BeadChange[] = []
  for (let row = area.row; row < area.row + area.rows; row++) {
    for (let column = area.column; column < area.column + area.columns; column++) {
      const color = !mask || mask(row, column) ? colorAt(beads, row, column) : null
      if (color) {
        found.push({ row, column, color })
      }
    }
  }
  return found
}

/** What every turn of a run is worked out from (spec 1374): the beads as first selected, never a turned result, so
 * nothing drifts. */
interface TurnStart {
  /** The Selection as first turned, in the grid's own positions. */
  from: Selection
  taken: readonly BeadChange[]
  /** The stagger a half turn and four turns keep to (the grid's own) and the one a quarter turn does: that of the
   * beads a crosswise Paste brought, else whichever leaves the turned lines where they fall. */
  staggers?: { own: BlockStagger; cross: BlockStagger }
}

/** Where a run of turns stands: what it works from, and what it left, to tell that nothing has touched it since. */
export interface TurnRun extends TurnStart {
  turns: number
  /** The beads the last turn put down, in the grid's own positions. */
  placed: readonly BeadChange[]
  selection: Selection
  beads: BeadMap
  weave: WeaveDescription
}

/** What a Rotate is given beside the Selection: the last one's run, and the stagger of a crosswise Paste. */
export interface TurnMemory {
  run?: TurnRun
  pasted?: PastedStagger
}

function startStaggers(weave: Weave, from: Selection, taken: readonly BeadChange[], pasted?: PastedStagger): TurnStart['staggers'] {
  const stagger = staggerOf(weave)
  if (!stagger) return undefined
  const { along, drop } = stagger
  const first = staggerStartOf(weave)
  const own = { along, drop, start: first + (along === 'rows' ? from.top : from.left) }
  // The pasted beads and no others: all of them, or what is selected is no longer the piece that was pasted.
  if (pasted && pasted.along !== along && pasted.drop === drop && taken.length === pasted.cells.size && taken.every(({ row, column }) => pasted.cells.has(cellKey(row, column)))) {
    return { own, cross: { along: pasted.along, drop, start: pasted.origin + (pasted.along === 'rows' ? from.top : from.left) } }
  }
  // Turned once (`turnedStagger`), this comes out staggered as the lines it lands on, so none of them slides.
  const turned = rotatedSelection(from)
  const cross: BlockStagger = along === 'rows' ? { along: 'columns', drop, start: turned.top + first - drop } : { along: 'rows', drop, start: mod(drop - turned.left - first - from.rows, 2 * drop) }
  return { own, cross }
}

/** Where each position of the first Selection (of a shape, its own cells) lies `turns` quarters on: the rectangle turned
 * about its middle and re-staggered for the lines it lands on. */
function turnedPositions(weave: Weave, { from, staggers }: TurnStart, turns: number): (of: GridPosition) => GridPosition {
  // A block whose "colors" name the positions they came from, so the Paste's own turn and landing place them.
  const mask = selectionMask(from)
  const names = Array.from({ length: from.rows }, (_row, row) => Array.from({ length: from.columns }, (_column, column) => (!mask || mask(from.top + row, from.left + column) ? cellKey(from.top + row, from.left + column) : null)))
  const stagger = turns % 2 ? staggers?.cross : staggers?.own
  const block = turnedBlock({ rows: from.rows, columns: from.columns, colors: names, anchor: { row: 0, column: 0 }, ...(stagger ? { stagger } : {}) }, turns, weave)
  const box = turns % 2 ? rotatedSelection(from) : from
  const { block: laid, at } = restaggered(block, weave, { row: box.top + block.anchor.row, column: box.left + block.anchor.column })
  const to = new Map(pastedCells(laid, { row: at.row - laid.anchor.row, column: at.column - laid.anchor.column }).map(({ row, column, color }) => [color, { row, column }]))
  return ({ row, column }) => to.get(cellKey(row, column))!
}

/** The turned rectangle, widened where a slid line puts one of the beads outside it. */
function holding(box: Selection, beads: readonly GridPosition[]): Selection {
  const rows = [box.top, box.top + box.rows - 1, ...beads.map(({ row }) => row)]
  const columns = [box.left, box.left + box.columns - 1, ...beads.map(({ column }) => column)]
  const top = Math.min(...rows)
  const left = Math.min(...columns)
  return { top, left, rows: Math.max(...rows) - top + 1, columns: Math.max(...columns) - left + 1 }
}

/** A layer laid on a grid with the Selection turned a quarter clockwise, on from `run` where nothing has touched it
 * since: its beads, covered ones replaced; the turned Selection; the beads it lifted and put down. A shape turns its
 * own beads only (ticket 547); beads off `selectable` (`selectableOn`, ticket 0659) neither turn nor are replaced. */
function turnedBeads(
  { beads, weave }: Pick<LayerSheet, 'beads' | 'weave'>,
  selection: Selection,
  selectable: (row: number, column: number) => boolean = () => true,
  { run, pasted }: TurnMemory = {},
): { beads: BeadMap; selection: Selection; start: TurnStart; turns: number; lifted: readonly BeadChange[]; landed: readonly GridPosition[]; placed: readonly BeadChange[] } {
  const mask = selectionMask(selection)
  const here = () => beadsIn(beads, selectionFrame(selection), (row, column) => (!mask || mask(row, column)) && selectable(row, column))
  let start: TurnStart
  let lifted: readonly BeadChange[]
  if (run) {
    start = run
    // Only what still lies where it was put: a Frame's edge or a finished row may have taken some back.
    lifted = run.placed.filter(({ row, column, color }) => selectable(row, column) && colorAt(beads, row, column) === color)
  } else {
    lifted = here()
    start = { from: selection, taken: lifted, staggers: startStaggers(weave, selection, lifted, pasted) }
  }
  const turns = ((run?.turns ?? 0) + 1) % 4
  const to = turnedPositions(weave, start, turns)
  const { from, taken } = start
  const shape = selectionMask(from)
  const placed = taken.map((bead) => ({ ...to(bead), color: bead.color }))
  const footprint: GridPosition[] = shape ? placed.map(({ row, column }) => ({ row, column })) : []
  if (!shape) {
    for (let row = from.top; row < from.top + from.rows; row++) {
      for (let column = from.left; column < from.left + from.columns; column++) footprint.push(to({ row, column }))
    }
  }
  const landed = footprint.filter(({ row, column }) => selectable(row, column))
  const cleared = withColors(beads, [...lifted, ...landed].map(({ row, column }) => ({ row, column, color: null })))
  const box = holding(turns % 2 ? rotatedSelection(from) : from, placed)

  return {
    beads: withColors(cleared, placed),
    selection: { ...box, ...(shape ? { cells: footprint } : {}) },
    start: { from, taken, staggers: start.staggers },
    turns,
    lifted,
    landed,
    placed,
  }
}

/** The run a turn leaves for the next one. */
function runOf(turned: ReturnType<typeof turnedBeads>, selection: Selection, beads: BeadMap, weave: Weave): TurnRun {
  return { ...turned.start, turns: turned.turns, placed: turned.placed, selection, beads, weave: describeWeave(weave) }
}

/** The run a Rotate of `selection` goes on with: the last one, while the Selection, the layer's beads and its Weave are
 * as it left them. Editing or selecting anew starts from what is there. */
function continued({ run, pasted }: TurnMemory, layer: Layer, selection: Selection, { beads, weave }: LayerSheet): TurnMemory {
  return {
    ...(run && run.selection === selection && run.beads === beads && run.weave === describeWeave(weave) ? { run } : {}),
    ...(pasted && pasted.layer === layer && pasted.beads === beads ? { pasted } : {}),
  }
}

/** The Project with the Selection turned a quarter clockwise on its Canvas, and the turned rectangle (see `turnedBeads`).
 * @internal Tests turn a Selection without the App. */
export function rotateSelection(project: Project, selection: Selection): RotatedSelection {
  const turned = turnedBeads({ beads: beadsOfLayer(project, 'canvas'), weave: heldWeave(project, 'canvas') }, selection)
  return { project: { ...withLayer(project, 'canvas', { beads: turned.beads }), updatedAt: Date.now() }, selection: turned.selection }
}

/** A Selection turned on its layer (ADR 0066): the Canvas's as `rotateSelection` does it; the Frame's within the Frame,
 * where what falls outside it is dropped. `covered` is how many beads of the layer outside the Selection it replaced;
 * `run` goes back in `memory` for the next turn. */
export function rotateLayerSelection(project: Project, selection: Selection, memory: TurnMemory = {}): RotatedLayerSelection {
  const layer = selectionLayer(selection)
  const before = layerSheet(project, layer)
  const held = continued(memory, layer, selection, before)
  if (!before.geometry.inRows) {
    return rotateCustomSelection(project, selection, before, layer, held)
  }
  const { edge } = before
  const result = turnedBeads(before, selection, selectableOn(project, before), held)
  const turned = result.selection
  // A Frame holds only its own cells.
  const rotated = onLayer(project, layer, () => (edge ? shiftedBeads(result.beads, 0, 0, edge) : result.beads))
  const cells = turned.cells?.filter((cell) => !edge || frameContains(edge, cell))
  const selected: Selection = { ...turned, layer, ...(cells ? { cells } : {}) }
  const after = beadsOfLayer(rotated, layer)!
  return {
    project: rotated,
    selection: selected,
    covered: rotated === project ? 0 : coveredByRotation(before.beads, after, result.lifted, result.landed),
    dropped: 0,
    run: runOf(result, selected, after, before.weave),
  }
}

/** A Selection over a Custom frame turned (ticket 0594): its beads a quarter turn about its middle on screen, each on the
 * nearest free position of the panel under it, those on a Seam or Off-shape dropped; the rectangle turns as on a Frame
 * of its Weave. */
function rotateCustomSelection(project: Project, selection: Selection, sheet: LayerSheet, ref: Layer, memory: TurnMemory): RotatedLayerSelection {
  const part = partGridOf(sheet, selection.left)
  if (part) return rotatePartSelection(project, selection, sheet, part, ref, memory)
  const { lifted, landed, dropped } = turnedOnLayout(sheet, selection)
  const covered = coveredOnLayout(sheet, landed, lifted)
  const rotated = onLayer(project, ref, ({ beads }) => withColors(withColors(beads, lifted.map(({ row, column }) => ({ row, column, color: null }))), landed))
  const turned = rotatedSelection(selection)
  return { project: rotated, selection: { ...turned, layer: ref }, covered: rotated === project ? 0 : covered, dropped }
}

/** A part's Selection turned on the part's own grid (ticket 1370), as a Frame's is on its rows and columns: a bead
 * turned off the part is dropped. */
function rotatePartSelection(project: Project, selection: Selection, sheet: LayerSheet, part: PartGrid, ref: Layer, { run }: TurnMemory): RotatedLayerSelection {
  const before = { beads: withColors({}, partBeads(sheet, part)), weave: part.weave }
  const result = turnedBeads(before, inPart(part, selection), undefined, { run })
  const changes = part.cells.map(({ name, cell }) => ({ ...name, color: colorAt(result.beads, cell.row, cell.column) }))
  const rotated = onLayer(project, ref, ({ beads }) => withColors(beads, changes))
  let dropped = 0
  forEachBead(result.beads, (row, column) => {
    if (!part.nameAt({ row, column })) dropped += 1
  })
  const covered = rotated === project ? 0 : coveredByRotation(before.beads, result.beads, result.lifted, result.landed)
  const selected: Selection = { ...result.selection, left: result.selection.left + part.base, layer: ref }
  return { project: rotated, selection: selected, covered, dropped, run: runOf(result, selected, beadsOfLayer(rotated, ref)!, sheet.weave) }
}

/** How many beads not the turn's own it replaced: on the positions it landed on, none of those it lifted, changed in
 * `after`.
 * @internal Its test checks the count on its own. */
export function coveredByRotation(before: BeadMap, after: BeadMap, lifted: readonly GridPosition[], landed: readonly GridPosition[]): number {
  const own = new Set(lifted.map(({ row, column }) => cellKey(row, column)))
  return landed.filter(({ row, column }) => {
    const color = colorAt(before, row, column)
    return !!color && !own.has(cellKey(row, column)) && colorAt(after, row, column) !== color
  }).length
}

/** Rotate Frame (tickets 471, 0594, 0667, ADR 0052, 0079): the Frame a quarter clockwise about its centre, its beads in
 * their own rows, the Canvas untouched, its Row progress as it is (ticket 1292). No Frame, or a turn into another Frame's margin (ticket 1218): undefined. */
export function rotateFrame(project: Project, ref: FrameRef): Project | undefined {
  const made = quarterTurned(project, ref)
  return made && !metOnTurn(project, made, ref) ? made : undefined
}

/** The Frame Rotate Frame would bring the Frame named into the margin of, none where the turn is clear (spec 1234): what
 * the Message of a refused turn names. */
export function frameMetOnTurn(project: Project, ref: FrameRef): FrameRef | undefined {
  const made = quarterTurned(project, ref)
  return made && metOnTurn(project, made, ref) ? frameMet(made, ref) : undefined
}

/** The Project with the Frame turned a quarter, met or not; undefined without the Frame. */
function quarterTurned(project: Project, ref: FrameRef): Project | undefined {
  const custom = turnedCustomFrame(project, ref)
  if (custom) return custom
  const frame = frameById(project, ref)
  if (!frame) {
    return undefined
  }
  const turns = ((frame.quarterTurns ?? 0) + 1) % 4
  const { quarterTurns: _turns, ...upright } = frame
  const turned: FrameSheet & { centre: TablePoint } = { ...upright, ...(turns ? { quarterTurns: turns as QuarterTurns } : {}) }
  // Its centre stays where it is on the Table, so turns come back to the place it began (spec 1234).
  return touchFrameSheet(project, turned, { frame: ref })
}

/** Whether a turn brought the Frame into another Frame's margin (spec 1214, ticket 1218): Rotate Frame then does not
 * turn it. Frames that met already are let be. */
function metOnTurn(before: Project, after: Project, ref: FrameRef): boolean {
  return !!frameMet(after, ref) && !frameMet(before, ref)
}

/** Rotate canvas (ticket 471, spec 1234): the Canvas a quarter turn clockwise further, its origin moved `moved` on screen
 * by the middle of the view it turns about; every Frame stays where it is on the Table; a view, no bead changes.
 * @internal The flow turns through the view (turnCanvasTo); tests turn a Canvas a quarter without one. */
export function rotateCanvas(project: Project, moved?: TablePoint): Project {
  return turnCanvasTo(project, turnedOrientation(orientationOf(project), 90), moved)
}

/** The Canvas turned to the quarter turn nearest `angle` on screen, its origin moved `moved` on screen (see
 * withCanvasTurned); a view, no bead changes. */
export function turnCanvasTo(project: Project, angle: number, moved?: TablePoint): Project {
  return touch(withCanvasTurned(project, angle, moved), {})
}

/** The whole Table turned until the Canvas lies at `angle` on screen, every layer together (a two-finger twist, spec 1234);
 * a view, no bead changes. */
export function turnTableTo(project: Project, angle: number): Project {
  return touch(withTableTurned(project, angle), {})
}
