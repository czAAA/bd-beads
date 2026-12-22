import { findBead, type Bead } from './beads'
import type { FrameSheet } from './canvas'
import { DEFAULT_FRINGE_STEP, fringeBase, fringeLayout, fringePointRows, fringeRenamed, isDiamond, rowsUnder, tailRoom, type FringeTop, kaleidocycleLayout, kiteLayout, roundsLayout, starLayout, turnedLayout, type FrameLayout, type FringeSettings } from './frameLayout'
import type { FrameEdge } from './frame'
import type { GridDimensions, GridPosition, FrameRef } from './grid'
import { gridGeometry, layoutGeometry, turnedGridGeometry, type LayerGeometry } from './layerGeometry'
import { layoutOrder, rowsOrder, type RowOrder } from './rowOrder'
import type { SettingSpec } from './settingSpec'
import { beadCell, DEFAULT_TECHNIQUE, describeWeave, TECHNIQUES, withCell, type Technique, type Weave } from './weave'
import { type Layered, frameById } from './layerRecord'

/** The Frame shapes (spec 0590, ADR 0077, ADR 0079): what specialises a Frame into a Custom frame. A Triangle and a
 * Warped Square in Rounds (ticket 0592), a Star and a Kaleidocycle of such parts, a Kite in Rows from its point (ticket
 * 0593), and a Fringe earring, a brick-stitch top with strands under it (ticket 0597). A Frame without one is a Frame. */
export type FrameShapeId = 'triangle' | 'warpedSquare' | 'star' | 'kaleidocycle' | 'kite' | 'fringeEarring'

/** A Custom frame's settings in numbers: Rounds from the centre (Triangle, Warped Square), Part size, the rounds of
 * each part (Star, Kaleidocycle), Rows from its point (Kite), or a Fringe earring's Width, Top rows, an arrowhead's Lower
 * rows, a Long diamond's Body rows, Fringe length, a V's or a Slanted fringe's Fringe step, a tail's Tail length, and a
 * Looped fringe's Loop drop in place of the length. */
export type FrameSettingName = 'rounds' | 'partSize' | 'rows' | 'topWidth' | 'topRows' | 'lowerRows' | 'bodyRows' | 'fringeLength' | 'fringeStep' | 'tailLength' | 'loopDrop'

/** How a Fringe earring's strands hang (ticket 0597): all one length, in a V, as nested loops (ticket 1436), longer strand by
 * strand from one side to the other (ticket 1432), or stepping in to a narrow tail (ticket 1435). */
export type FringeStyle = FringeSettings['fringeStyle']

/** The Fringe styles, in the order they are offered. */
const FRINGE_STYLES: readonly FringeStyle[] = ['straight', 'v', 'looped', 'slanted', 'tail']

/** A Fringe earring's top shape (ticket 1433): a point, a diamond, an arrowhead (ticket 1434), or a Long diamond (ticket 1435). */
export type TopShape = NonNullable<FringeSettings['topShape']>

/** The top shapes; the first is the one a file without one has. */
const TOP_SHAPES: readonly TopShape[] = ['point', 'diamond', 'arrowhead', 'longDiamond']

/** A Custom frame's settings as the Frame holds them: what its panel builder lays it out from. A top shape is held only
 * where it is no point. */
export type FrameSettings = Partial<Record<FrameSettingName, number>> & { fringeStyle?: FringeStyle; topShape?: TopShape; pair?: true }

/** One setting of a Frame shape, in the shape a Technique's has (ticket 0624): its words are under its id in
 * `frame.sizeSettings`, and a smaller one asks before it drops beads. */
type FrameSetting = SettingSpec<FrameSettingName> & {
  /** The Fringe styles it is a setting of (ticket 1431); left out, of every one. */
  styles?: readonly FringeStyle[]
  /** The top shapes it is a setting of (ticket 1434); left out, of every one. */
  topShapes?: readonly TopShape[]
}

/** How many quarter turns clockwise a Frame lies at on the Canvas (Rotate Frame, tickets 0594, 0667, ADR 0079): a Custom
 * frame's layout, or a Frame's own grid, turned. One setting for both. */
export type QuarterTurns = 0 | 1 | 2 | 3

/** What a Custom frame's layout is built from: its Frame shape, its settings, how far it is turned, and the cell of its
 * layer's Bead, whose depth a round shape packs its beads by (ticket 0723). */
type Laid = Pick<FrameSheet, 'shape' | 'settings' | 'quarterTurns' | 'cell'> & Woven

