import { findBead, type Bead } from './beads'
import type { FrameSheet, RowStart } from './canvas'
import { DEFAULT_FRINGE_STEP, fringeBase, fringeLayout, fringePointRows, fringeRenamed, isDiamond, rowsUnder, tailRoom, type FringeTop, kaleidocycleLayout, kiteLayout, roundsLayout, starLayout, turnedLayout, type FrameLayout, type FringeSettings } from './frameLayout'
import type { FrameEdge } from './frame'
import type { GridDimensions, GridPosition, FrameRef } from './grid'
import { gridGeometry, layoutGeometry, turnedGridGeometry, type LayerGeometry } from './layerGeometry'
import { layoutOrder, rowsOrder, type RowOrder } from './rowOrder'
import type { SettingSpec } from './settingSpec'
import { beadCell, DEFAULT_TECHNIQUE, describeWeave, TECHNIQUES, withCell, type Technique, type Weave } from './weave'
import { type Layered, frameById } from './layerRecord'

export type FrameShapeId = 'triangle' | 'warpedSquare' | 'star' | 'kaleidocycle' | 'kite' | 'fringeEarring'

/** Rounds from the centre (Triangle, Warped Square); Part size, the rounds of each part (Star, Kaleidocycle); Rows
 * from its point (Kite); the rest a Fringe earring's. */
export type FrameSettingName = 'rounds' | 'partSize' | 'rows' | 'topWidth' | 'topRows' | 'lowerRows' | 'bodyRows' | 'fringeLength' | 'fringeStep' | 'tailLength' | 'loopDrop'

/** All one length, in a V, as nested loops, longer strand by strand from one side to the other, or stepping in to a
 * narrow tail. */
export type FringeStyle = FringeSettings['fringeStyle']

/** In the order they are offered. */
const FRINGE_STYLES: readonly FringeStyle[] = ['straight', 'v', 'looped', 'slanted', 'tail']

export type TopShape = NonNullable<FringeSettings['topShape']>

/** The first is the one a file without one has. */
const TOP_SHAPES: readonly TopShape[] = ['point', 'diamond', 'arrowhead', 'longDiamond']

/** A top shape is held only where it is no point. */
export type FrameSettings = Partial<Record<FrameSettingName, number>> & { fringeStyle?: FringeStyle; topShape?: TopShape; pair?: true }

/** Its words are under its id in `frame.sizeSettings`; `lossOnChange`: a smaller one asks before it drops beads. */
type FrameSetting = SettingSpec<FrameSettingName> & {
  /** The Fringe styles it is a setting of; left out, of every one. */
  styles?: readonly FringeStyle[]
  /** The top shapes it is a setting of; left out, of every one. */
  topShapes?: readonly TopShape[]
}

/** Clockwise on the Canvas: a Custom frame's layout, or a Frame's own grid, turned (ADR 0079). */
export type QuarterTurns = 0 | 1 | 2 | 3

/** A round shape packs its beads by the Bead's `cell`. */
type Laid = Pick<FrameSheet, 'shape' | 'settings' | 'quarterTurns' | 'cell'> & Woven

/** A Fringe earring's top is laid out by it; left out, its shape's first Technique with its settings at their
 * defaults. */
type Woven = Partial<Pick<Weave, 'technique' | 'techniqueSettings'>>

export type ShapedSheet = Laid & Pick<FrameSheet, 'rows' | 'columns'> & Weave & Partial<Pick<FrameSheet, 'beads'>> & { rowStart?: Partial<RowStart>; angle?: number }

/** Beyond painting and moving it. `resize` is the resize handles, Width and Height. */
export type FrameAction = 'resize' | 'remove-line' | 'from-selection' | 'rotate' | 'technique' | 'select'

type Measured = Laid & Pick<FrameSheet, 'rows' | 'columns' | 'technique'>

/** Code asks the Frame rather than testing its shape. */
interface FrameRules {
  /** Its Weave's rows over its own rectangle, or its shape's layout laid in it (ADR 0078). */
  geometry(sheet: ShapedSheet): LayerGeometry
  /** Before the view turns it. A Custom frame is as big as its shape, a bead's width to a bead width of its layout. */
  sizeMm(frame: Measured, bead: Bead): { widthMm: number; heightMm: number }
  techniques: readonly Technique[]
  rowOrder(sheet: ShapedSheet): RowOrder
  /** A Custom frame lacks Remove row/column, which needs plain rows (ADR 0079). */
  allows: ReadonlySet<FrameAction>
  /** Whether it is laid in its Weave's own lines, so a Drop moves its beads: a Frame's rows, a Fringe earring's top.
   * A round shape or a Kite is laid by its size and Bead alone and stands as it is charted. */
  followsWeave: boolean
}

