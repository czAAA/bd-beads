import type { FrameEdge } from './frame'

/** How near the canvas box's edge a Select drag by a finger or a Pencil must end to have slid off the glass, and how
 * near it the finger coming back must land to pick the drag back up. */
const OFF_THE_GLASS_PX = 24
const BACK_ON_THE_GLASS_PX = 48
const BACK_ON_THE_GLASS_MS = 1000

interface Point {
  x: number
  y: number
}

interface Box {
  width: number
  height: number
}

/** A drag that slid off the glass: `at` in ms, and the Selection it left. */
export interface SlidOff {
  pointerType: string
  edges: FrameEdge[]
  at: number
  selection: object
}

/** On a tablet a finger or a Pencil cannot go past the canvas box's edge, the glass's. */
export function onGlass(pointerType: string): boolean {
  return pointerType === 'touch' || pointerType === 'pen'
}

function edgesNear({ x, y }: Point, { width, height }: Box, px: number): FrameEdge[] {
  const distances: Record<FrameEdge, number> = { left: x, top: y, right: width - x, bottom: height - y }
  return (Object.keys(distances) as FrameEdge[]).filter((edge) => distances[edge] <= px)
}

/** The edges a drag ending at `point` slid off; none for a mouse. */
export function edgesSlidOff(pointerType: string, point: Point, box: Box): FrameEdge[] {
  return onGlass(pointerType) ? edgesNear(point, box, OFF_THE_GLASS_PX) : []
}

/** Whether a press is the finger coming back onto the glass. */
export function isBackOnTheGlass(left: SlidOff, press: { pointerType: string; point: Point; at: number; selection: object | undefined }, box: Box): boolean {
  return (
    press.pointerType === left.pointerType &&
    press.at - left.at <= BACK_ON_THE_GLASS_MS &&
    press.selection === left.selection &&
    edgesNear(press.point, box, BACK_ON_THE_GLASS_PX).some((edge) => left.edges.includes(edge))
  )
}
