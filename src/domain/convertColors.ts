import { catalogSwatches, type CatalogSwatch } from './beadSwatch'
import type { ColorCatalog } from './colorCatalog'
import { channelsOf, colorDistance, toOklab, type Oklab } from './color'
import { LEAST_COLOR_DISTANCE, nearestColor, pictureReducer, type ReducedColors } from './imageColors'
import { addedColorId, brandColors, codesOfColors, type PaletteCode, type PaletteCodes, type PaletteColor } from './palette'
import { brandOfColorCatalog } from './beads'
import type { Cell, Grid } from './project'

// The maker's choice for each color is applied after the match, so changing the source keeps every keep, remap and
// empty (ADR 0010).

/** The id of a Color catalog, or `exact` for the picture's own colors. */
export type ColorSource = string

/** A Bead color carries its code, family and Finish; a built-in color its id; one with neither is a Custom color. */
export interface TargetColor {
  hex: string
  code?: string
  family?: string
  finish?: CatalogSwatch['finish']
  colorId?: string
  /** Its hex is generated from its family and Finish, not measured. */
  approximate?: true
}

/** Its own picture color, another color, or no bead. */
export type FoundColorChoice = { kind: 'exact' } | { kind: 'remap'; target: TargetColor } | { kind: 'empty' }

/** By the found color's picture hex. */
export type ColorChoices = ReadonlyMap<string, FoundColorChoice>

export interface FoundColor {
  pictureHex: string
  count: number
  match: TargetColor
  choice: FoundColorChoice | undefined
  /** Undefined when set to empty. */
  result: TargetColor | undefined
  approximate: boolean
}

/** Those made in the Bead size, discontinued ones left out. */
export function beadColorTargets(catalog: ColorCatalog, size: string, builtIns: readonly PaletteColor[]): TargetColor[] {
  return catalogSwatches(catalog, size, [], builtIns)
    .filter((swatch) => !swatch.discontinued)
    .map(({ hex, code, family, finish, approximate }) => ({ hex, code, family, finish, ...(approximate ? { approximate: true as const } : {}) }))
}

/** The Bead's when the catalog lists a code made in it, else its 11/0. */
export function catalogSize(catalog: ColorCatalog, beadSize: string): string {
  return catalog.codes.some((code) => !code.discontinued && code.sizes.includes(beadSize)) ? beadSize : '11/0'
}

/** In `catalogSize`; codes made from family and Finish take the generic colors of the catalog's Brand. */
export function catalogTargets(catalog: ColorCatalog, beadSize: string): TargetColor[] {
  return beadColorTargets(catalog, catalogSize(catalog, beadSize), brandColors(brandOfColorCatalog(catalog.id)))
}

/** Used while a catalog loads or when it can't be read. */
export function builtInTargets(builtIns: readonly PaletteColor[]): TargetColor[] {
  return builtIns.map((color) => ({ hex: color.hex, colorId: color.id, ...(color.code ? { code: color.code } : {}) }))
}

/** How far a measured code may lie from the color sought and still win over a nearer generated one: two thirds of
 * the distance at which two codes look alike. @internal The tests place their codes inside and outside it. */
export const MEASURED_REACH = LEAST_COLOR_DISTANCE * (2 / 3)

function measuredCount(targets: readonly TargetColor[]): number {
  return targets.filter((target) => !target.approximate).length
}

/** A catalog with none or all measured matches as usual. */
function isPartMeasured(targets: readonly TargetColor[]): boolean {
  const measured = measuredCount(targets)
  return measured > 0 && measured < targets.length
}

/** Listed once for a picture's found colors: all of the targets, and (for a part measured catalog) the measured ones
 * apart. */
interface MatchPool {
  all: readonly string[]
  measured: readonly string[] | undefined
}

/** The nearest, except that in a part measured catalog a measured code within MEASURED_REACH is taken first. Without
 * `targets` (Exact), itself, a Custom color. */
