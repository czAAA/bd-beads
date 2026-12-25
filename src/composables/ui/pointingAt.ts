/** For `v-on`: a mouse or a pen over it, or a keyboard's focus on it, points at a thing until it leaves. A finger's
 * press is not pointing. */
export function pointingAt(show: () => void, leave: () => void) {
  return {
    pointerenter: (event: PointerEvent) => void (event.pointerType !== 'touch' && show()),
    pointerleave: () => leave(),
    focus: (event: FocusEvent) => void ((event.target as Element).matches(':focus-visible') && show()),
    blur: () => leave(),
  }
}
