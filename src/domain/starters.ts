import { findBead, type Bead } from './beads'
import type { BeadMap } from './canvas'
import { frameChanged, type FrameChange, type FrameChangeResult } from './changeFrame'
import { landedClear } from './frameLanding'
import { changedSettings, customFrameSize, followsWeave, frameGeometry, frameLayoutOf, frameShapeOf, settingsOf, settingValuesOf, type FrameShapeId, type FrameSettingName, type FrameSettings, type FringeStyle, type QuarterTurns, type TopShape } from './frameShape'
import type { GridDimensions, GridPosition, FrameRef } from './grid'
import { createProject, type CreateProjectInput } from './createProject'
import { resolveProjectBead } from './projectBead'
import { weaveOf } from './layerWeave'
import { canvasOf, frameToLay, withBackground, withCanvas, withLayer } from './layerRecord'
import { tableTurnOf } from './table'
import type { Background, Project } from './project'
import { estimatedSizeMm } from './projectSize'
import { addUsedColor, type PaletteCodes, type PaletteIds } from './palette'
import { setPalette } from './paletteEdits'
import { foxEarring } from './starterDesigns/foxEarring'
import { ombreShape } from './starterDesigns/ombreShape'
import type { Role, RoleBead } from './starterDesigns/roles'
import { delicaColors, type StarterColors, type StarterPalette } from './starterDesigns/starterColors'
import { stripMotif, type StripMotif } from './starterDesigns/stripMotifs'
import { backBeadsAt } from './pieceFaces'
import type { SettingSpec } from './settingSpec'
import { beadCell, describeWeave, withCell, type Weave } from './weave'
import categories from '../data/starters/categories.json'

// Each is drawn at any size by a generator rule (ADR 0108) and kept in `src/data/starters/` as a manifest
// (`<id>.starter.json`). A new one on an existing pattern is data alone.

export type StarterCategoryId = 'shapes' | 'earrings' | 'rings' | 'bands'

/** A Shape's is its Frame shape's and it is named by it, the others name their copy (`starters.options.<id>`). */
export type StarterId = string

/** A Custom frame's settings, or a Ring's or Band's Width in beads and its Ring size (EU: the inside round in mm) or
 * Wrist (cm, measured snug). */
export type StarterSizeName = FrameSettingName | 'width' | 'ringSize' | 'wrist'

/** The cards are drawn and counted with it. */
export const STARTER_BEAD_ID = 'miyuki/delica/11-0'

/** The piece the Homepage and the tour show, in place of New Project's presets, which the form keeps. */
export const FIRST_PROJECT_START: Readonly<CreateProjectInput> = { technique: 'peyote', beadId: STARTER_BEAD_ID }

/** In mm. */
export const BAND_CLASP_MM = 15

/** Round the wrist, in mm: a comfortable fit. */
const BAND_EASE_MM = 15

/** In mm: a Ring runs small once woven, so its band is this much longer than the finger's round. */
const RING_EASE_MM = 4

/** `frame` by its Frame shape's settings, `ring` and `band` as a strip woven across its width, shown lying across,
 * as long as the finger's round or the wrist. */
type StarterMeasureRule = 'frame' | 'ring' | 'band'

/** One generator module each, or a strip's motif. */
type StarterPattern = 'fox' | 'ombre' | 'ombreTurning' | StripMotif

/** Its default is where the setup starts. */
export type StarterSize = SettingSpec<StarterSizeName> & {
  /** Left out of a card's caption, where it would make it too long. */
  caption?: false
}

/** One of its Frame shape's settings names only what differs from the shape's own, any other every field. */
type ManifestSize = Partial<StarterSize> & Pick<StarterSize, 'id'>

/** @internal The registry test reads every manifest file as one, to find any no category lists. */
export interface StarterManifest {
  id: StarterId
  /** None for a Ring or Band. */
  shape?: FrameShapeId
  /** Its only Technique, one its Frame shape supports, and that Technique's settings. */
  weave: Weave
  measure: StarterMeasureRule
  pair?: true
  /** Fixed by the Starter, as the Earrings page names it. */
  fringeStyle?: FringeStyle
  /** Fixed as the style is; a point where left out. */
  topShape?: TopShape
  pattern: StarterPattern
  /** In Miyuki Delica codes. */
  palette: StarterPalette
  sizes: readonly ManifestSize[]
}

