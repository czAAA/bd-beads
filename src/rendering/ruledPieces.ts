import { beadBounds, changedPositions, frameContains, type BeadMap, type Rect } from '../domain/canvas'
import type { GridPosition } from '../domain/grid'
import { canvasWeave } from '../domain/layerWeave'
import { beadsOfLayer } from '../domain/layerRecord'
import { coversOf } from '../domain/sheets'
import { beadsShown } from '../domain/margin'
import { type Piece } from '../domain/pieces'
import { pieceAreasOf } from '../domain/pieceAreas'
import { beadsOver, SIZE_GATE_BEADS, tooManyToWalk } from '../domain/openingLimits'
import { touchKey, type Weave } from '../domain/weave'
import type { RuledProject } from './rulers'

/** The Pieces the rulers hang from (ticket 0674): the Piece areas that carry rulers, none while the rulers are hidden,
 * with the beads they were counted from. */
export interface RuledPieces {
  beads: BeadMap
  touch: number
  /** Undefined while no Piece carries rulers: the rulers are hidden. */
  areas: Rect[] | undefined
  /** Set on a layer too big to walk whose Pieces aren't walked yet (ticket 0716): `areas` is then the one box round
   * every bead, numbered but drawn without a line. */
  uncounted?: true
}

/** The Pieces of a layer too big to walk at once, once walked in idle time; undefined until then (ticket 0716). */
export type IdleWalk = (beads: BeadMap, weave: Weave) => Piece[] | undefined

/** How far from an area a painted bead still counts as its: a bead touching it, or one empty bead off (the margin
 * that joins Piece areas). */
const AREA_REACH = 2

/** The Pieces to rule for `project`, counted from the beads that show, none under a Frame or its margin (tickets 1012, 1218).
 * While a stroke goes on (ticket 0674) the last count is kept and the area each changed bead touches
 * grows to hold it (a bead touching none starts an area), so a step costs its rows. Its end counts again (ticket 0731). */
export function ruledPieces(previous: RuledPieces | undefined, project: RuledProject, { numbers, stroking, idleWalk }: { numbers: boolean; stroking: boolean; idleWalk?: IdleWalk }): RuledPieces {
  const weave = canvasWeave(project)
  const beads = beadsOfLayer(project, 'canvas')
  const covers = coversOf(project)
  const shown = beadsShown(beads, covers)
  const held = stroking && previous && previous.touch === touchKey(weave) && (previous.areas !== undefined) === numbers
  if (!held && numbers && tooManyToWalk(beads)) {
    // Never walked on open or in a press (ticket 0716): in idle time under the size gate, never above it.
    const walked = beadsOver(beads, SIZE_GATE_BEADS) ? undefined : idleWalk?.(shown, weave)
    if (!walked) return { beads, touch: touchKey(weave), areas: boxRound(shown), uncounted: true }
  }
  if (!held) {
    return { beads, touch: touchKey(weave), areas: numbers ? pieceAreasOf(shown, weave) : undefined }
  }
  if (previous.beads === beads) return previous
  const covered = covers.map(({ sheet }) => sheet)
  const painted = changedPositions(previous.beads, beads).filter((at) => beads[at.row]?.[at.column] !== undefined && !covered.some((cover) => frameContains(cover, at)))
  const areas = previous.areas && painted.reduce(grownAreas, previous.areas)
  return { beads, touch: previous.touch, areas, ...(previous.uncounted ? { uncounted: true as const } : {}) }
}

/** The one box round every bead that shows: none where none does. */
function boxRound(beads: BeadMap): Rect[] {
  const bounds = beadBounds(beads)
  return bounds ? [bounds] : []
}

function grownAreas(areas: Rect[], at: GridPosition): Rect[] {
  const index = areas.findIndex((area) => reaches(area, at, AREA_REACH))
  if (index === -1) return [...areas, { row: at.row, column: at.column, rows: 1, columns: 1 }]
  if (frameContains(areas[index], at)) return areas
  return areas.map((area, i) => (i === index ? holding(area, at) : area))
}

function reaches(box: Rect, at: GridPosition, reach: number): boolean {
  return frameContains({ row: box.row - reach, column: box.column - reach, rows: box.rows + 2 * reach, columns: box.columns + 2 * reach }, at)
}

/** The smallest rectangle round `box` and `at`. */
function holding(box: Rect, at: GridPosition): Rect {
  const top = Math.min(box.row, at.row)
  const left = Math.min(box.column, at.column)
  const bottom = Math.max(box.row + box.rows, at.row + 1)
  const right = Math.max(box.column + box.columns, at.column + 1)
  return { row: top, column: left, rows: bottom - top, columns: right - left }
}
