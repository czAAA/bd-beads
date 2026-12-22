import type { FrameSheet } from '../domain/canvas'
import { canvasRectCentre } from '../domain/sheets'
import type { Layered } from '../domain/layerRecord'
import type { FrameLayer } from '../domain/project'

/** `row` and `column` are where on the Canvas it starts, 0, 0 unless given; `onCanvas` turns them into the centre on
 * the Table the Frame really holds. */
export type CanvasSheet = FrameSheet & Partial<FrameLayer> & { row?: number; column?: number }

/** A sheet that has a centre keeps it. */
export function onCanvas(project: Layered, sheet: CanvasSheet): FrameSheet & Partial<FrameLayer> {
  const { row = 0, column = 0, ...rest } = sheet
  if (rest.centre) return rest
  return { ...rest, centre: canvasRectCentre(project, { row, column, rows: rest.rows, columns: rest.columns }) }
}
