import { computed, getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'

/** How long a press lasts before it is a hold. @internal the test holds a press exactly this long. */
export const COMPARE_HOLD_MS = 300

/** The converter's stacked layout, as its CSS has it. @internal a test sets this query to stand the page there. */
export const NARROW_CONVERTER = '(max-width: 63.99rem), (orientation: portrait)'

export type CompareView = 'beads' | 'picture'

export interface ConvertCompareDeps {
  narrow: Ref<boolean>
}

/** A press puts the picture beside the beads, or on a narrow page chooses Picture, and stays; a hold shows the
 * picture in the beads' place until let go. Not remembered; a page crossing the narrow width drops it. */
export function useConvertCompare({ narrow }: ConvertCompareDeps) {
  /** Wide: the picture beside the beads; narrow: Picture chosen. */
  const on = ref(false)
  const held = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let pressing = false
  // The click a browser sends after a hold or a key's press is that gesture's own, not one more press.
  let ownClick = false
  let ownClickTimer: ReturnType<typeof setTimeout> | undefined

  watch(narrow, () => (on.value = false))

  function markOwnClick() {
    ownClick = true
    clearTimeout(ownClickTimer)
    ownClickTimer = setTimeout(() => (ownClick = false), 0)
  }

  function pressStart() {
    if (pressing) return
    pressing = true
    clearTimeout(timer)
    timer = setTimeout(() => (held.value = true), COMPARE_HOLD_MS)
  }
  function pressEnd() {
    if (!pressing) return
    pressing = false
    clearTimeout(timer)
    if (!held.value) return
    held.value = false
    markOwnClick()
  }

  /** Returns whether it toggled: the click that ends a hold or a key's press does not. */
  function clicked() {
    if (ownClick) return false
    on.value = !on.value
    return true
  }

  const isPressKey = (event: KeyboardEvent) => event.key === 'Enter' || event.key === ' '
  /** A tap toggles on letting go, a hold shows the picture until the key is up. */
  function keyDown(event: KeyboardEvent) {
    if (!isPressKey(event)) return
    event.preventDefault()
    if (!event.repeat) pressStart()
  }
  function keyUp(event: KeyboardEvent) {
    if (!isPressKey(event) || !pressing) return
    event.preventDefault()
    const wasHeld = held.value
    pressEnd()
    if (!wasHeld) on.value = !on.value
    markOwnClick()
  }

  function choose(view: CompareView) {
    on.value = view === 'picture'
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimeout(timer)
      clearTimeout(ownClickTimer)
    })
  }

  return {
    on,
    held,
    sideBySide: computed(() => !narrow.value && on.value && !held.value),
    pictureAlone: computed(() => held.value || (narrow.value && on.value)),
    shown: computed<CompareView>(() => (on.value ? 'picture' : 'beads')),
    pressStart,
    pressEnd,
    clicked,
    /** Beads | Picture swallows such a click rather than choose again. */
    isOwnClick: () => ownClick,
    keyDown,
    keyUp,
    choose,
  }
}
