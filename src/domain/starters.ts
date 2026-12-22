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

// The Starters (spec 0590, tickets 0596, 0597, 0633, 1336; StarterGallery card): each a pattern for a Frame, drawn at any
// size in real Delica colors by a generator rule (ADR 0108), kept with the app in `src/data/starters/` as a manifest
// (`<id>.starter.json`). A new one on an existing pattern is data alone.

/** The Starter gallery's categories. */
export type StarterCategoryId = 'shapes' | 'earrings' | 'rings' | 'bands'

/** A Starter by id: a Shape's is its Frame shape's and it is named by it, the others name their copy (`starters.options.<id>`). */
export type StarterId = string

/** What a Starter's setup sizes in numbers: a Custom frame's settings, or a Ring's or Band's Width in beads and its Ring
 * size (EU: the inside round in mm) or Wrist (cm, measured snug). */
export type StarterSizeName = FrameSettingName | 'width' | 'ringSize' | 'wrist'

/** The Bead the cards are drawn and counted with (StarterGallery card): Delica 11/0. */
export const STARTER_BEAD_ID = 'miyuki/delica/11-0'

/** What the Homepage's first Project starts on (ticket 0945): peyote on the Starters' Bead, the piece the Homepage and
 * the tour show, in place of New Project's presets, which the form keeps. */
export const FIRST_PROJECT_START: Readonly<CreateProjectInput> = { technique: 'peyote', beadId: STARTER_BEAD_ID }

/** What a Band leaves for its clasp, in mm (StarterGallery card). */
export const BAND_CLASP_MM = 15

/** A Band's ease round the wrist, in mm: what a comfortable fit was before Fit went (ticket 1336). */
const BAND_EASE_MM = 15

/** A Ring runs small once woven, so its band is this much longer than the finger's round, in mm (StarterGallery card). */
const RING_EASE_MM = 4

/** How a Starter's Frame is sized and measured, the rule its manifest names (ticket 0633): `frame` by its Frame shape's
 * settings, `ring` and `band` as a strip woven across its width (ticket 0832), shown lying across, as long as the
 * finger's round or the wrist. */
type StarterMeasureRule = 'frame' | 'ring' | 'band'

/** The pattern a Starter's design is drawn by (ADR 0108): one generator module each, or a strip's motif. */
type StarterPattern = 'fox' | 'ombre' | 'ombreTurning' | StripMotif

/** One size of a Starter, in the shape every setting has (ADR 0078): its default is where the setup starts. */
export type StarterSize = SettingSpec<StarterSizeName> & {
  /** Left out of a card's caption, where it would make it too long. */
  caption?: false
}

/** A size as a manifest gives it: one of its Frame shape's settings names only what differs from the shape's own, any
 * other every field. */
type ManifestSize = Partial<StarterSize> & Pick<StarterSize, 'id'>

/** A Starter's manifest (ticket 0633), the file `<id>.starter.json`: its Frame shape, its Frame's Weave, its sizes, its
 * pattern and palette (ADR 0108), how it is measured, and whether it is made as a pair (an earring).
 * @internal The registry test reads every manifest file as one, to find any no category lists. */
export interface StarterManifest {
  id: StarterId
  /** Its Frame shape: a Shape's or an earring's; none for a Ring or Band, a Frame without one. */
  shape?: FrameShapeId
  /** Its Frame's Weave (ADR 0079): its only Technique, one its Frame shape supports, and that Technique's settings. */
  weave: Weave
  measure: StarterMeasureRule
  pair?: true
  /** How a Fringe earring's strands hang: fixed by the Starter, as the Earrings page names it. */
  fringeStyle?: FringeStyle
  /** The shape of a Fringe earring's top, fixed as its style is (ticket 1433); a point where left out. */
  topShape?: TopShape
  pattern: StarterPattern
  /** Its colors by role, in Miyuki Delica codes. */
  palette: StarterPalette
  sizes: readonly ManifestSize[]
}

/** A ready-made pattern for a Frame (ADR 0077): its manifest, its sizes in full and its category. A Ring or Band is a
 * Frame without a Frame shape, sized for the finger or the wrist. */
