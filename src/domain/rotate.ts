import type { FrameRef, GridPosition, Layer } from './grid'
import { colorAt, forEachBead, frameContains, shiftedBeads, withColors, type BeadChange, type BeadMap, type FrameSheet, type Rect } from './canvas'
import type { QuarterTurns } from './frameShape'
import { turnedOrientation } from './canvasOrientation'
import { snapColumn, snapRow } from './frame'
import { layerSheet, onLayer, type LayerSheet } from './layers'
import { layerWeave } from './layerWeave'
import { beadsOfLayer, heldWeave, orientationOf, withLayer, frameById } from './layerRecord'
import { touchFrameSheet } from './frameSheet'
import { touch, type Project } from './project'
import { withCanvasTurned, withTableTurned } from './framePlacement'
import { frameMet } from './frameSpacing'
import type { TablePoint } from './table'
import { turnedCustomFrame } from './changeFrame'
import { coveredOnLayout, inPart, partBeads, partsOf, turnedOnLayout } from './customSelection'
import type { PartGrid } from './partGrid'
import { selectableOn, selectionFrame, selectionLayer, selectionMask, type Selection } from './selection'
import { describeWeave, type Weave } from './weave'

// Rotate (CONTEXT.md, ADR 0052): a quarter turn clockwise of the Selection's beads about its centre. Unlike the legacy
// view-only turn it changes the data (peyote/brick contacts change). Frame, rulers and Row progress are untouched;
// beads under the turned footprint are replaced, nothing is pushed away.

export interface RotatedSelection {
  project: Project
  /** The turned rectangle, which becomes the Selection. */
  selection: Selection
}

/** The Selection turned a quarter about its centre: rows and columns swap, and where rows or columns alternate (ticket
 * 0734) it starts on a multiple of the cycle, `inset` being how far inside it the row that must land on one begins.
 * @internal Its test checks the turned rectangle on its own. */
