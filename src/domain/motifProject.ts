import { beadCopy, DEFAULT_BEAD, findBead } from './beads'
import { beadsFromColors, type BeadMap } from './canvas'
import { createProject } from './createProject'
import { withCanvas } from './layerRecord'
import { addUsedColor, type PaletteCodes, type PaletteIds } from './palette'
import { lettersOfPalette } from './paletteEdits'
import type { Project } from './project'
import { selectionBeadMap, selectionLayer, type Selection } from './selection'
import { motifBlock, motifHead, type Motif } from './shelf'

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
