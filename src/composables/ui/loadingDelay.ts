/** The wait before a working state shows when none is given: `--loading-delay`'s value in tokens.json. */
const DEFAULT_DELAY_MS = 300

/** `--loading-delay` (tokens.json): read from the page when it has one, since a timer can't take a CSS value. */
export function loadingDelayMs(): number {
  if (typeof document === 'undefined') return DEFAULT_DELAY_MS
  const value = getComputedStyle(document.documentElement).getPropertyValue('--loading-delay').trim()
  const ms = Number.parseFloat(value)
  return Number.isFinite(ms) ? ms : DEFAULT_DELAY_MS
}
