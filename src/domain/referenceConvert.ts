import { colorAt, withColors, type BeadChange, type BeadMap } from './canvas'
import { clamp } from './clamp'
import { LEAST_COLOR_BEADS, matchFoundColors, reduceRequested, type ReductionRequest, type TargetColor } from './convertColors'
import type { ReducedColors } from './imageColors'
import type { GridPosition, FrameRef } from './grid'
import { MAX_IMAGE_COLORS, MIN_IMAGE_COLORS, NO_COLOR, packedToHex, pixelPackedAt, type PixelData } from './imageConversion'
import { cellUnder, layerUnder } from './sheets'
import { beadsOfLayer, withLayer } from './layerRecord'
import { paletteColors, type PaletteCodes } from './palette'
import { touch, type Grid, type Project } from './project'

// Convert to beads (ReferenceImage card, ticket 0883): the reference image read at the centre of every Canvas position
// it covers, its colors reduced and matched as Convert image does (ADR 0010), and laid where the picture lies.

/** A Canvas position on the picture, and where: fractions of the picture's width and height from its top-left. */
interface PicturePoint extends GridPosition {
  u: number
  v: number
}

/** A position and the packed color the picture has under its centre, NO_COLOR where it lets the Canvas through. */
export interface SampledPosition extends GridPosition {
  color: number
}

/** The picture's color under each position's centre (pixelPackedAt: see-through below half alpha). */
export function sampledColors(pixels: PixelData, points: readonly PicturePoint[]): SampledPosition[] {
  return points.map(({ row, column, u, v }) => ({ row, column, color: packedAt(pixels, u, v) }))
}

/** How many colors the sampled positions hold, the see-through ones left out: the Colors stepper's most before its 256
 * cap. Counted, not reduced: a reduction to 256 colors of a photo's beads takes seconds (ticket 1160). */
export function sampledColorCount(sampled: readonly SampledPosition[]): number {
  const colors = new Set<number>()
  for (const { color } of sampled) if (color !== NO_COLOR) colors.add(color)
  return colors.size
}

/** The picture's color at a point of it, as Convert to beads reads a bead's centre: a hex, or none where it lets the Canvas
 * through. What Pick color from Canvas takes from the reference image before matching it (ticket 1119). */
export function pictureColorAt(pixels: PixelData, { u, v }: { u: number; v: number }): string | undefined {
  const color = packedAt(pixels, u, v)
  return color === NO_COLOR ? undefined : packedToHex(color)
}

function packedAt(pixels: PixelData, u: number, v: number): number {
  const { width, height } = pixels
  return pixelPackedAt(pixels, Math.min(width - 1, Math.floor(u * width)), Math.min(height - 1, Math.floor(v * height)))
}

/** What a conversion makes: a bead for every position the picture doesn't let through, the bead colors it uses (most
 * beads first) and how many colors the picture's beads sample, the Colors stepper's most before its 256 cap. */
export interface ReferenceConversion {
  changes: (BeadChange & { color: string })[]
  colors: string[]
  colorsFound: number
  /** The code and Color catalog of each bead color that has one (ticket 1339), by hex: the Palette's section for it. */
  codes: PaletteCodes
}

/** The distinct colors the sampled beads have, how many beads each, and the hex each bead's packed color is. */
export function sampledCounts(sampled: readonly SampledPosition[]): SampledCounts {
  const hexes = new Map<number, string>()
  const counts = new Map<string, number>()
  for (const { color } of sampled) {
    if (color === NO_COLOR) continue
    let hex = hexes.get(color)
    if (hex === undefined) {
      hex = packedToHex(color)
      hexes.set(color, hex)
    }
    counts.set(hex, (counts.get(hex) ?? 0) + 1)
  }
  return { counts, hexes }
}

/** What sampledCounts counts. */
export interface SampledCounts {
  counts: Map<string, number>
  hexes: Map<number, string>
}

/** What the reduction is asked for sampled colors counted by sampledCounts: at most `maxColors` of them. */
export function conversionRequest(counts: ReadonlyMap<string, number>, maxColors: number, targets: readonly TargetColor[] | undefined): ReductionRequest {
  return { counts, asked: clamp(maxColors, MIN_IMAGE_COLORS, MAX_IMAGE_COLORS), targets, choices: new Map(), leastBeads: LEAST_COLOR_BEADS }
}

/** The sampled colors, once reduced, matched to `targets` (none for Exact, convertColors' matchFoundColors) as the beads they
 * become; the codes among them are of `catalog`, the Color catalog the targets were read from. */