function matchOf(hex: string, targets: readonly TargetColor[] | undefined, pool: MatchPool): TargetColor {
  if (!targets) return { hex }
  const closest = pool.measured && nearestColor(pool.measured, hex)
  const withinReach = closest && colorDistance(toOklab(channelsOf(hex)), toOklab(channelsOf(closest))) <= MEASURED_REACH ? closest : undefined
  const chosen = withinReach ?? nearestColor(pool.all, hex)
  return targets.find((target) => target.hex === chosen) ?? { hex }
}

/** Before a picture's colors are kept apart. Itself under Exact. */
export function nearestTarget(hex: string, targets: readonly TargetColor[] | undefined): TargetColor {
  return matchOf(hex, targets, matchPool(targets))
}

function matchPool(targets: readonly TargetColor[] | undefined): MatchPool {
  return {
    all: targets?.map((target) => target.hex) ?? [],
    measured: targets && isPartMeasured(targets) ? targets.filter((target) => !target.approximate).map((target) => target.hex) : undefined,
  }
}

/** A color whose match is too close to a bigger color's match takes that one, so two codes that look alike never
 * both come out. */
function apartMatches(reduced: ReducedColors, targets: readonly TargetColor[] | undefined): TargetColor[] {
  const pool = matchPool(targets)
  const kept: { match: TargetColor; lab: Oklab }[] = []
  return reduced.colors.map(({ hex }) => {
    const match = matchOf(hex, targets, pool)
    if (!reduced.keptApart) return match
    const lab = toOklab(channelsOf(match.hex))
    const near = kept.find((other) => colorDistance(other.lab, lab) < LEAST_COLOR_DISTANCE)
    if (near) return near.match
    kept.push({ match, lab })
    return match
  })
}

/** A bead color of fewer joins the nearest that stays (ADR 0010). Stitch Fiddle's default. */
export const LEAST_COLOR_BEADS = 10

/** Every color has at least one bead, so none joins. */
export const NO_LEAST_COLOR_BEADS = 1

/** For a reduced picture only: one whose colors fit the count (flat artwork, pixel art) keeps each. A color the
 * maker chose for is left alone, and when no code reaches the minimum none joins. */
function withoutFewBeads(reduced: ReducedColors, matches: TargetColor[], choices: ColorChoices, leastBeads: number): TargetColor[] {
  if (!reduced.keptApart) return matches
  const open = (at: number) => !choices.has(reduced.colors[at]!.hex)
  const beads = new Map<string, number>()
  reduced.colors.forEach(({ count }, at) => {
    if (open(at)) beads.set(matches[at]!.hex, (beads.get(matches[at]!.hex) ?? 0) + count)
  })
  const stays = (at: number) => !open(at) || beads.get(matches[at]!.hex)! >= leastBeads
  const staying = new Map(matches.filter((_, at) => open(at) && stays(at)).map((match) => [match.hex, match]))
  if (staying.size === 0) return matches
  return matches.map((match, at) => (stays(at) ? match : staying.get(nearestColor([...staying.keys()], reduced.colors[at]!.hex)!)!))
}

/** Most beads first. */
export function matchFoundColors(
  reduced: ReducedColors,
  targets: readonly TargetColor[] | undefined,
  choices: ColorChoices,
  leastBeads = LEAST_COLOR_BEADS,
): FoundColor[] {
  const matches = withoutFewBeads(reduced, apartMatches(reduced, targets), choices, leastBeads)
  return reduced.colors.map(({ hex, count }, at) => {
    const match = matches[at]!
    const choice = choices.get(hex)
    const result = !choice ? match : choice.kind === 'exact' ? { hex } : choice.kind === 'remap' ? choice.target : undefined
    return { pictureHex: hex, count, match, choice, result, approximate: result?.approximate === true }
  })
}

/** One value that can be sent to a worker and back. */
export interface ReductionRequest {
  counts: ReadonlyMap<string, number>
  asked: number
  targets: readonly TargetColor[] | undefined
  choices: ColorChoices
  leastBeads: number
}

/** The one function the reduction worker and the inline path both run. */
export function reduceRequested({ counts, asked, targets, choices, leastBeads }: ReductionRequest): ReducedColors {
  return reduceDelivering(counts, asked, targets, choices, leastBeads)
}

