import { anyChangedPosition, colorAt, forEachChangedPosition, frameContains, withColors, type BeadChange, type BeadMap, type Rect } from './canvas'
import { isFrameLayer, type GridPosition, type Layer } from './grid'

export type { Layer }
import { coversOf, layerUnder } from './sheets'
import type { ShapedSheet } from './frameShape'
import { frameGeometryOf, shapedFrame } from './frameGeometryOf'
import { gridGeometry, type LayerGeometry } from './layerGeometry'
import { beadsOfLayer, frameById, type Layered, layerOf, withLayer } from './layerRecord'
import { beadsShown } from './margin'
import { touch, type Project } from './project'
import type { Weave } from './weave'

// Every drawing command works on one layer's beads in its own positions; `onLayer` hands it the layer as a
// `LayerSheet`, so none of them has to know there are more.

/** Beads by the layer's own positions. */
export interface LayerSheet {
  beads: BeadMap
  /** With the cell its Bead draws it in. */
  weave: Weave
  geometry: LayerGeometry
  /** In its own positions, its first row and column 0, 0; none on the Canvas, which has no edge. */
  edge?: Rect
  /** None on the Canvas. */
  frame?: ShapedSheet
}


export { frameGeometryOf }

/** The layer a position names, else, for a Canvas position, the Frame drawn on top at its bead's place on the Table,
 * the Canvas anywhere else. The one place that decides; a stroke asks once, at its press, and keeps the answer. */
export function layerAt(project: Layered, position: GridPosition): Layer {
  if (position.layer) {
    return isFrameLayer(position.layer) && frameById(project, position.layer) ? position.layer : 'canvas'
  }
  return layerUnder(project, position)
}

/** Those no Frame's sheet covers, by Canvas position, for what asks about the picture as a whole (Select all, Fit to
 * drawing); the same map back when there is no Frame. */
export function shownBeads(project: Layered): BeadMap {
  return beadsShown(beadsOfLayer(project, 'canvas'), coversOf(project))
}

/** The Frame named must exist. */
export function layerSheet(project: Layered, layer: Layer): LayerSheet {
  const frame = frameById(project, layer)
  if (!frame || !isFrameLayer(layer)) {
    const { beads, weave } = layerOf(project, 'canvas')
    return { beads, weave, geometry: gridGeometry(weave) }
  }
  const { beads, weave } = layerOf(project, layer)!
  const edge = { row: 0, column: 0, rows: frame.rows, columns: frame.columns }
  return { beads, weave, geometry: frameGeometryOf(project, layer), edge, frame: shapedFrame(project, layer) }
}

/** But for those `through` lets by: the Canvas beads a Frame covers are neither changed nor drawn. The same map back
 * when nothing was under it. */
function keepUnderFrame(before: BeadMap, after: BeadMap, frame: Rect, through: (position: GridPosition) => boolean = () => false): BeadMap {
  const reverts: BeadChange[] = []
  forEachChangedPosition(before, after, (row, column) => {
    if (frameContains(frame, { row, column }) && !through({ row, column })) reverts.push({ row, column, color: colorAt(before, row, column) })
  })
  return reverts.length === 0 ? after : withColors(after, reverts)
}

/** `underFrame` names the positions it may paint under the Frame, hidden: a Canvas Mirror's counterparts. Nothing by
 * default. */
export interface OnLayerOptions {
  underFrame?: (position: GridPosition) => boolean
}

/** The command works in the layer's own positions and gives back its beads. The same Project back when they came
 * back as they went in, which is a drawing command's "nothing changed". */
export function onLayer(project: Project, layer: Layer, command: (sheet: LayerSheet) => BeadMap, options: OnLayerOptions = {}): Project {
  if (isFrameLayer(layer)) {
    if (!frameById(project, layer)) {
      return project
    }
    const beads = command(layerSheet(project, layer))
    return beads === beadsOfLayer(project, layer) ? project : touch(withLayer(project, layer, { beads }), {})
  }
  const made = command(layerSheet(project, 'canvas'))
  const before = beadsOfLayer(project, 'canvas')
  if (made === before) {
    return project
  }
  let beads = made
  for (const { frame } of coversOf(project)) beads = keepUnderFrame(before, beads, frame, options.underFrame)
  // Everything the command did was under the Frame, so nothing is left of it.
  if (beads !== made && !anyChangedPosition(before, beads)) {
    return project
  }
  return touch(withLayer(project, 'canvas', { beads }), {})
}
