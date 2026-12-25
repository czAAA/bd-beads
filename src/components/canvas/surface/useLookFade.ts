import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { ReplaceLook } from '../../../domain/replaceColor'
import type { Size } from '../../../rendering/cellSize'
import { reducedMotion } from './useSurfaceOverlay'

/** Past `--duration-base`, whatever it is. */
const GONE_MS = 300

/** The dim and the outline of Replace color come and go by a fade: a copy of all that was drawn fades out over the
 * new drawing. The color shown under the pointer changes at once. Set up before the layers that draw, so the copy is
 * taken first. */
export function useLookFade(deps: {
  look: () => ReplaceLook | undefined
  beads: Ref<HTMLCanvasElement | undefined>
  overlay: Ref<HTMLCanvasElement | undefined>
  copy: Ref<HTMLCanvasElement | undefined>
  size: Ref<Size>
  /** The copy lies only where the drawing was: a move of the view takes it away. */
  view: () => unknown
}): { stage: Ref<'held' | 'leaving' | undefined> } {
  const stage = ref<'held' | 'leaving'>()
  let frame: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop(): void {
    if (frame !== undefined) cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = undefined
  }

  /** Its bitmap is let go (about 30 MB at an iPad's 2×). */
  function clear(): void {
    stop()
    stage.value = undefined
    if (deps.copy.value) deps.copy.value.width = deps.copy.value.height = 0
  }

  function take(): boolean {
    const [beads, overlay, copy] = [deps.beads.value, deps.overlay.value, deps.copy.value]
    const context = copy?.getContext('2d')
    // Mid-gesture the drawing is a moved bitmap; the change then shows at once.
    if (!beads || !overlay || !copy || !context || beads.style.transform || overlay.width <= 1 || deps.size.value.width === 0) return false
    if (stage.value) {
      // Still fading: what shows of the last copy stays on top of what is drawn now.
      context.globalCompositeOperation = 'destination-in'
      context.fillStyle = `rgba(0, 0, 0, ${getComputedStyle(copy).opacity})`
      context.fillRect(0, 0, copy.width, copy.height)
    } else {
      copy.width = overlay.width
      copy.height = overlay.height
    }
    const pixels = overlay.width / deps.size.value.width
    context.globalCompositeOperation = 'destination-over'
    context.drawImage(overlay, 0, 0)
    // In the draft look the beads' bitmap reaches past the drawing area.
    context.drawImage(beads, parseFloat(beads.style.left || '0') * pixels, parseFloat(beads.style.top || '0') * pixels)
    return true
  }

  watch([() => deps.look()?.beads, () => deps.look()?.dims], () => {
    if (reducedMotion() || typeof requestAnimationFrame !== 'function' || !take()) {
      clear()
      return
    }
    stop()
    stage.value = 'held'
    // The first frame draws the change under the copy, however long that takes; the fade starts with the next.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        frame = undefined
        stage.value = 'leaving'
        timer = setTimeout(clear, GONE_MS)
      })
    })
  }, { flush: 'post' })
  watch(deps.view, clear)
  onBeforeUnmount(stop)

  return { stage }
}