export function convertReduced(sampled: readonly SampledPosition[], counted: SampledCounts, reduced: ReducedColors, targets: readonly TargetColor[] | undefined, catalog?: string): ReferenceConversion {
  const found = matchFoundColors(reduced, targets, new Map())
  const result = new Map(found.map((color) => [color.pictureHex, color.result?.hex]))
  const changes: ReferenceConversion['changes'] = []
  for (const { row, column, color } of sampled) {
    const made = color === NO_COLOR ? undefined : result.get(reduced.byHex.get(counted.hexes.get(color)!)!)
    if (made) changes.push({ row, column, color: made })
  }
  const colors = [...new Set(found.flatMap((color) => (color.result ? [color.result.hex] : [])))]
  const codes = Object.fromEntries(found.flatMap(({ result }) => (result?.code && catalog ? [[result.hex, { catalog, code: result.code }]] : [])))
  return { changes, colors, colorsFound: counted.counts.size, codes }
}

/** The sampled colors reduced to `maxColors` and matched to `targets`, at once: the tests' way (the app reduces off the
 * main thread, ticket 1163). @internal */
export function convertSampled(sampled: readonly SampledPosition[], maxColors: number, targets: readonly TargetColor[] | undefined, catalog?: string): ReferenceConversion {
  const counted = sampledCounts(sampled)
  return convertReduced(sampled, counted, reduceRequested(conversionRequest(counted.counts, maxColors, targets)), targets, catalog)
}

/** The changes split by the layer they land on: each goes to the layer drawn on top at its bead's place on the Table, a
 * Frame's in its own positions (spec 1234); where a Frame lies over a gap between its beads, nowhere, as it hides the
 * Canvas there. */
function byLayer(project: Project, changes: readonly BeadChange[]): { canvas: BeadChange[]; frames: Map<FrameRef, BeadChange[]> } {
  const split = { canvas: [] as BeadChange[], frames: new Map<FrameRef, BeadChange[]>() }
  for (const change of changes) {
    const layer = layerUnder(project, change)
    if (layer === 'canvas') {
      split.canvas.push(change)
      continue
    }
    const own = cellUnder(project, layer, change)
    if (own) split.frames.set(layer, [...(split.frames.get(layer) ?? []), { ...own, color: change.color }])
  }
  return split
}

/** The Project with the conversion's beads laid where the picture lies, replacing what was on those positions. Each color
 * of `codes` that no swatch of the Palette holds yet joins with its code, so its section is the code's Color catalog
 * (ADR 0103); the Edit then adds the swatch. */
export function withConvertedBeads(project: Project, changes: readonly BeadChange[], codes: PaletteCodes = {}): Project {
  const { canvas, frames } = byLayer(project, changes)
  const held = new Set(paletteColors(project.palette, project.paletteCodes).map((color) => color.hex))
  const used = new Set(changes.map((change) => change.color))
  const joining = Object.entries(codes).filter(([hex]) => used.has(hex) && !held.has(hex))
  let next = joining.length > 0 ? touch(project, { paletteCodes: { ...project.paletteCodes, ...Object.fromEntries(joining) } }) : project
  if (canvas.length > 0) next = withLayer(next, 'canvas', { beads: withColors(beadsOfLayer(next, 'canvas'), canvas) })
  for (const [ref, laid] of frames) next = withLayer(next, ref, { beads: withColors(beadsOfLayer(next, ref)!, laid) })
  return next === project ? project : touch(next, {})
}

/** How many beads already on the positions the conversion paints it replaces: "Replaces {n} beads already there." */
export function beadsReplaced(project: Project, changes: readonly BeadChange[]): number {
  const { canvas, frames } = byLayer(project, changes)
  const held = (beads: BeadMap | undefined, list: BeadChange[]) => (beads ? list.filter(({ row, column }) => colorAt(beads, row, column) !== null).length : 0)
  return held(beadsOfLayer(project, 'canvas'), canvas) + [...frames].reduce((sum, [ref, laid]) => sum + held(beadsOfLayer(project, ref), laid), 0)
}

/** Convert image's beads from the reference image's All settings, its grid's first row and column at `corner` (the box the
 * picture covers), as a conversion's changes: Add to Canvas (ConvertImage card, ticket 0883). */
export function gridChanges(grid: Grid, corner: GridPosition): ReferenceConversion['changes'] {
  return grid.flatMap((cells, row) => cells.flatMap(({ color }, column) => (color ? [{ row: corner.row + row, column: corner.column + column, color }] : [])))
}
