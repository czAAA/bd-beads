import { beadCopy, DEFAULT_BEAD, findBead } from './beads'
import { beadsFromColors, type BeadMap } from './canvas'
import { createProject } from './createProject'
import { frameChanged, type FrameChange, type FrameChangeResult } from './changeFrame'
import { landedClear } from './frameLanding'
import type { FrameRef, GridPosition } from './grid'
import { frameToLay, weaveOf, withBackground, withCanvas, withLayer } from './layerRecord'
import { motifFrameBeads } from './motifFrame'
import { addUsedColor, type PaletteCodes, type PaletteIds } from './palette'
import { lettersOfPalette, setPalette } from './paletteEdits'
import type { Project } from './project'
import { motifBlock, motifSize, type Motif } from './shelf'

/** Its Palette is exactly the colors `used`, in their exact hex with their codes. */
function beadsProject(head: Pick<Motif, 'technique' | 'gridSettings' | 'beadId' | 'bead' | 'codes'>, used: Iterable<string>, beads: BeadMap, name: string): Project {
  // A Bead this build's catalog no longer lists is kept as the Motif's own copy.
  const start = createProject({ name, technique: head.technique, techniqueSettings: head.gridSettings, beadId: findBead(head.beadId) ? head.beadId : DEFAULT_BEAD.id })
  let ids: PaletteIds = []
  let codes: PaletteCodes = {}
  for (const color of new Set(used)) {
    const joined = addUsedColor(ids, color, codes, head.codes[color])
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
  }
  const bead = head.bead ?? findBead(head.beadId)
  const canvas = withCanvas(start, { beadId: head.beadId, ...(bead ? { bead: beadCopy(bead) } : {}), beads })
  const { paletteCodes: _dropped, ...rest } = canvas
  return { ...rest, palette: [...ids], paletteLetters: lettersOfPalette(ids, undefined), ...(Object.keys(codes).length > 0 ? { paletteCodes: codes } : {}) }
}

/** A Motif of a whole Frame has that Frame, laid as it was, on an empty Canvas; any other is one Canvas, no Frame.
 * Reference images and Row progress are none. */
export function motifProject(motif: Motif, name: string): Project {
  const used = motif.cells.map((cell) => cell.color)
  const { frame } = motif
  if (!frame) return beadsProject(motif, used, beadsFromColors(motifBlock(motif).colors), name)
  const blank = beadsProject({ ...motif, technique: frame.technique, gridSettings: frame.techniqueSettings ?? {} }, used, {}, name)
  const centre = { row: Math.floor(frame.rows / 2), column: Math.floor(frame.columns / 2) }
  const placed = placedMotif(blank, motif, centre, frameToLay(blank))
  return placed.kind === 'changed' ? placed.project : blank
}

/** One of a whole Frame keeps its shape, settings and turn; any other is a plain Frame round its beads. */
function motifPlacement(motif: Motif, centre: GridPosition): FrameChange {
  const { frame } = motif
  if (!frame) {
    const { rows, columns } = motifSize(motif)
    return { place: { frame: { rows, columns }, centre, weave: { technique: motif.technique, techniqueSettings: motif.gridSettings }, beads: beadsFromColors(motifBlock(motif).colors) } }
  }
  const laid = { centre, weave: weaveOf(frame), beads: motifFrameBeads(frame), quarterTurns: frame.quarterTurns ?? 0 }
  return frame.shape ? { custom: { shape: frame.shape, settings: frame.settings ?? {}, ...laid } } : { place: { frame: { rows: frame.rows, columns: frame.columns }, ...laid } }
}

/** Round a Canvas position, or the nearest place clear of every other Frame's margin. Its colors join the Palette in
 * their exact hex with their codes. Refused as any new Frame is. */
export function placedMotif(project: Project, motif: Motif, centre: GridPosition, ref: FrameRef): FrameChangeResult {
  const placement = motifPlacement(motif, centre)
  const placed = frameChanged(project, placement, ref)
  if (placed.kind !== 'changed') return placed
  const bead = motif.bead ?? findBead(motif.beadId)
  const { name, background } = motif.frame ?? {}
  const beaded = bead ? withLayer(placed.project, ref, { bead }) : placed.project
  const dressed = background === undefined ? beaded : withBackground(beaded, ref, background)
  let ids: PaletteIds = dressed.palette
  let codes: PaletteCodes = {}
  for (const color of new Set(motif.cells.map((cell) => cell.color))) {
    const joined = addUsedColor(ids, color, { ...dressed.paletteCodes, ...codes }, motif.codes[color])
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
  }
  // Laid again at its Bead's size, so it lies round the centre as a Starter's does.
  const again = bead ? frameChanged(dressed, placement, ref) : { kind: 'changed' as const, project: dressed }
  if (again.kind !== 'changed') return again
  const named = name ? withLayer(again.project, ref, { name }) : again.project
  return { kind: 'changed', project: setPalette(landedClear(named, ref), ids, codes) }
}
