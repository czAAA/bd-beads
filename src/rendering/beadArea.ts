import type { Weave } from '../domain/weave'
import { boxLoop, cutCorners, grownLoop, outlineOf, type Loop } from './areaOutline'
import type { ProjectTheme } from './beadLook'
import { drawnCornerOf, folded, inLayer, raisedBy, turnedCornerOf, type PassCell, type Turn } from './passCells'
import { joinedTouching } from './touchingCells'

/** The outline round it on a grid, upright or turned; a Custom frame's beads lie at their panels' angles and have no
 * simple outline, so its beads one by one. */
export interface BeadArea {
  outline: Loop[]
  beads: TurnedCell[]
}

type TurnedCell = PassCell & { turned: Turn & { radius: number } }

export function beadAreaOf(cells: readonly PassCell[]): BeadArea {
  const lying = cells.map(folded)
  // Color plays no part in the shape; joined into lines first, the outline is traced from far fewer boxes.
  const upright = joinedTouching(lying.filter((cell) => !cell.turned).map((cell) => ({ ...cell, color: null })))
  return { outline: outlineOf(upright), beads: lying.filter((cell): cell is TurnedCell => !!cell.turned) }
}

/** `by` px larger than its beads' boxes, each corner cut for the one drawn there, in `edges`. */
export function loopsOf({ outline, beads }: BeadArea, by: number, weave: Weave, theme: ProjectTheme, edges?: number): Loop[] {
  const corner = drawnCornerOf(weave, by, theme)
  return [
    ...outline.map((loop) => cutCorners(grownLoop(loop, by), corner, edges)),
    ...beads.map((bead) => {
      const grown = raisedBy(bead, by)
      return inLayer(grown.turned, cutCorners(boxLoop(grown), turnedCornerOf(grown, theme), edges))
    }),
  ]
}
