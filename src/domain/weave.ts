import { threadMeasures, type Bead, type BeadMeasures } from './beads'
import type { Rect } from './canvas'
import type { GridPosition } from './grid'
import { columnsGeometry } from './columnsGeometry'
import { rowsGeometry } from './rowsGeometry'
import { fromBottom, fromTop, fromWidest, onward, type RowSteps } from './rowSteps'
import { downAndUp, straightAcross, throughRowBefore, type RowThread } from './rowThread'
import { settingValue, type SettingSpec } from './settingSpec'
import type { CellCenter, GeometryNumber, GeometryRef, GeometryStrategy, WeaveGeometry } from './weaveGeometry'

export type Technique = keyof typeof TECHNIQUE_RULES

/** Every other line shifts, as ordinary peyote's and brick stitch's do. */
const ONE_LINE_BLOCK = 1
/** The most beads a Drop may pick up in one stitch, so the most lines level beside each other. */
const MAX_DROP = 20
/** One more than the longest cycle a stagger repeats after. */
const MAX_CYCLE = 2 * MAX_DROP + 1

/** A Fringe earring's strands are its plain grid: rows and columns, unstaggered. */
export const STRAND_TECHNIQUE: Technique = 'loom'

/** `sets` is the number of its Technique's geometry it sets in place of the entry's own, where it changes the
 * layout. */
interface TechniqueSetting<Sets extends string = GeometryNumber> extends SettingSpec {
  sets?: Sets
}

/** The beads each stitch picks up, so the lines' block, 1 (every other line) up to MAX_DROP; the same cells, so a
 * change loses no bead. Each Technique that has one keeps its own, under its own id and words. */
function dropSetting<Id extends string>(id: Id): TechniqueSetting<'block'> & { id: Id } {
  return { id, labelKey: id, min: ONE_LINE_BLOCK, max: MAX_DROP, step: 1, default: ONE_LINE_BLOCK, sets: 'block', shapesGrid: true }
}

/** 1 is ordinary peyote. */
const PEYOTE_DROP_SETTING = dropSetting('peyoteDrop')

/** 1 is ordinary brick stitch. */
export const BRICK_DROP_SETTING = dropSetting('brickDrop')

/** By id: each its Technique describes, and any kept off it (brick stitch's Drop on peyote, for a switch back). */
export type TechniqueSettings = Readonly<Record<string, number>>

/** Shared: a Weave's description is asked for per bead. */
const NO_SETTINGS: TechniqueSettings = Object.freeze({})

/** A Project is one, and so is its Frame. */
export interface Weave {
  technique: Technique
  /** By id; a setting left out is its default. */
  techniqueSettings?: TechniqueSettings
  /** Absent is the Technique's own cell. Never stored with a layer: the layer's Bead decides it (`beadCell`). */
  cell?: BeadCell
  /** The line of the stagger's cycle the layer's own first line is: 0 for one that begins on an unshifted line. A
   * Frame made from the Canvas on a shifted line holds where it started, so it needs no empty line above or beside
   * it. Along the rows on brick stitch, the columns on peyote; none on loom. */
  staggerStart?: number
}

/** As laid on its Technique's Grid: its height over its width, and how much of the cell's width its corners are
 * rounded by, from the Bead's Form factor. */
export interface BeadCell {
  aspect: number
  roundness: number
}

/** Fixed by the Technique, never a setting. Each bead is laid with its hole along it. */
type ThreadDirection = 'leftToRight' | 'topToBottom'

interface TechniqueRules<G extends GeometryRef = GeometryRef> {
  /** A key in the `techniques` translations: a plain string, checked in every language by a test. */
  nameKey: string
  threadDirection: ThreadDirection
  /** In degrees clockwise, for a new Canvas: peyote's columns are staggered, so it starts turned a quarter and shows
   * its stagger along the rows, the way a weaver pictures it. */
  startOrientation: number
  /** Ask the Row order, never these: it holds what was chosen when the first row was marked done. */
  rowSteps: RowSteps
  /** The way the thread goes through one of its rows. */
  rowThread: RowThread
  /** A row goes on the needle from its other end than the Word chart lists it from. */
  needleFromChartEnd?: true
  geometry: G
  /** In the order they are offered; one that sets a number of its geometry sets one of this geometry's own. */
  settings: readonly TechniqueSetting<GeometryNumber<G>>[]
  /** `marked` rows carry an (L) or (R) for the end they start from, the others all read left to right. */
  wordChart: { marked: boolean }
  /** What one of its beads costs to draw on every move of a drag, in square beads: a rounded bead costs three
   * (measured). */
  draftCost: number
}

