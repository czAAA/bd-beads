import type { FrameRef } from './grid'
import { frameIdOf, framesOf, type Layered } from './layerRecord'
import { boxesMeet, frameBoxesOf } from './sheets'
import type { Project } from './project'
import type { TablePoint } from './table'

// A Frame plus its keep-out margin never touches another Frame plus its margin. Each sheet is a rectangle on the Table
// in mm, so the rule holds wherever the Frames lie.

/** None while it is clear of all, or for a Frame the Project lacks. */
export function framesMet(project: Layered, ref: FrameRef): FrameRef[] {
  const own = frameBoxesOf(project, ref)
  if (!own || framesOf(project).length < 2) return []
  return framesOf(project).map(frameIdOf).filter((other) => other !== ref && boxesMeet(own.sheet, frameBoxesOf(project, other)!.sheet))
}

export function frameMet(project: Layered, ref: FrameRef): FrameRef | undefined {
  return framesMet(project, ref)[0]
}

/** `step(k)` is the change `k` of `steps` along. The whole change where it meets no Frame; else the last step before
 * the first that meets one, or `before` itself. Frames that met already, as an older file may hold them, are let be. */
export function stoppedShort(before: Project, ref: FrameRef, steps: number, step: (k: number) => Project): Project {
  const whole = step(steps)
  if (!frameMet(whole, ref) || frameMet(before, ref)) return whole
  let last = before
  for (let k = 1; k < steps; k += 1) {
    const next = step(k)
    if (frameMet(next, ref)) return last
    last = next
  }
  return last
}

/** In mm on the Table: the whole move, or as far as it touches the first sheet in its path. Frames that met already
 * are let be. */
export function stoppedMoveAt(project: Project, ref: FrameRef, delta: TablePoint): TablePoint {
  const own = frameBoxesOf(project, ref)
  if (!own || framesOf(project).length < 2 || frameMet(project, ref)) return delta
  let first = 1
  for (const frame of framesOf(project)) {
    if (frameIdOf(frame) === ref) continue
    const other = frameBoxesOf(project, frameIdOf(frame))!.sheet
    // The times, as shares of the move, at which the sheets overlap along each axis: where both do, they meet.
    const along = (low: number, high: number, from: number, to: number, by: number): [number, number] => {
      if (by === 0) return from < high && low < to ? [-Infinity, Infinity] : [Infinity, -Infinity]
      const [a, b] = [(low - to) / by, (high - from) / by]
      return a < b ? [a, b] : [b, a]
    }
    const [x, y] = [along(other.left, other.right, own.sheet.left, own.sheet.right, delta.x), along(other.top, other.bottom, own.sheet.top, own.sheet.bottom, delta.y)]
    const [enter, leave] = [Math.max(x[0], y[0]), Math.min(x[1], y[1])]
    if (enter < leave && enter >= 0 && enter < first) first = enter
  }
  return { x: delta.x * first, y: delta.y * first }
}
