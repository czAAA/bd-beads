import type { FrameRef } from '../domain/grid'
import { frameById, type Layered } from '../domain/layerRecord'
import { isPair } from '../domain/frameShape'
import { trimmedArea } from './chartPageKey'
import { A4_PORTRAIT, areaRegion, mm, PRINT_MARGIN, wholeArea, type PageSize } from './printPlan'

// Worked out without a canvas, in page px at 150 dpi, like the rest of the print layout.

/** `print-cover-board`. @internal The token test holds it to the token. */
export const COVER_BOARD = mm(186)
/** `print-cover-pad`. @internal The token test holds it to the token. */
export const COVER_PAD = mm(8)

interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface CoverPageLayout {
  board: Box
  /** `piece` is where the beads' own top-left corner lands and how far they reach. */
  zoom: number
  piece: Box
  /** In the whole displayed Schema, at zoom 1. */
  start: { x: number; y: number }
  /** A pair of earrings drawn as two pieces, the second stepped off the first's line; none for any other piece. */
  halves?: { box: Box; start: { x: number; y: number } }[]
}

/** As a share of the piece's extent across the pair: a staggered hang, as a product shot lays two earrings. */
const PAIR_STEP = 0.1

/** The board is at least `print-cover-board` tall, and `boardHeight` when the footer leaves more room. */
export function coverPageLayout(project: Layered, ref: FrameRef, page: PageSize = A4_PORTRAIT, top = PRINT_MARGIN, boardHeight = COVER_BOARD): CoverPageLayout {
  const board = { x: PRINT_MARGIN, y: top, width: page.width - PRINT_MARGIN * 2, height: Math.max(COVER_BOARD, boardHeight) }
  const trimmed = areaRegion(project, trimmedArea(project, ref), ref)
  const frame = frameById(project, ref)
  const paired = !!frame && isPair(frame)
  // A pair lies side by side across the page, or one over the other once turned a quarter.
  const across = !paired || (frame.quarterTurns ?? 0) % 2 === 0
  const [stepX, stepY] = paired ? (across ? [0, PAIR_STEP] : [PAIR_STEP, 0]) : [0, 0]
  const zoom = Math.min((board.width - COVER_PAD * 2) / (trimmed.width * (1 + stepX)), (board.height - COVER_PAD * 2) / (trimmed.height * (1 + stepY)))
  const width = trimmed.width * zoom * (1 + stepX)
  const height = trimmed.height * zoom * (1 + stepY)
  const piece = { x: board.x + (board.width - width) / 2, y: board.y + (board.height - height) / 2, width, height }
  const start = { x: trimmed.x, y: trimmed.y }
  if (!paired) return { board, zoom, piece, start }
  // Cut where the whole Frame's middle is, between the earrings, so a pair edited unevenly is not cut off-centre.
  const whole = areaRegion(project, wholeArea(project, ref), ref)
  const [from, size, whole0, wholeSize] = across ? [trimmed.x, trimmed.width, whole.x, whole.width] : [trimmed.y, trimmed.height, whole.y, whole.height]
  const cut = Math.min(from + size, Math.max(from, whole0 + wholeSize / 2))
  const extents = [cut - from, from + size - cut]
  const halves = [0, 1].map((index) => {
    const along = extents[index]! * zoom
    const behind = index === 0 ? 0 : extents[0]! * zoom
    const step = index === 0 ? 0 : (across ? trimmed.height * zoom * stepY : trimmed.width * zoom * stepX)
    return {
      box: across ? { x: piece.x + behind, y: piece.y + step, width: along, height: trimmed.height * zoom } : { x: piece.x + step, y: piece.y + behind, width: trimmed.width * zoom, height: along },
      start: across ? { x: from + (index === 0 ? 0 : extents[0]!), y: trimmed.y } : { x: trimmed.x, y: from + (index === 0 ? 0 : extents[0]!) },
    }
  })
  return { board, zoom, piece, start, halves }
}
