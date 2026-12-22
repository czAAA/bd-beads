import { DEFAULT_BEAD } from '../domain/beads'
import { defaultPalette, familyOf, type PaletteColor } from '../domain/palette'

/** Throws for a family the Bead has no default color of. */
export function defaultColorOf(family: string, beadId: string = DEFAULT_BEAD.id): PaletteColor {
  const color = defaultPalette(beadId).find((each) => familyOf(each) === family)
  if (!color) throw new Error(`${beadId} has no default color of ${family}`)
  return color
}
