/** In screen coordinates. */
interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** Where in their box the toasts start so an open panel over their corner never covers them. None where the panel
 * misses their column or reaches so low that they would leave the box: there they stay on top. */
export function toastsBelowPanel(panel: Box, toasts: Box, room: Box): number | undefined {
  if (panel.left >= toasts.right || panel.right <= toasts.left) return undefined
  const below = panel.bottom - room.top
  return below + (toasts.bottom - toasts.top) > room.bottom - room.top ? undefined : below
}
