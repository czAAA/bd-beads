import { frameContains, type Rect } from './canvas'
import { layoutPosition, layoutPositionAt, type FrameLayout, type LayoutPoint, type LayoutSymmetry } from './frameLayout'
import { frameLayoutOf } from './frameShape'
import { type FrameId, type FrameRef, type GridPosition } from './grid'
import { layerAt, layerSheet, type LayerSheet } from './layers'
import { type Layered, firstFrameId, frameById } from './layerRecord'
import { mayPlace } from './margin'
import { touch, type Project } from './project'
import { describeWeave, type Technique, type Weave } from './weave'

// Positions in and positions out. The Paint stroke, Paste and the hover preview ask `counterparts`; a Fill does not.

/** A reflection, or the same way round. No Off: Close mirror is the way out (ADR 0082). */
export type MirrorMode = 'mirror' | 'repeat'
export const MIRROR_MODES: readonly MirrorMode[] = ['mirror', 'repeat']

/** Left–right is a vertical line reflecting columns, Top–bottom a horizontal one reflecting rows. */
export type MirrorDirection = 'leftRight' | 'topBottom'
const MIRROR_DIRECTIONS: readonly MirrorDirection[] = ['leftRight', 'topBottom']

export type MirrorAxis = MirrorDirection | 'radial'
export const MIRROR_AXES: readonly MirrorAxis[] = [...MIRROR_DIRECTIONS, 'radial']

/** Radial's image count: 2 to 8, of which a grid takes 2 and 4 and a round Custom frame its side count. */
export const MIN_FOLD = 2
const MAX_FOLD = 8
/** The quarter turn. */
export const MAX_GRID_FOLD = 4

/** A rectangle of the Canvas, in its positions, or a whole Frame, never a smaller part of it (ADR 0082). No `frame`
 * names the first Frame, as every file once saved it. */
export type MirrorPlace = { layer: 'canvas'; area: Rect } | { layer: 'frame'; frame?: FrameId }

/** The one it names while the Project has it, else the first. */
export function placeFrame(project: Layered, place: { frame?: FrameId }): FrameRef {
  return place.frame && frameById(project, place.frame) ? place.frame : firstFrameId(project)
}

/** `counts`: N axes cut the Area into N + 1 equal strips. Saved with the Project, off by default. */
export interface MirrorSetting {
  mode: MirrorMode
  axes: Record<MirrorAxis, boolean>
  fold: number
  counts: Record<MirrorDirection, number>
  /** Radial on turns the straight Axes off and remembers them here, Radial off brings them back. Absent while Radial
   * has not been on. */
  beforeRadial?: Record<MirrorDirection, boolean>
  /** Null once closed, so a file tells it apart from the first form's record, which never had one
   * (`readMirrorSetting`). Absent on a Project that never had a Mirror. */
  place?: MirrorPlace | null
}

/** No Axis yet: the first Mirror takes Left–right. */
export const MIRROR_OFF: MirrorSetting = { mode: 'mirror', axes: { leftRight: false, topBottom: false, radial: false }, fold: MIN_FOLD, counts: { leftRight: 1, topBottom: 1 } }

/** Off for a Project saved without one, and for a whole-Frame one whose Frame is gone. */
export function mirrorSettingOf(project: Layered & Pick<Project, 'mirror'>): MirrorSetting {
  const setting = project.mirror ?? MIRROR_OFF
  if (setting.place?.layer !== 'frame') return setting
  const ref = placeFrame(project, setting.place)
  const frame = frameById(project, ref)
  if (!frame) return { ...setting, place: null }
  // A whole Frame that is a grid takes only the turns a grid does; a Custom frame keeps its side count.
  return shapeAxesOf(project, ref) ? setting : { ...setting, fold: gridFold(setting.fold, { row: 0, column: 0, rows: frame.rows, columns: frame.columns }) }
}

/** Its place stays. Not an Undo step: a setting, like Letters. */
export function withMirror(project: Project, mirror: MirrorSetting): Project {
  return { ...project, mirror: { ...mirror, place: mirrorSettingOf(project).place ?? null } }
}

/** What an Undo step puts back with the place when its change took them too (a bar setting that grew the Area). */
export type MirrorBar = Omit<MirrorSetting, 'place'>

export function mirrorBarOf(setting: MirrorSetting): MirrorBar {
  const { place: _place, ...bar } = setting
  return bar
}

/** A Project without one has the Mirror off's. */
export function sameMirrorBar(one: MirrorSetting | undefined, other: MirrorSetting | undefined): boolean {
  const [a, b] = [one ?? MIRROR_OFF, other ?? MIRROR_OFF]
  const sameRecord = <K extends string>(x: Partial<Record<K, boolean | number>> | undefined, y: typeof x) => (!x && !y) || (!!x && !!y && Object.keys({ ...x, ...y }).every((key) => x[key as K] === y[key as K]))
  return a.mode === b.mode && a.fold === b.fold && sameRecord(a.axes, b.axes) && sameRecord(a.counts, b.counts) && sameRecord(a.beforeRadial, b.beforeRadial)
}

export function isMirrorOn(setting: MirrorSetting): boolean {
  return !!setting.place
}

/** A Canvas Area's `mirrorReach`, as it grows to fit; the whole Frame's `mirrorFit`, as it is never resized; none
 * while it is off, or on a Custom frame, which takes its shape's own Axes. */
export function mirrorFitOf(project: Project, setting: MirrorSetting): MirrorFit | undefined {
  const place = setting.place
  const rect = place ? placeRect(project, place) : undefined
  if (!place || !rect) return undefined
  const sheet = layerSheet(project, place.layer === 'canvas' ? 'canvas' : placeFrame(project, place))
  if (!sheet.geometry.inRows) return undefined
  const fit = mirrorFit(sheet.weave, rect, setting.mode)
  return place.layer === 'canvas' ? { ...mirrorReach(sheet.weave, rect, setting.mode), now: fit } : fit
}