/** On whichever geometry kind an entry names, so a setting may set only a number that kind has. */
type CheckedRules = { [Kind in GeometryRef['kind']]: TechniqueRules<Extract<GeometryRef, { kind: Kind }>> }[GeometryRef['kind']]

const ROUNDED_BEAD_CORNER = 0.22

/** A Technique on an existing geometry is an entry here (ADR 0078). */
const TECHNIQUE_RULES = {
  loom: {
    nameKey: 'loom',
    threadDirection: 'leftToRight',
    startOrientation: 0,
    rowSteps: { first: fromTop, next: onward },
    rowThread: straightAcross,
    needleFromChartEnd: true,
    geometry: { kind: 'rows', shifted: false, shift: 0, cellAspect: 1, roundness: 0, passes: 'one', block: ONE_LINE_BLOCK },
    settings: [],
    wordChart: { marked: false },
    draftCost: 1,
  },
  peyote: {
    nameKey: 'peyote',
    threadDirection: 'leftToRight',
    startOrientation: 90,
    rowSteps: { first: fromBottom, next: onward },
    rowThread: throughRowBefore,
    geometry: { kind: 'columns', shift: 0.5, cellAspect: 1, roundness: ROUNDED_BEAD_CORNER, passes: 'twoAfterFirst', block: ONE_LINE_BLOCK },
    settings: [PEYOTE_DROP_SETTING],
    wordChart: { marked: true },
    draftCost: 3,
  },
  brick: {
    nameKey: 'brick',
    threadDirection: 'topToBottom',
    startOrientation: 0,
    rowSteps: { first: fromWidest, next: onward },
    rowThread: downAndUp,
    geometry: { kind: 'rows', shifted: true, shift: 0.5, cellAspect: 1, roundness: 0, passes: 'one', block: ONE_LINE_BLOCK },
    settings: [BRICK_DROP_SETTING],
    wordChart: { marked: true },
    draftCost: 1,
  },
} satisfies Record<string, CheckedRules>

const RULES: Record<Technique, TechniqueRules> = TECHNIQUE_RULES

/** Its length through the hole, with the thread slack, runs the way the thread does, and its diameter across. A
 * turned bead swaps them. */
function laidMm(direction: ThreadDirection, bead: BeadMeasures): { widthMm: number; heightMm: number } {
  const { alongMm, acrossMm } = threadMeasures(bead)
  return direction === 'leftToRight' ? { widthMm: alongMm, heightMm: acrossMm } : { widthMm: acrossMm, heightMm: alongMm }
}

/** The Bead as its Technique lays it (ADR 0068). No Bead (a bare Weave) leaves the Technique's own cell. */
export function beadCell(bead: (BeadMeasures & { formFactor: Pick<Bead['formFactor'], 'roundness'> }) | undefined, technique: Technique): BeadCell | undefined {
  if (!bead) {
    return undefined
  }
  const { widthMm, heightMm } = laidMm(RULES[technique].threadDirection, bead)
  return { aspect: heightMm / widthMm, roundness: bead.formFactor.roundness }
}

/** None, without a Bead, leaves it as it is. */
export function withCell(weave: Weave, cell: BeadCell | undefined): Weave {
  return cell ? { ...weave, cell } : weave
}

/** In the order the choices are listed: the config map's own, so a new entry is listed too. */
export const TECHNIQUES = Object.keys(TECHNIQUE_RULES) as readonly Technique[]

/** For a new Project and an unframed Canvas. */
export const DEFAULT_TECHNIQUE: Technique = TECHNIQUES[0]

interface BeadLaid {
  /** As this Technique lays it: its width across and its height down. */
  beadMm(bead: BeadMeasures): { widthMm: number; heightMm: number }
  /** From one Bead to the next. */
  stepMm(bead: BeadMeasures): { across: number; down: number }
}

export interface WeaveDescription extends Omit<TechniqueRules, 'geometry'>, WeaveGeometry, BeadLaid {
  /** The line of the stagger's cycle the layer's first line is; 0 where lines stand straight. */
  staggerStart: number
}

/** Each its Technique describes, read within its range, or else its default. Another Technique's (brick stitch's
 * Drop kept off it) is left out. */
