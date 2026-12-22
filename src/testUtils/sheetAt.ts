import type { FrameRef } from '../domain/grid'
import { frameById, frameIdOf, framesOf, type Layered } from '../domain/layerRecord'
import type { CanvasSheet } from './onCanvas'

/** Its own centre is dropped, `change` set over it, for `withLayers` and `withFrameSheet` to move a Frame (the first
 * unless `ref` names one) to a Canvas place. */
export function sheetAt(project: Layered, row: number, column: number, change: Partial<CanvasSheet> = {}, ref?: FrameRef): CanvasSheet {
  const frame = frameById(project, ref ?? frameIdOf(framesOf(project)[0]!))!
  const { centre: _centre, ...sheet } = frame
  return { ...sheet, row, column, ...change }
}
