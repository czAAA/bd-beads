import { channelsOf, mix, toHex } from './color'
import type { ColorCatalog } from './colorCatalog'
import { familyHex, type PaletteColor } from './palette'

type Finish = ColorCatalog['codes'][number]['finish']

/** `toward` is white or black, `by` how far, and `grey` how much color is drained first. Ours, not a maker's: the
 * swatch is approximate. */
interface FinishChange {
  toward: 0 | 255
  by: number
  grey?: number
}

const FINISH_CHANGES: Readonly<Record<Finish, FinishChange>> = {
  opaque: { toward: 255, by: 0 },
  transparent: { toward: 255, by: 0.3 },
  ceylon: { toward: 255, by: 0.25 },
  'silver-lined': { toward: 255, by: 0.12 },
  luster: { toward: 255, by: 0.18 },
  matte: { toward: 0, by: 0.08, grey: 0.25 },
  rainbow: { toward: 255, by: 0.08, grey: 0.15 },
  metallic: { toward: 0, by: 0.22 },
  plated: { toward: 0, by: 0.12 },
}

/** Undefined for a family with no single color. @internal Its test checks each Finish's change on its own. */
export function swatchHex(family: string, finish: Finish, colors: readonly PaletteColor[]): string | undefined {
  const base = familyHex(family, colors)
  if (!base) return undefined
  const { toward, by, grey = 0 } = FINISH_CHANGES[finish]
  const rgb = channelsOf(base)
  const average = (rgb.r + rgb.g + rgb.b) / 3
  return toHex(mix(mix(rgb, { r: average, g: average, b: average }, grey), { r: toward, g: toward, b: toward }, by))
}

export interface CatalogSwatch {
  code: string
  family: string
  finish: Finish
  hex: string
  /** A generated hex; a measured one is not approximate. */
  approximate: boolean
  discontinued: boolean
  /** The id of the Palette's swatch that carries this very code. Absent also where the Palette holds its hex under
   * another code or as a Custom color: it can be added then, one shade apart (ADR 0103). */
  heldAs?: string
}

/** In catalog order. A code whose families have no single color (a Mix) is left out. */
export function catalogSwatches(catalog: ColorCatalog, size: string, palette: readonly Pick<PaletteColor, 'id' | 'code' | 'catalog'>[], colors: readonly PaletteColor[]): CatalogSwatch[] {
  const held = new Map(palette.flatMap((color) => (color.code && color.catalog === catalog.id ? [[color.code, color] as const] : [])))
  return catalog.codes.flatMap((entry) => {
    if (!entry.sizes.includes(size)) return []
    const family = entry.family.find((name) => familyHex(name, colors))
    const hex = entry.hex ?? (family ? swatchHex(family, entry.finish, colors) : undefined)
    if (!family || !hex) return []
    const own = held.get(entry.code)
    return [{ code: entry.code, family, finish: entry.finish, hex, approximate: !entry.hex, discontinued: !!entry.discontinued, ...(own ? { heldAs: own.id } : {}) }]
  })
}
