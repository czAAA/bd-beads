import type { FrameRef } from '../domain/grid'
import type { Layered } from '../domain/layerRecord'
import { frameScale } from '../domain/layerWeave'
import type { ThreadCorner } from '../domain/rowThread'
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
  /** Where threads lie close together in a bead and part outside it. */
  cornerTogether: 6,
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
  /** Where one piece of the drawing ends and the next starts, on top of it; none where it is all one. */
  cuts?: number[]
}

/** `middle` is halfway between two corners. */
interface LinePoint extends Point {
  middle?: true
}

function rounded(corners: readonly Point[], radius: number): LinePoint[] {
  const points: LinePoint[] = [corners[0]!]
  const steps = Math.max(2, Math.ceil(radius / 2))
  for (let at = 1; at < corners.length - 1; at += 1) {
    const [before, corner, after] = [corners[at - 1]!, corners[at]!, corners[at + 1]!]
    const [into, out] = [Math.hypot(corner.x - before.x, corner.y - before.y), Math.hypot(after.x - corner.x, after.y - corner.y)]
    points.push({ x: (before.x + corner.x) / 2, y: (before.y + corner.y) / 2, middle: true })
    const by = Math.min(radius, into / 2, out / 2)
    if (by < 0.2) {
      points.push(corner)
      continue
    }
    const start = { x: corner.x + ((before.x - corner.x) * by) / into, y: corner.y + ((before.y - corner.y) * by) / into }
    const end = { x: corner.x + ((after.x - corner.x) * by) / out, y: corner.y + ((after.y - corner.y) * by) / out }
    for (let step = 0; step <= steps; step += 1) {
      const [t, rest] = [step / steps, 1 - step / steps]
      points.push({ x: rest * rest * start.x + 2 * t * rest * corner.x + t * t * end.x, y: rest * rest * start.y + 2 * t * rest * corner.y + t * t * end.y })
    }
  }
  return corners.length > 1 ? [...points, corners.at(-1)!] : points
}

export function threadLine(project: Layered, ref: FrameRef, surface: SurfaceView, path: ThreadPath, needleScale: number): ThreadLine {
  const [across, down, origin] = [surface.gridDirection(1, 0, ref), surface.gridDirection(0, 1, ref), surface.beadToPoint(path.from.position, ref)]
  const px = CELL_SIZE_PX * surface.zoom * frameScale(project, ref)
  const scale = Math.max(LEAST_SCALE, Math.min(1, surface.zoom))
  const shown = ({ x, y, px: beside = { x: 0, y: 0 } }: ThreadCorner): Point => {
    const [u, v] = [(x - path.from.x) * px + beside.x * scale, (y - path.from.y) * px + beside.y * scale]
    return { x: origin.x + across.x * u + down.x * v, y: origin.y + across.y * u + down.y * v }
  }
  const radius = (path.together ? THREAD_PX.cornerTogether : THREAD_PX.corner) * scale
  let far = 0
  const stretches = path.stretches.map((corners) =>
    rounded(corners.map(shown), radius).map((point, at, points) => {
      const before = points[at - 1]
      if (before) far += Math.hypot(point.x - before.x, point.y - before.y)
      return { ...point, far }
    }),
  )
  const cuts = path.together && [0, ...stretches.flat().filter(({ middle }) => middle).map((point) => point.far), far]
  return { stretches, total: Math.max(0, far - (path.endsWithin ? THREAD_PX.lead * needleScale : 0)), scale, cuts }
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

/** How far a piece reaches back over the one before, in px: its case, so no gap shows there, and its thread past that. */
const REACH_BACK = { case: 1, thread: 2 } as const

function traceThread(context: DrawingContext, { stretches }: ThreadLine, from: number, to: number): void {
  context.beginPath()
  for (const points of stretches) {
    const [starts, ends] = [Math.max(from, points[0]!.far), Math.min(to, points.at(-1)!.far)]
    if (starts > ends) continue
    for (const [at, point] of [pointOn(points, starts), ...points.filter(({ far }) => far > starts && far < ends), pointOn(points, ends)].entries()) {
      if (at === 0) context.moveTo(point.x, point.y)
      else context.lineTo(point.x, point.y)
    }
  }
}

export function drawThread(context: DrawingContext, line: ThreadLine, share: number, needleScale: number, theme: ProjectTheme): void {
  const far = line.total * share
  const cuts = line.cuts ?? [0, Infinity]
  context.save()
  context.setLineDash([])
  context.lineJoin = 'round'
  // Piece by piece, each with its own case: where the thread crosses itself, the later one lies on top.
  for (const [at, from] of cuts.slice(0, -1).entries()) {
    if (from > far) break
    context.lineCap = at === 0 ? 'round' : 'butt'
    for (const [color, width, back] of [
      [theme.markerCase, THREAD_PX.width + THREAD_PX.case * 2, REACH_BACK.case],
      [theme.thread, THREAD_PX.width, REACH_BACK.thread],
    ] as const) {
      context.strokeStyle = color
      context.lineWidth = width * line.scale
      traceThread(context, line, Math.max(0, from - back), Math.min(far, cuts[at + 1]!))
      context.stroke()
    }
  }
  context.restore()
  drawNeedleBody(context, needleOnThread(line, share, needleScale), theme)
}