/** The Weave a Custom frame is woven in, where known: a Fringe earring's top is laid out by it (ticket 0814); left out,
 * its shape's first Technique with its settings at their defaults. */
type Woven = Partial<Pick<Weave, 'technique' | 'techniqueSettings'>>

/** A Frame as its Frame shape reads it: its shape, its settings, its turn, its size and its Weave. */
export type ShapedSheet = Laid & Pick<FrameSheet, 'rows' | 'columns'> & Weave

/** What a Frame lets the weaver do to it beyond painting and moving it: change its rectangle (the resize handles, Width
 * and Height, Remove row/column, Frame from Selection), turn it, weave it in another Technique, or select on it. */
export type FrameAction = 'resize' | 'remove-line' | 'from-selection' | 'rotate' | 'technique' | 'select'

/** A Frame's rectangle as its Frame shape measures it. */
type Measured = Laid & Pick<FrameSheet, 'rows' | 'columns' | 'technique'>

/** What every Frame answers, a Frame's own way or its Frame shape's; code asks the Frame rather than testing its shape. */
interface FrameRules {
  /** Where its beads are (ADR 0078): its Weave's rows over its own rectangle, or its shape's layout laid in it. */
  geometry(sheet: ShapedSheet): LayerGeometry
  /** Its Estimated size in mm (CONTEXT.md) on a Bead, before the view turns it: the Bead laid on its Technique's thread
   * a column wide and a row tall, or a Custom frame as big as its shape, a bead's width to a bead width of its layout
   * (tickets 0592, 0734). */
  sizeMm(frame: Measured, bead: Bead): { widthMm: number; heightMm: number }
  /** The Techniques it may be woven in: any, or those its Frame shape supports (ADR 0079). */
  techniques: readonly Technique[]
  /** How Row progress steps through the Frame. */
  rowOrder(sheet: ShapedSheet): RowOrder
  /** What it offers: everything, or on a Custom frame all but Remove row/column, which needs plain rows (ADR 0079). */
  allows: ReadonlySet<FrameAction>
  /** Whether it is laid in its Weave's own lines, so a Drop moves its beads and it stands as the Canvas shows that Weave:
   * a Frame's rows, a Fringe earring's top. A round shape or a Kite is laid by its size and Bead alone and stands as it
   * is charted (ticket 0872). */
  followsWeave: boolean
}

/** A Frame shape (ADR 0079): how it answers what every Frame does, the Techniques it supports (the first the one it is
 * made in), its settings (the first the one it is sized by), a Fringe earring's styles, and its panel builder. */
export interface FrameShape extends FrameRules {
  id: FrameShapeId
  techniques: readonly [Technique, ...Technique[]]
  settings: readonly [FrameSetting, ...FrameSetting[]]
  styles?: readonly FringeStyle[]
  /** The shapes its top may have (ticket 1433): a Fringe earring's. */
  topShapes?: readonly TopShape[]
  /** Whether it may be made as a pair, two of it side by side (`settings.pair`): a Fringe earring. */
  pairs?: true
  /** The setting each side's resize handle drives (ticket 0814) with the settings it has, the side of the shape as it
   * stands upright; without them every handle steps its first setting. */
  sides?(settings: FrameSettings): Readonly<Record<FrameEdge, FrameSettingName>>
  /** Its numbered settings, each already within its range, kept to the values its layout takes together, a changed one
   * moved on the way it was changed from `before` (a Fringe earring's top, ticket 0814, and V fringe, ticket 0816);
   * without it every value in range is one. */
  settle?(read: ReadSettings, weave: Weave, before?: FrameSettings): NumberedSettings
  /** Where a bead goes as a resize handle on one side of the shape, or on both its left and right (`middle`), moves its settings from `before` to `after`, so it
   * stays where it lay on the Canvas: a Fringe earring's columns are named from the left, its top's rows from the base.
   * Without it every bead keeps its name. */
  renamed?(before: FrameSettings, after: FrameSettings, weave: Weave, side: FrameEdge | 'middle'): (position: GridPosition) => GridPosition
  /** Built from its settings as `settingsOf` reads them, every one the shape has, and its Bead's depth across the
   * thread over its pitch along it, which a round shape packs by (ticket 0723) and a Kite draws (ticket 0874). */
  layout(settings: FrameSettings, depth: number, weave: Weave): FrameLayout
}

