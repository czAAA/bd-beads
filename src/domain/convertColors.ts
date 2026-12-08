import { catalogSwatches, type CatalogSwatch } from './beadSwatch'
import type { ColorCatalog } from './colorCatalog'
import { channelsOf, colorDistance, toOklab, type Oklab } from './color'
import { LEAST_COLOR_DISTANCE, nearestColor, pictureReducer, type ReducedColors } from './imageColors'
import { addedColorId, brandColors, codesOfColors, type PaletteCode, type PaletteCodes, type PaletteColor } from './palette'
import { brandOfColorCatalog } from './beads'
import type { Cell, Grid } from './project'

// The Convert image wizard's colors (spec 0645, ADR 0010): the picture's reduced colors matched to a source, then the
// maker's choice for each applied after the match, so changing the source keeps every keep, remap and empty.

/** What found colors are matched to (ticket 1339): the id of a Color catalog, whichever the Bead is, or `exact` for nothing,
 * the picture's own colors. */
export type ColorSource = string

/** A color a found color becomes. A Bead color carries its code, family and Finish; a built-in color its id; one with
 * neither is a Custom color. */
export interface TargetColor {
  hex: string
  code?: string
  family?: string
  finish?: CatalogSwatch['finish']
  colorId?: string
  /** A Bead color whose hex is generated from its family and Finish, not read (tickets 0905, 0886): its swatch is marked. */
  approximate?: true
}

/** What the maker chose for a found color (FoundColorRow card): its own picture color, another color, or no bead. */
export type FoundColorChoice = { kind: 'exact' } | { kind: 'remap'; target: TargetColor } | { kind: 'empty' }

/** The maker's choices, by the found color's picture hex. */
export type ColorChoices = ReadonlyMap<string, FoundColorChoice>

/** One color found in the picture: how many beads, what the source matched it to, and what its beads become. */
export interface FoundColor {
  pictureHex: string
  count: number
  match: TargetColor
  choice: FoundColorChoice | undefined
  /** Undefined when the color is set to empty. */
  result: TargetColor | undefined
  /** True when its result is a Bead color whose hex is generated, not measured (ticket 0887; ticket 0905 marks it). */
  approximate: boolean
}

/** The codes of a Color catalog a match may use (spec 0645): those made in the Bead size, discontinued ones left out. */
export function beadColorTargets(catalog: ColorCatalog, size: string, builtIns: readonly PaletteColor[]): TargetColor[] {
  return catalogSwatches(catalog, size, [], builtIns)
    .filter((swatch) => !swatch.discontinued)
    .map(({ hex, code, family, finish, approximate }) => ({ hex, code, family, finish, ...(approximate ? { approximate: true as const } : {}) }))
}

/** The size a catalog's codes are taken in (ticket 1339): the Bead's when the catalog lists a code made in it, else its 11/0. */
export function catalogSize(catalog: ColorCatalog, beadSize: string): string {
  return catalog.codes.some((code) => !code.discontinued && code.sizes.includes(beadSize)) ? beadSize : '11/0'
}

/** The codes a catalog offers a match for a Bead of `beadSize` (ticket 1339): in `catalogSize`, with the generic colors of
 * the Brand the catalog belongs to for those made from family and Finish. */
export function catalogTargets(catalog: ColorCatalog, beadSize: string): TargetColor[] {
  return beadColorTargets(catalog, catalogSize(catalog, beadSize), brandColors(brandOfColorCatalog(catalog.id)))
}

/** A Bead's default colors as match targets: what a match uses while a catalog loads or when it can't be read. */
export function builtInTargets(builtIns: readonly PaletteColor[]): TargetColor[] {
  return builtIns.map((color) => ({ hex: color.hex, colorId: color.id, ...(color.code ? { code: color.code } : {}) }))
}

/** How far a measured code may lie from the color sought and still win over a nearer generated one (ticket 0887, D-1):
 * two thirds of the distance at which two codes look alike (LEAST_COLOR_DISTANCE).
 * @internal The tests place their codes inside and outside it; the app reads it only here. */
export const MEASURED_REACH = LEAST_COLOR_DISTANCE * (2 / 3)

/** How many of the targets have a measured color, not one generated from family and Finish (ticket 0887). */
function measuredCount(targets: readonly TargetColor[]): number {
  return targets.filter((target) => !target.approximate).length
}

/** Whether some targets are measured and some generated (ticket 0887): the only catalog the match treats differently; one with none or all measured matches and reads as it always did. */
function isPartMeasured(targets: readonly TargetColor[]): boolean {
  const measured = measuredCount(targets)
  return measured > 0 && measured < targets.length
}

/** The hexes a match chooses among, listed once for a picture's found colors: all of the targets, and (for a part measured
 * catalog) the measured ones apart. */
interface MatchPool {
  all: readonly string[]
  measured: readonly string[] | undefined
}

/** The target for `hex` (OKLab, ticket 0634), or itself, a Custom color, under Exact. The nearest of all of them, except that
 * in a part measured catalog a measured code within MEASURED_REACH is taken first (ticket 0887); an approximate code is
 * named only when none is. */
function matchOf(hex: string, targets: readonly TargetColor[] | undefined, pool: MatchPool): TargetColor {
  if (!targets) return { hex }
  const closest = pool.measured && nearestColor(pool.measured, hex)
  const withinReach = closest && colorDistance(toOklab(channelsOf(hex)), toOklab(channelsOf(closest))) <= MEASURED_REACH ? closest : undefined
  const chosen = withinReach ?? nearestColor(pool.all, hex)
  return targets.find((target) => target.hex === chosen) ?? { hex }
}

