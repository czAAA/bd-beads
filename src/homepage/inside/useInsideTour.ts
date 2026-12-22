import { onBeforeUnmount, readonly, ref, watch, type Ref } from 'vue'

// A row pressed plays from there on a fresh demo, the rows before it applied at once; one that can't be done is
// skipped. It plays only while seen, until the beader pauses it.

/** In ms. @internal Its test steps the clock by it. */
export const TOUR_TIMING = {
  /** A row is lit this long before its hand moves… */
  before: 420,
  /** …and stays lit this long after. */
  after: 540,
  /** After the last row. */
  rest: 2160,
  /** After the section first shows. */
  start: 1080,
}

/** Every step of a run hears it. */
class Stopped extends Error {}

export interface InsideTourDeps<Row extends string, Hand> {
  /** In the order they play. */
  rows: readonly Row[]
  /** An empty Canvas, nothing done. */
  fresh: () => Promise<void>
  /** `instant` applies at once, with no ghost and no waits. */
  hand: (instant: boolean, signal: AbortSignal) => Hand
  play: (row: Row, hand: Hand) => Promise<void>
  /** For the rest between loops, or a stop. */
  hideGhost: () => void
  /** No ghost and no loop, each row's end shown at once. */
  reducedMotion: () => boolean
  /** Whether a failure is only the run being stopped. */
  isStop: (error: unknown) => boolean
  timing?: typeof TOUR_TIMING
}

export function useInsideTour<Row extends string, Hand>(deps: InsideTourDeps<Row, Hand>) {
  const timing = deps.timing ?? TOUR_TIMING
  /** Under reduced motion, the one shown. */
  const playing = ref<Row>()
  /** The one last lit, the first before any is, so the caption stays still unlit. */
  const captioned = ref<Row>(deps.rows[0]!) as Ref<Row>
  /** Stopped at its row, still lit, until Play or a row is pressed. */
  const paused = ref(false)
  let run: AbortController | undefined
  let startTimer: ReturnType<typeof setTimeout> | undefined
  let everShown = false
  /** Each is warned of once, however often the loop comes back to it. */
  const warned = new Set<Row>()

  function light(row: Row): void {
    playing.value = row
    captioned.value = row
  }

  function wait(ms: number, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.reject(new Stopped())
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms)
      signal.addEventListener('abort', () => (clearTimeout(timer), reject(new Stopped())), { once: true })
    })
  }

  function check(signal: AbortSignal): void {
    if (signal.aborted) throw new Stopped()
  }

  /** A step that can't be done (a control gone from this layout) skips the rest of the row, so the tour goes on to
   * the next instead of stopping on a fresh demo; a stop goes through. */
  async function attempt(row: Row, instant: boolean, signal: AbortSignal): Promise<void> {
    try {
      await deps.play(row, deps.hand(instant, signal))
    } catch (error) {
      if (error instanceof Stopped || deps.isStop(error) || signal.aborted) throw error
      if (!warned.has(row)) console.warn(error)
      warned.add(row)
    }
  }

  async function apply(rows: readonly Row[], signal: AbortSignal): Promise<void> {
    for (const row of rows) {
      check(signal)
      await attempt(row, true, signal)
    }
  }

  async function playFrom(start: Row, signal: AbortSignal): Promise<void> {
    let index = deps.rows.indexOf(start)
    await deps.fresh()
    check(signal)
    if (deps.reducedMotion()) {
      await apply(deps.rows.slice(0, index + 1), signal)
      light(start)
      return
    }
    await apply(deps.rows.slice(0, index), signal)
    for (;;) {
      const row = deps.rows[index]
      light(row)
      await wait(timing.before, signal)
      await attempt(row, false, signal)
      await wait(timing.after, signal)
      index += 1
      if (index < deps.rows.length) continue
      playing.value = undefined
      deps.hideGhost()
      await wait(timing.rest, signal)
      await deps.fresh()
      check(signal)
      index = 0
    }
  }

  function clearStart(): void {
    if (startTimer !== undefined) clearTimeout(startTimer)
    startTimer = undefined
  }

  /** The editor stays as it is. */
  function stop(): void {
    clearStart()
    run?.abort()
    run = undefined
    deps.hideGhost()
  }

  /** On a fresh demo, the rows before it applied at once. */
  function choose(row: Row): void {
    stop()
    paused.value = false
    light(row)
    const current = new AbortController()
    run = current
    void playFrom(row, current.signal).catch((error: unknown) => {
      if (error instanceof Stopped || deps.isStop(error)) return
      // The demo itself could not start afresh: the tour stops, the row lit and the editor left as it is.
      console.warn(error)
      if (run === current) stop()
    })
  }

  /** The row stays lit and the editor as it is. */
  function pause(): void {
    stop()
    paused.value = true
  }

  /** From the start of the row that was playing. */
  function resume(): void {
    choose(captioned.value)
  }

  /** The first time after a moment, again from the first row each time it comes back, unless the beader paused it. */
  function follow(seen: () => boolean): void {
    watch(
      seen,
      (now) => {
        if (!now) {
          stop()
          if (!paused.value) playing.value = undefined
          return
        }
        if (paused.value) return
        const delay = everShown || deps.reducedMotion() ? 0 : timing.start
        everShown = true
        clearStart()
        startTimer = setTimeout(() => choose(deps.rows[0]), delay)
      },
      { immediate: true },
    )
  }

  onBeforeUnmount(stop)

  return { playing: readonly(playing), captioned: readonly(captioned), paused: readonly(paused), choose, pause, resume, follow }
}
