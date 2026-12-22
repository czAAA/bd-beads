import { frameIdIn } from './frameId'
import type { FlatProject } from '../domain/flatWeave'
import { canvasOf, frameById, quarterTurnOf } from '../domain/layerRecord'
import { encodeProject } from '../domain/projectEncoding'
import type { FrameLayer, Project } from '../domain/project'
import { rowProgressOf, type OwnRowProgress } from '../domain/rowProgress'
import { coversOf } from '../domain/sheets'
import { frameQuarterTurnOf } from '../domain/table'
import { describeWeave } from '../domain/weave'
import { frameWeave } from '../domain/layerWeave'
import { frameSheetOf } from './layerFields'

// File versions 4 to 11: the Canvas layer's fields the Project's own and the Frame layer a sheet beside them. Its beads
// are encoded as today's are.

/** The orientation goes to `rotation`, the quarter turns such a value held. */
export function legacyRecordOf(project: Project): FlatProject {
  const { layers: _layers, ...own } = project
  const { id: _id, orientation: _orientation, ...canvas } = canvasOf(project)
  const { angle: _angle, centre: _centre, quarterTurns: _turns, ...sheet } = (frameSheetOf(project) ?? {}) as Partial<FrameLayer>
  // Its place is the rectangle of Canvas positions it covers, its turn the quarter turns off the Canvas's.
  const covered = coversOf(project)[0]?.frame
  const turns = ((frameQuarterTurnOf(project, frameIdIn(project)) - quarterTurnOf(project) + 360) % 360) / 90
  const frame = covered ? { ...sheet, row: covered.row, column: covered.column, ...(turns ? { quarterTurns: turns } : {}) } : undefined
  return { ...own, ...canvas, rotation: quarterTurnOf(project), rowProgress: ownProgressOf(project), ...(frame ? { frame: frame as FlatProject['frame'] } : {}) }
}

/** The way the Frame is woven, in its own rows, and its count. */
function ownProgressOf(project: Project): OwnRowProgress {
  const ref = frameIdIn(project)
  const frame = frameById(project, ref)
  const fromLast = !!frame && !frame.shape && describeWeave(frameWeave(project, ref)).weavesFrom === 'lastRow'
  const count = rowProgressOf(project, ref)
  return fromLast ? { direction: 'rows', reversed: true, currentRow: 0, currentRowBack: count } : { direction: 'rows', currentRow: count }
}

/** The Frame's shape goes under its earlier name, `kind`. */
export function legacyEncoded(project: Project): Record<string, unknown> {
  const [canvasLayer, frameLayer] = encodeProject(project).layers
  const { beads: _beads, frame: sheet, techniqueSettings: _settings, ...record } = legacyRecordOf(project)
  const settings = canvasLayer!.techniqueSettings ? { techniqueSettings: canvasLayer!.techniqueSettings } : {}
  if (!sheet || !frameLayer) return { ...record, ...settings, encodedBeads: canvasLayer!.encodedBeads }
  const { beads: _frameBeads, folded: _folded, shape, techniqueSettings: _frameSettings, ...place } = sheet
  const frameSettings = frameLayer.techniqueSettings ? { techniqueSettings: frameLayer.techniqueSettings } : {}
  const folded = frameLayer.encodedFolded ? { encodedFolded: frameLayer.encodedFolded } : {}
  return { ...record, ...settings, encodedBeads: canvasLayer!.encodedBeads, frame: { ...place, ...frameSettings, ...(shape ? { kind: shape } : {}), encodedBeads: frameLayer.encodedBeads, ...folded } }
}

export function legacyFile(projects: Project[], version = 11, kind = 'openbeads/project') {
  return { kind, version, projects: projects.map(legacyEncoded) as Record<string, any>[] } // eslint-disable-line @typescript-eslint/no-explicit-any
}
