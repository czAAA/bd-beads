import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

export interface DemoPlaybackDeps {
  /** None until its Project is read. */
  total: () => number
  stepMs: () => number
  /** It plays only then. */
  onScreen: () => boolean
  /** Shows its end at once and never plays. */
  reducedMotion: () => boolean
}

export function useDemoPlayback({ total, stepMs, onScreen, reducedMotion }: DemoPlaybackDeps): {
  filled: ComputedRef<number>
  paused: Readonly<Ref<boolean>>
  /** The button reads Play, which starts again. */
  ended: ComputedRef<boolean>
  /** Play after the end starts again from no bead. */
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
