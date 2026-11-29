/** `--loading-delay` (tokens.json): read from the page when it has one, since a timer can't take a CSS value. */
export function loadingDelayMs(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--loading-delay').trim()
  const ms = Number.parseFloat(value)
  return Number.isFinite(ms) ? ms : 300
}
