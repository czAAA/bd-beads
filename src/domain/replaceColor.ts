import { withColors } from './canvas'
import { beadsIn, withLayerBeads } from './colorBeads'
import { addUsedColor, projectPalette, removeColor, type Palette, type PaletteCode } from './palette'
import { setPalette } from './paletteEdits'
import type { Project } from './project'
import type { SwatchLetters } from './swatchLetters'

/** Whose beads a replacement changes: every bead of the color, on the Canvas and in every Frame. */
export type ReplaceScope = 'project'

export interface ReplacedColor {
  project: Project
  /** The hex the beads wear now: a shade off the one asked for where the Palette holds that one (ADR 0103). */
  hex: string
  /** The Palette and its letters with the old color still in it: what the menu goes on offering. */
  offered: Palette
  letters: SwatchLetters
}

/** Always from the beads and the Palette `before` had, so another color recolors the same beads and `from` itself puts
 * all of it back; what else `project` changed since (Row progress, a name) stays. */
export function replaceColor(project: Project, before: Project, from: string, to: { hex: string; code?: PaletteCode }, scope: ReplaceScope): ReplacedColor {
  const joined = addUsedColor(before.palette, to.hex, before.paletteCodes, to.code)
  const began = withPaletteOf(project, before)
  // The new color takes its letter while the old one still holds its own, so it never gets the old one's.
  const both = joined.outcome === 'added' ? setPalette(began, joined.ids, joined.codes) : began
  const offered = projectPalette(both)
  const hex = offered.byId(joined.colorId)?.hex ?? from
  const painted = withLayerBeads(both, (beads, id, folded) => {
    const was = before.layers.find((layer) => layer.id === id)
    const held = folded ? was && 'folded' in was && was.folded : was?.beads
    if (!held) return beads
    return hex === from ? held : withColors(held, beadsIn(held, new Set([from])).map((bead) => ({ ...bead, color: hex })))
  })
  const left = hex === from || scope !== 'project' ? undefined : removeColor(painted.palette, offered.byHex(from)?.id ?? '')
  return { project: left ? setPalette(painted, left.ids) : painted, hex, offered, letters: both.paletteLetters ?? {} }
}

function withPaletteOf(project: Project, { palette, paletteCodes, paletteLetters }: Project): Project {
  const { paletteCodes: _codes, ...rest } = project
  return { ...rest, palette, paletteLetters, ...(paletteCodes ? { paletteCodes } : {}) }
}