/** The first of `techniques` is the one it is made in, the first of `settings` the one it is sized by. */
export interface FrameShape extends FrameRules {
  id: FrameShapeId
  techniques: readonly [Technique, ...Technique[]]
  /** No longer offered: one saved in it still opens, shows and is set in it, until switched (ticket 1511). */
  retired?: { technique: Technique }
  settings: readonly [FrameSetting, ...FrameSetting[]]
  styles?: readonly FringeStyle[]
  topShapes?: readonly TopShape[]
  /** Two of it side by side (`settings.pair`). */
  pairs?: true
  /** The setting each side's resize handle drives, the shape standing upright; without them every handle steps its
   * first setting. */
  sides?(settings: FrameSettings): Readonly<Record<FrameEdge, FrameSettingName>>
  /** Its numbered settings, each already within its range, kept to the values its layout takes together, a changed
   * one moved on the way it was changed from `before`; without it every value in range is one. `alone`: no other
   * side makes up for the change, so the height stays as it is where the shape can. */
  settle?(read: ReadSettings, weave: Weave, before?: FrameSettings, alone?: boolean): NumberedSettings
  /** Where a bead goes as a resize handle on `side` (`middle`: both left and right) moves the settings, so it stays
   * where it lay: a Fringe earring's columns are named from the left, its top's rows from the base. Without it every
   * bead keeps its name. */
  renamed?(before: FrameSettings, after: FrameSettings, weave: Weave, side: FrameEdge | 'middle'): (position: GridPosition) => GridPosition
  /** `settings` as `settingsOf` reads them, every one the shape has; `depth` is the Bead's across the thread over
   * its pitch along it, which a round shape packs by and a Kite draws. */
  layout(settings: FrameSettings, depth: number, weave: Weave): FrameLayout
}

const FRAME: FrameRules = {
  geometry: (sheet) => (sheet.quarterTurns ? turnedGridGeometry(sheet) : gridGeometry(sheet, { row: 0, column: 0, rows: sheet.rows, columns: sheet.columns })),
  sizeMm: ({ columns, rows, quarterTurns, technique }, bead) => {
    const laid = describeWeave({ technique }).beadMm(bead)
    const upright = { widthMm: columns * laid.widthMm, heightMm: rows * laid.heightMm }
    return (quarterTurns ?? 0) % 2 === 1 ? { widthMm: upright.heightMm, heightMm: upright.widthMm } : upright
  },
  techniques: TECHNIQUES,
  rowOrder: rowsOrder,
  allows: new Set(['resize', 'remove-line', 'from-selection', 'rotate', 'technique', 'select']),
  followsWeave: true,
}

// A round shape's or a Kite's most keeps it within 30,000 beads: past that a stroke lags in WebKit at 2×.
const TRIANGLE_ROUNDS: FrameSetting = { id: 'rounds', labelKey: 'rounds', min: 2, max: 140, step: 1, default: 9, lossOnChange: true }
const SQUARE_ROUNDS: FrameSetting = { ...TRIANGLE_ROUNDS, max: 121 }
/** In rounds, the partial last one counted: the MiniStar's are 10. */
const STAR_PART: FrameSetting = { id: 'partSize', labelKey: 'partSize', min: 2, max: 77, step: 1, default: 10, lossOnChange: true }
/** Beads a side: 9 in the Kali Primer, which finds smaller ones fold badly. */
const KALEIDOCYCLE_PART: FrameSetting = { id: 'partSize', labelKey: 'partSize', min: 3, max: 57, step: 1, default: 9, lossOnChange: true }
/** 21 rows are 242 beads. */
const KITE_ROWS: FrameSetting = { id: 'rows', labelKey: 'rows', min: 4, max: 243, step: 1, default: 21, lossOnChange: true }
const TOP_WIDTH: FrameSetting = { id: 'topWidth', labelKey: 'topWidth', min: 3, max: 75, step: 1, default: 7, lossOnChange: true }
/** As many as its point needs, and no more: the top is always a point. */
const TOP_ROWS: FrameSetting = { id: 'topRows', labelKey: 'topRows', min: 3, max: 75, step: 1, default: 6, lossOnChange: true }
/** `settledFringeTop` stops it where three strands are left. */
const LOWER_ROWS: FrameSetting = { id: 'lowerRows', labelKey: 'lowerRows', min: 1, max: 75, step: 1, default: 4, lossOnChange: true, topShapes: ['arrowhead'] }
/** None makes it a plain diamond. */
const BODY_ROWS: FrameSetting = { id: 'bodyRows', labelKey: 'bodyRows', min: 0, max: 60, step: 1, default: 14, lossOnChange: true, topShapes: ['longDiamond'] }
const FRINGE_LENGTH: FrameSetting = { id: 'fringeLength', labelKey: 'fringeLength', min: 4, max: 200, step: 1, default: 12, lossOnChange: true, styles: ['straight', 'v', 'slanted', 'tail'] }
/** How many beads longer a strand is than its neighbour: a V's out from the middle, a Slanted fringe's toward the
 * short side. */
