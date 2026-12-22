import type { Rect } from '../domain/canvas'
import { isFrameLayer, type GridPosition, type Layer } from '../domain/grid'
import { type Layered, frameById } from '../domain/layerRecord'
import { frameBeadOnCanvas } from '../domain/sheets'
import { canvasWeave } from '../domain/layerWeave'
import { pointOnCrop, pointOnPicture, turnedExtent, visibleOf, type ReferenceCrop, type ReferencePlace } from '../domain/referenceImage'
import { describeWeave, type Weave } from '../domain/weave'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { beadStepPx, positionBoxPx, type Region } from './surfaceView'

// The size the chip shows, the Frame Set Frame around the picture makes and the beads Convert to beads lays all start
// from the same positions.

/** `u` and `v` are where its centre lies on the picture: fractions of the whole picture's width and height from its
 * own top-left. */
interface CoveredPosition extends GridPosition {
  u: number
  v: number
}

/** `listed` is false for a picture too big to convert, whose box is worked out from its corners alone. */
export interface PictureCover {
  positions: CoveredPosition[]
  box: Rect | undefined
  listed: boolean
}

/** Positions a side: far over what Convert to beads takes (300). */
const LIST_LIMIT = 600

/** Every position whose centre lies on the picture's kept part, a turned one as it lies. */
export function pictureCover(weave: Weave, wholePlace: ReferencePlace, wholeHeight: number, crop?: ReferenceCrop): PictureCover {
  const { place, height } = visibleOf(wholePlace, wholeHeight, crop)
  const description = describeWeave(weave)
  const cell = cellSizePx(weave.technique, weave.cell)
  const extent = turnedExtent(place.width, height, place.angle)
  const area = { left: place.x - extent.width / 2, right: place.x + extent.width / 2, top: place.y - extent.height / 2, bottom: place.y + extent.height / 2 }
  const step = beadStepPx(weave)
  if ((area.right - area.left) / step.across > LIST_LIMIT || (area.bottom - area.top) / step.down > LIST_LIMIT) {
    const first = description.nearestPosition(area.left + step.across / 2, area.top + step.down / 2, cell.width, cell.height)
    const last = description.nearestPosition(area.right - step.across / 2, area.bottom - step.down / 2, cell.width, cell.height)
    const box = { row: first.row, column: first.column, rows: last.row - first.row + 1, columns: last.column - first.column + 1 }
    return { positions: [], box, listed: false }
  }
  const seen = description.visible(area, cell.width, cell.height)
  const positions: CoveredPosition[] = []
  let [top, left, bottom, right] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let row = seen.firstRow; row <= seen.lastRow; row += 1) {
    const { first, last } = seen.columnsOf(row)
    for (let column = first; column <= last; column += 1) {
      const at = pointOnPicture(place, height, description.center({ row, column }, cell.width, cell.height))
      if (!at) continue
      positions.push({ row, column, u: crop ? crop.left + at.u * crop.width : at.u, v: crop ? crop.top + at.v * crop.height : at.v })
      top = Math.min(top, row)
      bottom = Math.max(bottom, row)
      left = Math.min(left, column)
      right = Math.max(right, column)
    }
  }
  const box = positions.length === 0 ? undefined : { row: top, column: left, rows: bottom - top + 1, columns: right - left + 1 }
  return { positions, box, listed: true }
}

/** On the layer the press landed on: a Frame's bead where the Frame draws it, through its Bead's size and shape.
 * None off the picture. */
export function pressOnPicture(project: Layered, position: GridPosition, layer: Layer | undefined, place: ReferencePlace, height: number, crop?: ReferenceCrop): { u: number; v: number } | undefined {
  // A position names its layer (a Frame's by its own row and column); one that names none is the Canvas's.
  const on = layer ?? 'canvas'
  const frame = frameById(project, on)
  const canvas = canvasWeave(project)
  if (!frame || !isFrameLayer(on)) return pointOnCrop(place, height, crop, centreOf(positionBoxPx(canvas, position.row, position.column)))
  const centre = frameBeadOnCanvas(project, on, position)
  return centre && pointOnCrop(place, height, crop, { x: centre.x * CELL_SIZE_PX, y: centre.y * CELL_SIZE_PX })
}

function centreOf({ x, y, width, height }: Region): { x: number; y: number } {
  return { x: x + width / 2, y: y + height / 2 }
}
