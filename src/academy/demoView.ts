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

/** The view of the Project's Frame on its margin sheet at `zoom`, as the editor's Frame surface draws it. The Project is
 * laid as every preview lays it (`withLaidTurn`). */
export function demoView(project: Project, zoom: number): DemoView {
  const frame = firstFrameId(project)
  const { x, y, width, height } = marginSheetPx(project, frame)!.sheet
  const [a, b, c, d] = gridToRegion(OPEN_EXTENT, { x: 0, y: 0, width: 0, height: 0 }, zoom, quarterTurnOf(project))
  // The sheet's opposite corners as the Canvas's turn lays them on screen; the region is the box round them.
  const corners = [
    [x, y],
    [x + width, y + height],
  ].map(([cx, cy]) => ({ x: a * cx! + c * cy!, y: b * cx! + d * cy! }))
  const [left, right] = [Math.min(corners[0]!.x, corners[1]!.x), Math.max(corners[0]!.x, corners[1]!.x)]
  const [top, bottom] = [Math.min(corners[0]!.y, corners[1]!.y), Math.max(corners[0]!.y, corners[1]!.y)]
  return { space: spaceOf(project, true, frame), region: { x: left, y: top, width: right - left, height: bottom - top } }
}