const FRINGE_STEP: FrameSetting = { id: 'fringeStep', labelKey: 'fringeStep', min: 1, max: 6, step: 1, default: DEFAULT_FRINGE_STEP, lossOnChange: true, styles: ['v', 'slanted'] }
/** How many beads lower a tail hangs than the strands beside it, as far as Fringe length leaves each a bead. */
const TAIL_LENGTH: FrameSetting = { id: 'tailLength', labelKey: 'tailLength', min: 1, max: 200, step: 1, default: 28, lossOnChange: true, styles: ['tail'] }
/** On each side of a loop before it curves; its most keeps the widest pair under 30,000 beads. */
const LOOP_DROP: FrameSetting = { id: 'loopDrop', labelKey: 'loopDrop', min: 0, max: 100, step: 1, default: 0, lossOnChange: true, styles: ['looped'] }

/** Remove row/column needs plain rows. */
const CUSTOM_ALLOWS: ReadonlySet<FrameAction> = new Set(['resize', 'from-selection', 'rotate', 'technique', 'select'])

type ShapeOwn = Pick<FrameShape, 'techniques' | 'retired' | 'settings' | 'styles' | 'topShapes' | 'pairs' | 'sides' | 'settle' | 'renamed' | 'layout'> & Partial<Pick<FrameShape, 'followsWeave'>>

/** `lines`: Row order's passes are worked in rounds from the centre or rows from a point. */
function frameShape(id: FrameShapeId, lines: 'round' | 'row', own: ShapeOwn): FrameShape {
  return {
    id,
    geometry: (sheet) => layoutGeometry(laidLayout(sheet), sheet),
    sizeMm: (frame, bead) => {
      const { width, height, slack = { x: 0, y: 0 } } = laidLayout({ ...frame, cell: beadCell(bead, frame.technique) })
      const { widthMm } = describeWeave({ technique: frame.technique }).beadMm(bead)
      return { widthMm: (width - slack.x) * widthMm, heightMm: (height - slack.y) * widthMm }
    },
    rowOrder: (sheet) => layoutOrder(laidLayout(sheet), lines),
    allows: CUSTOM_ALLOWS,
    followsWeave: false,
    ...own,
  }
}

/** Read from the Weave's geometry, never its name. */
function fringeTopOf(weave: Weave): FringeTop {
  const { staggers, rowCycle, columnCycle, twoPasses } = describeWeave(weave)
  if (staggers === 'columns') return { lines: 'columns', drop: columnCycle / 2, twoPasses }
  return rowCycle > 1 ? { lines: 'shiftedRows', drop: rowCycle / 2, twoPasses } : { lines: 'rows', drop: 1, twoPasses }
}

/** On a grid of `step` from `first`: the next value the way it moved from `was`, or the one below where it did not
 * move; within `low` and `high`, themselves on the grid. */
function onGrid(value: number, first: number, step: number, low: number, high: number, was?: number): number {
  const below = first + Math.floor((value - first) / step) * step
  const at = below === value ? value : was !== undefined && value > was ? below + step : below
  return Math.min(high, Math.max(low, at))
}

/** On each side of the middle strand, each a Fringe step shorter. */
function strandsASide(strands: number): number {
  return Math.floor((strands - 1) / 2)
}

/** A tail is no lower than leaves each strand beside it a bead; a Fringe length too short for any tail is made
 * longer. */
function settledFringe(read: ReadSettings, weave: Weave, before?: FrameSettings, alone?: boolean): NumberedSettings {
  const kept = settledLength(read, weave, before, alone)
  if (read.fringeStyle !== 'tail') return kept
  const room = tailRoom({ ...read, ...kept } as FringeSettings, fringeTopOf(weave))
  const short = Math.max(0, TAIL_LENGTH.min - room)
  return { ...kept, fringeLength: kept.fringeLength! + short, tailLength: Math.min(kept.tailLength!, room + short) }
}

