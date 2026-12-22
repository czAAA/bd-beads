import { layerAt, onLayer } from '../domain/layers'
import { cellUnder } from '../domain/sheets'
import type { GridPosition } from '../domain/grid'
import { fillArea, isFillRefusal, type FillReach } from '../domain/fill'
import { paintCells } from '../domain/drawing'
import type { Project } from '../domain/project'

/** On the layer the first position is on, as a press does: the Frame's inside the Frame, the Canvas's elsewhere. A
 * position naming its layer is that layer's own cell. */
export function paintAt(project: Project, positions: GridPosition[], color: string | null): Project {
  const layer = layerAt(project, positions[0] ?? { row: 0, column: 0 })
  return onLayer(project, layer, (view) => paintCells(view, positions.flatMap((position) => (layer === 'canvas' || position.layer ? [position] : cellUnder(project, layer, position) ?? [])), color))
}

/** On the layer the position is on, as a press does. A refused Fill leaves the Project as it was. */
export function fillAt(project: Project, row: number, column: number, color: string | null, reach?: FillReach): Project {
  const layer = layerAt(project, { row, column })
  return onLayer(project, layer, (view) => {
    const at = layer === 'canvas' ? { row, column } : cellUnder(project, layer, { row, column })
    if (!at) return view.beads
    const filled = fillArea(view, at.row, at.column, color, reach)
    return isFillRefusal(filled) ? view.beads : filled
  })
}