/** In its layer's own positions; none for a Frame the Project does not have. */
export function placeRect(project: Layered, place: MirrorPlace): Rect | undefined {
  if (place.layer === 'canvas') return place.area
  const frame = frameById(project, placeFrame(project, place))
  return frame && { row: 0, column: 0, rows: frame.rows, columns: frame.columns }
}

/** Keeps the Mode and Axes, on a Canvas Area the counts and Fold too (grown to fit), on the whole Frame clamped; on
 * a Custom frame the shape's Axes, off one Left–right; with no Axis Left–right. Without a place it closes and the
 * rest is kept. */
export function withMirrorPlace(project: Project, place: MirrorPlace | undefined): Project {
  const before = mirrorSettingOf(project)
  if (!place) return touch(project, { mirror: { ...before, place: null } })
  const shape = place.layer === 'frame' ? shapeAxesOf(project, placeFrame(project, place)) : undefined
  // Leaving a Custom frame, straight off it or after Close mirror there, its fixed Axes stay behind (Left–right).
  const left = !shape ? shapeAxesOf(project, before.place?.layer === 'frame' ? placeFrame(project, before.place) : firstFrameId(project)) : undefined
  const offShape = !!left && (before.place?.layer === 'frame' || (!before.place && MIRROR_AXES.every((axis) => before.axes[axis] === left.axes[axis]) && before.fold === (left.sides ?? before.fold)))
  const anyAxis = MIRROR_AXES.some((axis) => before.axes[axis])
  const { beforeRadial, ...rest } = before
  const axes = shape ? shape.axes : offShape || !anyAxis ? { leftRight: true, topBottom: false, radial: false } : before.axes
  const rect = place.layer === 'frame' ? placeRect(project, place) : undefined
  const limit = (direction: MirrorDirection) => (rect ? maxAxisCount(direction === 'leftRight' ? rect.columns : rect.rows) : Infinity)
  const counts = { leftRight: Math.min(before.counts.leftRight, limit('leftRight')), topBottom: Math.min(before.counts.topBottom, limit('topBottom')) }
  const gridPlace = shape ? undefined : rect
  const fold = shape ? (shape.sides ?? before.fold) : gridFold(before.fold, gridPlace)
  const kept = shape || offShape ? {} : beforeRadial ? { beforeRadial } : {}
  return touch(project, { mirror: { ...rest, ...kept, axes, counts, fold, place } })
}

/** Anything unreadable is at its default; none for a value that is no Mirror at all. The first form's record (no
 * `place`) is placed as it acted: its Canvas Area as the Mirror, else on a Frame the whole Frame, else off; its Off
 * stays off. */
export function readMirrorSetting(stored: unknown, firstForm: { canvasArea?: Rect; framed: boolean }): MirrorSetting | undefined {
  const value = stored as (Partial<Omit<MirrorSetting, 'mode'>> & { mode?: unknown }) | null
  if (typeof value !== 'object' || value === null || !['off', ...MIRROR_MODES].includes(value.mode as string)) return undefined
  const axes = (value.axes ?? {}) as Partial<Record<MirrorAxis, unknown>>
  const counts = (value.counts ?? {}) as Partial<Record<MirrorDirection, unknown>>
  const count = (direction: MirrorDirection) => (Number.isInteger(counts[direction]) && (counts[direction] as number) >= 1 ? (counts[direction] as number) : 1)
  const before = value.beforeRadial as Partial<Record<MirrorDirection, unknown>> | undefined
  const place = 'place' in value ? readMirrorPlace(value.place) : firstFormPlace(value.mode === 'off', firstForm)
  // On a Canvas Area the Fold is a grid's; a whole-Frame one is narrowed by `mirrorSettingOf`, which knows whether the
  // Frame is a Custom frame (its side count is the Fold).
  const fold = place?.layer === 'canvas' ? gridFold(clampFold(value.fold), place.area) : clampFold(value.fold)
  return {
    mode: value.mode === 'repeat' ? 'repeat' : 'mirror',
    axes: { leftRight: axes.leftRight === true, topBottom: axes.topBottom === true, radial: axes.radial === true },
    fold,
    counts: { leftRight: count('leftRight'), topBottom: count('topBottom') },
    ...(typeof before === 'object' && before !== null ? { beforeRadial: { leftRight: before.leftRight === true, topBottom: before.topBottom === true } } : {}),
    place,
  }
}

/** A whole Frame, by its id where the file names one, or a Canvas Area of whole beads; anything else is closed. */
function readMirrorPlace(stored: unknown): MirrorPlace | null {
  const value = stored as { layer?: unknown; area?: unknown; frame?: unknown } | null
  if (value?.layer === 'frame') return typeof value.frame === 'string' && value.frame ? { layer: 'frame', frame: value.frame as FrameId } : { layer: 'frame' }
  const area = value?.layer === 'canvas' ? readMirrorArea(value.area) : undefined
  return area ? { layer: 'canvas', area } : null
}

/** Nowhere while Off; its Canvas Area; else a Frame's whole Frame. */
function firstFormPlace(off: boolean, { canvasArea, framed }: { canvasArea?: Rect; framed: boolean }): MirrorPlace | null {
  if (off) return null
  if (canvasArea) return { layer: 'canvas', area: canvasArea }
  return framed ? { layer: 'frame' } : null
}

/** A whole rectangle of at least one bead, else none. */
export function readMirrorArea(stored: unknown): Rect | undefined {
  const value = stored as Partial<Rect> | null
  if (typeof value !== 'object' || value === null) return undefined
  const { row, column, rows, columns } = value
  const whole = [row, column, rows, columns].every((field) => Number.isInteger(field))
  return whole && (rows as number) >= 1 && (columns as number) >= 1 ? { row: row!, column: column!, rows: rows!, columns: columns! } : undefined
}

