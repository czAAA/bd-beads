import { nearestQuarterTurn } from './canvasOrientation'
import { frameGeometryOf } from './frameGeometryOf'
import type { FrameRef, GridPosition } from './grid'
import { frameById, type Layered } from './layerRecord'
import { pickUpOf, type PickUp } from './pickUp'
import { frameRowOrder } from './rowProgress'
import { frameAngleOf } from './table'

export interface PassStart {
  pass: number
  /** The first bead on the needle (`pickUpOf`): an empty position is not one. */
  position: GridPosition
  kind: PickUp['kind']
  /** A grid's row is picked up along the Frame's own columns, on (1) or back (-1). */
  along?: 1 | -1
  /** A Custom frame's pass goes on to this bead; none for a pass of one. */
  next?: GridPosition
  /** The painted beads of the pass, `position` the first. */
  beads: readonly GridPosition[]
}

/** None for a join, a pass with no bead, or once every pass is done. */
export function passStartOf(project: Layered, ref: FrameRef): PassStart | undefined {
  const pickUp = pickUpOf(project, ref)
  if (!pickUp) return undefined
  const { pass, kind } = pickUp
  const order = frameRowOrder(project, ref)
  const beads = pickUp.groups.flatMap(({ color, positions }) => (color === null ? [] : positions))
  const [position, second] = beads
  if (!position) return undefined
  // Along a stacked row is the way to the next stack's bead in the same row.
  const next = pickUp.stitches ? beads.find(({ row, column }) => row === position.row && column !== position.column) : second
  const start = { pass, position, beads, kind }
  // A Custom frame's pass goes to its next bead; one of a single bead keeps the way its row is worked.
  const along = (order.backwardOf?.(pass) ?? false) !== (pickUp.fromChartEnd === true) ? -1 : 1
  if (!order.stepOf) return { ...start, along }
  if (next) return { ...start, next }
  return along === -1 ? { ...start, along } : start
}

export type StartSide = 'left' | 'top' | 'right' | 'bottom'

/** A quarter turn clockwise takes each to the next. */
const SIDES: readonly StartSide[] = ['left', 'top', 'right', 'bottom']

/** The end of the current row or strand as seen on screen, the Table turn's quarters too; none for a round, which has
 * no end, nor where `passStartOf` has none. */
export function startSideOf(project: Layered, ref: FrameRef): StartSide | undefined {
  const start = passStartOf(project, ref)
  if (!start || start.kind === 'round') return undefined
  // Drawn turned by its angle less its own quarters, which where its beads lie already holds.
  const drawn = nearestQuarterTurn(frameAngleOf(project, ref)) / 90 - (frameById(project, ref)!.quarterTurns ?? 0)
  return SIDES[(((sideInLayer(project, ref, start) + drawn) % 4) + 4) % 4]!
}

/** Where the Frame's beads lie, its own quarter turns counted, by its place in `SIDES`. */
function sideInLayer(project: Layered, ref: FrameRef, { along, kind, position, next }: PassStart): number {
  const turns = frameById(project, ref)!.quarterTurns ?? 0
  // A grid's row lies along its own columns, and a strand hangs down its own rows.
  if (along) return (along === 1 ? 0 : 2) + turns
  if (kind === 'strand') return 1 + turns
  // A loop goes from its left base bead round to its right one.
  if (kind === 'loop' || !next) return turns
  const geometry = frameGeometryOf(project, ref)
  const [from, to] = [geometry.place(position)!.box, geometry.place(next)!.box]
  const [across, down] = [to.x - from.x, to.y - from.y]
  if (Math.abs(across) >= Math.abs(down)) return across >= 0 ? 0 : 2
  return down > 0 ? 1 : 3
}
