import { beadCopy, DEFAULT_BEAD, findBead } from './beads'
import { beadsFromColors, type BeadMap } from './canvas'
import { createProject } from './createProject'
import { frameChanged, type FrameChangeResult } from './changeFrame'
import { landedClear } from './frameLanding'
import type { FrameRef, GridPosition } from './grid'
import { withCanvas, withLayer } from './layerRecord'
import { addUsedColor, type PaletteCodes, type PaletteIds } from './palette'
import { lettersOfPalette, setPalette } from './paletteEdits'
import type { Project } from './project'
import { selectionBeadMap, selectionLayer, type Selection } from './selection'
import { motifBlock, motifHead, motifSize, type Motif } from './shelf'

/** A Project of one Canvas holding `beads`, in `head`'s Technique, grid settings and Bead, its Palette exactly the colors
 * `used` in their exact hex with their codes. */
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

/** A Motif as a Project of its own (ticket 1309): one Canvas, no Frame, in the Motif's Technique, grid settings and Bead;
 * a Palette of exactly the colors it uses, each in its exact hex with its code. Reference images and Row progress are
 * none. Shared by importing a Motif file and the Motif tag's Make Project. */
export function motifProject(motif: Motif, name: string): Project {
  return beadsProject(motif, motif.cells.map((cell) => cell.color), beadsFromColors(motifBlock(motif).colors), name)
}

/** A Selection as a Project of its own (ticket 1316): the beads as Copy captures them, in their layer's Technique, grid
 * settings and Bead, with no cap but the size gate's; none for a Selection with no bead. */
export function selectionProject(project: Project, selection: Selection, name: string): { project: Project; beads: number } | undefined {
  const taken = selectionBeadMap(project, selection)
  if (!taken) return undefined
  return { project: beadsProject(motifHead(project, selectionLayer(selection), taken.colors), taken.colors, taken.beads, name), beads: taken.count }
}

/** A Motif as a new Frame of an open Project (Add as frame on the Motif's tag): the Frame holds its beads, in its Technique,
 * grid settings and Bead, round a Canvas position, or the nearest place clear of every other Frame's margin; its colors
 * join the Palette in their exact hex with their codes. Refused as any new Frame is (spec 1214). */
export function placedMotif(project: Project, motif: Motif, centre: GridPosition, ref: FrameRef): FrameChangeResult {
  const { rows, columns } = motifSize(motif)
  const beads = beadsFromColors(motifBlock(motif).colors)
  const weave = { technique: motif.technique, techniqueSettings: motif.gridSettings }
  const placed = frameChanged(project, { place: { frame: { rows, columns }, centre, weave, beads } }, ref)
  if (placed.kind !== 'changed') return placed
  const bead = motif.bead ?? findBead(motif.beadId)
  const dressed = bead ? withLayer(placed.project, ref, { bead }) : placed.project
  let ids: PaletteIds = dressed.palette
  let codes: PaletteCodes = {}
  for (const color of new Set(motif.cells.map((cell) => cell.color))) {
    const joined = addUsedColor(ids, color, { ...dressed.paletteCodes, ...codes }, motif.codes[color])
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
  }
  // Laid again at its Bead's size, so it lies round the centre as a Starter's does.
  const again = bead ? frameChanged(dressed, { place: { frame: { rows, columns }, centre, weave, beads } }, ref) : { kind: 'changed' as const, project: dressed }
  if (again.kind !== 'changed') return again
  return { kind: 'changed', project: setPalette(landedClear(again.project, ref), ids, codes) }
}
