import { frameMet, roomBoxOf } from './frameSpacing'
import type { FrameRef } from './grid'
import { frameById, frameIdOf, framesOf } from './layerRecord'
import type { Project } from './project'
import { boxesMeet, frameBoxesOf, type SheetBox } from './sheets'
import { withFrameCentre } from './framePlacement'

// For a new Frame with no place of its own (a Starter's, put round the middle of the view), and one just dropped.

/** `ref` was just put where asked. It goes to the nearest place clear of every other Frame, or to the right of the last
 * Frame where none lies within the reach of the Frames' sizes. The same Project where it is clear already. */
export function landedClear(project: Project, ref: FrameRef): Project {
  const placed = frameById(project, ref)
  const own = frameBoxesOf(project, ref)
  if (!placed || !own || !frameMet(project, ref)) return project
  const others = framesOf(project).filter((frame) => frameIdOf(frame) !== ref)
  const rooms = others.map((frame) => roomBoxOf(frameBoxesOf(project, frameIdOf(frame))!))
  const room = roomBoxOf(own)
  const [halfWidth, halfHeight] = [(room.right - room.left) / 2, (room.bottom - room.top) / 2]
  const at = placed.centre
  const lines = (from: number, half: number, edges: readonly [number, number][]) => [from, ...edges.flatMap(([low, high]) => [low - half, high + half])]
  const xs = lines(at.x, halfWidth, rooms.map((each) => [each.left, each.right]))
  const ys = lines(at.y, halfHeight, rooms.map((each) => [each.top, each.bottom]))
  const clear = (x: number, y: number) => {
    const box: SheetBox = { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }
    return rooms.every((each) => !boxesMeet(box, each))
  }
  const found = xs.flatMap((x) => ys.filter((y) => clear(x, y)).map((y) => ({ x, y, far: Math.hypot(x - at.x, y - at.y) })))
  const nearest = found.reduce((best, each) => (each.far < best.far ? each : best), found[0]!)
  // Far enough to step clear of the biggest where only that one is in the way.
  const reach = Math.max(...rooms.map((each) => Math.max(each.right - each.left, each.bottom - each.top))) + Math.max(halfWidth, halfHeight) * 2
  if (nearest.far <= reach) return withFrameCentre(project, { x: nearest.x, y: nearest.y }, ref)
  const last = frameBoxesOf(project, frameIdOf(others.at(-1)!))!
  const right = Math.max(...rooms.map((each) => each.right))
  return withFrameCentre(project, { x: right + halfWidth, y: (last.frame.top + last.frame.bottom) / 2 }, ref)
}
