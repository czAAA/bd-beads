import { normalizeHex } from './color'
import type { Tool } from './tool'

/** A tile of the Tool pill: a Tool, the Mirror tile (a mode, ADR 0082) or the Paste tile (ticket 447). */
export type PillTile = Tool | 'mirror' | 'paste'

/** The pill's tiles in order, leading end first (ToolPill card): the one list a tile's key, its digit badge and the
 * Keyboard shortcuts dialog read, so reordering or adding a tile renumbers them all (ADR 0084).
 * @internal Exported for the test that checks each badge, chord and place agree. */
export const PILL_TILES: readonly PillTile[] = ['paint', 'fill', 'select', 'erase', 'hand', 'piece', 'mirror', 'paste']

/** The pill's Tool tiles, in their order. */
export const PILL_TOOLS = PILL_TILES.filter((tile): tile is Tool => tile !== 'mirror' && tile !== 'paste')

/** A tile's single-key shortcut: its place in the pill, counted from 1 (ADR 0084). */
export function pillTileKey(tile: PillTile): string {
  return String(PILL_TILES.indexOf(tile) + 1)
}

/** What decides which Tool tile is lit. */
interface PillToolState {
  activeTool: Tool
  /** Whether Pick color from canvas waits for a bead. */
  picking?: boolean
  /** Whether paste mode is on, and whether the clipboard holds something to paste. */
  pasteArmed?: boolean
  hasClipboard?: boolean
  /** Whether Mirror mode is on. */
  mirrorMarking?: boolean
}

/** The Tool whose tile is lit, in the pill and in the Radial toolbox alike (ticket 1064): the active one, or none while
 * the eyedropper waits (ticket 0845) and while paste mode or Mirror mode, which run under Select, light their own tile
 * (tickets 447, 0750). */
export function litPillTool(state: PillToolState): Tool | undefined {
  if (state.picking) return undefined
  if (state.activeTool === 'select' && ((state.pasteArmed && state.hasClipboard) || state.mirrorMarking)) return undefined
  return state.activeTool
}

/** The four edges of the drawing area the Tool pill can dock to (ticket 439, ADR 0046). */
export const PILL_POSITIONS = ['left', 'top', 'right', 'bottom'] as const
/** One of the four edges the pill docks to. */
export type PillPosition = (typeof PILL_POSITIONS)[number]

/** Where the pill is until it is moved (ADR 0046). */
export const DEFAULT_PILL_POSITION: PillPosition = 'bottom'

/** Whether the pill runs top to bottom: docked left or right. */
export function isVerticalPill(position: PillPosition): boolean {
  return position === 'left' || position === 'right'
}

/** Where the pill stands as a tablet expands a Frame (MarginSheet card, Expanded on an iPad; ticket 1277): on the free
 * axis, a side for a tall Frame and the bottom for a wide one. An own edge that already frees what binds is kept. */
export function expandedPillPosition(own: PillPosition, tall: boolean): PillPosition {
  if (tall) return isVerticalPill(own) ? own : 'left'
  return isVerticalPill(own) ? 'bottom' : own
}

/** Recent colours kept on the device. */
export const RECENT_COLORS_KEPT = 8
/** Recents the pill shows beside the chosen colour. */
export const RECENTS_IN_PILL = 3

/** The recent colours with `hex` moved to the front (added when new), capped at what the device keeps. */
export function pushRecentColor(recents: readonly string[], hex: string): string[] {
  const color = normalizeHex(hex)
  if (!color) return [...recents]
  return [color, ...recents.filter((recent) => recent !== color)].slice(0, RECENT_COLORS_KEPT)
}

/** The recents to show beside the chosen colour: the colours used before it, at most `count`. */
export function recentsBeside(recents: readonly string[], chosen: string | null | undefined, count: number): string[] {
  const current = chosen ? normalizeHex(chosen) : undefined
  return recents.filter((recent) => recent !== current).slice(0, count)
}

/** A rectangle in screen pixels. */
export interface PillRect {
  left: number
  top: number
  width: number
  height: number
}

/** How far in from each edge of the drawing area something lies over it (ticket 0850). */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

/** Nothing over any edge. */
export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

/** Whether two take the same from every edge. */
export function sameInsets(a: Insets, b: Insets): boolean {
  return a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left
}

/** The room the pill takes from the edge it docks to (ticket 0850): from that edge to the pill's far side, nothing from
 * the other three. What a Fit leaves clear, so no part of the Frame's sheet lies under the pill. */
export function pillInsets(pill: PillRect, area: { width: number; height: number }, position: PillPosition): Insets {
  switch (position) {
    case 'bottom':
      return { ...NO_INSETS, bottom: Math.max(0, area.height - pill.top) }
    case 'top':
      return { ...NO_INSETS, top: Math.max(0, pill.top + pill.height) }
    case 'left':
      return { ...NO_INSETS, left: Math.max(0, pill.left + pill.width) }
    case 'right':
      return { ...NO_INSETS, right: Math.max(0, area.width - pill.left) }
  }
}