/** A Frame without a Frame shape: its beads in its Weave's rows over its own rectangle, every action open to it. */
const FRAME: FrameRules = {
  // Turned (ticket 0667), its own grid is drawn turned in the rectangle it covers.
  geometry: (sheet) => (sheet.quarterTurns ? turnedGridGeometry(sheet) : gridGeometry(sheet, { row: 0, column: 0, rows: sheet.rows, columns: sheet.columns })),
  sizeMm: ({ columns, rows, quarterTurns, technique }, bead) => {
    const laid = describeWeave({ technique }).beadMm(bead)
    const upright = { widthMm: columns * laid.widthMm, heightMm: rows * laid.heightMm }
    return (quarterTurns ?? 0) % 2 === 1 ? { widthMm: upright.heightMm, heightMm: upright.widthMm } : upright
  },
  techniques: TECHNIQUES,
  // Chosen by the Frame's Technique, through its Weave's passes.
  rowOrder: rowsOrder,
  allows: new Set(['resize', 'remove-line', 'from-selection', 'rotate', 'technique', 'select']),
  followsWeave: true,
}

// A round shape's or a Kite's most keeps it within 30,000 beads (ticket 1347): past that a stroke lags in WebKit at 2×.
/** Rounds as a Triangle and a Warped Square offer them: a Kaleidocycle's triangles are 9 a side (research). */
const TRIANGLE_ROUNDS: FrameSetting = { id: 'rounds', labelKey: 'rounds', min: 2, max: 140, step: 1, default: 9, lossOnChange: true }
const SQUARE_ROUNDS: FrameSetting = { ...TRIANGLE_ROUNDS, max: 121 }
/** A Star's squares in rounds, the partial last one counted: the MiniStar's are 10 (research; ticket 0875). */
const STAR_PART: FrameSetting = { id: 'partSize', labelKey: 'partSize', min: 2, max: 77, step: 1, default: 10, lossOnChange: true }
/** A Kaleidocycle's triangles, beads a side: 9 in the primer, which finds smaller ones fold badly (research). */
const KALEIDOCYCLE_PART: FrameSetting = { id: 'partSize', labelKey: 'partSize', min: 3, max: 57, step: 1, default: 9, lossOnChange: true }
/** A Kite's Rows from its point: 21 rows are 242 beads (ticket 0874). */
const KITE_ROWS: FrameSetting = { id: 'rows', labelKey: 'rows', min: 4, max: 243, step: 1, default: 21, lossOnChange: true }
/** A Fringe earring's base row, its rows up to a pair at the top, and its longest strand (StarterGallery card). */
const TOP_WIDTH: FrameSetting = { id: 'topWidth', labelKey: 'topWidth', min: 3, max: 75, step: 1, default: 7, lossOnChange: true }
/** As many as its point needs, and no more: the top is always a point (ticket 0814). */
const TOP_ROWS: FrameSetting = { id: 'topRows', labelKey: 'topRows', min: 3, max: 75, step: 1, default: 6, lossOnChange: true }
/** An arrowhead top's rows under its widest one (ticket 1434), to where three strands are left. */
const LOWER_ROWS: FrameSetting = { id: 'lowerRows', labelKey: 'lowerRows', min: 1, max: 75, step: 1, default: 4, lossOnChange: true, topShapes: ['arrowhead'] }
/** A Long diamond's full-width rows between its points (ticket 1435); none makes it a plain diamond. */
const BODY_ROWS: FrameSetting = { id: 'bodyRows', labelKey: 'bodyRows', min: 0, max: 60, step: 1, default: 14, lossOnChange: true, topShapes: ['longDiamond'] }
const FRINGE_LENGTH: FrameSetting = { id: 'fringeLength', labelKey: 'fringeLength', min: 4, max: 200, step: 1, default: 12, lossOnChange: true, styles: ['straight', 'v', 'slanted', 'tail'] }
/** How many beads longer a strand is than its neighbour: a V's out from the middle (ticket 1431), a Slanted fringe's
 * toward the short side (ticket 1432). */
const FRINGE_STEP: FrameSetting = { id: 'fringeStep', labelKey: 'fringeStep', min: 1, max: 6, step: 1, default: DEFAULT_FRINGE_STEP, lossOnChange: true, styles: ['v', 'slanted'] }
/** How many beads lower a tail hangs than the strands beside it (ticket 1435), as far as Fringe length leaves each a bead. */
const TAIL_LENGTH: FrameSetting = { id: 'tailLength', labelKey: 'tailLength', min: 1, max: 200, step: 1, default: 28, lossOnChange: true, styles: ['tail'] }
/** How many beads of a loop hang straight on each side before it curves (ticket 1436); its most keeps the widest pair
 * under 30,000 beads. */