/** More colors are asked until the rows reach `asked` or the picture has no more to give; one with no more than
 * asked is not padded. @internal The app reduces through reduceRequested; the tests name this one. */
export function reduceDelivering(
  counts: ReadonlyMap<string, number>,
  asked: number,
  targets: readonly TargetColor[] | undefined,
  choices: ColorChoices,
  leastBeads = LEAST_COLOR_BEADS,
): ReducedColors {
  const deliveredBy = (reduced: ReducedColors) => beadColorRows(matchFoundColors(reduced, targets, choices, leastBeads)).length
  const reduce = pictureReducer(counts)
  let best = reduce(asked)
  if (counts.size <= asked) return best
  let bestCount = deliveredBy(best)
  for (let asking = asked + 1; bestCount < asked && asking <= asked * 2 && asking <= counts.size; asking++) {
    const reduced = reduce(asking)
    const count = deliveredBy(reduced)
    if (count > asked) break
    if (count > bestCount) {
      best = reduced
      bestCount = count
    }
  }
  return best
}

/** The found colors that become the same bead color, joined, so the rows and their count are the bead colors Beads
 * needed lists. */
export interface BeadColorRow {
  /** Most beads first: a choice made on the row applies to every one. */
  pictureHexes: readonly string[]
  count: number
  /** Undefined when set to empty. */
  result: TargetColor | undefined
  /** None when the joined colors' choices differ. */
  choice: FoundColorChoice | undefined
}

/** Colors set to empty are joined by the bead color they matched, so a row emptied stays one row. Most beads first.
 * Under Exact every found color is its own. */
export function beadColorRows(found: readonly FoundColor[]): BeadColorRow[] {
  const groups = new Map<string, FoundColor[]>()
  for (const color of found) {
    const key = color.result ? `bead ${color.result.hex}` : `empty ${color.match.hex}`
    const group = groups.get(key)
    if (group) group.push(color)
    else groups.set(key, [color])
  }
  return [...groups.values()]
    .map((colors) => {
      const [first] = colors as [FoundColor, ...FoundColor[]]
      const shared = colors.every((color) => color.choice?.kind === first.choice?.kind)
      return {
        pictureHexes: colors.map((color) => color.pictureHex),
        count: colors.reduce((sum, color) => sum + color.count, 0),
        result: first.result,
        choice: shared ? first.choice : undefined,
      }
    })
    .sort((a, b) => b.count - a.count)
}

function resultLookup(reduced: ReducedColors, found: readonly FoundColor[]): (hex: string) => string | null {
  const byPicture = new Map(found.map((color) => [color.pictureHex, color.result?.hex ?? null]))
  return (hex) => byPicture.get(reduced.byHex.get(hex) ?? '') ?? null
}

/** A `raw` color is undefined off the picture or too transparent. */
export function convertFrame(raw: readonly (readonly (string | undefined)[])[], reduced: ReducedColors, found: readonly FoundColor[]): Grid {
  const result = resultLookup(reduced, found)
  return raw.map((row) => row.map<Cell>((hex) => ({ color: hex === undefined ? null : result(hex) })))
}

/** Its built-in colors, then every other color its beads use, most beads first; a Bead color brings its code,
 * built-in hex or not, from the Bead's `catalog` (ADR 0103). */
export function newProjectPalette(builtIns: readonly PaletteColor[], found: readonly FoundColor[], catalog: string | undefined): { ids: string[]; codes: PaletteCodes } {
  const ids = builtIns.map((color) => color.id)
  const held = new Set(builtIns.map((color) => color.hex))
  const codes: Record<string, PaletteCode> = { ...codesOfColors(builtIns) }
  for (const { result } of found) {
    if (!result) continue
    if (result.code && catalog && !codes[result.hex]) codes[result.hex] = { catalog, code: result.code }
    if (held.has(result.hex)) continue
    held.add(result.hex)
    ids.push(addedColorId(result.hex))
  }
  return { ids, codes }
}
