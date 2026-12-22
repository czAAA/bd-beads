/** Measured in `within`, so a scoped value counts. */
export function tokenPx(within: Element, token: string): number {
  const probe = document.createElement('span')
  probe.style.cssText = `position: absolute; height: var(${token})`
  within.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}