/** Fringe length moves with a changed Width or Lower rows, a Fringe step for each strand a V gains or loses on a
 * side or a Slanted fringe at all, less the rows a diamond's middle strand then starts lower, so the shortest
 * strands keep their length; `alone`, the longest does and the fringe ends where it did. */
function settledLength(read: ReadSettings, weave: Weave, before?: FrameSettings, alone?: boolean): NumberedSettings {
  const top = settledFringeTop(read, weave, before, alone)
  if (read.fringeLength === undefined || !before || (before.topWidth === top.topWidth && before.lowerRows === top.lowerRows)) return top
  // Only a V and a Slanted fringe have a Fringe step (`settingsIn`); a tail's strands step as a V's do by default.
  const step = alone ? 0 : read.fringeStyle === 'tail' ? DEFAULT_FRINGE_STEP : (read.fringeStep ?? 0)
  const longer = ({ topWidth, lowerRows }: NumberedSettings) => {
    const [edge, woven] = [{ topWidth: topWidth!, topShape: read.topShape, lowerRows }, fringeTopOf(weave)]
    const { strands } = fringeBase(edge, woven)
    return step * (read.fringeStyle === 'slanted' ? strands - 1 : strandsASide(strands)) - rowsUnder(edge, woven, strandsASide(strands))
  }
  const length = read.fringeLength + longer(top) - longer(before)
  return { ...top, fringeLength: Math.min(FRINGE_LENGTH.max, Math.max(FRINGE_LENGTH.min, length)) }
}

/** A peyote Width is odd in blocks of Drop; Top rows at most the point's height, more growing the Width; a changed
 * Width keeps a whole point whole unless it moves `alone`, a cut-off one its rows. A diamond is as wide as Top rows
 * can point, Lower rows leave three strands, Body rows come in blocks that fit. */
function settledFringeTop(read: ReadSettings, weave: Weave, before?: NumberedSettings, alone?: boolean): NumberedSettings {
  const top = fringeTopOf(weave)
  const blocks = top.lines === 'columns' ? 2 * top.drop : 1
  const arrowhead = read.topShape === 'arrowhead'
  // An arrowhead's narrowest is a bead or a peyote block a side wider: room for one lower row in every Technique.
  const shoulders = arrowhead ? 2 * (top.lines === 'columns' ? top.drop : 1) : 0
  const firstWidth = shoulders + (top.lines === 'columns' ? top.drop * (2 * Math.ceil((TOP_WIDTH.min / top.drop - 1) / 2) + 1) : TOP_WIDTH.min)
  const widest = isDiamond(read.topShape) && top.lines === 'shiftedRows' ? Math.floor(TOP_ROWS.max / top.drop) : TOP_WIDTH.max
  const lastWidth = onGrid(widest, firstWidth, blocks, firstWidth, TOP_WIDTH.max)
  let width = onGrid(read.topWidth!, firstWidth, blocks, firstWidth, lastWidth, before?.topWidth)
  const widthChanged = before !== undefined && before.topWidth !== width
  const wasWhole = before !== undefined && before.topRows! >= fringePointRows(before.topWidth!, top)
  if (before !== undefined && !widthChanged && read.topRows! > before.topRows!) {
    while (width < lastWidth && fringePointRows(width, top) < read.topRows!) width = Math.min(lastWidth, width + blocks)
  }
  const point = fringePointRows(width, top)
  const rows = widthChanged && wasWhole && !alone ? point : Math.min(read.topRows!, point)
  const pairs = top.lines === 'shiftedRows' ? 2 * top.drop : 1
  const body = read.bodyRows === undefined ? {} : { bodyRows: onGrid(read.bodyRows, 0, pairs, 0, Math.floor(BODY_ROWS.max / pairs) * pairs, before?.bodyRows) }
  const kept = { ...read, topWidth: width, topRows: Math.min(rows, TOP_ROWS.max), ...body }
  if (!arrowhead) return kept
  let lowerRows = read.lowerRows!
  while (fringeBase({ topWidth: width, topShape: 'arrowhead', lowerRows }, top).strands < TOP_WIDTH.min) lowerRows -= 1
  return { ...kept, lowerRows }
}

