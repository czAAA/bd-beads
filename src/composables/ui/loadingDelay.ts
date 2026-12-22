/** `--loading-delay`'s value in tokens.json, for a page without it. */
const DEFAULT_DELAY_MS = 300

/** Read from the page, since a timer can't take a CSS value. */
export function loadingDelayMs(): number {
  if (typeof document === 'undefined') return DEFAULT_DELAY_MS
  const value = getComputedStyle(document.documentElement).getPropertyValue('--loading-delay').trim()
  const ms = Number.parseFloat(value)
  return Number.isFinite(ms) ? ms : DEFAULT_DELAY_MS
}
