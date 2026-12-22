import type { FrameSheet } from './canvas'
import { keyOf } from './frameLayout'
import { frameLayoutOf, settingsOf, type FrameShapeId } from './frameShape'
import type { GridPosition } from './grid'

/** The Frame is one face of a larger piece. The piece's counts are the face's times its faces, and the beads that
 * join its parts. */
export interface PieceFace {
  faces: number
  parts: number
  total: number
}

/** By the beads a side of the piece's parts: its Edge Beads and Hinge Beads are of the face's bead, its Triangle
 * Tips and Hinge Pins 15/0 rocailles. */
interface JoinBeads {
  id: 'edgeBeads' | 'hingeBeads' | 'tips' | 'hingePins'
  count: number
  /** Where it is not the face's bead. */
  size?: '15/0'
}

interface PieceRule extends Omit<PieceFace, 'total'> {
  joins: (side: number) => JoinBeads[]
}

/** A Kaleidocycle's, each a Strip of four triangles. Its joins as the Kali Primer shows them at 9 a side: 8 Edge
 * Beads on each Tetra side, two half-Hinge rows of 7 a Strip, a 15/0 at each triangle tip, and 8 Hinge Pins on each
 * of the 6 Hinges (one between every other pair of Hinge Beads, one at each end). */
const TETRAS = 6
const TETRA_SIDES = 6
const HALF_HINGE_ROWS = 2
const TRIANGLES = TETRAS * 4
const TRIANGLE_TIPS = 3
/** Three Mirror pairs and three ring joins. */
const HINGES = 6
const KALEIDOCYCLE: PieceRule = {
  faces: 4,
  parts: 6,
  joins: (side) => [
    { id: 'edgeBeads', count: TETRAS * TETRA_SIDES * (side - 1) },
    { id: 'hingeBeads', count: TETRAS * HALF_HINGE_ROWS * (side - 2) },
    { id: 'tips', count: TRIANGLES * TRIANGLE_TIPS, size: '15/0' },
    { id: 'hingePins', count: HINGES * (side - 1), size: '15/0' },
  ],
}

const PIECE_FACES: Partial<Record<FrameShapeId, PieceRule>> = { kaleidocycle: KALEIDOCYCLE }

/** None where the Frame is the whole piece. */
export function pieceFaceOf(shape: FrameShapeId | undefined): PieceFace | undefined {
  const rule = shape && PIECE_FACES[shape]
  return rule ? { faces: rule.faces, parts: rule.parts, total: rule.faces * rule.parts } : undefined
}

/** Every face beaded like this one, and its joins. */
export interface WholePiece {
  /** The faces' beads. */
  triangles: number
  /** Each its own line. */
  joins: readonly JoinBeads[]
  /** The faces' and the joins' that are not 15/0s. */
  beads: number
  /** The 15/0s. */
  small: number
}

/** None where the Frame is the whole piece. */
export function wholePieceOf(frame: Pick<FrameSheet, 'shape' | 'settings'>, faceBeads: number): WholePiece | undefined {
  const rule = frame.shape && PIECE_FACES[frame.shape]
  const side = settingsOf(frame)?.partSize
  if (!rule || side === undefined) return undefined
  const joins = rule.joins(side)
  const triangles = rule.faces * faceBeads
  const sum = (small: boolean) => joins.filter(({ size }) => (size !== undefined) === small).reduce((total, { count }) => total + count, 0)
  return { triangles, joins, beads: triangles + sum(false), small: sum(true) }
}

/** Two where the layout's back is beaded as the face's mirror (a Star), but one for a bead on both, a tip; none
 * where the Frame is all its piece shows. */
export function backBeadsAt(frame: Parameters<typeof frameLayoutOf>[0]): ((position: GridPosition) => number) | undefined {
  const layout = frame.shape ? frameLayoutOf(frame) : undefined
  if (!layout?.back) return undefined
  const shared = new Set(layout.back.shared.map((index) => keyOf(layout.positions[index]!)))
  return (position) => (shared.has(keyOf(position)) ? 1 : 2)
}
