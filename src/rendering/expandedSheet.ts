import { nearestQuarterTurn } from '../domain/canvasOrientation'
import type { FrameId } from '../domain/grid'
import { orientationOf } from '../domain/layerRecord'
import { canvasWeave } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { coversOf } from '../domain/sheets'
import type { Insets } from '../domain/toolPill'
import { cellSizePx, type Size } from './cellSize'
import { MARGIN_PX } from './marginSizes'

/** What the expanded Frame lies in (Calmer sheet 3; tickets 1194, 1259, 1260), screen px: the sides the rails, Row
 * progress and the Tool pill's place take (`chrome`), the same without that place (`round`), the numbers' thickness on
 * the left and top as seen (0 where none) and their size. `compact` is under bp-tablet. */
export interface ExpandedContent {
  compact: boolean
  /** How a tablet's sheet lies (Expanded on an iPad, ticket 1277), none on another: with it the fit is the whole Frame
   * and the pill stands against it. */
  tablet?: TabletLayout
  /** How a phone's sheet lies (Expanded on a phone, ticket 1290), none on another. */
  phone?: PhoneLayout
  chrome: Insets
  round: Insets
  numbers: { left: number; top: number }
  fontPx: number
}

/** The room round the expanded Frame's line: its numbers on the top and left as seen, else the inset. */
export function expandedSides({ compact, numbers }: Pick<ExpandedContent, 'compact' | 'numbers'>): Insets {
  const inset = MARGIN_PX.expanded.inset[compact ? 'compact' : 'full']
  const gap = MARGIN_PX.expanded.numbers
  return { top: numbers.top ? gap + numbers.top + gap : inset, left: numbers.left ? inset + numbers.left + gap : inset, right: inset, bottom: inset }
}

/** The bead pitch an expanded Frame's rows are woven at, where the whole Frame would be drawn smaller. */
export function expandedPitch(width: number): number {
  const { pitch, narrowAt } = MARGIN_PX.expanded
  return width > narrowAt ? pitch.wide : pitch.narrow
}

/** The expanded fit's zoom, from the zoom each axis alone fits at: the whole Frame where that is large enough, else
 * `comfort` with the rows running on along the longer way, never past what the other way holds (ticket 1260). */
export function expandedZoom({ across, down, comfort }: { across: number; down: number; comfort: number }): number {
  return Math.max(Math.min(across, down), Math.min(Math.max(across, down), comfort))
}

/** Narrower than this, the drawing area has no room for two rails beside the rows; narrower than `NARROW_PX` the band
 * parts in two. */
const RAILS_FROM_PX = 800
const NARROW_PX = 600

/** Whether the expanded sheet is a tablet's (Expanded on an iPad, ticket 1277): led by touch, and no narrower than a
 * phone's. */
export function tabletSheet(areaWidth: number, touch: boolean): boolean {
  return touch && areaWidth >= NARROW_PX
}

/** How a tablet's expanded sheet lies: slim rails where the height binds the Frame between them and over Row progress,
 * else a band above and one below. */
export function tabletLayout(frame: Size, area: Size): TabletLayout {
  const { rails, progress } = MARGIN_PX.expanded.tablet
  return frame.width * (area.height - progress) > frame.height * (area.width - rails) ? 'wide' : 'tall'
}

/** A phone's expanded sheet: held on its side or upright, and its corner buttons in two side columns or a top row. */
export interface PhoneLayout {
  sideways: boolean
  bar: 'sides' | 'row'
}

/** Which way a phone's corner buttons stand (Expanded on a phone, ticket 1290): zoomed in, the row upright and the
 * columns sideways; at the fit, the columns unless a top row draws the whole Frame's beads larger. `frame` is its size
 * at zoom 1 and `most` the zoom the fit stops at. */
export function phoneLayout(frame: Size, area: Size, most: number, zoomed: boolean): PhoneLayout {
  const sideways = area.width > area.height
  if (zoomed) return { sideways, bar: sideways ? 'sides' : 'row' }
  const { gutter, foot, numbers } = MARGIN_PX.expanded.phone
  const height = area.height - foot[sideways ? 'sideways' : 'upright'] - numbers.top
  const fit = (across: number, down: number) => Math.min(most, across / frame.width, down / frame.height)
  const sides = fit(area.width - 2 * gutter - numbers.left, height)
  const row = fit(area.width - numbers.left, height - gutter)
  return { sideways, bar: row > sides ? 'row' : 'sides' }
}

/** How the expanded sheet lies: two rails beside the rows, or, for a Frame wider for its height than the drawing area
 * (its rows would be squeezed between them) or an area too narrow for them, a band along the top. */
export function expandedLayout(frame: Size, area: Size): 'rails' | 'band' | 'narrow' {
  if (area.width < NARROW_PX) return 'narrow'
  const wide = frame.width * area.height > frame.height * area.width
  return wide || area.width < RAILS_FROM_PX ? 'band' : 'rails'
}

/** The Frame's shape as seen: the Canvas positions under it, turned with the Table. */
export function frameShapeAsSeen(project: Project, ref: FrameId): Size {
  const footprint = coversOf(project).find((cover) => cover.ref === ref)?.frame
  if (!footprint) return { width: 1, height: 1 }
  const weave = canvasWeave(project)
  const cell = cellSizePx(weave.technique, weave.cell)
  const size = { width: footprint.columns * cell.width, height: footprint.rows * cell.height }
  return nearestQuarterTurn(orientationOf(project) ?? 0) % 180 === 0 ? size : { width: size.height, height: size.width }
}

/** The ways an expanded sheet lies: a desktop's `rails` and `band`, a phone's `narrow`, a tablet's `tall` and `wide`. */
export type ExpandedLayout = 'rails' | 'band' | 'narrow' | TabletLayout

/** A tablet's two: slim rails beside a tall Frame, or bands above and below a wide one. */
export type TabletLayout = 'tall' | 'wide'

/** One axis of the expanded Frame on screen: where its beads start and how long they are, and the room it is seen in. */
export interface ExpandedAxis {
  start: number
  length: number
  room: { start: number; end: number }
}

/** Whether the Frame runs past its room along an axis, so there is something to scroll along. */
export function runsOn({ length, room }: ExpandedAxis): boolean {
  return length > room.end - room.start + 0.5
}

/** How far the Frame may be carried along an axis, of a move `by` on screen: no further than its ends reaching the
 * room's, and never jumping back where it already stands past one. */
export function carryAlong({ start, length, room }: ExpandedAxis, by: number): number {
  const least = Math.min(0, room.end - (start + length))
  const most = Math.max(0, room.start - start)
  return Math.max(least, Math.min(most, by))
}

/** The move on screen that brings the Frame to rest along an axis: centred in its room where it fits, else with no gap
 * left at either end. */
export function restAlong(axis: ExpandedAxis): number {
  const { start, length, room } = axis
  if (!runsOn(axis)) return (room.start + room.end - length) / 2 - start
  return Math.min(room.start, Math.max(room.end - length, start)) - start
}

/** Where along an axis (0 to 1) the room's middle should look, for the Frame to start at the room's start when
 * `fraction` is near it and to end at its end: the move on screen that gets it there. */
export function lookAlong(axis: ExpandedAxis, fraction: number): number {
  const middle = (axis.room.start + axis.room.end) / 2
  return carryAlong(axis, middle - (axis.start + fraction * axis.length))
}

/** The drawing area less the room round the Frame, never nothing. */
export function areaInside(viewport: Size, insets: Insets): Size {
  return { width: Math.max(1, viewport.width - insets.left - insets.right), height: Math.max(1, viewport.height - insets.top - insets.bottom) }
}
