import { colorAt } from './canvas'
import { nearestQuarterTurn } from './canvasOrientation'
import { frameGeometryOf } from './frameGeometryOf'
import type { FrameRef, GridPosition } from './grid'
import { beadsOfLayer, frameById, type Layered } from './layerRecord'
import { frameRowOrder, rowProgressOf } from './rowProgress'
import { frameAngleOf } from './table'

/** Where the current pass starts (ticket 1512). */
export interface PassStart {
  pass: number
  /** The first bead the Word chart lists for it, from the same Row order: an empty position is not one. */
  position: GridPosition
  kind: 'row' | 'round' | 'strand' | 'loop'
  /** A grid's row is picked up along the Frame's own columns, on (1) or back (-1). */
  along?: 1 | -1
  /** A Custom frame's pass goes on to this bead; none for a pass of one. */
  next?: GridPosition
  /** Every bead of the pass. */
  beads: readonly GridPosition[]
}

/** None for a join, a pass with no bead, or once every pass is done. */
export function passStartOf(project: Layered, ref: FrameRef): PassStart | undefined {
  if (!frameById(project, ref)) return undefined
  const order = frameRowOrder(project, ref)
  const pass = rowProgressOf(project, ref)
  const step = order.stepOf?.(pass)
  if (pass >= order.count || step?.kind === 'join') return undefined
  const beadMap = beadsOfLayer(project, ref)!
  const beads = (order.wordsOf?.(pass) ?? order.positionsOf(pass)).filter(({ row, column }) => colorAt(beadMap, row, column) !== null)
  const [position, next] = beads
  if (!position) return undefined
  const start = { pass, position, beads, kind: step?.kind ?? ('row' as const) }
  if (order.backwardOf) return { ...start, along: order.backwardOf(pass) ? -1 : 1 }
  return { ...start, ...(next ? { next } : {}) }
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