const FRAME_SHAPES: Readonly<Record<FrameShapeId, FrameShape>> = {
  triangle: frameShape('triangle', 'round', { techniques: ['peyote'], settings: [TRIANGLE_ROUNDS], layout: ({ rounds }, depth) => roundsLayout(3, rounds!, depth) }),
  warpedSquare: frameShape('warpedSquare', 'round', { techniques: ['peyote'], settings: [SQUARE_ROUNDS], layout: ({ rounds }, depth) => roundsLayout(4, rounds!, depth) }),
  star: frameShape('star', 'round', { techniques: ['peyote'], settings: [STAR_PART], layout: ({ partSize }, depth) => starLayout(partSize!, depth) }),
  kaleidocycle: frameShape('kaleidocycle', 'round', {
    techniques: ['peyote'],
    settings: [KALEIDOCYCLE_PART],
    layout: ({ partSize }, depth) => kaleidocycleLayout(partSize!, depth),
  }),
  kite: frameShape('kite', 'row', { techniques: ['peyote'], settings: [KITE_ROWS], layout: ({ rows }, depth) => kiteLayout(rows!, depth) }),
  fringeEarring: frameShape('fringeEarring', 'row', {
    techniques: ['brick', 'loom'],
    // No guide was found for a peyote top, and its order weaves the upper beads before those that hold them.
    retired: { technique: 'peyote' },
    settings: [TOP_WIDTH, TOP_ROWS, LOWER_ROWS, BODY_ROWS, FRINGE_LENGTH, FRINGE_STEP, TAIL_LENGTH, LOOP_DROP],
    styles: FRINGE_STYLES,
    topShapes: TOP_SHAPES,
    pairs: true,
    // A Long diamond grows taller by its body, its points kept whole.
    sides: ({ fringeStyle, topShape }) => ({ left: 'topWidth', right: 'topWidth', top: topShape === 'longDiamond' ? 'bodyRows' : 'topRows', bottom: fringeStyle === 'looped' ? 'loopDrop' : 'fringeLength' }),
    settle: settledFringe,
    renamed: (before, after, weave, side) => fringeRenamed(before as FringeSettings, after as FringeSettings, fringeTopOf(weave), side),
    layout: (settings, depth, weave) => fringeLayout(settings as FringeSettings, fringeTopOf(weave), depth),
    followsWeave: true,
  }),
}

/** @internal The registry test checks every shape's settings. */
export const FRAME_SHAPE_IDS = Object.keys(FRAME_SHAPES) as readonly FrameShapeId[]

export function isFrameShape(value: unknown): value is FrameShapeId {
  return typeof value === 'string' && Object.hasOwn(FRAME_SHAPES, value)
}

/** None for a Frame that is no Custom frame. */
export function frameShapeOf(frame: Pick<FrameSheet, 'shape'>): FrameShape | undefined {
  return frame.shape && FRAME_SHAPES[frame.shape]
}

function rulesOf(frame: Pick<FrameSheet, 'shape'>): FrameRules {
  return frameShapeOf(frame) ?? FRAME
}

/** Its own grid, not a layout, drawn turned, so it is laid, sized and handled by the rectangle it lies in. */
export function turnedGrid(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>): boolean {
  return !!frame.quarterTurns && !frameShapeOf(frame)
}

/** With no Frame, what a Frame without a shape would. */
export function frameAllows(project: Layered | undefined, action: FrameAction, ref: FrameRef): boolean {
  const frame = frameById(project, ref)
  return rulesOf(frame ?? {}).allows.has(action)
}

/** Those it may be switched to. With no Frame, any. */
export function techniquesOf(frame: Pick<FrameSheet, 'shape'> | undefined): readonly Technique[] {
  return rulesOf(frame ?? {}).techniques
}

/** What an open Frame's Technique choice lists: every one, but a retired one only on a Frame still woven in it. */
export function techniqueChoicesOf({ shape, technique }: Pick<FrameSheet, 'shape' | 'technique'>): readonly Technique[] {
  const retired = frameShapeOf({ shape })?.retired?.technique
  return TECHNIQUES.filter((each) => each === technique || each !== retired)
}

/** Whether a saved Frame may hold it: offered, or retired. */
export function mayHold(frame: Pick<FrameSheet, 'shape'>, technique: Technique): boolean {
  return techniquesOf(frame).includes(technique) || frameShapeOf(frame)?.retired?.technique === technique
}

/** With no Frame, as a Frame without a shape. */
export function followsWeave(frame: Pick<FrameSheet, 'shape'> | undefined): boolean {
  return rulesOf(frame ?? {}).followsWeave
}

export function rowOrderOf(sheet: ShapedSheet): RowOrder {
  return rulesOf(sheet).rowOrder(sheet)
}

export function sizeSettingOf(frame: Pick<FrameSheet, 'shape'>): Readonly<FrameSetting> | undefined {
  return frameShapeOf(frame)?.settings[0]
}

