import { nearestTarget, type TargetColor } from '../convertColors'
import type { PaletteCode } from '../palette'
import type { Role } from './roles'

/** The one palette every Starter draws in (ticket 1336, ADR 0108): four Miyuki Delica 11/0 codes with their catalog
 * hexes. A test checks each hex against the Color catalog.
 * @internal The Starter tests read the hexes; the app takes them through `delicaColors`. */
export const STARTER_DELICA_HEX: Readonly<Record<string, string>> = {
  DB310: '#232322',
  DB1221: '#8f5941',
  DB233: '#f6b44d',
  DB741: '#e0dfeb',
}

/** A Starter's palette by role, in Delica codes, as its manifest names it. */
export type StarterPalette = Partial<Record<Role, string>>

/** A color a Starter's design uses: its hex, and the catalog code it joins the Palette with. */
interface StarterColor {
  hex: string
  code?: PaletteCode
}

/** The colors a design is laid in, by role. */
export type StarterColors = Partial<Record<Role, StarterColor>>

/** A palette in Delica's own codes, for a Bead on Delica's catalog or on none. */
export function delicaColors(palette: StarterPalette): StarterColors {
  return Object.fromEntries(
    Object.entries(palette).map(([role, code]) => [role, { hex: STARTER_DELICA_HEX[code]!, code: { catalog: 'miyuki-delica', code } }]),
  )
}

/** A palette on another Bead line (ADR 0108): each Delica color becomes the nearest color of that catalog's `targets`. */
export function matchedColors(palette: StarterPalette, targets: readonly TargetColor[], catalog: string): StarterColors {
  return Object.fromEntries(
    Object.entries(palette).map(([role, code]) => {
      const match = nearestTarget(STARTER_DELICA_HEX[code]!, targets as TargetColor[])
      return [role, { hex: match.hex, ...(match.code ? { code: { catalog, code: match.code } } : {}) }]
    }),
  )
}
