const LINE_PX = 16

/** A wheel's delta in px, whichever unit (`WheelEvent.deltaMode`) the device reports it in; `page` is a page's px. */
export function wheelDeltaPx(delta: number, mode: number, page: number): number {
  return mode === 1 ? delta * LINE_PX : mode === 2 ? delta * page : delta
}