export function rotatedSelection(weave: Weave, selection: Selection, inset = 0): Selection {
  const frame = selectionFrame(selection)
  // Rows and columns swap about the middle. When they differ by an odd number the middle falls between beads, and which
  // way it rounds depends on which side is longer, so that four turns come back to where they began.
  const difference = frame.rows - frame.columns
  const rowShift = difference >= 0 ? Math.floor(difference / 2) : -Math.floor(-difference / 2)
  const columnShift = difference >= 0 ? -Math.ceil(difference / 2) : Math.ceil(-difference / 2)
  return {
    top: snapRow(weave, frame.row + rowShift + inset) - inset,
    left: snapColumn(weave, frame.column + columnShift),
    rows: frame.columns,
    columns: frame.rows,
  }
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

/** A layer laid on a grid with the Selection turned a quarter clockwise: its beads, covered ones replaced; the
 * turned rectangle. A shape turns its own beads only (ticket 547); beads off `selectable` (`selectableOn`, ticket
 * 0659) neither turn nor are replaced. */
function turnedBeads({ beads, weave }: Pick<LayerSheet, 'beads' | 'weave'>, selection: Selection, inset = 0, selectable: (row: number, column: number) => boolean = () => true): {
  beads: BeadMap
  selection: Selection
} {
  const area = selectionFrame(selection)
  const turned = rotatedSelection(weave, selection, inset)
  const footprint = selectionFrame(turned)

  const description = describeWeave(weave)
  const block = { columns: selection.columns, rows: selection.rows }
  const turn = (row: number, column: number): GridPosition => {
    const to = description.turned({ row: row - selection.top, column: column - selection.left }, block)
    return { row: turned.top + to.row, column: turned.left + to.column }
  }

  const mask = selectionMask(selection)
  const lifted = beadsIn(beads, area, (row, column) => (!mask || mask(row, column)) && selectable(row, column))
  const landed = mask && lifted.map(({ row, column }) => turn(row, column))
  const covered = (landed ? landed.flatMap((at) => beadsIn(beads, { row: at.row, column: at.column, rows: 1, columns: 1 })) : beadsIn(beads, footprint)).filter(
    ({ row, column }) => selectable(row, column),
  )
  const cleared = withColors(beads, [...lifted, ...covered].map(({ row, column }) => ({ row, column, color: null })))

  return {
    beads: withColors(cleared, lifted.map(({ row, column, color }) => ({ ...turn(row, column), color }))),
    selection: landed ? { ...turned, cells: landed } : turned,
  }
}

/** The Project with the Selection turned a quarter clockwise on its Canvas, and the turned rectangle (see `turnedBeads`).
 * @internal Tests turn a Selection without the App. */
export function rotateSelection(project: Project, selection: Selection, inset = 0): RotatedSelection {
  const turned = turnedBeads({ beads: beadsOfLayer(project, 'canvas'), weave: heldWeave(project, 'canvas') }, selection, inset)
  return { project: { ...withLayer(project, 'canvas', { beads: turned.beads }), updatedAt: Date.now() }, selection: turned.selection }
}

/** A Selection turned on its layer (ADR 0066): the Canvas's as `rotateSelection` does it; the Frame's within the Frame,
 * where what falls outside it is dropped. `covered` is how many beads of the layer outside the Selection it replaced. */
export function rotateLayerSelection(project: Project, selection: Selection): RotatedSelection & { covered: number; dropped: number } {
  const layer = selectionLayer(selection)
  const before = layerSheet(project, layer)
  if (!before.geometry.inRows) {
    return rotateCustomSelection(project, selection, before, layer)
  }
  const { edge } = before
  const result = turnedBeads(before, selection, 0, selectableOn(project, before))
  const turned = result.selection
  // A Frame holds only its own cells.
  const rotated = onLayer(project, layer, () => (edge ? shiftedBeads(result.beads, 0, 0, edge) : result.beads))
  const cells = turned.cells?.filter((cell) => !edge || frameContains(edge, cell))
  return {
    project: rotated,
    selection: { ...turned, layer, ...(cells ? { cells } : {}) },
    covered: rotated === project ? 0 : coveredByRotation(before, { beads: beadsOfLayer(rotated, layer)! }, selection, turned),
    dropped: 0,
  }
}

/** A Selection over a Custom frame turned (ticket 0594): its beads a quarter turn about its middle on screen, each on the
 * nearest free position of the panel under it, those on a Seam or Off-shape dropped; the rectangle turns as on a Frame
 * of its Weave. */
function rotateCustomSelection(project: Project, selection: Selection, sheet: LayerSheet, ref: Layer): RotatedSelection & { covered: number; dropped: number } {
  const part = partsOf(sheet)?.of(selection.left)
  if (part) return rotatePartSelection(project, selection, sheet, part, ref)
  const { lifted, landed, dropped } = turnedOnLayout(sheet, selection)
  const covered = coveredOnLayout(sheet, landed, lifted)
  const rotated = onLayer(project, ref, ({ beads }) => withColors(withColors(beads, lifted.map(({ row, column }) => ({ row, column, color: null }))), landed))
  const turned = rotatedSelection(layerWeave(project, ref), selection)
  return { project: rotated, selection: { ...turned, layer: ref }, covered: rotated === project ? 0 : covered, dropped }
}

/** A part's Selection turned on the part's own grid (ticket 1370), as a Frame's is on its rows and columns: a bead
 * turned off the part is dropped. */
function rotatePartSelection(project: Project, selection: Selection, sheet: LayerSheet, part: PartGrid, ref: Layer): RotatedSelection & { covered: number; dropped: number } {
  const before = { beads: withColors({}, partBeads(sheet, part)), weave: part.weave }
  const local = inPart(part, selection)
  const after = turnedBeads(before, local)
  const changes = part.cells.map(({ name, cell }) => ({ ...name, color: colorAt(after.beads, cell.row, cell.column) }))
  const rotated = onLayer(project, ref, ({ beads }) => withColors(beads, changes))
  let dropped = 0
  forEachBead(after.beads, (row, column) => {
    if (!part.nameAt({ row, column })) dropped += 1
  })
  const covered = rotated === project ? 0 : coveredByRotation(before, after, local, after.selection)
  return { project: rotated, selection: { ...after.selection, left: after.selection.left + part.base, layer: ref }, covered, dropped }
}

/** How many beads outside the Selection the turn replaced: under the turned footprint, outside the old rectangle,
 * gone from `after`.
 * @internal Its test checks the count on its own. */
export function coveredByRotation(before: Pick<LayerSheet, 'beads'>, after: Pick<LayerSheet, 'beads'>, selection: Selection, turned: Selection): number {
  const area = selectionFrame(selection)
  const footprint = selectionFrame(turned)
  const inside = selectionMask(selection)
  const onto = selectionMask(turned)
  let covered = 0
  forEachBead(before.beads, (row, column, color) => {
    if (frameContains(footprint, { row, column }) && (!onto || onto(row, column)) && !(frameContains(area, { row, column }) && (!inside || inside(row, column))) && colorAt(after.beads, row, column) !== color) {
      covered++
    }
  })
  return covered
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
