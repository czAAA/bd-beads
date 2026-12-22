import type { Way } from './wheelTurn'

/** Down is 1, up -1. */
export type KeyMove = { way: Way; by: 'step' | 'page' } | { to: 'first' | 'last' }

/** Space scrolls as Page Down does, and with Shift as Page Up. */
export function keyMove(event: { key: string; shiftKey: boolean }): KeyMove | undefined {
  switch (event.key) {
    case 'ArrowDown':
      return { way: 1, by: 'step' }
    case 'ArrowUp':
      return { way: -1, by: 'step' }
    case 'PageDown':
      return { way: 1, by: 'page' }
    case 'PageUp':
      return { way: -1, by: 'page' }
    case ' ':
      return { way: event.shiftKey ? -1 : 1, by: 'page' }
    case 'Home':
      return { to: 'first' }
    case 'End':
      return { to: 'last' }
    default:
      return undefined
  }
}

/** In px, in a section taller than its room. */
export function keyScroll(by: 'step' | 'page', room: number): number {
  return by === 'step' ? KEY_STEP : Math.max(KEY_STEP, room * PAGE_SHARE)
}

/** In px, as a browser scrolls by one arrow. */
const KEY_STEP = 40
/** So a line of the last page stays in sight. */
const PAGE_SHARE = 0.85