/** 2 to 8; the least for anything that is no whole number. */
function clampFold(fold: unknown): number {
  return Number.isInteger(fold) ? Math.min(MAX_FOLD, Math.max(MIN_FOLD, fold as number)) : MIN_FOLD
}

export function withMirrorMode(setting: MirrorSetting, mode: MirrorMode): MirrorSetting {
  return { ...setting, mode }
}

/** Radial on turns the straight Axes off and remembers them; Radial off brings them back (Left–right if none were);
 * a straight Axis on turns Radial off. At least one Axis stays on, so pressing the last one on changes nothing. */
export function withAxisToggled(setting: MirrorSetting, axis: MirrorAxis): MirrorSetting {
  const on = !setting.axes[axis]
  if (axis === 'radial') {
    const { leftRight, topBottom } = setting.axes
    const { beforeRadial: before, ...rest } = setting
    if (on) return { ...rest, axes: { leftRight: false, topBottom: false, radial: true }, beforeRadial: { leftRight, topBottom } }
    const back = before && (before.leftRight || before.topBottom) ? before : { leftRight: true, topBottom: false }
    return { ...rest, axes: { ...back, radial: false } }
  }
  const axes = { ...setting.axes, ...(on ? { radial: false } : {}), [axis]: on }
  return MIRROR_AXES.some((each) => axes[each]) ? { ...setting, axes } : setting
}

/** Never under one; the Area's own limit applies where it is used. */
export function withMirrorCount(setting: MirrorSetting, direction: MirrorDirection, count: number): MirrorSetting {
  return { ...setting, counts: { ...setting.counts, [direction]: Math.max(1, Math.round(count)) } }
}

/** What a quarter turn needs. */
function isSquare(rect: Rect): boolean {
  return rect.rows === rect.columns
}

/** A half turn or a quarter turn, the two a grid maps exactly. Fold 2 stays; any other reads as 4, which a rectangle
 * that is not square clamps to 2. With no rectangle known, 4 stands. */
function gridFold(fold: number, rect?: Rect): number {
  if (fold === MIN_FOLD) return MIN_FOLD
  return rect && !isSquare(rect) ? MIN_FOLD : MAX_GRID_FOLD
}

/** On a grid: 2 or 4 (a press from 2 goes to 4). */
export function withMirrorFold(setting: MirrorSetting, fold: number): MirrorSetting {
  return { ...setting, fold: gridFold(clampFold(Math.round(fold))) }
}

/** On its middle position for an odd size, between four for an even one. */
function rectCentre(rect: Rect): GridPosition {
  return { row: rect.row + (rect.rows - 1) / 2, column: rect.column + (rect.columns - 1) / 2 }
}

/** A Custom frame's layout (geometric about its own centre) or the Area's rectangle (the Frame's own for the whole
 * Frame). */
type MirrorRegion = { kind: 'layout'; layout: FrameLayout } | { kind: 'rect'; rect: Rect }

function mirrorRegionOf(sheet: LayerSheet, setting: MirrorSetting): MirrorRegion | undefined {
  const place = setting.place
  if (!place) return undefined
  if (place.layer === 'canvas') return sheet.edge ? undefined : { kind: 'rect', rect: place.area }
  if (!sheet.edge) return undefined
  const layout = sheet.frame?.shape ? frameLayoutOf(sheet.frame) : undefined
  return layout ? { kind: 'layout', layout } : { kind: 'rect', rect: sheet.edge }
}

/** A Canvas command then paints its counterparts, hidden, where the Frame covers them. */
export function canvasMirrors(setting: MirrorSetting): boolean {
  return setting.place?.layer === 'canvas'
}

/** Every axis has a bead on each side; one for a direction of one bead. Which counts under it fit is `countFits`. */
function maxAxisCount(cellsAcross: number): number {
  return Math.max(1, cellsAcross - 1)
}

/** A bead each side of every Axis; in Repeat the beads divide by the strips, in Mirror mode twice them do (an Axis
 * through a bead's middle is exact), so nothing rounds (ADR 0095). Along peyote's and brick's half-bead shift
 * `countKeepsShift` asks more. */
function countFits(beads: number, count: number, mode: MirrorMode): boolean {
  const strips = count + 1
  return count >= 1 && strips <= beads && (mode === 'repeat' ? beads : 2 * beads) % strips === 0
}

/** In bead widths from the direction's first edge. `count` must fit. */
function axisOffsets(cellsAcross: number, count: number): number[] {
  return Array.from({ length: count }, (_axis, index) => (cellsAcross * (index + 1)) / (count + 1))
}

// Peyote and brick: every other line, or block of lines, sits half a bead along, peyote's columns down and brick's rows
// across. A counterpart is found by the bead's centre, so a shifted line's bead keeps its offset, and what the shift
// has no exact image for is off (`mirrorFit`).

/** `along`: the direction whose Axis moves a bead into another line (Left–right on peyote, Top–bottom on brick).
 * Then how far a line sits along, in beads, and after how many lines that repeats. None on loom. */
interface Stagger {
  along: MirrorDirection
  offset: (line: number) => number
  cycle: number
}

function staggerOf(weave: Weave): Stagger | undefined {
  const description = describeWeave(weave)
  if (!description.shifted) return undefined
  return description.staggers === 'columns'
    ? { along: 'leftRight', offset: (column) => description.columnOffset(column, 1), cycle: description.columnCycle }
    : { along: 'topBottom', offset: (row) => description.rowOffset(row, 1), cycle: description.rowCycle }
}

/** Across a direction (Left–right reflects columns): the first, and how many. */
interface Lines {
  first: number
  count: number
}

function linesOf(rect: Rect, direction: MirrorDirection): Lines {
  return direction === 'leftRight' ? { first: rect.column, count: rect.columns } : { first: rect.row, count: rect.rows }
}

