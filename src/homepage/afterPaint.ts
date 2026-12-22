/** After the first contentful paint, or the next frame where the browser reports none, so what waits here never
 * holds up the first screen. */
export function afterPaint(then: () => void): void {
  if (typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes.includes('paint')) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(then))
    else setTimeout(then)
    return
  }
  const observer = new PerformanceObserver((entries) => {
    if (entries.getEntriesByName('first-contentful-paint').length === 0) return
    observer.disconnect()
    setTimeout(then)
  })
  // Buffered: the paint may have come before this page's code asked.
  observer.observe({ type: 'paint', buffered: true })
}
