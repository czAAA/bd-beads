import { readBackground } from './background'
import type { BeadMap } from './canvas'
import { normalizeHex } from './color'
import { isSettingsMap } from './flatWeave'
import { isFrameShape, settingsOf, type FrameSettings, type FrameShapeId, type QuarterTurns } from './frameShape'
import type { FrameRef } from './grid'
import { frameById, weaveOf } from './layerRecord'
import { FILE_BEAD_CAP, overSizeGate } from './openingLimits'
import type { Background, Project } from './project'
import { decodeBeads, encodeBeads, type EncodedBeads } from './projectEncoding'
import { normalizeProjectName } from './projectName'
import { storedBeadTotal } from './storedBeadCount'
import { isTechnique, type Weave } from './weave'

/** The Frame a Motif was captured from, so it can be laid again as it was. Its Weave is its own: a fringe's Motif is
 * woven as a plain grid. Its beads are in its own positions, which a Frame shape's Motif cells are not. */
export interface MotifFrame extends Weave {
  name?: string
  rows: number
  columns: number
  shape?: FrameShapeId
  settings?: FrameSettings
  quarterTurns?: QuarterTurns
  background?: Background
  encodedBeads: EncodedBeads
}

/** Folded beads and Row progress are left behind. */
export function motifFrameOf(project: Project, ref: FrameRef): MotifFrame | undefined {
  const frame = frameById(project, ref)
  return frame && readMotifFrame({ ...frame, encodedBeads: encodeBeads(frame.beads) })
}

export function motifFrameBeads(frame: MotifFrame): BeadMap {
  return decodeBeads(frame.encodedBeads)
}

const isLength = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

function readBeads(stored: unknown): EncodedBeads | undefined {
  const { colors, rows } = (stored ?? {}) as Partial<EncodedBeads>
  if (!Array.isArray(colors) || typeof rows !== 'object' || rows === null) return undefined
  const hexes = colors.map((color: unknown) => (typeof color === 'string' ? normalizeHex(color) : undefined))
  if (!hexes.every((hex) => hex !== undefined) || !Object.values(rows).every((row) => typeof row === 'string')) return undefined
  // Counted before any is decoded: a few runs can name billions.
  const beads = storedBeadTotal({ encodedBeads: { colors: hexes, rows } })
  return beads > 0 && !overSizeGate(beads) ? { colors: hexes, rows } : undefined
}

/** None for one this build can't lay (a shape or Technique added since): the Motif then stays its beads alone. */
export function readMotifFrame(stored: unknown): MotifFrame | undefined {
  const frame = (stored ?? {}) as Partial<Record<keyof MotifFrame, unknown>>
  const { technique, techniqueSettings, staggerStart, rows, columns, shape, quarterTurns } = frame
  if (!isTechnique(technique) || !isLength(rows) || !isLength(columns) || rows * columns > FILE_BEAD_CAP) return undefined
  if (shape !== undefined && !isFrameShape(shape)) return undefined
  const encodedBeads = readBeads(frame.encodedBeads)
  if (!encodedBeads) return undefined
  const weave = weaveOf({ technique, ...(isSettingsMap(techniqueSettings) ? { techniqueSettings } : {}), ...(typeof staggerStart === 'number' ? { staggerStart } : {}) })
  const settings = shape && settingsOf({ shape, settings: (frame.settings ?? {}) as FrameSettings, ...weave })
  const name = typeof frame.name === 'string' ? normalizeProjectName(frame.name) : ''
  const background = readBackground(frame.background)
  return {
    ...(name ? { name } : {}),
    rows,
    columns,
    ...weave,
    ...(shape ? { shape } : {}),
    ...(settings ? { settings } : {}),
    ...(quarterTurns === 1 || quarterTurns === 2 || quarterTurns === 3 ? { quarterTurns } : {}),
    ...(background !== undefined ? { background } : {}),
    encodedBeads,
  }
}