/** Across the line at `doubled` / 2 lines from line 0's leading edge, line `l` landing on `doubled - 1 - l`. One
 * cycle tells, the shift repeating. */
function shiftMirrors(stagger: Stagger, doubled: number): boolean {
  for (let line = 0; line < stagger.cycle; line++) if (stagger.offset(line) !== stagger.offset(doubled - 1 - line)) return false
  return true
}

/** In Mirror mode each Axis is on a line the shift mirrors onto itself (through the middle of a column on 1-drop
 * peyote), in Repeat each strip a whole number of the shift's cycles. Either way the strips are whole, so nothing
 * rounds. */
function countKeepsShift(stagger: Stagger, lines: Lines, count: number, mode: MirrorMode): boolean {
  const strips = count + 1
  if (mode === 'repeat') return lines.count % strips === 0 && (lines.count / strips) % stagger.cycle === 0
  if ((2 * lines.count) % strips !== 0) return false
  for (let axis = 1; axis < strips; axis++) if (!shiftMirrors(stagger, 2 * lines.first + (2 * lines.count * axis) / strips)) return false
  return true
}

/** Every line and the one it turns onto sit alike, or every pair differently (the centre then a quarter bead along,
 * `halfTurned`); in Mirror mode the reflection along the shift too. */
function halfTurnKeepsShift(stagger: Stagger, lines: Lines, mode: MirrorMode): boolean {
  if (mode === 'mirror' && !countKeepsShift(stagger, lines, 1, 'mirror')) return false
  const pairs = new Set<number>()
  for (let line = lines.first; line < lines.first + lines.count; line++) pairs.add((stagger.offset(line) + stagger.offset(2 * lines.first + lines.count - 1 - line)) % 1)
  return pairs.size <= 1
}

/** `oneBead`: the Area is one bead across the direction. `shift`: the half-bead shift has no exact image there. */
type MirrorOffReason = 'oneBead' | 'shift'

/** Counts are ascending; none, with the reason in `off`, for an Axis whose chip is off. */
export interface MirrorFit {
  counts: Record<MirrorDirection, readonly number[]>
  off: Partial<Record<MirrorAxis, MirrorOffReason>>
  folds: readonly number[]
  /** An Area that is not square, or a Technique's half-bead shift, which a quarter turn would turn from columns to
   * rows at any size, so the Stepper's + names the Technique, not the size. */
  quarterOff?: 'square' | { shift: Technique }
  /** A direction whose counts stop short of beads across minus one, no size fitting more: its Stepper's + says why
   * at the last. */
  capped?: Partial<Record<MirrorDirection, 'shift'>>
  /** On a Canvas Area, what its size fits as it is: the count the Mirror uses, which the Stepper shows, until a bar
   * setting grows it (an Area a drag left unfit). */
  now?: MirrorFit
}

/** The Axis counts the size fits, Fold 4 in a square; on peyote and brick only what lands every counterpart on a
 * bead. @internal The app asks `mirrorFitOf`; tests ask this with a bare Weave and rectangle. */
export function mirrorFit(weave: Weave, rect: Rect, mode: MirrorMode): MirrorFit {
  const stagger = staggerOf(weave)
  const off: MirrorFit['off'] = {}
  const countsOf = (direction: MirrorDirection): number[] => {
    const lines = linesOf(rect, direction)
    if (lines.count <= 1) {
      off[direction] = 'oneBead'
      return []
    }
    const all = Array.from({ length: maxAxisCount(lines.count) }, (_count, index) => index + 1)
    const fitting = all.filter((count) => countFits(lines.count, count, mode))
    if (stagger?.along !== direction) return fitting
    const kept = fitting.filter((count) => countKeepsShift(stagger, lines, count, mode))
    if (kept.length === 0) off[direction] = 'shift'
    return kept
  }
  const counts = { leftRight: countsOf('leftRight'), topBottom: countsOf('topBottom') }
  const halfTurn = !stagger || halfTurnKeepsShift(stagger, linesOf(rect, stagger.along), mode)
  if (!halfTurn) off.radial = 'shift'
  const quarterOff = stagger ? { shift: weave.technique } : isSquare(rect) ? undefined : 'square'
  const folds = !halfTurn ? [] : quarterOff ? [MIN_FOLD] : [MIN_FOLD, MAX_GRID_FOLD]
  return { counts, off, folds, ...(quarterOff ? { quarterOff } : {}) }
}

/** The setting's where the Area fits it, else the nearest fitting count below it, else the least; none where its
 * chip is off. A saved count is kept as it is, only used so (ADR 0095). */
export function nearestFittingCount(fit: MirrorFit, direction: MirrorDirection, count: number): number | undefined {
  const counts = fit.counts[direction]
  return [...counts].reverse().find((each) => each <= count) ?? counts[0]
}

/** The setting's Mode, Axes and counts, or Radial's Fold, map every bead exactly. @internal Its tests check
 * `grownToFit` by it. */
export function isFittingSize(weave: Weave, rect: Rect, setting: MirrorSetting): boolean {
  const fit = mirrorFit(weave, rect, setting.mode)
  if (setting.axes.radial) return fit.folds.includes(gridFold(setting.fold))
  return MIRROR_DIRECTIONS.every((direction) => !setting.axes[direction] || fit.counts[direction].includes(setting.counts[direction]))
}

// A Canvas Area grows right and down, its top-left corner kept, to the nearest Fitting size (ADR 0095). Each direction
// grows on its own to the fewest lines its part of the setting fits; Fold 4 takes a square.

/** Which edge stays as an Area grows: its first line, so it grows right or down (the default), or its last (a handle
 * dragged left or up). A direction is named only where a hand resized it, which is the side Fold 4's square follows. */
export type FitAnchor = Partial<Record<MirrorDirection, FitEdge>>

type FitEdge = 'first' | 'last'

function linesTo(lines: Lines, count: number, kept: FitEdge = 'first'): Lines {
  return { first: kept === 'last' ? lines.first + lines.count - count : lines.first, count }
}

