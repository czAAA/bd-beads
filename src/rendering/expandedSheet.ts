import type { FrameId } from '../domain/grid'
import { cellWidthMm } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { frameBoxesOf } from '../domain/sheets'
import type { Insets, PillPosition } from '../domain/toolPill'
import { CELL_SIZE_PX, type Size } from './cellSize'
import { MARGIN_PX } from './marginSizes'

/** Screen px. `chrome` is the sides of the window the expanded Frame's rows are seen in (its numbers inside it),
 * `round` the box the Tool pill docks in. `compact` is under bp-tablet. */
export interface ExpandedContent {
  compact: boolean
  /** None on a phone, whose sheet lays itself out. */
  form?: ExpandedForm
  /** None off a phone. */
  phone?: PhoneLayout
  /** On a tablet: the Canvas strip and the top line are away, and the controls stand in the paper's corners. */
  corners?: boolean
  /** What they take of the top-left corner beside a long Frame, which the Tool pill keeps clear of. */
  corner?: Size
  chrome: Insets
  round: Insets
  numbers: { left: number; top: number; right?: number; bottom?: number }
  fontPx: number
}

/** A wide Frame has Beads needed under it, a long one beside it, or under it (`stacked`) where that draws it larger. */
export type ExpandedForm = 'wide' | 'long' | 'stacked'

/** The sheet's fixed parts as measured, in screen px. Of Beads needed: its `column`'s width beside a Frame, the height
 * kept for it under one (`legend`), and that height folded (`heading`). `top` is the top line, or a tablet's row of
 * controls over a wide or stacked Frame; beside a long one they are the `corner` column. */
export interface ExpandedParts {
  top: number
  corner?: Size
  bottom: number
  column: number
  heading: number
  legend: number
  pill: number
  position?: PillPosition
}

export const NO_PARTS: ExpandedParts = { top: 0, bottom: 0, column: 0, heading: 0, legend: 0, pill: 0 }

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

/** Beads needed goes under a long Frame where the whole Frame is drawn larger than this many times for it. */
const UNDER_GAIN = 1.05
/** The sides' numbers grow with the bead, so a zoom is worked out in passes. */
const WHOLE_ZOOM_PASSES = 4

/** Wide where the Frame is wider for its height than the room between the top line and Row progress. `sidesAt` is the
 * room round its beads at a zoom; `frame` is its size at zoom 1. Beads needed counts as folded, and the Frame at the
 * size it fits whole, whatever it opens at. */
export function expandedForm(frame: Size, area: Size, parts: ExpandedParts, sidesAt: (zoom: number) => Insets): ExpandedForm {
  if (frame.width * (area.height - MARGIN_PX.expanded.fixed) > frame.height * area.width) return 'wide'
  const whole = (form: ExpandedForm) => {
    let zoom = 1
    for (let pass = 0; pass < WHOLE_ZOOM_PASSES; pass += 1) {
      const sides = sidesAt(zoom)
      const room = areaInside(area, addedInsets(expandedWindow(form, { ...parts, legend: parts.heading }, sides), sides))
      zoom = Math.min(room.width / frame.width, room.height / frame.height)
    }
    return zoom
  }
  return whole('stacked') > UNDER_GAIN * whole('long') ? 'stacked' : 'long'
}

/** The window the Frame's rows are seen in, its numbers' room (`sides`) counted: each side less only what stands
 * there. */
export function expandedWindow(form: ExpandedForm, parts: ExpandedParts, sides: Insets): Insets {
  const corner = cornerBeside(form, parts)
  const { pillGap, pillEdge, legendGap } = MARGIN_PX.expanded
  const pill = (side: PillPosition) => (parts.position === side ? parts.pill + pillGap + pillEdge : 0)
  const need: Insets = { top: sides.top + pill('top'), right: sides.right + pill('right'), bottom: sides.bottom + pill('bottom'), left: sides.left + pill('left') }
  if (corner) need.left = Math.max(need.left, sides.left + corner.width)
  if (form === 'long') need.right += parts.column
  // The gap is the Tool pill's, whose own place is between a wide Frame and the legend.
  else need.bottom += parts.legend + (form === 'wide' ? legendGap : 0)
  return { top: (corner ? MARGIN_PX.expanded.edge : parts.top) + need.top - sides.top, right: need.right - sides.right, bottom: parts.bottom + need.bottom - sides.bottom, left: need.left - sides.left }
}

/** Beside a long Frame a tablet's controls leave the top free. */
export function cornerBeside(form: ExpandedForm, { corner }: ExpandedParts): Size | undefined {
  return form === 'long' ? corner : undefined
}

/** The box the Tool pill docks in: over Row progress, under the top line, and on a tablet clear of Beads needed: left
 * of its column, and over its least height at a side of a wide or stacked Frame. */
export function expandedRound(form: ExpandedForm, parts: ExpandedParts): Insets {
  const beside = cornerBeside(form, parts)
  const atSide = !!parts.corner && !beside && (parts.position === 'left' || parts.position === 'right')
  return { top: beside ? 0 : parts.top, right: beside ? parts.column : 0, bottom: parts.bottom + (atSide ? parts.legend : 0), left: 0 }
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

/** Its own beads on screen at zoom 1, not the Canvas positions under them, which a staggered Technique counts a bead
 * wider. */
export function frameShapeAsSeen(project: Project, ref: FrameId): Size {
  const box = frameBoxesOf(project, ref)?.frame
  if (!box) return { width: 1, height: 1 }
  const perMm = CELL_SIZE_PX / cellWidthMm(project, 'canvas')
  return { width: (box.right - box.left) * perMm, height: (box.bottom - box.top) * perMm }
}

export interface ExpandedAxis {
  start: number
  length: number
  room: { start: number; end: number }
  /** Where the Frame's middle stands while its room lets it; the room's own middle where none is given. */
  middle?: number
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

/** In the middle where it fits there, else as near it as its room lets it; with no gap left at either end where it is
 * longer than its room. */
export function restAlong(axis: ExpandedAxis): number {
  const { start, length, room, middle = (room.start + room.end) / 2 } = axis
  if (!runsOn(axis)) return Math.max(room.start, Math.min(room.end - length, middle - length / 2)) - start
  return Math.min(room.start, Math.max(room.end - length, start)) - start
}

/** `fraction` is from 0 to 1. The Frame starts at the room's start when it is near 0 and ends at the room's end when
 * it is near 1. */
export function lookAlong(axis: ExpandedAxis, fraction: number): number {
  const middle = (axis.room.start + axis.room.end) / 2
  return carryAlong(axis, middle - (axis.start + fraction * axis.length))
}

export function addedInsets(a: Insets, b: Insets): Insets {
  return { top: a.top + b.top, right: a.right + b.right, bottom: a.bottom + b.bottom, left: a.left + b.left }
}

export function areaInside(viewport: Size, insets: Insets): Size {
  return { width: Math.max(1, viewport.width - insets.left - insets.right), height: Math.max(1, viewport.height - insets.top - insets.bottom) }
}