export interface Starter extends Omit<StarterManifest, 'sizes'> {
  category: StarterCategoryId
  sizes: readonly StarterSize[]
}

/** A category of the gallery: its Starters in the order its step shows them, and the one whose design is its picture. */
export interface StarterCategory {
  id: StarterCategoryId
  starters: readonly Starter[]
  best: Starter
}

const MANIFESTS = import.meta.glob<StarterManifest>('../data/starters/*.starter.json', { eager: true, import: 'default' })

/** A size in full: a setting of the Starter's Frame shape takes the shape's range and default where it gives none. */
function sizeOf(shape: FrameShapeId | undefined, size: ManifestSize): StarterSize {
  const own = frameShapeOf({ shape })?.settings.find((each) => each.id === size.id)
  return { ...own, ...size } as StarterSize
}

/** A Starter from its manifest, in the category that lists it. */
function starterOf({ sizes, ...manifest }: StarterManifest, category: StarterCategoryId): Starter {
  return { ...manifest, category, sizes: sizes.map((size) => sizeOf(manifest.shape, size)) }
}

const BY_ID = new Map(Object.values(MANIFESTS).map((manifest) => [manifest.id, manifest]))

/** The registry, in the order step 1 shows the categories (`categories.json`): each its Starters in order, and the one
 * whose design is its picture. */
export const STARTER_CATEGORIES: readonly StarterCategory[] = categories.map(({ id, best, starters }) => {
  const listed = starters.map((each) => starterOf(BY_ID.get(each)!, id as StarterCategoryId))
  return { id: id as StarterCategoryId, starters: listed, best: listed.find((starter) => starter.id === best)! }
})

/** The Starter with this id. */
export function starterById(id: StarterId): Starter {
  return STARTER_CATEGORIES.flatMap((each) => each.starters).find((starter) => starter.id === id)!
}

/** A Starter's sizes as the setup holds them: a value for each, a Ring size always in EU. */
export type StarterSizes = Partial<Record<StarterSizeName, number>>

/** What the setup asks of a Starter: its sizes (any not given are its defaults), and the Frame's Weave and the colors
 * its design is laid in. The design is always laid in, at these sizes (ADR 0108). */
export interface StarterChoice {
  sizes: StarterSizes
  /** The Frame's Weave as the setup sets it (ticket 0671); the Starter's own where none is given. */
  weave?: Weave
  /** The colors by role: the manifest's Delica codes where none are given; the nearest of another Bead line's catalog. */
  colors?: StarterColors
}

/** The rest of the Frame's Layer settings a Starter's setup sets (ADR 0079, ticket 0671): its Bead and, on New Project,
 * the device's start Background (the setup has no control for it, ticket 1336). Left out, a Frame keeps what it would
 * have had: a new one the Canvas's, one replaced its own. */
export interface StarterLayerSettings {
  beadId: string
  background?: Background
}

/** What a Starter's setup asks on New Project (ticket 0671): its choice, the Frame's Layer settings and a name. */
export type StarterProjectChoice = StarterChoice & StarterLayerSettings & { name: string }

/** The Weave a choice weaves a Starter's Frame in: the setup's, or else the Starter's own. */
function weaveIn(starter: Starter, choice: Pick<StarterChoice, 'weave'>): Weave {
  return weaveOf(choice.weave ?? starter.weave)
}

/** A Starter's sizes as the setup starts. */
export function designSizes(starter: Starter): StarterSizes {
  return Object.fromEntries(starter.sizes.map((size) => [size.id, size.default]))
}

/** A size the choice sets, or the Starter's default where it sets none. */
function sizeIn(starter: Starter, sizes: StarterSizes, id: StarterSizeName): number {
  return sizes[id] ?? starter.sizes.find((each) => each.id === id)!.default
}

/** The range each of a Starter's sizes may take with the others as they are: on a Fringe earring, Top rows up to what
 * the widest point allows (ticket 1336). */