/** The target one color is matched to (ticket 1119, Pick color from the reference image): what a found color of that hex
 * is matched to before a picture's colors are kept apart. Itself under Exact. */
export function nearestTarget(hex: string, targets: readonly TargetColor[] | undefined): TargetColor {
  return matchOf(hex, targets, matchPool(targets))
}

function matchPool(targets: readonly TargetColor[] | undefined): MatchPool {
  return {
    all: targets?.map((target) => target.hex) ?? [],
    measured: targets && isPartMeasured(targets) ? targets.filter((target) => !target.approximate).map((target) => target.hex) : undefined,
  }
}

/** Each found color's match, kept the least distance apart for a reduced picture (ticket 0890): a color whose match is
 * that close to a bigger color's match takes it, so two codes that look alike never both come out. */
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

/** The fewest beads a bead color of a reduced picture is used by (ticket 0891, ADR 0010), Stitch Fiddle's default
 * (benchmark CB-16): a color of fewer joins the nearest that stays. Drop colors used by few beads's number (ticket 0906) opens on it
 * for a photo. */
export const LEAST_COLOR_BEADS = 10

/** Drop colors used by few beads's lowest step, "off": every color has at least one bead, so none joins (ticket 0906). */
export const NO_LEAST_COLOR_BEADS = 1

/** Drop colors used by few beads's highest step (ConvertImage card DS-3), and how far a step with Shift goes. */
export const MOST_LEAST_COLOR_BEADS = 50
export const LEAST_COLOR_BEADS_SHIFT_STEP = 10

/** The matches with every code used by fewer than `leastBeads` beads joined into the nearest code that stays (ticket
 * 0891), for a reduced picture only: one whose colors fit the count (flat artwork, pixel art) keeps each. A color the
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

/** Each found color matched to the source and given the maker's choice, most beads first. */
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

/** What reduceDelivering is asked, as one value that can be sent to a worker and back (ticket 1163). */
export interface ReductionRequest {
  counts: ReadonlyMap<string, number>
  asked: number
  targets: readonly TargetColor[] | undefined
  choices: ColorChoices
  leastBeads: number
}

/** reduceDelivering for a request: the one function the reduction worker and the inline path both run. */
export function reduceRequested({ counts, asked, targets, choices, leastBeads }: ReductionRequest): ReducedColors {
  return reduceDelivering(counts, asked, targets, choices, leastBeads)
}

/** The picture reduced so the count asked comes out as bead colors (ticket 0892): more are asked until the rows reach
 * `asked` or the picture has no more to give; one with no more colors than asked is not padded.
 * @internal The app reduces through reduceRequested; the tests name this one. */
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

/** One row of Color by color (FoundColorRow card, ticket 0863): the found colors that become the same bead color, joined,
 * so the rows and their count are the bead colors Beads needed lists. */
export interface BeadColorRow {
  /** The found colors it joins, most beads first: a choice made on the row applies to every one. */
  pictureHexes: readonly string[]
  count: number
  /** Undefined when the colors are set to empty. */
  result: TargetColor | undefined
  /** The choice the joined colors share, none when they differ. */
  choice: FoundColorChoice | undefined
}

/** The found colors as Color by color's rows (ticket 0863): one per bead color they become, the colors set to empty
 * joined by the bead color they matched (so a row emptied stays one row), most beads first. Under Exact every found
 * color is its own. */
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

/** What each sampled hex becomes: its found color's result, or no bead. */
function resultLookup(reduced: ReducedColors, found: readonly FoundColor[]): (hex: string) => string | null {
  const byPicture = new Map(found.map((color) => [color.pictureHex, color.result?.hex ?? null]))
  return (hex) => byPicture.get(reduced.byHex.get(hex) ?? '') ?? null
}

/** The Project's grid from the Frame's sampled colors (undefined off the picture or too transparent). */
export function convertFrame(raw: readonly (readonly (string | undefined)[])[], reduced: ReducedColors, found: readonly FoundColor[]): Grid {
  const result = resultLookup(reduced, found)
  return raw.map((row) => row.map<Cell>((hex) => ({ color: hex === undefined ? null : result(hex) })))
}

/** The new Project's Palette (spec 0645): its built-in colors, then every other color its beads use, most beads first,
 * each an ordinary added swatch; a Bead color brings its code, built-in hex or not, from the Bead's `catalog` (ADR 0103).
 * No Image colors are kept. */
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

/** What Drop colors used by few beads did (ticket 0906): how many bead colors went into a nearer one and how many beads they had,
 * from the found colors with the minimum and the same with none (NO_LEAST_COLOR_BEADS). */
export function smallColorsJoined(joined: readonly FoundColor[], unjoined: readonly FoundColor[]): { colors: number; beads: number } {
  const used = (found: readonly FoundColor[]) => new Set(found.flatMap((color) => (color.result ? [color.result.hex] : []))).size
  let beads = 0
  joined.forEach((color, at) => {
    if (color.result && color.result.hex !== unjoined[at]?.result?.hex) beads += color.count
  })
  return { colors: Math.max(0, used(unjoined) - used(joined)), beads }
}
