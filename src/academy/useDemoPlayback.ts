import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

/** What a live demo's playing hangs on. */
export interface DemoPlaybackDeps {
  /** How many beads the demo fills: none until its Project is read. */
  total: () => number
  /** How long each bead waits before the next is filled, in ms. */
  stepMs: () => number
  /** Whether the demo is on screen: it plays only then. */
  onScreen: () => boolean
  /** Reduced motion: the demo shows its end at once and never plays. */
  reducedMotion: () => boolean
}

/** A live demo's playing (ticket 1397; Academy card, Live demo): it fills one bead at a time while it is on screen,
 * then stops; Pause holds it, Play goes on, and Play after the end starts it again from no bead. */
export function useDemoPlayback({ total, stepMs, onScreen, reducedMotion }: DemoPlaybackDeps): {
  /** How many beads are shown filled. */
  filled: ComputedRef<number>
  /** Paused by the beader: the button reads Play. */
  paused: Readonly<Ref<boolean>>
  /** Every bead filled: the button reads Play, which starts again. */
  ended: ComputedRef<boolean>
  /** Pause, Play, or Play again from the start after the end. */
  toggle: () => void
} {
  const count = ref(0)
  const paused = ref(false)
  const filled = computed(() => (reducedMotion() ? total() : Math.min(count.value, total())))
  const ended = computed(() => total() > 0 && filled.value >= total())
  const playing = computed(() => !paused.value && !ended.value && total() > 0 && onScreen() && !reducedMotion())

  let timer: ReturnType<typeof setInterval> | undefined
  const stop = () => {
    clearInterval(timer)
    timer = undefined
  }
  watch(
    playing,
    (on) => {
      stop()
      if (on) timer = setInterval(() => count.value++, stepMs())
    },
    { immediate: true },
  )
  onScopeDispose(stop)

  function toggle(): void {
    if (ended.value) {
      count.value = 0
      paused.value = false
    } else paused.value = !paused.value
  }
  return { filled, paused, ended, toggle }
}