/** At or past `lines.count` and `least`; none where none fits. The rules repeat within `period` lines, so none there
 * is none at any size. */
function grownLines(lines: Lines, least: number, period: number, fits: (lines: Lines) => boolean, kept?: FitEdge): number | undefined {
  const from = Math.max(lines.count, least)
  for (let count = from; count < from + period; count++) if (fits(linesTo(lines, count, kept))) return count
  return undefined
}

/** A bead each side of every Axis, the strips whole, and along the shift every Axis on a line it mirrors onto
 * itself; none for a count no size fits (1-drop peyote's second Left–right Axis in Mirror mode). */
function linesForCount(stagger: Stagger | undefined, lines: Lines, direction: MirrorDirection, count: number, mode: MirrorMode, kept?: FitEdge): number | undefined {
  const along = stagger?.along === direction ? stagger : undefined
  const strips = count + 1
  return grownLines(lines, strips, 2 * strips * (along?.cycle ?? 1), (each) => countFits(each.count, count, mode) && (!along || countKeepsShift(along, each, count, mode)), kept)
}

/** On loom for Fold 4 a square on the longer side, or on the one side a hand resized, as it is for Fold 2; on peyote
 * and brick the fewest lines along the shift a half turn keeps it at, never Fold 4 (no quarter turn there). */
function rectForFold(stagger: Stagger | undefined, rect: Rect, fold: number, mode: MirrorMode, from: FitAnchor = {}): Rect | undefined {
  if (!stagger) {
    if (fold !== MAX_GRID_FOLD) return rect
    const driven = MIRROR_DIRECTIONS.filter((direction) => from[direction])
    const side = driven.length === 1 ? linesOf(rect, driven[0]!).count : Math.max(rect.rows, rect.columns)
    return MIRROR_DIRECTIONS.reduce((square, direction) => withLines(square, direction, side, from[direction]), rect)
  }
  if (fold === MAX_GRID_FOLD) return undefined
  const kept = from[stagger.along]
  const lines = grownLines(linesOf(rect, stagger.along), 1, 4 * stagger.cycle, (each) => halfTurnKeepsShift(stagger, each, mode), kept)
  return lines === undefined ? undefined : withLines(rect, stagger.along, lines, kept)
}

/** The first edge is kept by default. */
function withLines(rect: Rect, direction: MirrorDirection, count: number, kept?: FitEdge): Rect {
  const { first } = linesTo(linesOf(rect, direction), count, kept)
  return direction === 'leftRight' ? { ...rect, column: first, columns: count } : { ...rect, row: first, rows: count }
}

/** Growing to fit: every count up to beads across minus one and every Fold, but a count no size fits (`capped`) and
 * Fold 4 on peyote and brick; never off for one bead across. @internal The app asks `mirrorFitOf`; tests ask this
 * with a bare Weave and rectangle. */
export function mirrorReach(weave: Weave, rect: Rect, mode: MirrorMode): MirrorFit {
  const stagger = staggerOf(weave)
  const off: MirrorFit['off'] = {}
  const capped: NonNullable<MirrorFit['capped']> = {}
  const countsOf = (direction: MirrorDirection): number[] => {
    const lines = linesOf(rect, direction)
    const all = Array.from({ length: maxAxisCount(lines.count) }, (_count, index) => index + 1)
    const reached = all.filter((count) => linesForCount(stagger, lines, direction, count, mode) !== undefined)
    if (reached.length === 0) off[direction] = 'shift'
    if ((reached.at(-1) ?? 0) < all.length) capped[direction] = 'shift'
    return reached
  }
  const counts = { leftRight: countsOf('leftRight'), topBottom: countsOf('topBottom') }
  const folds = [MIN_FOLD, MAX_GRID_FOLD].filter((fold) => rectForFold(stagger, rect, fold, mode) !== undefined)
  if (folds.length === 0) off.radial = 'shift'
  return { counts, off, folds, ...(stagger ? { quarterOff: { shift: weave.technique } } : {}), ...(Object.keys(capped).length ? { capped } : {}) }
}

/** What it grew for, the counts of the directions that grew or Radial's Fold, is for the Message. An Area that fits
 * already grows for nothing. */
export interface MirrorGrowth {
  area: Rect
  grewFor: { leftRight?: number; topBottom?: number; fold?: number }
}

/** At or past `rect`, grown right and down or, where `from` keeps the last edge, left and up (Fold 4's square
 * follows a resized side); none where no size fits a count or its nearest below. @internal The app asks
 * `mirrorGrowthOf` and `fittedCanvasArea`; tests ask this with a bare Weave. */
export function grownToFit(weave: Weave, rect: Rect, setting: MirrorSetting, from: FitAnchor = {}): MirrorGrowth | undefined {
  const stagger = staggerOf(weave)
  if (setting.axes.radial) {
    // On peyote and brick Radial is the half turn whatever the Fold says.
    const fold = stagger ? MIN_FOLD : gridFold(setting.fold)
    const area = rectForFold(stagger, rect, fold, setting.mode, from)
    if (!area) return undefined
    return { area, grewFor: area.rows > rect.rows || area.columns > rect.columns ? { fold } : {} }
  }
  let area = rect
  const grewFor: MirrorGrowth['grewFor'] = {}
  for (const direction of MIRROR_DIRECTIONS) {
    if (!setting.axes[direction]) continue
    const lines = (count: number) => linesForCount(stagger, linesOf(rect, direction), direction, count, setting.mode, from[direction])
    // Never clamped to this size's; else the nearest below.
    let count = setting.counts[direction]
    let grown = lines(count)
    while (grown === undefined && count > 1) grown = lines(--count)
    if (grown === undefined) return undefined
    if (grown === linesOf(rect, direction).count) continue
    area = withLines(area, direction, grown, from[direction])
    grewFor[direction] = count
  }
  return { area, grewFor }
}