/** Its manifest, its sizes in full and its category. */
export interface Starter extends Omit<StarterManifest, 'sizes'> {
  category: StarterCategoryId
  sizes: readonly StarterSize[]
}

/** Its Starters are in the order its step shows them; `best` is the one whose design is its picture. */
export interface StarterCategory {
  id: StarterCategoryId
  starters: readonly Starter[]
  best: Starter
}

const MANIFESTS = import.meta.glob<StarterManifest>('../data/starters/*.starter.json', { eager: true, import: 'default' })

/** A setting of the Starter's Frame shape takes the shape's range and default where it gives none. */
function sizeOf(shape: FrameShapeId | undefined, size: ManifestSize): StarterSize {
  const own = frameShapeOf({ shape })?.settings.find((each) => each.id === size.id)
  return { ...own, ...size } as StarterSize
}

function starterOf({ sizes, ...manifest }: StarterManifest, category: StarterCategoryId): Starter {
  return { ...manifest, category, sizes: sizes.map((size) => sizeOf(manifest.shape, size)) }
}

const BY_ID = new Map(Object.values(MANIFESTS).map((manifest) => [manifest.id, manifest]))

/** In the order step 1 shows the categories (`categories.json`). */
export const STARTER_CATEGORIES: readonly StarterCategory[] = categories.map(({ id, best, starters }) => {
  const listed = starters.map((each) => starterOf(BY_ID.get(each)!, id as StarterCategoryId))
  return { id: id as StarterCategoryId, starters: listed, best: listed.find((starter) => starter.id === best)! }
})

export function starterById(id: StarterId): Starter {
  return STARTER_CATEGORIES.flatMap((each) => each.starters).find((starter) => starter.id === id)!
}

/** A Ring size is always in EU. */
export type StarterSizes = Partial<Record<StarterSizeName, number>>

/** Any size not given is its default. */
export interface StarterChoice {
  sizes: StarterSizes
  /** The Starter's own where none is given. */
  weave?: Weave
  /** The manifest's Delica codes where none are given; the nearest of another Bead line's catalog. */
  colors?: StarterColors
}

/** Its Bead and, on New Project, the device's start Background (the setup has no control for it). Left out, a Frame
 * keeps what it would have had: a new one the Canvas's, one replaced its own. */
export interface StarterLayerSettings {
  beadId: string
  background?: Background
}

export type StarterProjectChoice = StarterChoice & StarterLayerSettings & { name: string }

/** The setup's, or else the Starter's own. */
function weaveIn(starter: Starter, choice: Pick<StarterChoice, 'weave'>): Weave {
  return weaveOf(choice.weave ?? starter.weave)
}

/** As the setup starts. */
export function designSizes(starter: Starter): StarterSizes {
  return Object.fromEntries(starter.sizes.map((size) => [size.id, size.default]))
}

/** The Starter's default where the choice sets none. */
function sizeIn(starter: Starter, sizes: StarterSizes, id: StarterSizeName): number {
  return sizes[id] ?? starter.sizes.find((each) => each.id === id)!.default
}

/** With the others as they are: on a Fringe earring, Top rows up to what the widest point allows. */
export function starterSizeRanges(starter: Starter, sizes: StarterSizes, weave: Weave = starter.weave): Partial<Record<StarterSizeName, { min: number; max: number }>> {
  const custom = new Map(settingValuesOf({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave }).map((each) => [each.name as StarterSizeName, each]))
  return Object.fromEntries(starter.sizes.map(({ id, min, max }) => [id, { min: custom.get(id)?.min ?? min, max: custom.get(id)?.max ?? max }]))
}

/** Within its range, and on a Custom frame Starter kept together as a change of its Frame shape's settings keeps
 * them (a Fringe earring's Top rows + at its point grow its Width, a Width keeps a whole point whole, and a V
 * fringe's length moves with it). */
