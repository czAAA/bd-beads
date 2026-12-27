import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { ShownThread } from '../../../composables/project/useRowThread'
import type { FrameRef } from '../../../domain/grid'
import { threadHead, type RowThread, type ThreadLine } from '../../../rendering/threadRun'
import type { Scroll } from '../../../rendering/surfaceView'
import { reducedMotion } from './useSurfaceOverlay'

/** In screen px, whatever the zoom. */
const PX_PER_MS = 0.24
/** Along a row longer than the view the needle is held this far in from its edges, or a quarter of a small view. */
const EDGE_PX = 80
/** One that fits moves the view only where the needle would go further out of it than this, as past a fitted row's end. */
const PAST_EDGE_PX = 20

/** How far the needle has gone through the current row. A frame loop runs while it moves and stops when it is
 * through; under reduced motion the whole thread shows at once. */
export function useThreadRun(deps: {
  thread: () => ShownThread | undefined
  /** As the thread lies on screen now; none where its Frame isn't drawn. */
  line: (thread: ShownThread) => ThreadLine | undefined
  /** From a point of the Frame's drawing to the screen. */
  toScreen: (point: Scroll) => Scroll
  /** Where the needle can be seen. */
  window: () => { left: number; top: number; right: number; bottom: number }
  view: () => { zoom: number; scroll: Scroll }
  carry: (dx: number, dy: number) => void
}) {
  const share = ref(0)
  let frame: number | undefined
  let last: number | undefined
  /** The view at the last frame and how far it was asked to move then: a view that went elsewhere is the person's own,
   * and is left alone. */
  let was: { zoom: number; scroll: Scroll; asked: number } | undefined
  let follows = true
  /** How much of the screen the row's way takes. */
  let span: { x: number; y: number } | undefined

  function stop(): void {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = last = undefined
  }

  function spanOf(line: ThreadLine): { x: number; y: number } {
    const points = line.stretches.flat().map(deps.toScreen)
    const wide = (values: number[]) => Math.max(...values) - Math.min(...values)
    return { x: wide(points.map(({ x }) => x)), y: wide(points.map(({ y }) => y)) }
  }

  function follow(line: ThreadLine): void {
    const now = deps.view()
    if (was && (now.zoom !== was.zoom || Math.abs(Math.hypot(now.scroll.x - was.scroll.x, now.scroll.y - was.scroll.y) - was.asked) > 0.5)) follows = false
    if (!follows) return
    const at = deps.toScreen(threadHead(line, share.value))
    const seen = deps.window()
    span ??= spanOf(line)
    const out = (point: number, long: number, from: number, to: number) => {
      const edge = long > to - from + 2 * PAST_EDGE_PX ? Math.min(EDGE_PX, (to - from) / 4) : -PAST_EDGE_PX
      return Math.min(0, point - from - edge) + Math.max(0, point - to + edge)
    }
    const [x, y] = [out(at.x, span.x, seen.left, seen.right), out(at.y, span.y, seen.top, seen.bottom)]
    was = { ...now, asked: Math.hypot(x, y) }
    if (was.asked > 0) deps.carry(-x, -y)
  }

  function step(time: number): void {
    const thread = deps.thread()
    const line = thread && deps.line(thread)
    if (!line) return stop()
    const gone = line.total * share.value + (time - (last ?? time)) * PX_PER_MS
    last = time
    share.value = line.total > 0 ? Math.min(1, gone / line.total) : 1
    follow(line)
    frame = share.value < 1 ? requestAnimationFrame(step) : undefined
  }

  watch(deps.thread, (thread) => {
    stop()
    was = span = undefined
    follows = true
    const still = reducedMotion() || typeof requestAnimationFrame !== 'function'
    share.value = thread && still ? 1 : 0
    if (thread && !still) frame = requestAnimationFrame(step)
  })
  onBeforeUnmount(stop)

  const shown = computed<RowThread | undefined>(() => {
    const thread = deps.thread()
    return thread && { path: thread.path, share: share.value }
  })
  return { threadOf: (ref: FrameRef) => (deps.thread()?.frame === ref ? shown.value : undefined) }
}
