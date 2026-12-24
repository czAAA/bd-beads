import { forEachBead, withColors, type BeadChange, type BeadMap } from './canvas'
import { beadsIn, colorsOf, withLayerBeads, type ColorCount } from './colorBeads'
import type { FrameId } from './grid'
import { layerSheet } from './layers'
import { addUsedColor, projectPalette, removeColor, type Palette, type PaletteCode } from './palette'
import { setPalette } from './paletteEdits'
import type { Project } from './project'
import { selectedOn, selectionLayer, type Selection } from './selection'
import type { SwatchLetters } from './swatchLetters'

/** Whose beads a replacement changes: every bead of the color, on the Canvas and in every Frame; one Frame's, its
 * Folded beads too; or the selected ones. */
export type ReplaceScope = 'project' | { frame: FrameId } | { selection: Selection }

export interface NewColor {
  hex: string
  code?: PaletteCode
}

export interface ReplacedColors {
  project: Project
  /** By each replaced hex, the one its beads wear now: a shade off the one asked for where the Palette holds that one
   * (ADR 0103). */
  worn: ReadonlyMap<string, string>
  /** The Palette and its letters with the old colors still in it: what the menu goes on offering. */
  offered: Palette
  letters: SwatchLetters
}

/** How the beads are drawn while a color is about to be replaced: never in the Project, so nothing is saved. */
export interface ReplaceLook {
  /** The beads that stand out, by layer id. */
  beads: ReadonlyMap<string, BeadMap>
  /** What they are shown in instead of their own color, with its letter. */
  shown?: { hex: string; letter?: string }
  /** Every other bead dims. */
  dims: boolean
}

/** By layer id, the scope's beads of these colors; Folded beads aside, as nothing shows them. */
export function beadsOfColors(project: Project, hexes: ReadonlySet<string>, scope: ReplaceScope): ReadonlyMap<string, BeadMap> {
  const scoped = heldIn(project, scope)
  return new Map(project.layers.map(({ id, beads }) => [id, withColors({}, beadsIn(scoped(beads, id, false), hexes))]))
}

/** What `replaceColors` would give the beads of `from`, without walking a bead. */
export function replacementShown(before: Project, replacements: ReadonlyMap<string, NewColor>, from: string): { hex: string; letter?: string } {
  const bare = { ...before, layers: before.layers.map(({ folded: _folded, ...layer }: Project['layers'][number] & { folded?: BeadMap }) => ({ ...layer, beads: {} })) as Project['layers'] }
  const { worn, letters } = replaceColors(bare, bare, replacements, 'project')
  const hex = worn.get(from) ?? from
  return { hex, letter: letters[hex] }
}

/** Always from the beads and the Palette `before` had, so another color recolors the same beads and an old one itself
 * puts all of it back; what else `project` changed since (Row progress, a name) stays. */
export function replaceColors(project: Project, before: Project, replacements: ReadonlyMap<string, NewColor>, scope: ReplaceScope): ReplacedColors {
  const worn = new Map<string, string>()
  // The new color takes its letter while the old one still holds its own, so it never gets the old one's.
  let both = withPaletteOf(project, before)
  for (const [from, to] of replacements) {
    const joined = addUsedColor(both.palette, to.hex, both.paletteCodes, to.code)
    if (joined.outcome === 'added') both = setPalette(both, joined.ids, joined.codes)
    worn.set(from, projectPalette(both).byId(joined.colorId)?.hex ?? from)
  }
  const offered = projectPalette(both)
  const scoped = heldIn(before, scope)
  const changing = new Set([...worn].flatMap(([from, to]) => (from === to ? [] : [from])))
  const painted = withLayerBeads(both, (beads, id, folded) => {
    const layer = before.layers.find((each) => each.id === id)
    const held = layer && (folded ? foldedOf(layer) : layer.beads)
    return held ? withColors(held, beadsIn(scoped(held, id, folded), changing).map((bead) => ({ ...bead, color: worn.get(bead.color!)! }))) : beads
  })
  const left = scope === 'project' ? [...changing].reduce((ids, from) => removeColor(ids, offered.byHex(from)?.id ?? '')?.ids ?? ids, painted.palette) : painted.palette
  return { project: left === painted.palette ? painted : setPalette(painted, left), worn, offered, letters: both.paletteLetters ?? {} }
}

/** Most used first. */
export function colorsInScope(project: Project, scope: ReplaceScope): ColorCount[] {
  const scoped = heldIn(project, scope)
  return colorsOf(project.layers.flatMap((layer) => [scoped(layer.beads, layer.id, false), scoped(foldedOf(layer) ?? {}, layer.id, true)]))
}

const foldedOf = (layer: Project['layers'][number]) => ('folded' in layer ? layer.folded : undefined)

function heldIn(project: Project, scope: ReplaceScope): (beads: BeadMap, layerId: string, folded: boolean) => BeadMap {
  if (scope === 'project') return (beads) => beads
  if ('frame' in scope) return (beads, layerId) => (layerId === scope.frame ? beads : {})
  const layer = selectionLayer(scope.selection)
  const layerId = layer === 'canvas' ? project.layers[0].id : layer
  const selected = selectedOn(project, layerSheet(project, layer), scope.selection)
  return (beads, id, folded) => {
    const held: BeadChange[] = []
    if (id === layerId && !folded) forEachBead(beads, (row, column, color) => void (selected(row, column) && held.push({ row, column, color })))
    return withColors({}, held)
  }
}

function withPaletteOf(project: Project, { palette, paletteCodes, paletteLetters }: Project): Project {
  const { paletteCodes: _codes, ...rest } = project
  return { ...rest, palette, paletteLetters, ...(paletteCodes ? { paletteCodes } : {}) }
}
