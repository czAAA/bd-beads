import { nearestQuarterTurn } from '../domain/canvasOrientation'
import type { FrameId } from '../domain/grid'
import { orientationOf } from '../domain/layerRecord'
import { canvasWeave } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { coversOf } from '../domain/sheets'
import type { Insets, PillPosition } from '../domain/toolPill'
import { cellSizePx, type Size } from './cellSize'
import { MARGIN_PX } from './marginSizes'

/** Screen px. `chrome` is the sides of the window the expanded Frame's rows are seen in (its numbers inside it),
 * `round` the box the Tool pill docks in. `compact` is under bp-tablet. */
export interface ExpandedContent {
  compact: boolean
  /** None on a phone, whose sheet lays itself out. */
  form?: ExpandedForm
  /** None off a phone. */
  phone?: PhoneLayout
  chrome: Insets
  round: Insets
  numbers: { left: number; top: number; right?: number; bottom?: number }
  fontPx: number
}

/** A wide Frame has Beads needed under it, a long one beside it, and under it where the window is narrow. */
export type ExpandedForm = 'wide' | 'long' | 'stacked'

/** The sheet's fixed parts as measured, in screen px: the top line, Row progress, the Tool pill's thickness and its
 * place, and Beads needed's column width beside a long Frame, else the height kept for it under the Frame. */
export interface ExpandedParts {
  top: number
  bottom: number
  legend: number
  pill: number
  position?: PillPosition
}

export const NO_PARTS: ExpandedParts = { top: 0, bottom: 0, legend: 0, pill: 0 }

export function expandedSides({ compact, numbers }: Pick<ExpandedContent, 'compact' | 'numbers'>): Insets {
  const inset = MARGIN_PX.expanded.inset[compact ? 'compact' : 'full']
  const gap = MARGIN_PX.expanded.numbers
  // A phone has no width to spare for the needle past a row's far end.
  const [right, bottom] = compact ? [0, 0] : [numbers.right ?? 0, numbers.bottom ?? 0]
  return { top: numbers.top ? gap + numbers.top + gap : inset, left: numbers.left ? inset + numbers.left + gap : inset, right: inset + right, bottom: inset + bottom }
}

/** From the zoom each axis alone fits at: the whole Frame from `least` up, else `reading` with the rows running on,
 * never past what the Frame's short way holds: `down` under a wide one, `across` for a long one. */
export function expandedZoom({ across, down, wide, least, reading }: { across: number; down: number; wide: boolean; least: number; reading: number }): number {
  const whole = Math.min(across, down)
  return whole >= least ? whole : Math.max(whole, Math.min(wide ? down : across, reading))
}

/** Narrower than this, Beads needed goes under a long Frame too. */
const BESIDE_PX = 960

/** Wide where the Frame is wider for its height than the room between the top line and Row progress. */
export function expandedForm(frame: Size, area: Size): ExpandedForm {
  if (frame.width * (area.height - MARGIN_PX.expanded.fixed) > frame.height * area.width) return 'wide'
  return area.width < BESIDE_PX ? 'stacked' : 'long'
}

/** The window the Frame's rows are seen in. The Frame stands in the middle, up and down under a wide one and across a
 * long one, its numbers' room (`sides`) counted; a wide one stands higher where the middle leaves less of the
 * sheet's height than its own at the reading size (`heights`). */
export function expandedWindow(form: ExpandedForm, parts: ExpandedParts, sides: Insets, heights?: { sheet: number; frame: number }): Insets {
  const { pillGap, pillEdge, legendGap } = MARGIN_PX.expanded
  const pill = (side: PillPosition) => (parts.position === side ? parts.pill + pillGap + pillEdge : 0)
  const need: Insets = { top: sides.top + pill('top'), right: sides.right + pill('right'), bottom: sides.bottom + pill('bottom'), left: sides.left + pill('left') }
  if (form === 'long') need.right += parts.legend
  if (form === 'stacked') need.bottom += parts.legend
  if (form === 'wide') {
    need.bottom += legendGap + parts.legend
    const even = Math.max(need.top, need.bottom)
    const spare = heights ? heights.sheet - parts.top - parts.bottom - even - heights.frame : even
    need.top = Math.max(need.top, Math.min(even, spare))
    need.bottom = even
  } else need.left = need.right = Math.max(need.left, need.right)
  return { top: parts.top + need.top - sides.top, right: need.right - sides.right, bottom: parts.bottom + need.bottom - sides.bottom, left: need.left - sides.left }
}

export interface PhoneLayout {
  sideways: boolean
  bar: 'sides' | 'row'
}

/** The zooms a phone's fit is worked out from: it stops at `most`, and `least` and `reading` are `expandedZoom`'s. */
export interface PhoneFitZooms {
  most: number
  least: number
  reading: number
}

/** Upright the corner buttons are a top row. Sideways, zoomed in they are columns; at the fit they are columns unless
 * a top row opens the Frame with larger beads. `frame` is its size at zoom 1. */
export function phoneLayout(frame: Size, area: Size, { most, least, reading }: PhoneFitZooms, zoomed: boolean): PhoneLayout {
  const sideways = area.width > area.height
  if (!sideways || zoomed) return { sideways, bar: sideways ? 'sides' : 'row' }
  const { gutter, footSideways, numbers } = MARGIN_PX.expanded.phone
  const height = area.height - footSideways - numbers.top
  const wide = frame.width >= frame.height
  const fit = (across: number, down: number) => Math.min(most, expandedZoom({ across: across / frame.width, down: down / frame.height, wide, least, reading }))
  const sides = fit(area.width - 2 * gutter - numbers.left, height)
  const row = fit(area.width - numbers.left, height - gutter)
  return { sideways, bar: row > sides ? 'row' : 'sides' }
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