export function weaveSettings(weave: Weave): TechniqueSettings {
  const { settings } = RULES[weave.technique]
  if (settings.length === 0) {
    return NO_SETTINGS
  }
  return Object.fromEntries(settings.map((setting) => [setting.id, settingValue(setting, weave.techniqueSettings?.[setting.id])]))
}

/** By id: what a Motif must match to land on it. */
export function shapingSettings(weave: Weave): TechniqueSettings {
  const values = weaveSettings(weave)
  return Object.fromEntries(RULES[weave.technique].settings.filter((setting) => setting.shapesGrid).map((setting) => [setting.id, values[setting.id]!]))
}

/** Each once: what a layer's settings map may hold. */
const EVERY_SETTING: readonly SettingSpec[] = [...new Map(Object.values(RULES).flatMap(({ settings }) => settings.map((setting) => [setting.id, setting] as const))).values()]

/** What a file stores of a layer's Weave, as heldSettings puts the defaults back on reading. */
export function settingsOffDefault(values: TechniqueSettings = NO_SETTINGS): TechniqueSettings {
  return Object.fromEntries(
    EVERY_SETTING.flatMap((setting) => {
      const value = values[setting.id]
      return value !== undefined && value !== setting.default ? [[setting.id, value]] : []
    }),
  )
}

/** Each the Technique describes, within its range or its default, and each other one off its default, kept for a
 * switch back (a Drop), left out at its default as a file leaves it (`settingsOffDefault`); an id no Technique
 * describes is dropped. */
export function heldSettings(technique: Technique, values: Readonly<Record<string, number | undefined>> = {}): TechniqueSettings {
  const described = RULES[technique].settings
  return Object.fromEntries(
    EVERY_SETTING.flatMap((setting) => {
      const value = settingValue(setting, values[setting.id])
      return described.includes(setting) || value !== setting.default ? [[setting.id, value]] : []
    }),
  )
}

/** @internal The registry test checks every entry's values. */
export function techniqueGeometry(technique: Technique): GeometryRef {
  return RULES[technique].geometry
}

/** Chosen by its kind, never by a Technique's name (ADR 0078). A new geometry is one module and one entry here; the
 * compiler names a kind left out. */
const GEOMETRIES: { [Kind in GeometryRef['kind']]: GeometryStrategy<Extract<GeometryRef, { kind: Kind }>> } = {
  rows: rowsGeometry,
  columns: columnsGeometry,
}

function geometryOf(geometry: GeometryRef, cell: BeadCell | undefined, start: number): WeaveGeometry {
  return (GEOMETRIES[geometry.kind] as GeometryStrategy<GeometryRef>)(geometry, cell, start)
}

/** By Weave: drawing asks for one per bead, and builds it only once. */
const descriptions = new Map<string, WeaveDescription>()
/** Weaves differ by Technique, setting and Bead, so few are ever asked for; past this many the cache starts over. */
const MAX_DESCRIPTIONS = 256

/** Its geometry's answers are built once for its settings. */
export function describeWeave(weave: Weave): WeaveDescription {
  const rules = RULES[weave.technique]
  const values = weaveSettings(weave)
  // Everything a geometry reads from the Weave: a Bead's cell roundness decides where a press misses a bead's corner.
  const start = weave.staggerStart ?? 0
  const key = `${weave.technique} ${Object.values(values).join(' ')} ${weave.cell?.aspect ?? ''} ${weave.cell?.roundness ?? ''} ${start}`
  const known = descriptions.get(key)
  if (known) {
    return known
  }
  const { geometry, ...facts } = rules
  // Each setting that sets a number of the geometry, in place of the entry's own (ADR 0078).
  const set = Object.fromEntries(rules.settings.flatMap(({ id, sets }) => (sets ? [[sets, values[id]]] : [])))
  const built = geometryOf({ ...geometry, ...set } as GeometryRef, weave.cell, start)
  const beadMm = (bead: BeadMeasures) => laidMm(rules.threadDirection, bead)
  const stepMm = (bead: BeadMeasures) => {
    const { widthMm, heightMm } = beadMm(bead)
    return { across: widthMm, down: heightMm }
  }
  const description: WeaveDescription = { ...facts, ...built, beadMm, stepMm, staggerStart: start }
  if (descriptions.size >= MAX_DESCRIPTIONS) {
    descriptions.clear()
  }
  descriptions.set(key, description)
  return description
}

const techniqueDescriptions = new Map<Technique, WeaveDescription>()

/** With no settings or Bead: what its facts and row values are read from, per bead. */
export function describeTechnique(technique: Technique): WeaveDescription {
  let known = techniqueDescriptions.get(technique)
  if (!known) {
    known = describeWeave({ technique })
    techniqueDescriptions.set(technique, known)
  }
  return known
}

