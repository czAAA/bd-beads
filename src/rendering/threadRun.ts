import type { FrameRef } from '../domain/grid'
import type { Layered } from '../domain/layerRecord'
import { frameScale } from '../domain/layerWeave'
import type { ThreadPath } from '../domain/threadPath'
import type { DrawingContext, ProjectTheme } from './beadLook'
import { CELL_SIZE_PX } from './cellSize'
import { drawNeedleBody, type Needle } from './needle'
import type { SurfaceView } from './surfaceView'

// The needle going through the current row with the thread behind it (ticket 1519; BeadBoard card, Current row marks),
// in viewport px.

type Point = { x: number; y: number }

/** @internal A test counts the needle's lead by it. */
export const THREAD_PX = {
  width: 2.5,
  /** Of the case color, on each side. */
  case: 1.25,
  corner: 3.5,
  /** From where the thread holds to the needle's point, at its scale 1. */
  lead: 20,
  /** How far ahead the needle looks for the way it points. */
  ahead: 12,
} as const

/** Of the zoom, but never thinner than this nor thicker than at 100%. */
const LEAST_SCALE = 0.5

/** `share` is how much of the way the thread has gone, 0 to 1. */
export interface RowThread {
  path: ThreadPath
  share: number
}

/** Points with how far along the thread each lies, the corners rounded. */
export interface ThreadLine {
  stretches: (Point & { far: number })[][]
  /** How far the thread goes: to the way's end, or a needle short of it. */
  total: number
  scale: number
}

function rounded(corners: readonly Point[], radius: number): Point[] {
  const points = [corners[0]!]
  for (let at = 1; at < corners.length - 1; at += 1) {
    const [before, corner, after] = [corners[at - 1]!, corners[at]!, corners[at + 1]!]
    const [into, out] = [Math.hypot(corner.x - before.x, corner.y - before.y), Math.hypot(after.x - corner.x, after.y - corner.y)]
    const by = Math.min(radius, into / 2, out / 2)
    if (by < 0.2) {
      points.push(corner)
      continue
    }
    const start = { x: corner.x + ((before.x - corner.x) * by) / into, y: corner.y + ((before.y - corner.y) * by) / into }
    const end = { x: corner.x + ((after.x - corner.x) * by) / out, y: corner.y + ((after.y - corner.y) * by) / out }
    points.push(start, { x: (start.x + end.x + 2 * corner.x) / 4, y: (start.y + end.y + 2 * corner.y) / 4 }, end)
  }
  return corners.length > 1 ? [...points, corners.at(-1)!] : points
}

export function threadLine(project: Layered, ref: FrameRef, surface: SurfaceView, path: ThreadPath, needleScale: number): ThreadLine {
  const [across, down, origin] = [surface.gridDirection(1, 0, ref), surface.gridDirection(0, 1, ref), surface.beadToPoint(path.from.position, ref)]
  const px = CELL_SIZE_PX * surface.zoom * frameScale(project, ref)
  const shown = ({ x, y }: Point): Point => {
    const [u, v] = [(x - path.from.x) * px, (y - path.from.y) * px]
    return { x: origin.x + across.x * u + down.x * v, y: origin.y + across.y * u + down.y * v }
  }
  const scale = Math.max(LEAST_SCALE, Math.min(1, surface.zoom))
  let far = 0
  const stretches = path.stretches.map((corners) =>
    rounded(corners.map(shown), THREAD_PX.corner * scale).map((point, at, points) => {
      const before = points[at - 1]
      if (before) far += Math.hypot(point.x - before.x, point.y - before.y)
      return { ...point, far }
    }),
  )
  return { stretches, total: Math.max(0, far - (path.endsWithin ? THREAD_PX.lead * needleScale : 0)), scale }
}

/** The stretch `far` along is on: at the end of one it is still that one's. */
function stretchAt({ stretches }: ThreadLine, far: number): (Point & { far: number })[] {
  return stretches.find((points) => points.at(-1)!.far >= far) ?? stretches.at(-1)!
}

function pointOn(points: readonly (Point & { far: number })[], far: number): Point {
  const at = points.findIndex((point) => point.far >= far)
  if (at <= 0) return at === 0 ? points[0]! : points.at(-1)!
  const [from, to] = [points[at - 1]!, points[at]!]
  const share = (far - from.far) / (to.far - from.far || 1)
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
}

export function threadHead(line: ThreadLine, share: number): Point {
  const far = line.total * share
  return pointOn(stretchAt(line, far), far)
}

/** At the thread's end, pointing the way it goes on, or the way it came where that is its end. @internal A test asks
 * where its point is. */
export function needleOnThread(line: ThreadLine, share: number, scale: number): Needle {
  const far = line.total * share
  const points = stretchAt(line, far)
  const [head, end] = [pointOn(points, far), points.at(-1)!.far]
  const [from, to] = [pointOn(points, Math.min(far, end - 1)), pointOn(points, Math.min(end, far + THREAD_PX.ahead * scale))]
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const along = { x: (to.x - from.x) / long, y: (to.y - from.y) / long }
  const lead = THREAD_PX.lead * scale
  return { tip: { x: head.x + along.x * lead, y: head.y + along.y * lead }, along, scale }
}

export function drawThread(context: DrawingContext, line: ThreadLine, share: number, needleScale: number, theme: ProjectTheme): void {
  const far = line.total * share
  context.save()
  context.setLineDash([])
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const [color, width] of [[theme.markerCase, THREAD_PX.width + THREAD_PX.case * 2], [theme.thread, THREAD_PX.width]] as const) {
    context.strokeStyle = color
    context.lineWidth = width * line.scale
    context.beginPath()
    for (const points of line.stretches) {
      if (points[0]!.far > far) break
      context.moveTo(points[0]!.x, points[0]!.y)
      for (const point of points.slice(1)) {
        if (point.far > far) break
        context.lineTo(point.x, point.y)
      }
      if (points.at(-1)!.far > far) {
        const head = pointOn(points, far)
        context.lineTo(head.x, head.y)
      }
    }
    context.stroke()
  }
  context.restore()
  drawNeedleBody(context, needleOnThread(line, share, needleScale), theme)
}