const LOOP_DROP: FrameSetting = { id: 'loopDrop', labelKey: 'loopDrop', min: 0, max: 100, step: 1, default: 0, lossOnChange: true, styles: ['looped'] }

/** What a Custom frame offers (ADR 0079, ticket 0669): every Frame action, each done through its shape, but Remove
 * row/column, which needs plain rows. */
const CUSTOM_ALLOWS: ReadonlySet<FrameAction> = new Set(['resize', 'from-selection', 'rotate', 'technique', 'select'])

/** A Frame shape's own: the Techniques it supports, its settings and styles, what its handles drive, how its settings
 * keep together, and its panel builder. */
type ShapeOwn = Pick<FrameShape, 'techniques' | 'settings' | 'styles' | 'topShapes' | 'pairs' | 'sides' | 'settle' | 'renamed' | 'layout'> & Partial<Pick<FrameShape, 'followsWeave'>>

/** A Frame shape (ADR 0078): its panel builder and settings, and its Row order's passes worked in rounds from the centre
 * or rows from a point (ticket 0594). Its beads are where its layout puts them, laid in its rectangle. */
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

/** How a Fringe earring's top is woven in a Weave (ticket 0814), read from its geometry: lines that stagger, how many
 * beads a stitch picks up, and whether a line after the first takes two passes. */
function fringeTopOf(weave: Weave): FringeTop {
  const { staggers, rowCycle, columnCycle, twoPasses } = describeWeave(weave)
  if (staggers === 'columns') return { lines: 'columns', drop: columnCycle / 2, twoPasses }
  return rowCycle > 1 ? { lines: 'shiftedRows', drop: rowCycle / 2, twoPasses } : { lines: 'rows', drop: 1, twoPasses }
}

/** The value on a grid of `step` from `first` that a setting moved to `value` comes to: the next one the way it moved
 * from `was`, or the one below where it did not move; within `low` and `high`, themselves on the grid. */
function onGrid(value: number, first: number, step: number, low: number, high: number, was?: number): number {
  const below = first + Math.floor((value - first) / step) * step
  const at = below === value ? value : was !== undefined && value > was ? below + step : below
  return Math.min(high, Math.max(low, at))
}

/** How many of a V fringe's strands hang on each side of its middle, each a Fringe step shorter (ticket 0816). */
function strandsASide(strands: number): number {
  return Math.floor((strands - 1) / 2)
}

/** A Fringe earring's settings kept together: its top's (ticket 0814), and Fringe length moved with a changed Width or
 * Lower rows, a Fringe step for each strand a V gains or loses on a side (tickets 0816, 1431) or a Slanted fringe at all
 * (1432), less the rows a diamond's middle strand then starts lower (1433), so the shortest strands keep their length. A tail
 * hangs no lower than leaves each strand beside it a bead, a Fringe length too short for that made longer (1435). */
function settledFringe(read: ReadSettings, weave: Weave, before?: FrameSettings): NumberedSettings {
  const kept = settledLength(read, weave, before)
  if (read.fringeStyle !== 'tail') return kept
  const room = tailRoom({ ...read, ...kept } as FringeSettings, fringeTopOf(weave))
  const short = Math.max(0, TAIL_LENGTH.min - room)
  return { ...kept, fringeLength: kept.fringeLength! + short, tailLength: Math.min(kept.tailLength!, room + short) }
}

/** A Fringe earring's top kept together, and its Fringe length moved with it. */
function settledLength(read: ReadSettings, weave: Weave, before?: FrameSettings): NumberedSettings {
  const top = settledFringeTop(read, weave, before)
  // Only a V and a Slanted fringe have a Fringe step (`settingsIn`); a tail's strands step as a V's do by default.
  const step = read.fringeStyle === 'tail' ? DEFAULT_FRINGE_STEP : read.fringeStep
  if (!step || !before || (before.topWidth === top.topWidth && before.lowerRows === top.lowerRows)) return top
  const longer = ({ topWidth, lowerRows }: NumberedSettings) => {
    const [edge, woven] = [{ topWidth: topWidth!, topShape: read.topShape, lowerRows }, fringeTopOf(weave)]
    const { strands } = fringeBase(edge, woven)
    return step * (read.fringeStyle === 'slanted' ? strands - 1 : strandsASide(strands)) - rowsUnder(edge, woven, strandsASide(strands))
  }
  const length = read.fringeLength! + longer(top) - longer(before)
  return { ...top, fringeLength: Math.min(FRINGE_LENGTH.max, Math.max(FRINGE_LENGTH.min, length)) }
}