/** 1 where rows stand straight (loom, and peyote, whose columns are staggered instead), 2N for brick stitch with a
 * Drop of N. A Frame's top edge, starts and moves go by multiples of it. */
export function rowCycle(weave: Weave): number {
  return describeWeave(weave).rowCycle
}

/** 2N for peyote with a Drop of N, 1 for loom and brick stitch. A Frame's left edge, starts and moves go by
 * multiples of it. */
export function columnCycle(weave: Weave): number {
  return describeWeave(weave).columnCycle
}

/** A whole line within its cycle, with no start where lines stand straight. What a file or a switch of Technique or
 * Drop gives is brought into range; one that does not read is 0. */
export function heldStaggerStart(weave: Weave): number {
  const { rowCycle: rows, columnCycle: columns } = describeWeave({ ...weave, staggerStart: 0 })
  const cycle = Math.max(rows, columns)
  const start = Number.isInteger(weave.staggerStart) ? weave.staggerStart! : 0
  return cycle > 1 ? ((start % cycle) + cycle) % cycle : 0
}

/** The nearest whole number of cycles of `cycle` beads; half a cycle goes the way of the move, back as forth. */
export function wholeCycles(beads: number, cycle: number): number {
  // `+ 0` leaves no negative zero.
  return Math.sign(beads) * Math.round(Math.abs(beads) / cycle) * cycle + 0
}

/** The same for Weaves whose beads touch alike: the stagger's cycle along rows and along columns, which brick stitch
 * and peyote with the same Drop do not share. What a cache of Pieces is keyed by. */
export function touchKey(weave: Weave): number {
  const { rowCycle: rows, columnCycle: columns } = describeWeave(weave)
  return (rows * MAX_CYCLE + columns) * MAX_CYCLE + (weave.staggerStart ?? 0)
}

/** In the `techniques` translations. */
export function techniqueNameKey(technique: Technique): string {
  return RULES[technique].nameKey
}

/** In degrees clockwise. */
export function startOrientation(technique: Technique): number {
  return RULES[technique].startOrientation
}

/** On every move of a drag, in square beads. */
export function draftCost(technique: Technique): number {
  return RULES[technique].draftCost
}

export function isTechnique(value: unknown): value is Technique {
  return TECHNIQUES.includes(value as Technique)
}

/** Share of a bead's width. The one place the look is decided: the Surface view's hit test and the overlay read it
 * too. */
export function beadRoundness(technique: Technique, cell?: BeadCell): number {
  return cell ? cell.roundness : describeTechnique(technique).roundness
}

/** Roundness 0.5, a round Bead's pill: such a bead is drawn in Open weave, its body and light with nothing round it,
 * and its Piece's shape follows it. Decided on the bead's shape and not on any Bead's name. */
export function hasHalfCircleCorner(roundness: number): boolean {
  return roundness >= 0.5 - 1e-9
}

/** Only brick stitch's rows shift, every other one (or block of N) by half a bead. @internal Tests check a
 * Technique's shift on its own. */
export function rowOffset(weave: Weave, rowIndex: number, cellSize: number): number {
  return describeWeave(weave).rowOffset(rowIndex, cellSize)
}

/** Only peyote's columns shift, every other one (or block of N) by half a bead. @internal Tests check a Technique's
 * shift on its own. */
export function columnOffset(weave: Weave, columnIndex: number, cellSize: number): number {
  return describeWeave(weave).columnOffset(columnIndex, cellSize)
}

/** In the Weave's cell widths: what converts a distance counted in one Weave's positions into another's (a Frame in
 * a Technique other than the Canvas's). */
export function positionStep(weave: Weave): { across: number; down: number } {
  return { across: 1, down: describeWeave(weave).cellAspect }
}

/** From the grid's top-left, in the unit of the cell size passed (real mm for a Bead's footprint). @internal Tests
 * check where a Technique puts a cell on its own. */
export function cellCenter(weave: Weave, position: GridPosition, cellWidth: number, cellHeight: number): CellCenter {
  return describeWeave(weave).center(position, cellWidth, cellHeight)
}

/** Only positions inside `bounds` come back; with no bounds the canvas is open. */
export function neighborsOf(weave: Weave, bounds: Rect | undefined, position: GridPosition): GridPosition[] {
  return describeWeave(weave).neighbors(bounds, position)
}