export function sizesWith(starter: Starter, sizes: StarterSizes, id: StarterSizeName, value: number, weave: Weave = starter.weave): StarterSizes {
  const { min, max } = starterSizeRanges(starter, sizes, weave)[id]!
  const set = { ...sizes, [id]: Math.min(max, Math.max(min, Math.round(value))) }
  if (starter.measure !== 'frame') return set
  const changed = changedSettings({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave }, { [id]: set[id] })
  return Object.fromEntries(starter.sizes.map((size) => [size.id, changed[size.id as FrameSettingName] ?? set[size.id]]))
}

/** As its layout keeps them: a peyote Width an odd number of blocks, the one below an even one; a Ring's or Band's
 * as they are. */
export function sizesIn(starter: Starter, sizes: StarterSizes, weave: Weave): StarterSizes {
  if (starter.measure !== 'frame') return sizes
  const kept = settingsOf({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave })!
  return Object.fromEntries(starter.sizes.map((size) => [size.id, kept[size.id as FrameSettingName] ?? sizeIn(starter, sizes, size.id)]))
}

/** In mm: a Ring's size and its ease, or a Band's wrist and its ease, less the clasp. */
const STRIP_LENGTH_MM: Readonly<Record<Exclude<StarterMeasureRule, 'frame'>, (starter: Starter, choice: Pick<StarterChoice, 'sizes'>) => number>> = {
  ring: (starter, { sizes }) => sizeIn(starter, sizes, 'ringSize') + RING_EASE_MM,
  band: (starter, { sizes }) => sizeIn(starter, sizes, 'wrist') * 10 + BAND_EASE_MM - BAND_CLASP_MM,
}

function customSettings(starter: Starter, { sizes }: Pick<StarterChoice, 'sizes'>): FrameSettings {
  const numbers = Object.fromEntries(starter.sizes.map(({ id }) => [id, sizeIn(starter, sizes, id)]))
  return { ...numbers, ...(starter.fringeStyle ? { fringeStyle: starter.fringeStyle } : {}), ...(starter.topShape ? { topShape: starter.topShape } : {}), ...(starter.pair ? { pair: true as const } : {}) }
}

/** A strip is woven across its width, so its length runs across the thread: down the rows in peyote and on a loom,
 * whose Canvas is turned a quarter to show it lying across, and along the rows in brick stitch, peyote turned a
 * quarter. */
function runsDown(weave: Weave): boolean {
  return describeWeave(weave).threadDirection === 'leftToRight'
}

/** In degrees clockwise, the quarter turn a strip lies across at. */
function lyingTurn(weave: Weave): number {
  return runsDown(weave) ? 90 : 0
}

/** In degrees clockwise: a strip lying across, a shape laid by its size and Bead alone upright, as it is charted;
 * none for a Fringe earring, laid in its Weave's own lines, which stands as the Canvas shows that Weave. */
function seenTurn(starter: Starter, weave: Weave): number | undefined {
  if (!starter.shape) return lyingTurn(weave)
  return followsWeave(starter) ? undefined : 0
}

/** A Custom frame's rectangle; a Ring or Band its length in beads on their sides and its Width, as its Weave works a
 * strip (`runsDown`). @internal Its test checks each Starter's size on its own. */
export function starterFrameSize(starter: Starter, choice: StarterChoice, bead: Bead): GridDimensions {
  const weave = weaveIn(starter, choice)
  if (starter.measure === 'frame') return customFrameSize(starter.shape!, customSettings(starter, choice), undefined, weave, beadCell(bead, weave.technique))
  const step = describeWeave(weave).stepMm(bead)
  const length = Math.max(1, Math.round(STRIP_LENGTH_MM[starter.measure](starter, choice) / (runsDown(weave) ? step.down : step.across)))
  const width = sizeIn(starter, choice.sizes, 'width')
  return runsDown(weave) ? { rows: length, columns: width } : { rows: width, columns: length }
}

