import { estimatedGrams } from './beadQuantities'
import { forEachBead, withColors, type BeadChange, type BeadMap } from './canvas'
import type { Layered } from './layerRecord'
import { touch, type Project } from './project'

// A color leaves the Palette with every bead painted in it, so no bead is left with a color that has no Swatch letter.

/** Folded beads count too. */
export function beadsInColors(project: Layered, hexes: ReadonlySet<string>): number {
  return beadMapsOf(project).reduce((count, beads) => count + beadsIn(beads, hexes).length, 0)
}

const mapsOfLayer = (layer: Layered['layers'][number]): BeadMap[] => ('folded' in layer && layer.folded ? [layer.beads, layer.folded] : [layer.beads])
const beadMapsOf = (project: Layered): BeadMap[] => project.layers.flatMap(mapsOfLayer)

export interface ColorCount {
  hex: string
  count: number
}

/** Most used first. */
export function colorsOf(maps: readonly BeadMap[]): ColorCount[] {
  const counts = new Map<string, number>()
  for (const beads of maps) forEachBead(beads, (_row, _column, color) => counts.set(color, (counts.get(color) ?? 0) + 1))
  return [...counts].map(([hex, count]) => ({ hex, count })).sort((a, b) => b.count - a.count || a.hex.localeCompare(b.hex))
}

/** Every color of the Project, most used first, Folded beads too. Each layer's beads weigh what its own Bead does; a
 * color with beads of a Bead with no weight has no grams, as the rest alone would read too light. */
export function weighedColors(project: Project): (ColorCount & { grams?: number })[] {
  const layers = project.layers.map((layer) => ({ bead: layer.bead, counts: new Map(colorsOf(mapsOfLayer(layer)).map(({ hex, count }) => [hex, count])) }))
  return colorsOf(beadMapsOf(project)).map(({ hex, count }) => {
    const weights = layers.filter(({ counts }) => counts.has(hex)).map(({ bead, counts }) => estimatedGrams(counts.get(hex)!, bead))
    return { hex, count, grams: gramsTogether(weights) }
  })
}

/** None when one of them is unknown. */
export function gramsTogether(weights: readonly (number | undefined)[]): number | undefined {
  return weights.reduce<number | undefined>((sum, grams) => (sum === undefined || grams === undefined ? undefined : sum + grams), 0)
}

/** Folded beads too, so none comes back in that color when the Frame grows. The same Project when none is painted in
 * them. */
export function withoutBeadsIn(project: Project, hexes: ReadonlySet<string>): Project {
  return withLayerBeads(project, (beads) => withColors(beads, beadsIn(beads, hexes).map((bead) => ({ ...bead, color: null }))))
}

/** Only where the place is still empty: a color removal's Undo from its toast, whatever was drawn since. A layer
 * gone since gets none. */
export function withBeadsBackIn(project: Project, before: Layered, hexes: ReadonlySet<string>): Project {
  return withLayerBeads(project, (beads, id, folded) => {
    const was = before.layers.find((layer) => layer.id === id)
    const held = was && (folded ? ('folded' in was ? was.folded : undefined) : was.beads)
    return held ? withColors(beads, beadsIn(held, hexes).filter(({ row, column }) => beads[row]?.[column] === undefined)) : beads
  })
}

export function beadsIn(beads: BeadMap, hexes: ReadonlySet<string>): BeadChange[] {
  const found: BeadChange[] = []
  forEachBead(beads, (row, column, color) => hexes.has(color) && found.push({ row, column, color }))
  return found
}

/** The same Project when nothing changes. Folded beads left empty are dropped, as a Frame without any holds none. */
export function withLayerBeads(project: Project, change: (beads: BeadMap, layerId: string, folded: boolean) => BeadMap): Project {
  let changed = false
  const layers = project.layers.map((layer, index) => {
    const beads = change(layer.beads, layer.id, false)
    const held = 'folded' in layer ? layer.folded : undefined
    // Every layer after the Canvas is a Frame, which may hold Folded beads (ADR 0079).
    const folded = index > 0 ? change(held ?? {}, layer.id, true) : undefined
    if (beads === layer.beads && (folded === held || (!held && folded && Object.keys(folded).length === 0))) return layer
    changed = true
    const { folded: _folded, ...rest } = layer as typeof layer & { folded?: BeadMap }
    return { ...rest, beads, ...(folded && Object.keys(folded).length > 0 ? { folded } : {}) }
  }) as Project['layers']
  return changed ? touch(project, { layers }) : project
}