/** At the nearest Fitting size for the Mirror it would hold, its settings as `withMirrorPlace` keeps them. `from` is
 * a handle drag's kept edges. Where the Canvas is no grid or no size fits, the rectangle as asked. */
export function fittedCanvasArea(project: Project, asked: Rect, from: FitAnchor = {}): MirrorGrowth {
  const sheet = layerSheet(project, 'canvas')
  const setting = mirrorSettingOf(withMirrorPlace(project, { layer: 'canvas', area: asked }))
  return (sheet.geometry.grid ? grownToFit(sheet.weave, asked, setting, from) : undefined) ?? { area: asked, grewFor: {} }
}

/** None for the whole Frame (never resized), a Mirror that is off, an Area that fits already or a setting no size
 * fits. */
export function mirrorGrowthOf(project: Project, setting: MirrorSetting): MirrorGrowth | undefined {
  const place = setting.place
  if (place?.layer !== 'canvas') return undefined
  const sheet = layerSheet(project, 'canvas')
  if (!sheet.geometry.grid) return undefined
  const growth = grownToFit(sheet.weave, place.area, setting)
  return growth && Object.keys(growth.grewFor).length > 0 ? growth : undefined
}

/** What an older file opens with and what a change of the Canvas's Technique or Drop takes, the Mode, Axes and
 * counts kept (ADR 0095). The Project as it is where nothing grows. */
export function withFittedArea(project: Project): { project: Project; growth?: MirrorGrowth } {
  const setting = mirrorSettingOf(project)
  const growth = mirrorGrowthOf(project, setting)
  return growth ? { project: { ...project, mirror: { ...setting, place: { layer: 'canvas', area: growth.area } } }, growth } : { project }
}

/** No more than the Area offers; none where Radial is off. */
function fittedFold(fit: MirrorFit, fold: number, rect: Rect): number | undefined {
  return fit.folds.length === 0 ? undefined : Math.min(gridFold(fold, rect), Math.max(...fit.folds))
}

// Worked in an integer space, cell centres doubled and scaled by the strip count; at a fitting count every image is a
// bead, so nothing rounds.
interface StripSpace {
  strips: number
  /** How far a position advances per cell index. */
  scale: number
  stripWidth: number
}

function stripSpace(dimension: number, strips: number): StripSpace {
  return { strips, scale: 2 * strips, stripWidth: 2 * dimension }
}

/** A position on a boundary counts toward the strip before it, so an odd direction's middle bead belongs to the
 * first half. */
function stripAt(position: number, space: StripSpace): number {
  return Math.min(space.strips - 1, Math.max(0, Math.ceil(position / space.stripWidth) - 1))
}

function reversed(strip: number, repeat: boolean): boolean {
  return !repeat && strip % 2 === 1
}

/** Under a fitting `count`, itself included, in strip order. `offset`: how far the bead's line sits along, so its
 * centre is reflected; a shifted line's last bead hangs half past the edge, its image maybe past the other one,
 * which the caller drops. */
function stripCounterparts(index: number, dimension: number, count: number, repeat: boolean, offset = 0): number[] {
  const space = stripSpace(dimension, count + 1)
  const position = (index + offset) * space.scale + space.strips
  const source = stripAt(position, space)
  const local = reversed(source, repeat) ? (source + 1) * space.stripWidth - position : position - source * space.stripWidth
  const images: number[] = []
  for (let strip = 0; strip < space.strips; strip++) {
    const target = reversed(strip, repeat) ? (strip + 1) * space.stripWidth - local : strip * space.stripWidth + local
    const along = (target - space.strips) / space.scale - offset
    if (!images.includes(along)) images.push(along)
  }
  return images
}

/** Itself first; none for an image that lands on no position (a layout's Seam or Off-shape), which is dropped. */
type PositionImages = (position: GridPosition) => (GridPosition | undefined)[]

/** Each row image with each column image. A direction whose chip is off, or turned off, maps nothing. Across the
 * shift a bead keeps its own line, so its strip maths takes that line's offset (a peyote column's for Top–bottom). */
function straightImages(rect: Rect, setting: MirrorSetting, fit: MirrorFit, stagger: Stagger | undefined): PositionImages | undefined {
  const countOf = (direction: MirrorDirection) => (setting.axes[direction] ? nearestFittingCount(fit, direction, setting.counts[direction]) : undefined)
  const leftRight = countOf('leftRight')
  const topBottom = countOf('topBottom')
  if (leftRight === undefined && topBottom === undefined) return undefined
  const repeat = setting.mode === 'repeat'
  const indexOf = (direction: MirrorDirection, position: GridPosition) => (direction === 'leftRight' ? position.column : position.row)
  const offsetOf = (direction: MirrorDirection, position: GridPosition) => (!stagger || stagger.along === direction ? 0 : stagger.offset(indexOf(stagger.along, position)))
  const strips = (direction: MirrorDirection, count: number | undefined) => (position: GridPosition) => {
    if (count === undefined) return [indexOf(direction, position)]
    const { first, count: across } = linesOf(rect, direction)
    return stripCounterparts(indexOf(direction, position) - first, across, count, repeat, offsetOf(direction, position)).map((image) => image + first)
  }
  const byColumn = strips('leftRight', leftRight)
  const byRow = strips('topBottom', topBottom)
  return (position) => byRow(position).flatMap((row) => byColumn(position).map((column) => ({ row, column })))
}

// A turn about the Area's centre, Fold 2 or 4, as Rotate turns a fragment on loom (ADR 0052). On peyote and brick only
// the half turn, of the bead's centre. No other count maps back.

/** Clockwise, by index. Where the centre sits on a position one way and between two the other (rows and columns of
 * different parity) the turn lands between positions and rounds as Rotate rounds a fragment, so four turns still
 * come back. */