/** A Fringe earring's top kept together (tickets 0814, 1336): a peyote Width odd in blocks of Drop; Top rows at most the
 * point's height, more growing the Width with it; a changed Width keeping a whole point whole, a cut-off one its rows. A
 * diamond only as wide as Top rows can point (ticket 1433), an arrowhead's Lower rows leaving three strands (1434), a
 * Long diamond's Body rows whole pairs of a brick stitch's blocks, so its points meet them (1435). */
function settledFringeTop(read: ReadSettings, weave: Weave, before?: NumberedSettings): NumberedSettings {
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
  const rows = widthChanged && wasWhole ? point : Math.min(read.topRows!, point)
  const pairs = top.lines === 'shiftedRows' ? 2 * top.drop : 1
  const body = read.bodyRows === undefined ? {} : { bodyRows: onGrid(read.bodyRows, 0, pairs, 0, Math.floor(BODY_ROWS.max / pairs) * pairs, before?.bodyRows) }
  const kept = { ...read, topWidth: width, topRows: Math.min(rows, TOP_ROWS.max), ...body }
  if (!arrowhead) return kept
  let lowerRows = read.lowerRows!
  while (fringeBase({ topWidth: width, topShape: 'arrowhead', lowerRows }, top).strands < TOP_WIDTH.min) lowerRows -= 1
  return { ...kept, lowerRows }
}

/** The registry, one entry per Frame shape, like the Starters'. */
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
    techniques: ['brick', 'peyote', 'loom'],
    settings: [TOP_WIDTH, TOP_ROWS, LOWER_ROWS, BODY_ROWS, FRINGE_LENGTH, FRINGE_STEP, TAIL_LENGTH, LOOP_DROP],
    styles: FRINGE_STYLES,
    topShapes: TOP_SHAPES,
    pairs: true,
    // A Long diamond grows taller by its body, its points kept whole (ticket 1435).
    sides: ({ fringeStyle, topShape }) => ({ left: 'topWidth', right: 'topWidth', top: topShape === 'longDiamond' ? 'bodyRows' : 'topRows', bottom: fringeStyle === 'looped' ? 'loopDrop' : 'fringeLength' }),
    settle: settledFringe,
    renamed: (before, after, weave, side) => fringeRenamed(before as FringeSettings, after as FringeSettings, fringeTopOf(weave), side),
    layout: (settings, depth, weave) => fringeLayout(settings as FringeSettings, fringeTopOf(weave), depth),
    followsWeave: true,
  }),
}

/** Every Frame shape, in the registry's order.
 * @internal The registry test checks every shape's settings (ticket 0624). */
export const FRAME_SHAPE_IDS = Object.keys(FRAME_SHAPES) as readonly FrameShapeId[]

/** Whether a stored value names a Frame shape this build knows. */
export function isFrameShape(value: unknown): value is FrameShapeId {
  return typeof value === 'string' && Object.hasOwn(FRAME_SHAPES, value)
}

/** A Frame's Frame shape, which makes it a Custom frame; none for a Frame without one. */
export function frameShapeOf(frame: Pick<FrameSheet, 'shape'>): FrameShape | undefined {
  return frame.shape && FRAME_SHAPES[frame.shape]
}

/** What a Frame answers by: its Frame shape, or a Frame's own rules when it has none. */
function rulesOf(frame: Pick<FrameSheet, 'shape'>): FrameRules {
  return frameShapeOf(frame) ?? FRAME
}

/** Whether a Frame without a shape lies turned on the Canvas's grid (ticket 0667): its own grid, not a layout, drawn a
 * quarter turn or more round, so it is laid, sized and handled by the rectangle it lies in. */
export function turnedGrid(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>): boolean {
  return !!frame.quarterTurns && !frameShapeOf(frame)
}

/** Whether the Project's Frame lets the weaver do this to it; with no Frame, what a Frame without a shape would. */
export function frameAllows(project: Layered | undefined, action: FrameAction, ref: FrameRef): boolean {
  const frame = frameById(project, ref)
  return rulesOf(frame ?? {}).allows.has(action)
}

/** The Techniques a Frame may be woven in (ADR 0079): its Frame shape's, or any; with no Frame, any. */
export function techniquesOf(frame: Pick<FrameSheet, 'shape'> | undefined): readonly Technique[] {
  return rulesOf(frame ?? {}).techniques
}

