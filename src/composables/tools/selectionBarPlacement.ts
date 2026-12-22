import { AREA_BAR_GAP_PX, AREA_SHEET_OUTSET } from '../../rendering/frameHandles'

/** In the canvas box's own pixels. */
export interface BarBox {
  left: number
  top: number
  width: number
  height: number
}

export interface SelectionAnchor {
  box: BarBox
  viewport: { width: number; height: number }
}

export interface BarPlacement {
  left: number
  top: number
  below: boolean
}

/** From the bar to the Selection's edge, and to the canvas box's edge. */
const BAR_GAP_PX = 6
export const BAR_EDGE_PX = 8
/** How far across the bar keeps over its Selection while the clamp holds it on screen: past that it goes out of view
 * with the Selection. */
export const BAR_STICK_PX = 24

/** Wholly outside the canvas box: hidden, so Tab never reaches it. */
export function barOutOfView(at: { left: number; top: number }, bar: { width: number; height: number }, viewport: { width: number; height: number }): boolean {
  return at.left + bar.width <= 0 || at.left >= viewport.width || at.top + bar.height <= 0 || at.top >= viewport.height
}

const boxesOverlap = (a: BarBox, b: BarBox) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

// `gap` above the Selection, centred, flipped below with no room above, held in the canvas box only while beside the
// Selection. The Tool pill (`obstacle`) acts as an edge while the bar is wholly in the box: the bar flips or slides
// clear the way it overlaps least (with `keepSide` only slides).
export function selectionBarPlacement(
  selection: BarBox,
  bar: { width: number; height: number },
  viewport: { width: number; height: number },
  obstacle?: BarBox,
  { keepSide = false, gap = BAR_GAP_PX }: { keepSide?: boolean; gap?: number } = {},
): BarPlacement {
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
  const onScreen = (value: number, size: number, limit: number) => clamp(value, BAR_EDGE_PX, limit - size - BAR_EDGE_PX)
  const stick = Math.min(BAR_STICK_PX, selection.width / 2)
  const above = selection.top - gap - bar.height
  const left = clamp(
    onScreen(selection.left + selection.width / 2 - bar.width / 2, bar.width, viewport.width),
    selection.left + stick - bar.width,
    selection.left + selection.width - stick,
  )
  const underneath = selection.top + selection.height + gap
  const below = above < BAR_EDGE_PX
  const at = (isBelow: boolean): BarPlacement => ({
    left,
    top: clamp(onScreen(isBelow ? underneath : above, bar.height, viewport.height), above, underneath),
    below: isBelow,
  })
  const preferred = at(below)
  const hits = (placement: BarPlacement) => !!obstacle && boxesOverlap({ ...placement, ...bar }, obstacle)
  // A bar going out of view with its Selection goes, under the pill if need be, rather than hop clear of it on screen.
  const leaving = preferred.left < 0 || preferred.top < 0 || preferred.left + bar.width > viewport.width || preferred.top + bar.height > viewport.height
  if (leaving || !hits(preferred)) return preferred
  const flipped = at(!below)
  if (!keepSide && !hits(flipped)) return flipped
  // Neither side is clear: slide the preferred spot off the pill, the shorter way.
  const pill = obstacle!
  const slides: BarPlacement[] = [
    { ...preferred, left: onScreen(pill.left - BAR_GAP_PX - bar.width, bar.width, viewport.width) },
    { ...preferred, left: onScreen(pill.left + pill.width + BAR_GAP_PX, bar.width, viewport.width) },
    { ...preferred, top: onScreen(pill.top - BAR_GAP_PX - bar.height, bar.height, viewport.height) },
    { ...preferred, top: onScreen(pill.top + pill.height + BAR_GAP_PX, bar.height, viewport.height) },
  ]
  const clear = slides.filter((placement) => !hits(placement))
  const distance = (placement: BarPlacement) => Math.abs(placement.left - preferred.left) + Math.abs(placement.top - preferred.top)
  return clear.sort((a, b) => distance(a) - distance(b))[0] ?? preferred
}

export type SheetArea = 'selection' | 'mirror'

/** Round the sheet's outer edge and a handle's reach off it, so neither the area, its band nor its handles are ever
 * under the bar. */
export function areaBarPlacement(
  area: BarBox,
  bar: { width: number; height: number },
  viewport: { width: number; height: number },
  obstacle?: BarBox,
): BarPlacement {
  const { top, right, bottom, left } = AREA_SHEET_OUTSET
  const sheet = { left: area.left - left, top: area.top - top, width: area.width + left + right, height: area.height + top + bottom }
  return selectionBarPlacement(sheet, bar, viewport, obstacle, { gap: AREA_BAR_GAP_PX })
}

/** In the canvas box's pixels. */
export interface FrameAnchor extends SelectionAnchor {
  sheet: BarBox
  /** How tall the sheet's narrowest band is in screen px: what its form follows. */
  band: number
  /** The Canvas's first bead cell on screen: it moves with pan and zoom only, so what is carried with the view
   * follows it. */
  origin?: BarBox
  /** How far the Canvas leans off its quarter turn, in degrees clockwise: the boxes above are as drawn before it
   * leans, and the sheet's tools lean with it about the viewport's middle. None upright. */
  tilt?: number
}

/** How far a Selection's handles reach past its edge, in screen px (a finger's 35). */
const SELECTION_HANDLE_REACH_PX = 35
/** `--selbar-height-touch`: the taller bar, so the reach covers both. */
const TOUCH_BAR_PX = 36
const SELECTION_TOP_REACH_PX = AREA_SHEET_OUTSET.top + AREA_BAR_GAP_PX + TOUCH_BAR_PX

/** Over the reach round its edge, not well inside it: the Selection's handles and bar win the press there. */
export function overlapsSelectionHandles(hit: BarBox, selection: BarBox): boolean {
  const reach = SELECTION_HANDLE_REACH_PX
  const above = SELECTION_TOP_REACH_PX
  const handles: BarBox = { left: selection.left - reach, top: selection.top - above, width: selection.width + 2 * reach, height: selection.height + reach + above }
  const inside: BarBox = { left: selection.left + reach, top: selection.top + reach, width: selection.width - 2 * reach, height: selection.height - 2 * reach }
  const coveredWhole = inside.width > 0 && inside.height > 0 && hit.left >= inside.left && hit.top >= inside.top && hit.left + hit.width <= inside.left + inside.width && hit.top + hit.height <= inside.top + inside.height
  return boxesOverlap(hit, handles) && !coveredWhole
}