function quarterTurned({ row, column }: GridPosition, centre: GridPosition): GridPosition {
  const skew = centre.row - centre.column
  const turned = { row: column + skew, column: centre.row + centre.column - row }
  if (Number.isInteger(skew)) return turned
  return skew > 0 ? { row: Math.floor(turned.row), column: Math.floor(turned.column) } : { row: Math.ceil(turned.row), column: Math.ceil(turned.column) }
}

/** Across the vertical through the centre: by index, but a shifted brick row's bead is reflected by its centre, a
 * bead further along. */
function reflectedAbout({ row, column }: GridPosition, centre: GridPosition, stagger?: Stagger): GridPosition {
  const shift = stagger?.along === 'topBottom' ? 2 * stagger.offset(row) : 0
  return { row, column: 2 * centre.column - column - shift }
}

/** By index on loom. On peyote and brick the bead's centre is turned: a line and the one it lands on both shifted
 * sit a bead further back, and where they sit differently the centre is a quarter bead along, so the index stands. */
function halfTurned({ row, column }: GridPosition, centre: GridPosition, stagger?: Stagger): GridPosition {
  const turned = { row: 2 * centre.row - row, column: 2 * centre.column - column }
  if (!stagger) return turned
  const columns = stagger.along === 'leftRight'
  const shift = Math.floor(stagger.offset(columns ? column : row) + stagger.offset(columns ? turned.column : turned.row))
  return columns ? { row: turned.row - shift, column: turned.column } : { row: turned.row, column: turned.column - shift }
}

/** Fold 4 is three quarter turns, each from the last, so a rectangle of mixed parity keeps one closed orbit. In
 * Mirror mode the turns of its reflection too (Fold 4 on a loom grid: the eightfold kaleidoscope, the diagonals as
 * index swaps). */
function gridTurns(setting: MirrorSetting, centre: GridPosition, stagger: Stagger | undefined): PositionImages {
  const turn = setting.fold === 2 ? (position: GridPosition) => halfTurned(position, centre, stagger) : (position: GridPosition) => quarterTurned(position, centre)
  const turns = (from: GridPosition): GridPosition[] => {
    const images = [from]
    for (let image = 1; image < setting.fold; image++) images.push(turn(images[images.length - 1]!))
    return images
  }
  return (position) => [...turns(position), ...(setting.mode === 'mirror' ? turns(reflectedAbout(position, centre, stagger)) : [])]
}

/** For the overlay, in beads from the corner of the Area's unshifted lines: each straight Axis at its fitted count,
 * or Radial's centre (a bead's and its half-turn image's middle) and Fold; none for what is off. */
export function mirrorLines(weave: Weave, rect: Rect, setting: MirrorSetting): { leftRight: number[]; topBottom: number[]; radial?: { centre: LayoutPoint; fold: number } } {
  const fit = mirrorFit(weave, rect, setting.mode)
  if (setting.axes.radial) {
    const fold = fittedFold(fit, setting.fold, rect)
    if (fold === undefined) return { leftRight: [], topBottom: [] }
    const stagger = staggerOf(weave)
    const first = { row: rect.row, column: rect.column }
    const centreOf = ({ row, column }: GridPosition): LayoutPoint => ({
      x: column - rect.column + 0.5 + (stagger?.along === 'topBottom' ? stagger.offset(row) : 0),
      y: row - rect.row + 0.5 + (stagger?.along === 'leftRight' ? stagger.offset(column) : 0),
    })
    const [from, to] = [centreOf(first), centreOf(halfTurned(first, rectCentre(rect), stagger))]
    return { leftRight: [], topBottom: [], radial: { centre: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, fold } }
  }
  const offsets = (direction: MirrorDirection) => {
    const count = setting.axes[direction] ? nearestFittingCount(fit, direction, setting.counts[direction]) : undefined
    return count === undefined ? [] : axisOffsets(linesOf(rect, direction).count, count)
  }
  return { leftRight: offsets('leftRight'), topBottom: offsets('topBottom') }
}

// On a Custom frame every counterpart is geometric, through the shape's layout. Its symmetry gives the Mirror's fixed
// Axes (ADR 0082) and Radial's Fold, its side count, exact by construction.

/** Clockwise from up, read modulo a half turn. */
function hasLine({ fold, line }: LayoutSymmetry, angle: number): boolean {
  const steps = (angle - line) / (Math.PI / fold)
  return Math.abs(steps - Math.round(steps)) < 1e-6
}

/** A Triangle's three sides: what Radial needs; a Kite or Fringe earring has one. */
const ROUND_FOLD = 3

/** Radial on a round shape, else its straight mirror lines (a Kite's Left–right, or Top–bottom once turned a
 * quarter). */
export function shapeOwnAxes(symmetry: LayoutSymmetry): Record<MirrorAxis, boolean> {
  if (symmetry.fold >= ROUND_FOLD) return { leftRight: false, topBottom: false, radial: true }
  return { leftRight: hasLine(symmetry, 0), topBottom: hasLine(symmetry, Math.PI / 2), radial: false }
}

/** On a round shape `sides` is Radial's Fold. */
export interface ShapeAxes {
  axes: Record<MirrorAxis, boolean>
  sides?: number
}

/** None without a Custom frame. */
export function shapeAxesOf(project: Layered, ref: FrameRef): ShapeAxes | undefined {
  const frame = frameById(project, ref)
  const symmetry = frame?.shape ? frameLayoutOf(frame)?.symmetry : undefined
  if (!symmetry) return undefined
  return { axes: shapeOwnAxes(symmetry), ...(symmetry.fold >= ROUND_FOLD ? { sides: symmetry.fold } : {}) }
}

/** Clockwise on screen. */
function turnedAbout({ x, y }: LayoutPoint, centre: LayoutPoint, angle: number): LayoutPoint {
  const [dx, dy] = [x - centre.x, y - centre.y]
  return { x: centre.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: centre.y + dx * Math.sin(angle) + dy * Math.cos(angle) }
}

