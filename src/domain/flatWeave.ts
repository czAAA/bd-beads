import type { Bead } from './beads'
import type { BeadMap, FrameSheet } from './canvas'
import type { Rotation } from './grid'
import type { Project } from './project'
import type { OwnRowProgress } from './rowProgress'
import { BRICK_DROP_SETTING, type Technique, type TechniqueSettings } from './weave'

// Brick stitch's Drop under its old name: flat beside a layer's Technique (file v4–v10, library v1–v4) or in its
// settings map (file v11–v12, library v4–v5). Read only: v13 writes it as the Drop.

const BRICK_BLOCK_ID = 'brickBlock'

/** The map, and an earlier version's flat Brick block. */
export interface FlatWeave {
  brickBlock?: number
  techniqueSettings?: TechniqueSettings
  /** Absent in a file: the cycle's first line. */
  staggerStart?: number
}

/** File versions 3 to 11, library 1 to 4: the Canvas's Weave, Bead, beads, Letters and name were the Project's own
 * fields, its rotation the view's turn, and the Frame a sheet beside them with the Project's Row progress. Read
 * only. */
export interface FlatProject extends Omit<Project, 'layers'> {
  name: string
  technique: Technique
  techniqueSettings?: TechniqueSettings
  beadId: string
  bead?: Bead
  beads: BeadMap
  frame?: FrameSheet
  rowProgress: OwnRowProgress
  letters?: boolean
  pieceNames?: unknown
  rotation: Rotation
}

/** Before normalizeProject reads it. */
export type SavedProject = Omit<FlatProject, 'frame'> & FlatWeave & { frame?: FrameSheet & FlatWeave }

/** A flat Brick block wins over the map's, as it did when both were read; an unreadable flat one is dropped, so the
 * layer reads as the default. */
export function liftFlatWeave<T extends FlatWeave & { frame?: object }>(stored: T): T {
  return withEachLayer(stored, lifted)
}

/** For file version 11; a flat field beside the map is not read, as it never was. */
export function renamedBrickBlocks<T extends FlatWeave & { frame?: object }>(stored: T): T {
  return withEachLayer(stored, renamedBrickBlock)
}

function withEachLayer<T extends FlatWeave & { frame?: object }>(stored: T, read: <L extends FlatWeave>(layer: L) => L): T {
  const project = read(stored)
  return project.frame ? { ...project, frame: read(project.frame) } : project
}

function lifted<T extends FlatWeave>(layer: T): T {
  const { brickBlock, ...rest } = renamedBrickBlock(layer)
  if (!isBrickBlock(brickBlock)) return rest as T
  const settings = isSettingsMap(rest.techniqueSettings) ? rest.techniqueSettings : {}
  const techniqueSettings: TechniqueSettings = { ...settings, [BRICK_DROP_SETTING.id]: brickBlock }
  return { ...rest, techniqueSettings } as T
}

/** For file v11–v12, library v4–v5. */
export function renamedBrickBlock<T extends Pick<FlatWeave, 'techniqueSettings'>>(layer: T): T {
  const settings = layer.techniqueSettings
  if (!isSettingsMap(settings) || !(BRICK_BLOCK_ID in settings)) return layer
  const { [BRICK_BLOCK_ID]: brickBlock, ...rest } = settings
  return { ...layer, techniqueSettings: { ...rest, [BRICK_DROP_SETTING.id]: brickBlock } }
}

function isBrickBlock(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= BRICK_DROP_SETTING.min && value <= BRICK_DROP_SETTING.max
}

export function isSettingsMap(value: unknown): value is TechniqueSettings {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