/** Whether a Frame is laid in its Weave's own lines (`FrameRules.followsWeave`); with no Frame, as a Frame without a shape. */
export function followsWeave(frame: Pick<FrameSheet, 'shape'> | undefined): boolean {
  return rulesOf(frame ?? {}).followsWeave
}

/** The Frame's Row order: what Row progress's first row, current row, next row and pass count ask. */
export function rowOrderOf(sheet: ShapedSheet): RowOrder {
  return rulesOf(sheet).rowOrder(sheet)
}

/** The setting a Custom frame is sized by, its first, its id and range; none for a Frame without a shape. */
export function sizeSettingOf(frame: Pick<FrameSheet, 'shape'>): Readonly<FrameSetting> | undefined {
  return frameShapeOf(frame)?.settings[0]
}

/** A Custom frame's numbered settings by name. */
type NumberedSettings = Partial<Record<FrameSettingName, number>>

/** Those settings as read from a Frame, with the shape of the top and the Fringe style they size. */
type ReadSettings = NumberedSettings & Pick<FrameSettings, 'topShape' | 'fringeStyle'>

/** A shape's numbered settings in the Fringe style and top shape a Frame has, all of them where the shape has none. */
function settingsIn(shape: FrameShape, settings: FrameSettings | undefined): readonly FrameSetting[] {
  const style = fringeStyleOf({ shape: shape.id, settings })
  const { topShape = 'point' } = topShapeIn(shape, settings)
  return shape.settings.filter(({ styles, topShapes }) => (!styles || (style && styles.includes(style))) && (!topShapes || topShapes.includes(topShape)))
}

/** The shape of a Fringe earring's top where it is no point: none for a point, an unknown one or another Frame shape. */
function topShapeIn(shape: FrameShape, settings: FrameSettings | undefined): Pick<FrameSettings, 'topShape'> {
  const topShape = shape.topShapes?.slice(1).find((each) => each === settings?.topShape)
  return topShape ? { topShape } : {}
}

/** Each of a shape's numbered settings read within its range, its default where missing or no number, its Fringe
 * style and its top shape. */
function readWithin(shape: FrameShape, settings: FrameSettings | undefined): ReadSettings {
  const numbers = settingsIn(shape, settings).map((setting) => {
    const stored = settings?.[setting.id]
    return [setting.id, typeof stored === 'number' && Number.isFinite(stored) ? Math.min(setting.max, Math.max(setting.min, Math.round(stored))) : setting.default]
  })
  const fringeStyle = fringeStyleOf({ shape: shape.id, settings })
  return { ...Object.fromEntries(numbers), ...(fringeStyle ? { fringeStyle } : {}), ...topShapeIn(shape, settings) }
}

/** The Weave a Custom frame of a shape is laid out in: its own, or its shape's first Technique. */
function wovenIn(shape: FrameShape, { technique, techniqueSettings }: Woven): Weave {
  return { technique: technique ?? shape.techniques[0], ...(techniqueSettings ? { techniqueSettings } : {}) }
}

/** A shape's numbered settings kept together as its `settle` keeps them in a Weave. */
function settled(shape: FrameShape, read: ReadSettings, weave: Weave, before?: FrameSettings): NumberedSettings {
  return shape.settle ? shape.settle(read, weave, before) : read
}

/** One of a Custom frame's numbered settings as the Frame panel offers it: its value and the range it may take now. */
export interface SettingValue {
  name: FrameSettingName
  value: number
  min: number
  max: number
}

/** A Custom frame's numbered settings, each read within its range, its default where missing, kept together as its
 * shape keeps them; the most each may take is the highest its shape keeps with the others as they are. None for a Frame
 * without a shape. */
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

/** A Custom frame's settings changed (ticket 0814): those asked over its own, each within its range, kept together the
 * way the change moved them (a Fringe earring's Top rows stop at its point, a Width keeps a whole point whole). As `settingsOf`
 * reads them. */
export function changedSettings(frame: Pick<FrameSheet, 'shape' | 'settings'> & Woven, asked: FrameSettings): FrameSettings {
  const shape = frameShapeOf(frame)!
  const before = settingsOf(frame)!
  const values = settled(shape, readWithin(shape, { ...before, ...asked }), wovenIn(shape, frame), before)
  return settingsOf({ ...frame, settings: { ...before, ...asked, ...values } })!
}

/** The one setting a Frame panel change names (it changes one at a time). */
export function changedSetting(change: FrameSettings): FrameSettingName {
  return Object.keys(change)[0] as FrameSettingName
}