/** `angle` is clockwise from up. */
function reflectedAcross({ x, y }: LayoutPoint, centre: LayoutPoint, angle: number): LayoutPoint {
  const [dx, dy] = [x - centre.x, y - centre.y]
  const along = dx * Math.sin(angle) - dy * Math.cos(angle)
  return { x: centre.x + 2 * along * Math.sin(angle) - dx, y: centre.y - 2 * along * Math.cos(angle) - dy }
}

/** The bead's centre reflected across a straight line through the layout's centre or turned about it by the fold (in
 * Mirror mode its reflection turned too), each on the bead whose outline holds it, none past the end of a Slanted
 * fringe's shorter strand. A straight line in Repeat maps nothing. */
function layoutImages(layout: FrameLayout, setting: MirrorSetting): PositionImages | undefined {
  const { symmetry, centre, pair } = layout
  if (!symmetry) return undefined
  const axes = shapeOwnAxes(symmetry)
  const mirror = setting.mode === 'mirror'
  let pointsOf: (point: LayoutPoint) => LayoutPoint[]
  if (axes.radial) {
    const step = (2 * Math.PI) / symmetry.fold
    const turns = Array.from({ length: symmetry.fold }, (_turn, turn) => turn * step)
    pointsOf = (point) => [point, ...(mirror ? [reflectedAcross(point, centre, symmetry.line)] : [])].flatMap((from) => turns.map((angle) => turnedAbout(from, centre, angle)))
  } else if (pair && !mirror) {
    // A pair in Repeat: each earring's beads copied to the other, the first moved along the pair's vector, the second back.
    pointsOf = ({ x, y }) => {
      const first = (x - centre.x) * pair.x + (y - centre.y) * pair.y < 0
      const sign = first ? 1 : -1
      return [{ x: x + sign * pair.x, y: y + sign * pair.y }]
    }
  } else {
    if (!mirror || !(axes.leftRight || axes.topBottom)) return undefined
    pointsOf = ({ x, y }) => (axes.topBottom ? [y, 2 * centre.y - y] : [y]).flatMap((imageY) => (axes.leftRight ? [x, 2 * centre.x - x] : [x]).map((imageX) => ({ x: imageX, y: imageY })))
  }
  return (position) => {
    const from = layoutPosition(layout, position)
    if (!from) return []
    return pointsOf(from).map(({ x, y }) => layoutPositionAt(layout, x, y))
  }
}

/** Nothing where it has no Axis to map by: a layout's geometry on a Custom frame; else Radial when that is on, else
 * the straight Axes, each as the Area offers it. */
function imagesOf(sheet: LayerSheet, region: MirrorRegion, setting: MirrorSetting): PositionImages | undefined {
  if (region.kind === 'layout') return layoutImages(region.layout, setting)
  if (!sheet.geometry.inRows) return undefined
  const fit = mirrorFit(sheet.weave, region.rect, setting.mode)
  const stagger = staggerOf(sheet.weave)
  if (!setting.axes.radial) return straightImages(region.rect, setting, fit, stagger)
  const fold = fittedFold(fit, setting.fold, region.rect)
  return fold === undefined ? undefined : gridTurns({ ...setting, fold }, rectCentre(region.rect), stagger)
}

/** The sources as given, then their counterparts, each once, a source keeping what rides on it (a Paste's color). A
 * source outside the Area is not mirrored; `dropped` counts counterparts off the layer or outside the Area, or on a
 * Seam or Off-shape. */
export function counterparts<T extends GridPosition>(sheet: LayerSheet, setting: MirrorSetting, positions: readonly T[]): { positions: T[]; dropped: number } {
  const { geometry } = sheet
  const region = mirrorRegionOf(sheet, setting)
  const images = region && imagesOf(sheet, region, setting)
  if (!images) {
    return { positions: [...positions], dropped: 0 }
  }

  const bounds = region.kind === 'rect' ? region.rect : undefined
  const taken = new Set(positions.map(({ row, column }) => `${row}:${column}`))
  const result = [...positions]
  let dropped = 0
  for (const source of positions) {
    if (bounds && !frameContains(bounds, source)) continue
    for (const image of images(source)) {
      if (!image) {
        dropped += 1
        continue
      }
      const { row, column } = image
      const key = `${row}:${column}`
      if (taken.has(key)) continue
      taken.add(key)
      if (!geometry.hasPosition({ row, column }) || (bounds && !frameContains(bounds, { row, column }))) {
        dropped += 1
        continue
      }
      result.push({ ...source, row, column })
    }
  }
  return { positions: result, dropped }
}

/** For the hover preview. Cells on the Frame (named by their layer) come back in its own positions; a counterpart
 * the keep-out margin or a finished row refuses is left out, as the Edit drops it. */
export function mirroredOnCanvas<T extends GridPosition>(project: Project, setting: MirrorSetting, cells: readonly T[], ref: FrameRef): T[] {
  if (!isMirrorOn(setting)) return [...cells]
  const framed = frameById(project, ref) !== undefined
  const own = frameById(project, ref)
  const onFrame = cells.filter((cell) => framed && frameById(project, layerAt(project, cell)) === own)
  const onCanvas = new Set(cells.filter((cell) => !framed || layerAt(project, cell) === 'canvas'))
  const placeable = (cell: T) => onCanvas.has(cell) || mayPlace(project, cell)
  const mirroredCanvas = onCanvas.size > 0 ? counterparts(layerSheet(project, 'canvas'), setting, [...onCanvas]).positions.filter(placeable) : []
  if (onFrame.length === 0) return mirroredCanvas
  const sheet = layerSheet(project, ref)
  const mirrored = counterparts(sheet, setting, onFrame).positions.map((cell) => ({ ...cell, layer: ref }))
  return [...mirroredCanvas, ...mirrored]
}
