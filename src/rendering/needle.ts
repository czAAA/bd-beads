import type { DrawingContext, ProjectTheme } from './beadLook'

// The needle at the current row's first bead (ticket 1512; BeadBoard card, Current row marks), in viewport px. Its
// sizes are those at the sheet's scale 1.

type Point = { x: number; y: number }

/** `reach` is from the point back to the end of the thread. */
export const NEEDLE_PX = { off: 2, body: 24, reach: 32, halfWidth: 5, thread: 1.75, edge: 1.25, eyeSlit: 1.2 } as const
/** Between the end of the thread and a row number. */
const NUMBER_ROOM_PX = 3
/** Of its size, the needle over or under a sheet's Frame lying sideways: the band there is too low for the whole of it. */
export const SIDEWAYS_NEEDLE_SHARE = 0.53
/** The bead pitch on screen a tablet's expanded needle is whole from. */
const WHOLE_NEEDLE_PITCH_PX = 28

/** Of a tablet's expanded needle, which follows the bead. */
export function needleScaleAt(pitch: number): number {
  return Math.min(1, Math.max(SIDEWAYS_NEEDLE_SHARE, pitch / WHOLE_NEEDLE_PITCH_PX))
}

export interface Needle {
  tip: Point
  /** The unit vector the way the row goes. */
  along: Point
  scale: number
}

/** `back` needle px behind the point and `off` to its side. */
function from({ tip, along, scale }: Needle, back: number, off = 0): Point {
  return { x: tip.x - (along.x * back + along.y * off) * scale, y: tip.y - (along.y * back - along.x * off) * scale }
}

export function needleEnd(needle: Needle): Point {
  return from(needle, NEEDLE_PX.reach)
}

/** Whether it lies over a box, `x` and `y` its centre. */
export function needleCovers(needle: Needle, { x, y, width, height }: { x: number; y: number; width: number; height: number }): boolean {
  const corners = [from(needle, 0, -NEEDLE_PX.halfWidth), from(needle, NEEDLE_PX.reach, NEEDLE_PX.halfWidth)]
  const xs = corners.map((corner) => corner.x)
  const ys = corners.map((corner) => corner.y)
  return Math.min(...xs) < x + width / 2 && Math.max(...xs) > x - width / 2 && Math.min(...ys) < y + height / 2 && Math.max(...ys) > y - height / 2
}

/** How much further than its line's `gap` a row number stands off the Frame's box, clear of a needle whose point is
 * `raise` px from the beads. */
export function needleRoom({ scale, raise, outset, gap }: { scale: number; raise: number; outset: number; gap: number }): number {
  return Math.max(0, raise + (NEEDLE_PX.off + NEEDLE_PX.reach + NUMBER_ROOM_PX) * scale - outset - gap)
}

/** The needle `bead-outline` in an edge of the case color, behind it a curl of thread in the same. */
export function drawNeedle(context: DrawingContext, needle: Needle, theme: ProjectTheme): void {
  const { scale } = needle
  const at = (back: number, off = 0) => from(needle, back, off)
  context.save()
  context.setLineDash([])
  context.lineCap = 'round'
  context.lineJoin = 'round'

  const [eye, first, second, end] = [at(20), at(23, -8), at(27, 7), at(NEEDLE_PX.reach, 1)]
  for (const [color, width] of [[theme.markerCase, NEEDLE_PX.thread + 2], [theme.thread, NEEDLE_PX.thread]] as const) {
    context.strokeStyle = color
    context.lineWidth = width * scale
    context.beginPath()
    context.moveTo(eye.x, eye.y)
    context.bezierCurveTo(first.x, first.y, second.x, second.y, end.x, end.y)
    context.stroke()
  }
  context.restore()
  drawNeedleBody(context, needle, theme)
}

export function drawNeedleBody(context: DrawingContext, needle: Needle, theme: ProjectTheme): void {
  const { scale } = needle
  const at = (back: number, off = 0) => from(needle, back, off)
  context.save()
  context.setLineDash([])
  context.lineCap = 'round'
  context.lineJoin = 'round'

  const [point, upper, heel, round, lower, under] = [at(0), at(9, 1.5), at(21, 2.2), at(NEEDLE_PX.body), at(21, -2.2), at(9, -1.5)]
  context.beginPath()
  context.moveTo(point.x, point.y)
  context.lineTo(upper.x, upper.y)
  context.lineTo(heel.x, heel.y)
  context.quadraticCurveTo(round.x, round.y, lower.x, lower.y)
  context.lineTo(under.x, under.y)
  context.closePath()
  context.strokeStyle = theme.markerCase
  context.lineWidth = 2 * NEEDLE_PX.edge * scale
  context.stroke()
  context.fillStyle = theme.outline
  context.fill()

  const [slitFrom, slitTo] = [at(17.5), at(21)]
  context.strokeStyle = theme.markerCase
  context.lineWidth = NEEDLE_PX.eyeSlit * scale
  context.beginPath()
  context.moveTo(slitFrom.x, slitFrom.y)
  context.lineTo(slitTo.x, slitTo.y)
  context.stroke()
  context.restore()
}

export interface NumberLine {
  from: number
  to: number
  y: number
}

export function drawNumberLine(context: DrawingContext, { from: start, to, y }: NumberLine, theme: ProjectTheme): void {
  context.save()
  context.setLineDash([])
  context.lineCap = 'butt'
  for (const [color, width] of [[theme.markerCase, 3.5], [theme.marker, 1.5]] as const) {
    context.strokeStyle = color
    context.lineWidth = width
    context.beginPath()
    context.moveTo(start, y)
    context.lineTo(to, y)
    context.stroke()
  }
  context.restore()
}