/** A box as seen once turned `degrees` about the middle of a view, kept level (quarter turns; ticket 1277). */
export function turnedAbout(box: PillRect, degrees: number, view: { width: number; height: number }): PillRect {
  if (!degrees) return box
  const angle = (degrees * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const middle = { x: box.left + box.width / 2 - view.width / 2, y: box.top + box.height / 2 - view.height / 2 }
  const width = Math.abs(box.width * cos) + Math.abs(box.height * sin)
  const height = Math.abs(box.width * sin) + Math.abs(box.height * cos)
  return { left: view.width / 2 + middle.x * cos - middle.y * sin - width / 2, top: view.height / 2 + middle.x * sin + middle.y * cos - height / 2, width, height }
}

/** An expanded Frame as the pill stands against it (ticket 1277): its line with the room its numbers take (`numbers`),
 * cut to the `window` the rows are seen in, in the px of the box the pill docks round (`round`, inside `area`). */
export function expandedPattern(frame: PillRect, numbers: { left: number; top: number }, window: Insets, round: Insets, area: { width: number; height: number }): PillRect {
  const within = (value: number, start: number, end: number) => Math.max(start, Math.min(end, value))
  const across = (value: number) => within(value, window.left, area.width - window.right)
  const down = (value: number) => within(value, window.top, area.height - window.bottom)
  const left = across(frame.left - numbers.left)
  const top = down(frame.top - numbers.top)
  return { left: left - round.left, top: top - round.top, width: across(frame.left + frame.width) - left, height: down(frame.top + frame.height) - top }
}

/** Where the pill stands against a pattern (ticket 1277): on its side, centred along it, `gap` away, never closer than
 * `edge` to the end of the box it docks round. */
export function pillBeside(position: PillPosition, pattern: PillRect, pill: { width: number; height: number }, area: { width: number; height: number }, gap: number, edge: number): { left: number; top: number } {
  const inside = (value: number, extent: number, limit: number) => Math.max(edge, Math.min(value, limit - extent - edge))
  const left = position === 'left' ? pattern.left - gap - pill.width : position === 'right' ? pattern.left + pattern.width + gap : pattern.left + (pattern.width - pill.width) / 2
  const top = position === 'top' ? pattern.top - gap - pill.height : position === 'bottom' ? pattern.top + pattern.height + gap : pattern.top + (pattern.height - pill.height) / 2
  return { left: inside(left, pill.width, area.width), top: inside(top, pill.height, area.height) }
}

/** The edge of `area` nearest to `point`: where a dragged pill snaps on release. */
export function nearestPillEdge(point: { x: number; y: number }, area: PillRect): PillPosition {
  const distances: Record<PillPosition, number> = {
    left: point.x - area.left,
    right: area.left + area.width - point.x,
    top: point.y - area.top,
    bottom: area.top + area.height - point.y,
  }
  return PILL_POSITIONS.reduce((best, edge) => (distances[edge] < distances[best] ? edge : best), DEFAULT_PILL_POSITION)
}

/** The position an arrow key sends the pill to, or undefined for any other key. */
export function pillPositionForKey(key: string): PillPosition | undefined {
  return key === 'ArrowLeft' ? 'left' : key === 'ArrowRight' ? 'right' : key === 'ArrowUp' ? 'top' : key === 'ArrowDown' ? 'bottom' : undefined
}

/** Where the colour popover goes (ticket 439; ToolPill card): beside the pill toward the canvas, `gap` away, clamped
 * `edge` in. */
export function popoverPlacement(
  tile: PillRect,
  pill: PillRect,
  size: { width: number; height: number },
  position: PillPosition,
  screen: { width: number; height: number },
  gap: number,
  edge: number,
): { left: number; top: number } {
  const onScreen = (value: number, extent: number, limit: number) => Math.max(edge, Math.min(value, limit - extent - edge))
  const centredX = tile.left + tile.width / 2 - size.width / 2
  const centredY = tile.top + tile.height / 2 - size.height / 2
  switch (position) {
    case 'bottom':
      return { left: onScreen(centredX, size.width, screen.width), top: onScreen(pill.top - gap - size.height, size.height, screen.height) }
    case 'top':
      return { left: onScreen(centredX, size.width, screen.width), top: onScreen(pill.top + pill.height + gap, size.height, screen.height) }
    case 'left':
      return { left: pill.left + pill.width + gap, top: onScreen(centredY, size.height, screen.height) }
    case 'right':
      return { left: pill.left - gap - size.width, top: onScreen(centredY, size.height, screen.height) }
  }
}