type NumberedSettings = Partial<Record<FrameSettingName, number>>

type ReadSettings = NumberedSettings & Pick<FrameSettings, 'topShape' | 'fringeStyle'>

/** Those of the Fringe style and top shape the Frame has; all of them where the shape has none. */
function settingsIn(shape: FrameShape, settings: FrameSettings | undefined): readonly FrameSetting[] {
  const style = fringeStyleOf({ shape: shape.id, settings })
  const { topShape = 'point' } = topShapeIn(shape, settings)
  return shape.settings.filter(({ styles, topShapes }) => (!styles || (style && styles.includes(style))) && (!topShapes || topShapes.includes(topShape)))
}

/** None for a point, an unknown one or another Frame shape. */
function topShapeIn(shape: FrameShape, settings: FrameSettings | undefined): Pick<FrameSettings, 'topShape'> {
  const topShape = shape.topShapes?.slice(1).find((each) => each === settings?.topShape)
  return topShape ? { topShape } : {}
}

/** Within its range, its default where missing or no number. */
function readWithin(shape: FrameShape, settings: FrameSettings | undefined): ReadSettings {
  const numbers = settingsIn(shape, settings).map((setting) => {
    const stored = settings?.[setting.id]
    return [setting.id, typeof stored === 'number' && Number.isFinite(stored) ? Math.min(setting.max, Math.max(setting.min, Math.round(stored))) : setting.default]
  })
  const fringeStyle = fringeStyleOf({ shape: shape.id, settings })
  return { ...Object.fromEntries(numbers), ...(fringeStyle ? { fringeStyle } : {}), ...topShapeIn(shape, settings) }
}

/** Its own, or its shape's first Technique. */
function wovenIn(shape: FrameShape, { technique, techniqueSettings }: Woven): Weave {
  return { technique: technique ?? shape.techniques[0], ...(techniqueSettings ? { techniqueSettings } : {}) }
}

function settled(shape: FrameShape, read: ReadSettings, weave: Weave, before?: FrameSettings, alone?: boolean): NumberedSettings {
  return shape.settle ? shape.settle(read, weave, before, alone) : read
}

/** `min` and `max` are the range it may take now. */
export interface SettingValue {
  name: FrameSettingName
  value: number
  min: number
  max: number
}

/** Kept together as the shape keeps them; the most each may take is the highest its shape keeps with the others as
 * they are. None for a Frame without a shape. */
export function settingValuesOf(frame: Pick<FrameSheet, 'shape' | 'settings'> & Woven): SettingValue[] {
  const shape = frameShapeOf(frame)
  if (!shape) return []
  const weave = wovenIn(shape, frame)
  const read = readWithin(shape, frame.settings)
  const values = settled(shape, read, weave)
  const now = { ...frame.settings, ...values }
  const kept = (setting: FrameSetting, value: number) => settled(shape, { ...read, [setting.id]: value }, weave, now)[setting.id]!
  return settingsIn(shape, frame.settings).map((setting) => ({ name: setting.id, value: values[setting.id]!, min: kept(setting, setting.min), max: kept(setting, setting.max) }))
}

/** Kept together the way the change moved them: a Fringe earring's Top rows stop at its point, a Width keeps a whole
 * point whole, or `alone` leaves the height as it is. */
export function changedSettings(frame: Pick<FrameSheet, 'shape' | 'settings'> & Woven, asked: FrameSettings, alone?: boolean): FrameSettings {
  const shape = frameShapeOf(frame)!
  const before = settingsOf(frame)!
  const values = settled(shape, readWithin(shape, { ...before, ...asked }), wovenIn(shape, frame), before, alone)
  return settingsOf({ ...frame, settings: { ...before, ...asked, ...values } })!
}

/** The panel changes one at a time. */
export function changedSetting(change: FrameSettings): FrameSettingName {
  return Object.keys(change)[0] as FrameSettingName
}

/** Straight where none or an unknown one is stored; none for a Frame whose shape has no styles. */
export function fringeStyleOf(frame: Pick<FrameSheet, 'shape' | 'settings'>): FringeStyle | undefined {
  const styles = frameShapeOf(frame)?.styles
  if (!styles) return undefined
  return styles.find((style) => style === frame.settings?.fringeStyle) ?? styles[0]
}

/** Each of its shape's read within its range, and nothing else; none for a Frame without a shape. */
export function settingsOf(frame: Pick<FrameSheet, 'shape' | 'settings'> & Woven): FrameSettings | undefined {
  const shape = frameShapeOf(frame)
  if (!shape) return undefined
  const style = fringeStyleOf(frame)
  const pair = shape.pairs && frame.settings?.pair === true
  return { ...Object.fromEntries(settingValuesOf(frame).map(({ name, value }) => [name, value])), ...(style ? { fringeStyle: style } : {}), ...topShapeIn(shape, frame.settings), ...(pair ? { pair: true as const } : {}) }
}