/** One earring's, for a pair; a Star's front and back. */
export function starterBeadCount(starter: Starter, choice: StarterChoice, bead: Bead): number {
  const size = starterFrameSize(starter, choice, bead)
  const positions = frameGeometry({ shape: starter.shape, settings: customSettings(starter, choice), ...size, ...withCell(weaveIn(starter, choice), beadCell(bead, weaveIn(starter, choice).technique)) }).positions()
  const back = starterBack(starter, choice)
  const beads = back ? positions.reduce((sum, position) => sum + back(position), 0) : positions.length
  // The setup says "each" and doubles it for the pair.
  return starter.pair ? beads / 2 : beads
}

/** None where its back doesn't mirror its face; see `backBeadsAt`. */
function starterBack(starter: Starter, choice: StarterChoice): ReturnType<typeof backBeadsAt> {
  return backBeadsAt({ shape: starter.shape, settings: customSettings(starter, choice) })
}

/** A Star's back mirrors its face. */
export function starterCountsBack(starter: Starter, choice: StarterChoice): boolean {
  return starterBack(starter, choice) !== undefined
}

/** A Shape's or earring's width and height; a Ring's inside across, its width and its rows round; a Band's width,
 * its length and its rows. */
export type StarterMeasure =
  | { shape: 'frame'; widthMm: number; heightMm: number }
  | { shape: 'ring'; insideMm: number; widthMm: number; rows: number }
  | { shape: 'band'; widthMm: number; lengthMm: number; rows: number }

export function starterMeasure(starter: Starter, choice: StarterChoice, bead: Bead): StarterMeasure {
  const { rows, columns } = starterFrameSize(starter, choice, bead)
  const { technique } = weaveIn(starter, choice)
  if (starter.measure === 'frame') {
    return { shape: 'frame', ...estimatedSizeMm({ rows, columns, shape: starter.shape, settings: customSettings(starter, choice) }, bead, technique) }
  }
  const size = estimatedSizeMm({ rows, columns }, bead, technique)
  const down = runsDown(weaveIn(starter, choice))
  const [lengthMm, widthMm] = down ? [size.heightMm, size.widthMm] : [size.widthMm, size.heightMm]
  // Where every other line shifts, a round zig-zags through two lines as a pattern counts it.
  const round = (down ? rows : columns) * (describeWeave(weaveIn(starter, choice)).shifted ? 2 : 1)
  if (starter.measure === 'ring') return { shape: 'ring', insideMm: sizeIn(starter, choice.sizes, 'ringSize') / Math.PI, widthMm, rows: round }
  return { shape: 'band', widthMm, lengthMm, rows: round }
}

/** From the generator its manifest names, on the Frame's layout or, for a strip, its bead centres. */
function designRoles(starter: Starter, choice: StarterChoice, bead: Bead): RoleBead[] {
  const weave = withCell(weaveIn(starter, choice), beadCell(bead, weaveIn(starter, choice).technique))
  if (starter.measure !== 'frame') {
    const { rows, columns } = starterFrameSize(starter, choice, bead)
    return stripMotif(starter.pattern as StripMotif, rows, columns, weave, runsDown(weave))
  }
  const settings = customSettings(starter, choice)
  const layout = frameLayoutOf({ shape: starter.shape, settings, ...weave })!
  if (starter.pattern === 'fox') return foxEarring(layout, { topWidth: sizeIn(starter, choice.sizes, 'topWidth'), fringeLength: settings.fringeLength, fringeStyle: settings.fringeStyle })
  return ombreShape(layout, starter.pattern === 'ombreTurning')
}

/** The setup's, or the manifest's own Delica codes. */
function colorsOf(starter: Starter, choice: Pick<StarterChoice, 'colors'>): StarterColors {
  return choice.colors ?? delicaColors(starter.palette)
}

function starterBeads(starter: Starter, choice: StarterChoice, bead: Bead): BeadMap {
  const colors = colorsOf(starter, choice)
  const beads: BeadMap = {}
  for (const { row, column, role } of designRoles(starter, choice, bead)) (beads[row] ??= {})[column] = colors[role]!.hex
  return beads
}

