import { beadCopy, DEFAULT_BEAD, findBead } from './beads'
import { beadsFromColors } from './canvas'
import { createProject } from './createProject'
import { withCanvas } from './layerRecord'
import { addUsedColor, type PaletteCodes, type PaletteIds } from './palette'
import { lettersOfPalette } from './paletteEdits'
import type { Project } from './project'
import { motifBlock, type Motif } from './shelf'

/** A Motif as a Project of its own (ticket 1309): one Canvas, no Frame, in the Motif's Technique, grid settings and Bead;
 * a Palette of exactly the colors it uses, each in its exact hex with its code. Reference images and Row progress are
 * none. Shared by importing a Motif file and the Motif tag's Make Project. */
export function motifProject(motif: Motif, name: string): Project {
  // A Bead this build's catalog no longer lists is kept as the Motif's own copy.
  const start = createProject({ name, technique: motif.technique, techniqueSettings: motif.gridSettings, beadId: findBead(motif.beadId) ? motif.beadId : DEFAULT_BEAD.id })
  let ids: PaletteIds = []
  let codes: PaletteCodes = {}
  for (const color of new Set(motif.cells.map((cell) => cell.color))) {
    const joined = addUsedColor(ids, color, codes, motif.codes[color])
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
  }
  const bead = motif.bead ?? findBead(motif.beadId)
  const canvas = withCanvas(start, { beadId: motif.beadId, ...(bead ? { bead: beadCopy(bead) } : {}), beads: beadsFromColors(motifBlock(motif).colors) })
  const { paletteCodes: _dropped, ...rest } = canvas
  return { ...rest, palette: [...ids], paletteLetters: lettersOfPalette(ids, undefined), ...(Object.keys(codes).length > 0 ? { paletteCodes: codes } : {}) }
}