export function isPair(frame: Pick<FrameSheet, 'shape' | 'settings'>): boolean {
  return settingsOf(frame)?.pair === true
}

/** None for a Frame without a shape. For landing a Selection's beads; finding, drawing or hitting a bead asks the
 * Frame's geometry. */
export function frameLayoutOf(frame: Laid & Partial<ShapedSheet>): FrameLayout | undefined {
  return frameShapeOf(frame) && laidLayout(frame)
}

/** Where the layer's Bead is unknown: a Delica 11/0's, as the MiniStar is beaded. */
const UNKNOWN_BEAD_DEPTH = beadCell(findBead('miyuki/delica/11-0'), DEFAULT_TECHNIQUE)!.aspect

/** The Bead's height across the thread over its pitch along it. */
function depthOf(frame: Pick<Laid, 'cell'>): number {
  return frame.cell?.aspect ?? UNKNOWN_BEAD_DEPTH
}

/** Call only on a Frame that has a shape. */
function laidLayout(frame: Laid): FrameLayout {
  const shape = frameShapeOf(frame)!
  return turnedLayout(shape.layout(settingsOf(frame)!, depthOf(frame), wovenIn(shape, frame)), frame.quarterTurns ?? 0)
}

/** `frame` carries the Bead's cell, as the Frame is drawn. */
export function frameGeometry(frame: ShapedSheet): LayerGeometry {
  return rulesOf(frame).geometry(frame)
}

/** Before the view turns it. */
export function frameSizeMm(frame: Measured, bead: Bead): { widthMm: number; heightMm: number } {
  return rulesOf(frame).sizeMm(frame, bead)
}

/** A resize walks every size on the way, more layouts than are remembered. */
const frameSizes = new Map<string, GridDimensions>()

/** The rows and columns that cover its layout (ADR 0077), counted in the cells of its layer's Bead, so a bead of the
 * layout is a cell wide. */
export function customFrameSize(shape: FrameShapeId, settings: FrameSettings, quarterTurns?: QuarterTurns, woven: Woven = {}, cell?: Laid['cell']): GridDimensions {
  const weave = wovenIn(FRAME_SHAPES[shape], woven)
  const key = JSON.stringify([shape, settings, quarterTurns, weave, cell])
  const known = frameSizes.get(key)
  if (known) return known
  const layout = laidLayout({ shape, settings, quarterTurns, cell, ...weave })
  const description = describeWeave(withCell({ technique: weave.technique }, cell))
  const aspect = description.cellAspect
  let columns = 1
  while (description.blockExtent(columns, 2, 1, aspect).width < layout.width) columns += 1
  let rows = 1
  while (description.blockExtent(columns, rows, 1, aspect).height < layout.height) rows += 1
  frameSizes.set(key, { rows, columns })
  return { rows, columns }
}

/** `nearest`: a resize handle's, the step whose rectangle comes nearest on the sides that changed. `cover`: Frame
 * from Selection's, the smallest that covers it (the largest if none does). */
export type SizeFit = 'nearest' | 'cover'

/** Clockwise. */
const AROUND: readonly FrameEdge[] = ['top', 'right', 'bottom', 'left']

/** The side, as the Frame stands upright, that an edge of its rectangle on the Canvas shows once turned: turned a
 * quarter clockwise, its top is on the right. */
export function shapeSide(edge: FrameEdge, quarterTurns = 0): FrameEdge {
  return AROUND[(AROUND.indexOf(edge) - quarterTurns + AROUND.length) % AROUND.length]!
}

export const isAcross = (side: FrameEdge): boolean => side === 'left' || side === 'right'

/** Named again for each side the dragged `edges` show, so every bead stays where it lay and beads come or go on the
 * dragged sides alone. */
export function resizedName(frame: Pick<FrameSheet, 'shape' | 'settings' | 'quarterTurns'>, after: FrameSettings, weave: Weave, edges: readonly FrameEdge[]): (position: GridPosition) => GridPosition {
  const renamed = frameShapeOf(frame)?.renamed
  if (!renamed || !edges.length) return (position) => position
  const [before, now] = [settingsOf({ ...frame, ...weave })!, settingsOf({ ...frame, settings: after, ...weave })!]
  const sides = edges.map((edge) => shapeSide(edge, frame.quarterTurns))
  // Left and right together (Alt), or neither (a top grown past its point), share the Width's change, one move for the two.
  const evenly = sides.includes('left') === sides.includes('right')
  const moves = (evenly ? [...sides.filter((side) => !isAcross(side)), 'middle' as const] : sides).map((side) => renamed(before, now, weave, side))
  return (position) => moves.reduce((at, move) => move(at), position)
}