/** A Fringe earring's Fringe style as it keeps it, straight where none or an unknown one is stored; none for a Frame
 * whose shape has no styles. */
export function fringeStyleOf(frame: Pick<FrameSheet, 'shape' | 'settings'>): FringeStyle | undefined {
  const styles = frameShapeOf(frame)?.styles
  if (!styles) return undefined
  return styles.find((style) => style === frame.settings?.fringeStyle) ?? styles[0]
}

/** A Custom frame's settings as it keeps them: each of its shape's read within its range, and nothing else; none for a
 * Frame without a shape. */
export function settingsOf(frame: Pick<FrameSheet, 'shape' | 'settings'> & Woven): FrameSettings | undefined {
  const shape = frameShapeOf(frame)
  if (!shape) return undefined
  const style = fringeStyleOf(frame)
  const pair = shape.pairs && frame.settings?.pair === true
  return { ...Object.fromEntries(settingValuesOf(frame).map(({ name, value }) => [name, value])), ...(style ? { fringeStyle: style } : {}), ...topShapeIn(shape, frame.settings), ...(pair ? { pair: true as const } : {}) }
}

/** Whether a Custom frame is a pair of earrings, two side by side. */
export function isPair(frame: Pick<FrameSheet, 'shape' | 'settings'>): boolean {
  return settingsOf(frame)?.pair === true
}

/** A Custom frame's layout, built from its settings and turned as Rotate Frame left it; none for a Frame without a
 * shape, which has its own rows and columns. What a Selection over it lands beads by (ticket 0594); finding, drawing or
 * hitting a bead asks the Frame's geometry. */
export function frameLayoutOf(frame: Laid & Partial<ShapedSheet>): FrameLayout | undefined {
  return frameShapeOf(frame) && laidLayout(frame)
}

/** How deep a bead of a round shape is drawn where its layer's Bead is unknown: a Delica 11/0's, as the MiniStar is
 * beaded (ticket 0723). */
const UNKNOWN_BEAD_DEPTH = beadCell(findBead('miyuki/delica/11-0'), DEFAULT_TECHNIQUE)!.aspect

/** The depth a Custom frame's beads pack by: its Bead's height across the thread over its pitch along it (ticket 0723). */
function depthOf(frame: Pick<Laid, 'cell'>): number {
  return frame.cell?.aspect ?? UNKNOWN_BEAD_DEPTH
}

/** The layout a Custom frame's Frame shape lays it out by: called only on a Frame that has one. */
function laidLayout(frame: Laid): FrameLayout {
  const shape = frameShapeOf(frame)!
  return turnedLayout(shape.layout(settingsOf(frame)!, depthOf(frame), wovenIn(shape, frame)), frame.quarterTurns ?? 0)
}

/** A Frame's Layer geometry (ADR 0078): what it lays its beads out by, its own rows or its shape's layout. `frame`
 * carries the Bead's cell, as the Frame is drawn. */
export function frameGeometry(frame: ShapedSheet): LayerGeometry {
  return rulesOf(frame).geometry(frame)
}

/** A Frame's Estimated size in mm on a Bead, as it or its shape measures it, before the view turns it. */
export function frameSizeMm(frame: Measured, bead: Bead): { widthMm: number; heightMm: number } {
  return rulesOf(frame).sizeMm(frame, bead)
}

/** Rectangles already worked out: a resize walks every size on the way, more layouts than are remembered (ticket 1347). */
const frameSizes = new Map<string, GridDimensions>()

/** The rows and columns of a Custom frame's Technique (the first its shape supports unless given) that cover its
 * layout: the bounding rectangle its footprint is made from (ADR 0077), counted in the cells of its layer's Bead
 * (ticket 0723), so a bead of the layout is a cell wide. */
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

/** How a Custom frame's size setting meets a rectangle asked of it: a resize handle's, the step whose rectangle comes
 * nearest on the sides that changed; Frame from Selection's, the smallest that covers it (the largest if none does). */
export type SizeFit = 'nearest' | 'cover'

/** The sides round a shape, clockwise from its top. */
const AROUND: readonly FrameEdge[] = ['top', 'right', 'bottom', 'left']

/** The side of a Frame, as it stands upright, that an edge of its rectangle on the Canvas shows once Rotate Frame has
 * turned it (tickets 0814, 1016): turned a quarter clockwise, its top is on the right. A Custom frame's shape side, or
 * the own edge of a Frame without a shape that a resize handle or stepper on that edge moves. */