export function starterSizeRanges(starter: Starter, sizes: StarterSizes, weave: Weave = starter.weave): Partial<Record<StarterSizeName, { min: number; max: number }>> {
  const custom = new Map(settingValuesOf({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave }).map((each) => [each.name as StarterSizeName, each]))
  return Object.fromEntries(starter.sizes.map(({ id, min, max }) => [id, { min: custom.get(id)?.min ?? min, max: custom.get(id)?.max ?? max }]))
}

/** A Starter's sizes with one set from its stepper (tickets 0814, 1336): within its range, and on a Custom frame Starter
 * kept together as a change of its Frame shape's settings keeps them (a Fringe earring's Top rows + at its point grow
 * its Width, a Width keeps a whole point whole, and a V fringe's length moves with it, ticket 0816). */
export function sizesWith(starter: Starter, sizes: StarterSizes, id: StarterSizeName, value: number, weave: Weave = starter.weave): StarterSizes {
  const { min, max } = starterSizeRanges(starter, sizes, weave)[id]!
  const set = { ...sizes, [id]: Math.min(max, Math.max(min, Math.round(value))) }
  if (starter.measure !== 'frame') return set
  const changed = changedSettings({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave }, { [id]: set[id] })
  return Object.fromEntries(starter.sizes.map((size) => [size.id, changed[size.id as FrameSettingName] ?? set[size.id]]))
}

/** A Custom frame Starter's sizes as its layout keeps them in a Weave (ticket 0814): a peyote Width an odd number of
 * blocks, the one below an even one; a Ring's or Band's as they are. */
export function sizesIn(starter: Starter, sizes: StarterSizes, weave: Weave): StarterSizes {
  if (starter.measure !== 'frame') return sizes
  const kept = settingsOf({ shape: starter.shape, settings: customSettings(starter, { sizes }), ...weave })!
  return Object.fromEntries(starter.sizes.map((size) => [size.id, kept[size.id as FrameSettingName] ?? sizeIn(starter, sizes, size.id)]))
}

/** A strip rule's length round the finger or wrist, in mm: a Ring's size and its ease, or a Band's wrist and its ease,
 * less the clasp. */
const STRIP_LENGTH_MM: Readonly<Record<Exclude<StarterMeasureRule, 'frame'>, (starter: Starter, choice: Pick<StarterChoice, 'sizes'>) => number>> = {
  ring: (starter, { sizes }) => sizeIn(starter, sizes, 'ringSize') + RING_EASE_MM,
  band: (starter, { sizes }) => sizeIn(starter, sizes, 'wrist') * 10 + BAND_EASE_MM - BAND_CLASP_MM,
}

/** A Custom frame Starter's settings for a choice: its sizes in its Frame shape's settings, its Fringe style, top shape and pair. */
function customSettings(starter: Starter, { sizes }: Pick<StarterChoice, 'sizes'>): FrameSettings {
  const numbers = Object.fromEntries(starter.sizes.map(({ id }) => [id, sizeIn(starter, sizes, id)]))
  return { ...numbers, ...(starter.fringeStyle ? { fringeStyle: starter.fringeStyle } : {}), ...(starter.topShape ? { topShape: starter.topShape } : {}), ...(starter.pair ? { pair: true as const } : {}) }
}

/** Whether a strip's length runs down a Weave's rows (ticket 0832). A strip is woven across its width, the thread from
 * edge to edge, so its length runs across the thread: down the rows in peyote and on a loom, whose Canvas is turned a
 * quarter to show it lying across, and along the rows in brick stitch, peyote turned a quarter. */
function runsDown(weave: Weave): boolean {
  return describeWeave(weave).threadDirection === 'leftToRight'
}

/** The quarter turn a strip in a Weave lies across at, in degrees clockwise: what a new Project's Canvas starts at. */
function lyingTurn(weave: Weave): number {
  return runsDown(weave) ? 90 : 0
}

/** The quarter turn a Starter's Frame is seen at, in degrees clockwise: a strip lying across, a shape laid by its size
 * and Bead alone upright, as it is charted (ticket 0872); none for a Fringe earring, laid in its Weave's own lines, which
 * stands as the Canvas shows that Weave. */
