import { colorAt, forEachChangedPosition, type BeadMap, type Rect } from './canvas'
import { keepAllowedEdits } from './allowedEdits'
import { fillArea, isFillRefusal, type FillRefusal } from './fill'
import { isFrameLayer, type GridPosition, type Layer, type PreviewCell } from './grid'
import { beadsOfLayer, withLayer } from './layerRecord'
import { onLayer } from './layers'
import type { MirrorSetting } from './mirror'
import type { Project } from './project'

/** The position is the layer's own: a Frame cell's own row and column. */
export interface FillPress {
  row: number
  column: number
  layer: Layer
  color: string | null
}

export interface FillPressReach {
  /** A Fill is not mirrored, but on the Canvas the Mirror's Area is the flood's border. */
  mirror: MirrorSetting
  /** None until the view is measured. */
  onScreen: Rect | undefined
}

/** The one command both the press and its hover preview run. Edit's rules are applied after it, as for every
 * drawing. */
export function fillPressed(project: Project, { row, column, layer, color }: FillPress, { mirror, onScreen }: FillPressReach, refusedAfter?: (painted: BeadMap) => void): Project | FillRefusal {
  const place = mirror.place
  // The Mirror's Canvas Area is a border on the Canvas: the frame's own edge already bounds a Fill there.
  const border = layer === 'canvas' && place?.layer === 'canvas' ? place.area : undefined
  let refused: FillRefusal | undefined
  const made = onLayer(project, layer, (sheet) => {
    const filled = fillArea(sheet, row, column, color, { onScreen, border, refusedAfter })
    if (!isFillRefusal(filled)) return filled
    refused = filled
    return sheet.beads
  })
  return refused ?? made
}

/** Exactly what the press lands once Edit's rules keep rows marked done, the margin and the Frame's covered beads.
 * None when Fill reach would refuse it or it changes nothing. `region` marks the beads the flood reached, for
 * `inFilledRegion`. */
export function fillPreview(project: Project, press: FillPress, reach: FillPressReach): { cells: PreviewCell[]; region: Project } {
  let reached: BeadMap | undefined
  const made = fillPressed(project, press, reach, (painted) => (reached = painted))
  // A press anywhere the refused flood reached is refused too, so the region it reached is kept, with nothing to show.
  if (isFillRefusal(made)) return { cells: [], region: reached ? withLayer(project, press.layer, { beads: reached }) : project }
  const kept = keepAllowedEdits(project, made)
  const before = beadsOfLayer(project, press.layer) ?? {}
  const after = beadsOfLayer(kept, press.layer) ?? {}
  const cells: PreviewCell[] = []
  forEachChangedPosition(before, after, (row, column) => {
    cells.push(isFrameLayer(press.layer) ? { row, column, layer: press.layer } : { row, column })
  })
  return { cells, region: kept }
}

/** Any press inside the region floods the same beads, or is refused alike, so it needs no new flood. */
export function inFilledRegion(project: Project, region: Project, layer: Layer, at: GridPosition): boolean {
  if (region === project) return false
  const before = beadsOfLayer(project, layer) ?? {}
  const after = beadsOfLayer(region, layer) ?? {}
  return colorAt(before, at.row, at.column) !== colorAt(after, at.row, at.column)
}