/** Last in their catalog's section, each with its code. */
function withDesignColors(project: Project, colors: StarterColors, roles: readonly Role[]): Project {
  let ids: PaletteIds = project.palette
  let codes: PaletteCodes = {}
  for (const role of roles) {
    const { hex, code } = colors[role]!
    const joined = addUsedColor(ids, hex, { ...project.paletteCodes, ...codes }, code)
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
  }
  return setPalette(project, ids, codes)
}

/** Round a Canvas position, turned as it is seen. Where that meets another Frame's margin it goes to the nearest
 * place clear of them. */
export function placedStarter(project: Project, starter: Starter, choice: StarterChoice & Partial<StarterLayerSettings>, centre: GridPosition, ref: FrameRef): FrameChangeResult {
  const bead = choice.beadId === undefined ? undefined : findBead(choice.beadId)
  const placement = starterPlacement(starter, choice, centre, bead ?? resolveProjectBead(project)!, project)
  const placed = frameChanged(project, placement, ref)
  if (placed.kind !== 'changed') return placed
  const colored = (laid: Project) => withDesignColors(laid, colorsOf(starter, choice), usedRoles(starter))
  if (!bead && choice.background === undefined) return { kind: 'changed', project: colored(landedClear(placed.project, ref)) }
  // Laid again once it has its Bead, so it lies round the centre at that Bead's size.
  const dressed = withLayer(placed.project, ref, { bead })
  const again = frameChanged(choice.background === undefined ? dressed : withBackground(dressed, ref, choice.background), placement, ref)
  return again.kind === 'changed' ? { kind: 'changed', project: colored(landedClear(again.project, ref)) } : again
}

/** In a fixed order. */
function usedRoles(starter: Starter): Role[] {
  return (['ground', 'body', 'light', 'accent', 'tip'] as const).filter((role) => starter.palette[role] !== undefined)
}

/** Round a Canvas position, a Ring's or Band's length in `bead` and its angle the one it is seen at. */
function starterPlacement(starter: Starter, choice: StarterChoice, centre: GridPosition, bead: Bead, project: Project): FrameChange {
  const beads = starterBeads(starter, choice, bead)
  const weave = weaveIn(starter, choice)
  // The one it is seen at less the Table's own turn, so it lands on screen as charted whatever the Table turn. A Fringe
  // earring is seen as the Canvas shows its Weave.
  const intended = seenTurn(starter, weave) ?? canvasOf(project).orientation
  const quarterTurns = ((((Math.round((intended - tableTurnOf(project)) / 90) % 4) + 4) % 4) as QuarterTurns)
  const turned = { quarterTurns }
  if (starter.shape) return { custom: { shape: starter.shape, settings: customSettings(starter, choice), centre, beads, weave, ...turned } }
  const { rows, columns } = starterFrameSize(starter, choice, bead)
  return { place: { frame: { rows, columns }, centre, weave, beads, ...turned } }
}

/** The Frame's first row and column are at the origin, and the Canvas copies its Layer settings, turned so a Ring or
 * Band lies across and a shape stands as charted. Nothing in it records the Starter. */
export function starterProject(starter: Starter, choice: StarterChoice & Pick<StarterProjectChoice, 'name' | 'beadId'> & Partial<StarterLayerSettings>): Project {
  const { name, beadId, background } = choice
  const made = createProject({ name, ...weaveIn(starter, choice), beadId, ...(background !== undefined ? { background } : {}) })
  const seen = seenTurn(starter, weaveIn(starter, choice))
  const project = seen === undefined ? made : withCanvas(made, { orientation: seen })
  const { rows, columns } = starterFrameSize(starter, choice, resolveProjectBead(project)!)
  const placed = placedStarter(project, starter, choice, { row: Math.floor(rows / 2), column: Math.floor(columns / 2) }, frameToLay(project))
  return placed.kind === 'changed' ? placed.project : project
}

/** To the nearest half: US size n is 11.63 + 0.8128 × n mm across, as the usual conversion charts give it. */
export function usRingSize(eu: number): number {
  return Math.round(((eu / Math.PI - 11.63) / 0.8128) * 2) / 2
}