function seenTurn(starter: Starter, weave: Weave): number | undefined {
  if (!starter.shape) return lyingTurn(weave)
  return followsWeave(starter) ? undefined : 0
}

/** A Starter's Frame rows and columns for a choice on a Bead: a Custom frame's rectangle; a Ring or Band its length in
 * beads on their sides and its Width, as its Weave works a strip (`runsDown`).
 * @internal Its test checks each Starter's size on its own. */
export function starterFrameSize(starter: Starter, choice: StarterChoice, bead: Bead): GridDimensions {
  const weave = weaveIn(starter, choice)
  if (starter.measure === 'frame') return customFrameSize(starter.shape!, customSettings(starter, choice), undefined, weave, beadCell(bead, weave.technique))
  const step = describeWeave(weave).stepMm(bead)
  const length = Math.max(1, Math.round(STRIP_LENGTH_MM[starter.measure](starter, choice) / (runsDown(weave) ? step.down : step.across)))
  const width = sizeIn(starter, choice.sizes, 'width')
  return runsDown(weave) ? { rows: length, columns: width } : { rows: width, columns: length }
}

/** How many beads a Starter's Frame holds for a choice on a Bead (one earring's, for a pair): every position its
 * geometry has, a Star's front and back (ticket 0875). */
export function starterBeadCount(starter: Starter, choice: StarterChoice, bead: Bead): number {
  const size = starterFrameSize(starter, choice, bead)
  const positions = frameGeometry({ shape: starter.shape, settings: customSettings(starter, choice), ...size, ...withCell(weaveIn(starter, choice), beadCell(bead, weaveIn(starter, choice).technique)) }).positions()
  const back = starterBack(starter, choice)
  const beads = back ? positions.reduce((sum, position) => sum + back(position), 0) : positions.length
  // A pair's count is one earring's: the setup says "each" and doubles it for the pair.
  return starter.pair ? beads / 2 : beads
}

/** How a Starter's Frame counts its back, where its back mirrors its face (ticket 0875, a Star): see `backBeadsAt`. */
function starterBack(starter: Starter, choice: StarterChoice): ReturnType<typeof backBeadsAt> {
  return backBeadsAt({ shape: starter.shape, settings: customSettings(starter, choice) })
}

/** Whether a Starter's bead count is its piece's front and back (ticket 0875): a Star's back mirrors its face. */
export function starterCountsBack(starter: Starter, choice: StarterChoice): boolean {
  return starterBack(starter, choice) !== undefined
}

/** What a Starter's setup measures with a Bead (StarterGallery card, Setup): a Shape's or earring's width and height; a
 * Ring's inside across, its width and its rows round; a Band's width, its length and its rows. */
export type StarterMeasure =
  | { shape: 'frame'; widthMm: number; heightMm: number }
  | { shape: 'ring'; insideMm: number; widthMm: number; rows: number }
  | { shape: 'band'; widthMm: number; lengthMm: number; rows: number }

/** A Starter's Frame for a choice, measured with a Bead by its measuring rule. */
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

/** The roles a Starter's pattern gives every bead of its Frame at a choice: the generator its manifest names (ADR 0108),
 * on the Frame's layout or, for a strip, its bead centres. */
function designRoles(starter: Starter, choice: StarterChoice, bead: Bead): RoleBead[] {
  const weave = withCell(weaveIn(starter, choice), beadCell(bead, weaveIn(starter, choice).technique))
  if (starter.measure !== 'frame') {
    const { rows, columns } = starterFrameSize(starter, choice, bead)
    return stripMotif(starter.pattern as StripMotif, rows, columns, weave, runsDown(weave))
  }
  const settings = customSettings(starter, choice)
  const layout = frameLayoutOf({ shape: starter.shape, settings, ...weave })!
  if (starter.pattern === 'fox') return foxEarring(layout, { topWidth: sizeIn(starter, choice.sizes, 'topWidth'), topRows: sizeIn(starter, choice.sizes, 'topRows'), fringeLength: settings.fringeLength, fringeStyle: settings.fringeStyle })
  return ombreShape(layout, starter.pattern === 'ombreTurning')
}

