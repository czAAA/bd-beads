/** In the row of tabs' scroll coordinates. */
interface Stretch {
  left: number
  width: number
}

/** The tab shows whole, `room` clear of the edge it was past; one wider than the view shows from its start. Only the
 * row scrolls, never the section round it. */
export function scrollToShow(view: Stretch, tab: Stretch, room: number): number {
  const before = tab.left - room
  const after = tab.left + tab.width + room - view.width
  if (before < view.left || tab.width + 2 * room > view.width) return Math.max(0, before)
  if (after > view.left) return after
  return view.left
}
