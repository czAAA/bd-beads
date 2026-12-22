import { MARGIN_PX } from './marginSizes'

// One rule by the band's width, at every zoom and for every pointer.

export type BandToolId = 'mirror' | 'rotate' | 'edit' | 'export' | 'shelf' | 'color' | 'remove'

export const BAND_ORDER: readonly BandToolId[] = ['mirror', 'rotate', 'edit', 'export', 'shelf', 'color', 'remove']

/** The order the tools leave the band for the menu: the least used first. */
const OVERFLOW_ORDER: readonly BandToolId[] = ['remove', 'shelf', 'export', 'color', 'mirror', 'rotate', 'edit']

/** `named` where the row holds the Frame's name after Expand. */
export interface BandFit {
  onBand: readonly BandToolId[]
  overflow: readonly BandToolId[]
  named?: boolean
}

export interface BandToolsDeps {
  tools: readonly BandToolId[]
  /** In the sheet's drafting px (on screen over the scale). */
  room: number
  /** A coarse pointer: 44px hit areas, so the tools stand further apart. */
  touch: boolean
  /** The Frame's name counts at its least, so it is cut before a tool leaves and a narrow band sends tools under the
   * menu sooner. */
  name?: boolean
  /** Folded by hand, the chevron that unfolds stands beside the name, with its room kept. */
  unfold?: boolean
}

const TOUCH_TARGET = 44
const TOOL_GAP = 2
/** Before Remove Frame: 1px with 2px each side. */
const DIVIDER = 1 + 2 * TOOL_GAP
/** Further apart for a finger, clear of Expand's hit area. */
const nameGap = (touch: boolean) => (touch ? MARGIN_PX.nameGap.touch : MARGIN_PX.nameGap.mouse)
/** What a finger's hit area of the 24px fold button reaches past the chips, towards the Move bar. */
const nameClear = (touch: boolean) => (touch ? (TOUCH_TARGET - MARGIN_PX.tab) / 2 : 0)

function toolsWidth(shown: readonly BandToolId[], menu: boolean, touch: boolean): number {
  const size = MARGIN_PX.tool
  const items = shown.length + (menu ? 1 : 0)
  if (items === 0) return 0
  // A finger: the tools stand apart by what their hit areas reach past them, and half of it before the first.
  const gap = touch ? TOUCH_TARGET - size : TOOL_GAP
  const divider = !touch && shown.length > 1 && shown.includes('remove') ? DIVIDER + 2 * gap : 0
  return items * size + (items - 1) * gap + divider + (touch ? (TOUCH_TARGET - size) / 2 : 0)
}

const leadWidth = (touch: boolean, unfold: boolean) => nameGap(touch) + MARGIN_PX.nameLeast + (unfold ? MARGIN_PX.gap + MARGIN_PX.tab : 0) + nameClear(touch)

/** In drafting px: the Move bar is centred, with room on each side for the wider of Expand the Frame (with the name
 * at its least) and the tools. @internal Its test works out the room a fit needs with it. */
export function bandRowWidth(shown: readonly BandToolId[], menu: boolean, touch: boolean, name = false, unfold = false): number {
  const start = MARGIN_PX.tool + (name ? leadWidth(touch, unfold) : 0)
  const end = toolsWidth(shown, menu, touch)
  return MARGIN_PX.moveWidth + 2 * Math.max(start, end) + 2 * MARGIN_PX.gap
}

/** In drafting px: their side of the centred Move bar less Expand the Frame. */
export function bandNameRoom(room: number, touch: boolean): number {
  const around = nameGap(touch) + nameClear(touch)
  return (room - MARGIN_PX.moveWidth - 2 * MARGIN_PX.gap) / 2 - MARGIN_PX.tool - around
}

/** A band too narrow for the name at all is fitted without it. None where not even the menu button alone fits. */
export function bandTools(deps: BandToolsDeps): BandFit | undefined {
  const named = deps.name ? fitTools(deps, true) : undefined
  return named ? { ...named, named: true } : fitTools(deps, false)
}

function fitTools({ tools, room, touch, unfold }: BandToolsDeps, name: boolean): BandFit | undefined {
  const all = BAND_ORDER.filter((id) => tools.includes(id))
  // The Frame tools button is always there, so every fit counts it.
  const fits = (shown: readonly BandToolId[]) => bandRowWidth(shown, true, touch, name, unfold) <= room
  if (fits(all)) return { onBand: all, overflow: [] }
  const leaving = OVERFLOW_ORDER.filter((id) => all.includes(id))
  for (let gone = 1; gone <= leaving.length; gone++) {
    const overflow = leaving.slice(0, gone)
    const onBand = all.filter((id) => !overflow.includes(id))
    if (fits(onBand)) return { onBand, overflow: BAND_ORDER.filter((id) => overflow.includes(id)) }
  }
  return undefined
}