/** The colors a choice lays a Starter's design in: the setup's, or the manifest's own Delica codes. */
function colorsOf(starter: Starter, choice: Pick<StarterChoice, 'colors'>): StarterColors {
  return choice.colors ?? delicaColors(starter.palette)
}

/** The beads a Starter puts in place: its pattern at its sizes, in its colors (ADR 0108). */
function starterBeads(starter: Starter, choice: StarterChoice, bead: Bead): BeadMap {
  const colors = colorsOf(starter, choice)
  const beads: BeadMap = {}
  for (const { row, column, role } of designRoles(starter, choice, bead)) (beads[row] ??= {})[column] = colors[role]!.hex
  return beads
}

/** The Palette's ids and codes with the design's colors in, last in their catalog's section, each with its code. */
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

/** Add Frame from Starter (tickets 0596, 0671, 1222): the Starter's Frame as a new Frame round a Canvas position, in the
 * setup's Layer settings, with its design or empty, turned as it is seen (0832, 0872). Where that meets another Frame's
 * margin it goes to the nearest place clear of them (spec 1214). */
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

/** The roles a Starter's manifest gives a code, in a fixed order. */
function usedRoles(starter: Starter): Role[] {
  return (['ground', 'body', 'light', 'accent', 'tip'] as const).filter((role) => starter.palette[role] !== undefined)
}

/** The Frame change that puts a Starter's Frame in place round a Canvas position, a Ring's or Band's length in `bead`
 * and its angle the one it is seen at (`seenTurn`), on the Canvas's grid. */
function starterPlacement(starter: Starter, choice: StarterChoice, centre: GridPosition, bead: Bead, project: Project): FrameChange {
  const beads = starterBeads(starter, choice, bead)
  const weave = weaveIn(starter, choice)
  // Its quarter turn on the Table is the one it is seen at less the Table's own turn, so it lands on screen as charted
  // whatever the Table turn (tickets 1188, 1336, spec 1234). A Fringe earring is seen as the Canvas shows its Weave.
  const intended = seenTurn(starter, weave) ?? canvasOf(project).orientation
  const quarterTurns = ((((Math.round((intended - tableTurnOf(project)) / 90) % 4) + 4) % 4) as QuarterTurns)
  const turned = { quarterTurns }
  if (starter.shape) return { custom: { shape: starter.shape, settings: customSettings(starter, choice), centre, beads, weave, ...turned } }
  const { rows, columns } = starterFrameSize(starter, choice, bead)
  return { place: { frame: { rows, columns }, centre, weave, beads, ...turned } }
}

/** A new Project from a Starter (New Project's Pick a starter): its Frame as the setup sets it, with its first row and
 * column at the origin, and its Canvas a copy of the Frame's Layer settings (ADR 0079), turned so a Ring or Band lies
 * across (ticket 0832) and a shape stands as charted (ticket 0872). Nothing in it records the Starter. */
export function starterProject(starter: Starter, choice: StarterChoice & Pick<StarterProjectChoice, 'name' | 'beadId'> & Partial<StarterLayerSettings>): Project {
  const { name, beadId, background } = choice
  const made = createProject({ name, ...weaveIn(starter, choice), beadId, ...(background !== undefined ? { background } : {}) })
  const seen = seenTurn(starter, weaveIn(starter, choice))
  const project = seen === undefined ? made : withCanvas(made, { orientation: seen })
  const { rows, columns } = starterFrameSize(starter, choice, resolveProjectBead(project)!)
  const placed = placedStarter(project, starter, choice, { row: Math.floor(rows / 2), column: Math.floor(columns / 2) }, frameToLay(project))
  return placed.kind === 'changed' ? placed.project : project
}

/** A Ring size in US sizes, to the nearest half, from the EU one (the inside round in mm), the setup's read-only hint: US size n is
 * 11.63 + 0.8128 × n mm across, as the usual conversion charts give it. */
export function usRingSize(eu: number): number {
  return Math.round(((eu / Math.PI - 11.63) / 0.8128) * 2) / 2
}
