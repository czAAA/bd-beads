import { firstFrameId, quarterTurnOf } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { marginSheetPx } from '../rendering/projectRenderer'
import { spaceOf, type Space } from '../rendering/space'
import { gridToRegion, OPEN_EXTENT, type Region } from '../rendering/surfaceView'

/** Its region is the Frame's margin sheet at `zoom`, whichever way the Canvas is turned. */
export interface DemoView {
  space: Space
  region: Region
}

/** As the editor's Frame surface draws it, cropped to the Frame's footprint plus `keep` screen px of its Margin
 * sheet. Lay the Project first, as every preview does (`withLaidTurn`). */
export function demoView(project: Project, zoom: number, keep = Infinity): DemoView {
  const frame = firstFrameId(project)
  const { sheet, footprint } = marginSheetPx(project, frame)!
  const [a, b, c, d] = gridToRegion(OPEN_EXTENT, { x: 0, y: 0, width: 0, height: 0 }, zoom, quarterTurnOf(project))
  // The box round the two opposite corners, as the Canvas's turn lays them on screen.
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
