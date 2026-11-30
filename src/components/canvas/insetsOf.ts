import type { Insets } from '../../domain/toolPill'

/** What lies between each side of an expanded sheet and a part of it. */
export function insetsOf(root: HTMLElement, { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight }: HTMLElement): Insets {
  return { left, top, right: Math.max(0, root.clientWidth - left - offsetWidth), bottom: Math.max(0, root.clientHeight - top - offsetHeight) }
}
