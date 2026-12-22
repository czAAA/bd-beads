// Inert, so a beader's press, hover or key does nothing in the demo and assistive tech meets none of it, but for
// Expand. The ghost's presses are the controls' own clicks, which inert leaves be.

const INERT = 'inert'

/** Inert but the element `kept` names and the boxes it lies in, kept so as the box's insides change. Gives back the
 * way to stop. */
export function watchOnly(root: HTMLElement, kept: string): () => void {
  function seal(): void {
    const keep = root.querySelector(kept)
    const path = new Set<Element>()
    for (let up = keep; up && up !== root; up = up.parentElement) path.add(up)
    const walk = (parent: Element): void => {
      for (const child of parent.children) {
        if (!path.has(child)) {
          if (!child.hasAttribute(INERT)) child.setAttribute(INERT, '')
          continue
        }
        if (child.hasAttribute(INERT)) child.removeAttribute(INERT)
        if (child !== keep) walk(child)
      }
    }
    walk(root)
  }
  seal()
  // Setting `inert` is no change of children, so the observer never wakes itself.
  const observer = new MutationObserver(seal)
  observer.observe(root, { childList: true, subtree: true })
  return () => observer.disconnect()
}