export function shapeSide(edge: FrameEdge, quarterTurns = 0): FrameEdge {
  return AROUND[(AROUND.indexOf(edge) - quarterTurns + AROUND.length) % AROUND.length]!
}

/** Where each bead of a Custom frame goes as resize handles move the `edges` of its rectangle on the Canvas, its settings
 * going to `after`: named again by its shape for each side of it the edges show, so every bead stays where it lay and
 * beads come or go on the dragged sides alone. */
export function resizedName(frame: Pick<FrameSheet, 'shape' | 'settings' | 'quarterTurns'>, after: FrameSettings, weave: Weave, edges: readonly FrameEdge[]): (position: GridPosition) => GridPosition {
  const renamed = frameShapeOf(frame)?.renamed
  if (!renamed) return (position) => position
  const [before, now] = [settingsOf({ ...frame, ...weave })!, settingsOf({ ...frame, settings: after, ...weave })!]
  const sides = edges.map((edge) => shapeSide(edge, frame.quarterTurns))
  // Left and right together (Alt, ticket 1347) share the Width's change, one move for the two.
  const across = sides.includes('left') && sides.includes('right')
  const moves = (across ? [...sides.filter((side) => side !== 'left' && side !== 'right'), 'middle' as const] : sides).map((side) => renamed(before, now, weave, side))
  return (position) => moves.reduce((at, move) => move(at), position)
}

/** A Custom frame's settings with one setting stepped, a change at a time, to where its rectangle comes nearest the
 * asked one along rows or columns (ticket 0814), never moving `held` with it. */
function nearestStep(frame: Laid & Pick<FrameSheet, 'technique'>, settings: FrameSettings, name: FrameSettingName, along: keyof GridDimensions, asked: GridDimensions, held?: FrameSettingName): FrameSettings {
  const miss = (each: FrameSettings) => Math.abs(customFrameSize(frame.shape!, each, frame.quarterTurns, frame, frame.cell)[along] - asked[along])
  let best = settings
  for (const by of [1, -1]) {
    let at = best
    for (;;) {
      const next = changedSettings({ ...frame, settings: at }, { [name]: at[name]! + by })
      if (sameSettings(next, at) || (held && next[held] !== best[held]) || miss(next) > miss(best)) break
      // A step may leave the rectangle as it was (an odd Looped fringe's first Loop drop, ticket 1436): the next may not.
      if (miss(next) < miss(best)) best = next
      at = next
    }
  }
  return best
}

/** A Custom frame's settings stepped to a rectangle asked of it (ADR 0079, ticket 0669); none for a Frame without a
 * shape. Its size setting steps, or where its sides drive their own (ticket 0814), the setting of the side of the shape
 * each of the `edges` a handle moved shows. */
export function sizedSettings(frame: Laid & Pick<FrameSheet, 'rows' | 'columns' | 'technique'>, asked: GridDimensions, fit: SizeFit, edges?: readonly FrameEdge[]): FrameSettings | undefined {
  const sides = frameShapeOf(frame)?.sides?.(settingsOf(frame)!)
  if (fit === 'nearest' && sides && edges) {
    const along = (edge: FrameEdge) => (edge === 'top' || edge === 'bottom' ? 'rows' : 'columns')
    const driven = (edge: FrameEdge) => sides[shapeSide(edge, frame.quarterTurns)]
    // About its centre (ticket 1347) the Width goes first, as it moves the point's height, and the rows then leave it be.
    const aboutCentre = (edges.includes('top') && edges.includes('bottom')) || (edges.includes('left') && edges.includes('right'))
    const widthFirst = aboutCentre ? [...edges].sort((a, b) => Number(driven(b) === sides.left) - Number(driven(a) === sides.left)) : edges
    return widthFirst.reduce((settings, edge) => {
      // Opposite edges with a setting each (a Fringe earring's top and bottom) go half the way each.
      const across = edge === 'top' ? 'bottom' : edge === 'left' ? 'right' : undefined
      const half = across && edges.includes(across) && driven(across) !== driven(edge)
      const target = half ? { ...asked, [along(edge)]: (frame[along(edge)] + asked[along(edge)]) / 2 } : asked
      return nearestStep(frame, settings, driven(edge), along(edge), target, aboutCentre && driven(edge) !== sides.left ? sides.left : undefined)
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

/** Whether two Custom frames' settings, as `settingsOf` reads them, are the same. */
export function sameSettings(a: FrameSettings, b: FrameSettings): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof FrameSettings>
  return [...names].every((name) => a[name] === b[name])
}
