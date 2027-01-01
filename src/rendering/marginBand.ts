import { MARGIN_PX } from './marginSizes'

// One rule by the band's width, at every zoom and for every pointer.

export type BandToolId = 'mirror' | 'rotate' | 'edit' | 'export' | 'shelf' | 'color' | 'remove'

export const BAND_ORDER: readonly BandToolId[] = ['mirror', 'rotate', 'edit', 'export', 'shelf', 'color', 'remove']

/** The order the tools leave the band for the menu: the least used first. */
const OVERFLOW_ORDER: readonly BandToolId[] = ['remove', 'shelf', 'export', 'color', 'mirror', 'rotate', 'edit']

export interface BandFit {
  onBand: readonly BandToolId[]
  overflow: readonly BandToolId[]
}

export interface BandToolsDeps {
  tools: readonly BandToolId[]
  /** In the sheet's drafting px (on screen over the scale). */
  room: number
  /** A coarse pointer: 44px hit areas, so the tools stand further apart. */
  touch: boolean
}

const TOUCH_TARGET = 44
const TOOL_GAP = 2
/** Before Remove Frame: 1px with 2px each side. */
const DIVIDER = 1 + 2 * TOOL_GAP

function toolsWidth(shown: readonly BandToolId[], menu: boolean, touch: boolean): number {
  const size = MARGIN_PX.tool
  const items = shown.length + (menu ? 1 : 0)
  if (items === 0) return 0
  // A finger: the tools stand apart by what their hit areas reach past them, and half of it before the first.
  const gap = touch ? TOUCH_TARGET - size : TOOL_GAP
  const divider = !touch && shown.length > 1 && shown.includes('remove') ? DIVIDER + 2 * gap : 0
  return items * size + (items - 1) * gap + divider + (touch ? (TOUCH_TARGET - size) / 2 : 0)
}

/** In drafting px: the Move bar is centred, with room on each side for the wider of Expand the Frame and the tools.
 * @internal Its test works out the room a fit needs with it. */
export function bandRowWidth(shown: readonly BandToolId[], menu: boolean, touch: boolean): number {
  return MARGIN_PX.moveWidth + 2 * Math.max(MARGIN_PX.tool, toolsWidth(shown, menu, touch)) + 2 * MARGIN_PX.gap
}

/** None where not even the menu button alone fits. */
export function bandTools({ tools, room, touch }: BandToolsDeps): BandFit | undefined {
  const all = BAND_ORDER.filter((id) => tools.includes(id))
  // The Frame tools button is always there, so every fit counts it.
  const fits = (shown: readonly BandToolId[]) => bandRowWidth(shown, true, touch) <= room
  if (fits(all)) return { onBand: all, overflow: [] }
  const leaving = OVERFLOW_ORDER.filter((id) => all.includes(id))
  for (let gone = 1; gone <= leaving.length; gone++) {
    const overflow = leaving.slice(0, gone)
    const onBand = all.filter((id) => !overflow.includes(id))
    if (fits(onBand)) return { onBand, overflow: BAND_ORDER.filter((id) => overflow.includes(id)) }
  }
  return undefined
}
