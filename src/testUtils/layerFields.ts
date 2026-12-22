import { frameIdIn } from './frameId'
import { onCanvas, type CanvasSheet } from './onCanvas'
import type { FrameSheet } from '../domain/canvas'
import { canvasOf, frameOf, withCanvas, withFrameFields, withLetters } from '../domain/layerRecord'
import { withFrameSheet } from '../domain/frameSheet'
import { nearestQuarterTurn, normalizedOrientation } from '../domain/canvasOrientation'
import { rowProgressOf } from '../domain/rowProgress'
import { turnedPoint } from '../domain/table'
import type { CanvasLayer, FrameLayer, LayerFields, Project } from '../domain/project'
import { DEFAULT_BEAD } from '../domain/beads'
import { DEFAULT_TECHNIQUE } from '../domain/weave'

/** The Bead and Letters go to every layer; `frame` is the sheet (none removes it). */
export type LayersChange = Partial<Pick<CanvasLayer, 'name' | 'technique' | 'techniqueSettings' | 'beads' | 'orientation'>> &
  Partial<Pick<LayerFields, 'beadId' | 'bead' | 'letters'>> &
  Partial<Pick<FrameLayer, 'rowProgress'>> & { frame?: CanvasSheet | undefined } & Partial<Omit<Project, 'layers'>>

/** `orientation` carries the Frame. Not stamped. */
export function withLayers(project: Project, change: LayersChange): Project {
  const { name, technique, techniqueSettings, beadId, bead, beads, frame, rowProgress, letters, orientation, ...rest } = change
  let next: Project = { ...project, ...rest }
  const canvas: Partial<CanvasLayer> = {
    ...(name !== undefined ? { name } : {}),
    ...(technique !== undefined ? { technique } : {}),
    ...('techniqueSettings' in change ? { techniqueSettings } : {}),
    ...(beads !== undefined ? { beads } : {}),
  }
  next = withCanvas(next, canvas)
  if ('frame' in change) {
    next = withFrameSheet(next, frame && onCanvas(next, frame), { frame: frameIdIn(next) })
  }
  if (orientation !== undefined) next = withPictureTurned(next, orientation)
  if (rowProgress !== undefined && frameOf(next)) {
    next = withFrameSheet(next, { ...frameOf(next)!, rowProgress }, { frame: frameIdIn(next) })
  }
  const shared: Partial<LayerFields> = {
    ...(beadId !== undefined ? { beadId } : {}),
    ...('bead' in change ? { bead } : {}),
  }
  if (Object.keys(shared).length > 0) {
    next = { ...next, layers: next.layers.map((layer) => ({ ...layer, ...shared })) as Project['layers'] }
  }
  return letters !== undefined ? withLetters(withLetters(next, 'canvas', letters), frameIdIn(next), letters) : next
}

/** Turned about the Canvas's origin, the Frame carried with it. Rotate canvas does not carry the Frame; a test
 * wanting a turned picture builds it so. What is left of a non-quarter angle is the Table turn. */
export function withPictureTurned(project: Project, orientation: number): Project {
  const [from, to] = [canvasOf(project).orientation, nearestQuarterTurn(orientation)]
  const tableTurn = normalizedOrientation(orientation - to)
  const turned = withCanvas(project, { orientation: to, ...(tableTurn ? { tableTurn } : {}) })
  const frame = project.layers[1]
  if (!frame || from === to) return turned
  const angle = normalizedOrientation(frame.angle + to - from)
  const centre = turnedPoint(frame.centre, to - from)
  return withFrameFields(turned, { angle, centre }, frameIdIn(turned))
}

/** Without the layer's id, Bead, Letters and Row progress. */
export function frameSheetOf(project: Pick<Project, 'layers'>): FrameSheet | undefined {
  const frame = frameOf(project)
  if (!frame) return undefined
  const { id: _id, beadId: _beadId, bead: _bead, letters: _letters, rowProgress: _progress, angle: _angle, ...sheet } = frame
  return sheet
}

/** An upright Canvas of nothing, for a test that hands a reader a bare shape. */
export function bareProject(change: LayersChange): Project {
  const canvas: CanvasLayer = { id: 'canvas', name: 'Test', technique: change.technique ?? DEFAULT_TECHNIQUE, beadId: DEFAULT_BEAD.id, beads: {}, orientation: 0 }
  return withLayers({ id: 'test', layers: [canvas], palette: [], createdAt: 0, updatedAt: 0 }, change)
}

/** For a test that matches fields by name. Row progress is the first row without a Frame. */
export function layersView(project: Project): LayersChange {
  const { layers: _layers, ...own } = project
  const { id: _id, ...canvas } = canvasOf(project)
  return { ...own, ...canvas, ...(frameOf(project) ? { frame: frameSheetOf(project) } : {}), rowProgress: rowProgressOf(project, frameIdIn(project)) }
}
