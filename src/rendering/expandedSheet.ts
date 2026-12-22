import { nearestQuarterTurn } from '../domain/canvasOrientation'
import type { FrameId } from '../domain/grid'
import { orientationOf } from '../domain/layerRecord'
import { canvasWeave } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { coversOf } from '../domain/sheets'
import type { Insets } from '../domain/toolPill'
import { cellSizePx, type Size } from './cellSize'
import { MARGIN_PX } from './marginSizes'

/** Screen px. `chrome` is the sides the rails, Row progress and the Tool pill's place take, `round` the same without
 * that place; `numbers` is their thickness on the left and top as seen (0 where none). `compact` is under bp-tablet. */
export interface ExpandedContent {
  compact: boolean
  /** None off a tablet: with it the fit is the whole Frame and the pill stands against it. */
  tablet?: TabletLayout
  /** None off a phone. */
  phone?: PhoneLayout
  chrome: Insets
  round: Insets
  numbers: { left: number; top: number }
  fontPx: number
}

export function expandedSides({ compact, numbers }: Pick<ExpandedContent, 'compact' | 'numbers'>): Insets {
  const inset = MARGIN_PX.expanded.inset[compact ? 'compact' : 'full']
  const gap = MARGIN_PX.expanded.numbers
  return { top: numbers.top ? gap + numbers.top + gap : inset, left: numbers.left ? inset + numbers.left + gap : inset, right: inset, bottom: inset }
}

export function expandedPitch(width: number): number {
  const { pitch, narrowAt } = MARGIN_PX.expanded
  return width > narrowAt ? pitch.wide : pitch.narrow
}

/** From the zoom each axis alone fits at: the whole Frame where that is large enough, else `comfort` with the rows
 * running on along the longer way, never past what the other way holds. */
export function expandedZoom({ across, down, comfort }: { across: number; down: number; comfort: number }): number {
  return Math.max(Math.min(across, down), Math.min(Math.max(across, down), comfort))
}

/** Narrower than this, the drawing area has no room for two rails beside the rows; narrower than `NARROW_PX` the
 * band parts in two. */
const RAILS_FROM_PX = 800
const NARROW_PX = 600

export function tabletSheet(areaWidth: number, touch: boolean): boolean {
  return touch && areaWidth >= NARROW_PX
}

/** Slim rails where the height binds the Frame between them and over Row progress, else a band above and one below. */
export function tabletLayout(frame: Size, area: Size): TabletLayout {
  const { rails, progress } = MARGIN_PX.expanded.tablet
  return frame.width * (area.height - progress) > frame.height * (area.width - rails) ? 'wide' : 'tall'
}

export interface PhoneLayout {
  sideways: boolean
  bar: 'sides' | 'row'
}

/** Zoomed in, the row upright and the columns sideways; at the fit, the columns unless a top row draws the whole
 * Frame's beads larger. `frame` is its size at zoom 1 and `most` the zoom the fit stops at. */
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

/** A band for a Frame wider for its height than the drawing area (its rows would be squeezed between rails) or an
 * area too narrow for them. */
export function expandedLayout(frame: Size, area: Size): 'rails' | 'band' | 'narrow' {
  if (area.width < NARROW_PX) return 'narrow'
  const wide = frame.width * area.height > frame.height * area.width
  return wide || area.width < RAILS_FROM_PX ? 'band' : 'rails'
}

/** In Canvas positions, turned with the Table. */
export function frameShapeAsSeen(project: Project, ref: FrameId): Size {
  const footprint = coversOf(project).find((cover) => cover.ref === ref)?.frame
  if (!footprint) return { width: 1, height: 1 }
  const weave = canvasWeave(project)
  const cell = cellSizePx(weave.technique, weave.cell)
  const size = { width: footprint.columns * cell.width, height: footprint.rows * cell.height }
  return nearestQuarterTurn(orientationOf(project) ?? 0) % 180 === 0 ? size : { width: size.height, height: size.width }
}

/** A desktop's `rails` and `band`, a phone's `narrow`, a tablet's `tall` and `wide`. */
export type ExpandedLayout = 'rails' | 'band' | 'narrow' | TabletLayout

/** Slim rails beside a tall Frame, or bands above and below a wide one. */
export type TabletLayout = 'tall' | 'wide'

export interface ExpandedAxis {
  start: number
  length: number
  room: { start: number; end: number }
}

export function runsOn({ length, room }: ExpandedAxis): boolean {
  return length > room.end - room.start + 0.5
}

/** No further than its ends reaching the room's, and never jumping back where it already stands past one. */
export function carryAlong({ start, length, room }: ExpandedAxis, by: number): number {
  const least = Math.min(0, room.end - (start + length))
  const most = Math.max(0, room.start - start)
  return Math.max(least, Math.min(most, by))
}

/** Centred in its room where it fits, else with no gap left at either end. */
export function restAlong(axis: ExpandedAxis): number {
  const { start, length, room } = axis
  if (!runsOn(axis)) return (room.start + room.end - length) / 2 - start
  return Math.min(room.start, Math.max(room.end - length, start)) - start
}

/** `fraction` is from 0 to 1. The Frame starts at the room's start when it is near 0 and ends at the room's end when
 * it is near 1. */
export function lookAlong(axis: ExpandedAxis, fraction: number): number {
  const middle = (axis.room.start + axis.room.end) / 2
  return carryAlong(axis, middle - (axis.start + fraction * axis.length))
}

export function areaInside(viewport: Size, insets: Insets): Size {
  return { width: Math.max(1, viewport.width - insets.left - insets.right), height: Math.max(1, viewport.height - insets.top - insets.bottom) }
}