/** `stepped` on, out then in, to where its rectangle comes nearest the asked one along rows or columns. */
function nearestStep(frame: Laid & Pick<FrameSheet, 'technique'>, settings: FrameSettings, along: keyof GridDimensions, asked: GridDimensions, stepped: (at: FrameSettings, by: 1 | -1) => FrameSettings): FrameSettings {
  const miss = (each: FrameSettings) => Math.abs(customFrameSize(frame.shape!, each, frame.quarterTurns, frame, frame.cell)[along] - asked[along])
  let best = settings
  for (const by of [1, -1] as const) {
    let at = best
    for (;;) {
      const next = stepped(at, by)
      if (sameSettings(next, at) || miss(next) > miss(best)) break
      // A step may leave the rectangle as it was (an odd Looped fringe's first Loop drop): the next may not.
      if (miss(next) < miss(best)) best = next
      at = next
    }
  }
  return best
}

/** None for a Frame without a shape. Its size setting steps, or where its sides drive their own, the setting of the
 * side each of the `edges` shows. */
export function sizedSettings(frame: Laid & Pick<FrameSheet, 'rows' | 'columns' | 'technique'>, asked: GridDimensions, fit: SizeFit, edges?: readonly FrameEdge[]): FrameSettings | undefined {
  const sides = frameShapeOf(frame)?.sides?.(settingsOf(frame)!)
  if (fit === 'nearest' && sides && edges) {
    const along = (edge: FrameEdge) => (isAcross(edge) ? 'columns' : 'rows')
    const driven = (edge: FrameEdge) => sides[shapeSide(edge, frame.quarterTurns)]
    // The Width goes first, as it moves the point's height, and the rows then leave it be. With the bottom moving too
    // a whole point stays whole, the fringe taking up the rest.
    const alone = !edges.some((edge) => shapeSide(edge, frame.quarterTurns) === 'bottom')
    const widthFirst = [...edges].sort((a, b) => Number(driven(b) === sides.left) - Number(driven(a) === sides.left))
    return widthFirst.reduce((settings, edge) => {
      // Opposite edges with a setting each (a Fringe earring's top and bottom) go half the way each.
      const across = edge === 'top' ? 'bottom' : edge === 'left' ? 'right' : undefined
      const half = across && edges.includes(across) && driven(across) !== driven(edge)
      const target = half ? { ...asked, [along(edge)]: (frame[along(edge)] + asked[along(edge)]) / 2 } : asked
      const held = edges.length > 1 && driven(edge) !== sides.left
      return nearestStep(frame, settings, along(edge), target, (at, by) => {
        const next = changedSettings({ ...frame, settings: at }, { [driven(edge)]: at[driven(edge)]! + by }, alone)
        return held && next[sides.left] !== at[sides.left] ? at : next
      })
    }, settingsOf(frame)!)
  }
  const setting = sizeSettingOf(frame)
  if (!setting) return undefined
  const settings = settingsOf(frame)!
  const at = (value: number): FrameSettings => ({ ...settings, [setting.id]: value })
  const sizeAt = (value: number) => customFrameSize(frame.shape!, at(value), frame.quarterTurns, frame, frame.cell)
  if (fit === 'cover') {
    for (let value = setting.min; value < setting.max; value += 1) {
      const size = sizeAt(value)
      if (size.rows >= asked.rows && size.columns >= asked.columns) return at(value)
    }
    return at(setting.max)
  }
  const miss = (value: number) => {
    const size = sizeAt(value)
    return (asked.rows === frame.rows ? 0 : Math.abs(size.rows - asked.rows)) + (asked.columns === frame.columns ? 0 : Math.abs(size.columns - asked.columns))
  }
  // The rectangle grows with the setting, so walking from where it is finds the nearest step.
  let value = settings[setting.id]!
  while (value < setting.max && miss(value + 1) < miss(value)) value += 1
  while (value > setting.min && miss(value - 1) < miss(value)) value -= 1
  return at(value)
}

/** As `settingsOf` reads them. */
export function sameSettings(a: FrameSettings, b: FrameSettings): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof FrameSettings>
  return [...names].every((name) => a[name] === b[name])
}
