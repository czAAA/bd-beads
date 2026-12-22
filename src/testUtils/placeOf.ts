import type { Rect } from '../domain/canvas'
import type { FrameRef } from '../domain/grid'
import { frameIdOf, framesOf, type Layered } from '../domain/layerRecord'
import { coversOf } from '../domain/sheets'

/** The rectangle round the Canvas positions the Frame lies over (the first Frame unless `ref` names one). Zeros
 * where none lies under it. */
export function placeOf(project: Layered, ref?: FrameRef): Rect {
  const id = ref ?? frameIdOf(framesOf(project)[0]!)
  return coversOf(project).find((cover) => cover.ref === id)?.frame ?? { row: 0, column: 0, rows: 0, columns: 0 }
}
