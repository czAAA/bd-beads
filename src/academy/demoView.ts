import { firstFrameId, quarterTurnOf } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { marginSheetPx } from '../rendering/projectRenderer'
import { spaceOf, type Space } from '../rendering/space'
import { gridToRegion, OPEN_EXTENT, type Region } from '../rendering/surfaceView'

/** The view a live demo draws its Frame through (ticket 1397): the editor's open Canvas, its region the Frame's margin
 * sheet at `zoom`, whichever way the Canvas is turned. */
export interface DemoView {
  space: Space
  region: Region
}

/** The view of the Project's Frame on its margin sheet at `zoom`, as the editor's Frame surface draws it, cropped to the
 * Frame's footprint plus `keep` screen px of its Margin sheet (ticket 1424; none cut off when it is not given). The Project
 * is laid as every preview lays it (`withLaidTurn`). */
export function demoView(project: Project, zoom: number, keep = Infinity): DemoView {
  const frame = firstFrameId(project)
  const { sheet, footprint } = marginSheetPx(project, frame)!
  const [a, b, c, d] = gridToRegion(OPEN_EXTENT, { x: 0, y: 0, width: 0, height: 0 }, zoom, quarterTurnOf(project))
  // A box's opposite corners as the Canvas's turn lays them on screen; its region is the box round them.
  const onScreen = ({ x, y, width, height }: Region): Region => {
    const corners = [
      [x, y],
      [x + width, y + height],
    ].map(([cx, cy]) => ({ x: a * cx! + c * cy!, y: b * cx! + d * cy! }))
    const [left, right] = [Math.min(corners[0]!.x, corners[1]!.x), Math.max(corners[0]!.x, corners[1]!.x)]
    const [top, bottom] = [Math.min(corners[0]!.y, corners[1]!.y), Math.max(corners[0]!.y, corners[1]!.y)]
    return { x: left, y: top, width: right - left, height: bottom - top }
  }
  const whole = onScreen(sheet)
  const inner = onScreen(footprint)
  const left = Math.max(whole.x, inner.x - keep)
  const top = Math.max(whole.y, inner.y - keep)
  const right = Math.min(whole.x + whole.width, inner.x + inner.width + keep)
  const bottom = Math.min(whole.y + whole.height, inner.y + inner.height + keep)
  return { space: spaceOf(project, true, frame), region: { x: left, y: top, width: right - left, height: bottom - top } }
}
