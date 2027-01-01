import type { FrameRef } from './grid'
import { frameIdOf, framesOf, type Layered } from './layerRecord'
import { boxGrown, frameBoxesOf, MARGIN, MARGIN_TOP, type FrameBoxes, type SheetBox } from './sheets'
import type { Project } from './project'
import type { TablePoint } from './table'

// Two Frames keep the top's margin each on every side between them, though a sheet is that wide only on the side on
// top: so no turn of the Table, the Canvas or a Frame can make two sheets meet. In mm on the Table, so the rule holds
// wherever the Frames lie.

/** In bead positions: float noise, and a centre as a file rounds it. */
const NEAR = 1e-5

/** What no other Frame's may overlap. */
export function roomBoxOf({ frame, step }: FrameBoxes): SheetBox {
  return boxGrown(frame, step, MARGIN_TOP)
}

/** The widest margin, in their own bead positions, both could have with their sheets clear; negative where the Frames
 * themselves overlap. */
function roomBetween(a: FrameBoxes, b: FrameBoxes): number {
  const across = Math.max(b.frame.left - a.frame.right, a.frame.left - b.frame.right) / (a.step.x + b.step.x)
  const down = Math.max(b.frame.top - a.frame.bottom, a.frame.top - b.frame.bottom) / (a.step.y + b.step.y)
  return Math.max(across, down)
}

/** What a change of `ref` leaves between it and `other`. Frames a Project saved before the fifth position holds closer
 * come no closer than they are; those that met even then are let be. */
function roomKept(before: Layered | undefined, ref: FrameRef, other: FrameRef): number {
  const [own, its] = [before && frameBoxesOf(before, ref), before && frameBoxesOf(before, other)]
  if (!own || !its) return MARGIN_TOP
  const room = roomBetween(own, its)
  return room < MARGIN - NEAR ? -Infinity : Math.min(MARGIN_TOP, room)
}

/** None while it is clear of all, or for a Frame the Project lacks. With `before`, those the change brought it too
 * close to. `room` is what each keeps, in bead positions. */
export function framesMet(project: Layered, ref: FrameRef, { before, room = MARGIN_TOP }: { before?: Layered; room?: number } = {}): FrameRef[] {
  const own = frameBoxesOf(project, ref)
  if (!own || framesOf(project).length < 2) return []
  return framesOf(project).map(frameIdOf).filter((other) => other !== ref && roomBetween(own, frameBoxesOf(project, other)!) < (before ? roomKept(before, ref, other) : room) - NEAR)
}

export function frameMet(project: Layered, ref: FrameRef): FrameRef | undefined {
  return framesMet(project, ref)[0]
}

/** `step(k)` is the change `k` of `steps` along. The whole change where it meets no Frame; else the last step before
 * the first that meets one, or `before` itself. */
export function stoppedShort(before: Project, ref: FrameRef, steps: number, step: (k: number) => Project): Project {
  const meets = (project: Project) => framesMet(project, ref, { before }).length > 0
  const whole = step(steps)
  if (!meets(whole)) return whole
  let last = before
  for (let k = 1; k < steps; k += 1) {
    const next = step(k)
    if (meets(next)) return last
    last = next
  }
  return last
}

/** In mm on the Table: the whole move, or as far as it comes too close to the first Frame in its path. */
export function stoppedMoveAt(project: Project, ref: FrameRef, delta: TablePoint): TablePoint {
  const own = frameBoxesOf(project, ref)
  if (!own || framesOf(project).length < 2) return delta
  let first = 1
  for (const frame of framesOf(project)) {
    const id = frameIdOf(frame)
    if (id === ref) continue
    const room = roomKept(project, ref, id)
    if (room === -Infinity) continue
    const boxes = frameBoxesOf(project, id)!
    const [mine, its] = [boxGrown(own.frame, own.step, room), boxGrown(boxes.frame, boxes.step, room)]
    // The times, as shares of the move, at which the two overlap along each axis: where both do, they meet.
    const along = (low: number, high: number, from: number, to: number, by: number): [number, number] => {
      if (by === 0) return from < high - NEAR && low < to - NEAR ? [-Infinity, Infinity] : [Infinity, -Infinity]
      const [a, b] = [(low - to) / by, (high - from) / by]
      return a < b ? [a, b] : [b, a]
    }
    const [x, y] = [along(its.left, its.right, mine.left, mine.right, delta.x), along(its.top, its.bottom, mine.top, mine.bottom, delta.y)]
    const [enter, leave] = [Math.max(x[0], y[0]), Math.min(x[1], y[1])]
    // Clear as it starts, so a touch already there reads as 0, give or take float noise.
    if (enter < leave && enter >= -NEAR && enter < first) first = Math.max(0, enter)
  }
  return { x: delta.x * first, y: delta.y * first }
}
