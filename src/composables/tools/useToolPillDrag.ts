import { computed, onBeforeUnmount, ref, type Ref } from 'vue'
import { ownPoint } from '../ui/cssZoom'
import { DRAG_SLOP_PX } from '../../domain/dragSlop'
import { nearestPillEdge, type PillPosition, type PillRect } from '../../domain/toolPill'

/** Dragging the Tool pill to another edge (ticket 439, ADR 0046): after 8px the pill lifts and follows the pointer, snaps
 * on release to the nearest edge of `layer` (the drawing area) or of the box `area` draws it in to, and the click ending
 * the drag is swallowed. A finger or pen drags it by `grip` only (ticket 0837); a mouse drags it from anywhere. */
export function useToolPillDrag(
  pill: Ref<HTMLElement | undefined>,
  layer: Ref<HTMLElement | undefined>,
  grip: Ref<HTMLElement | undefined>,
  deps: {
    onStart: () => void
    onDrop: (position: PillPosition) => void
    /** The box the drop zones stand round, on screen, where it is not the layer's whole box. */
    area?: (layer: DOMRect) => PillRect
    /** Whether the pill is held where it is (a phone's expanded Frame, ticket 1290). */
    fixed?: () => boolean
  },
) {
  const dragging = ref(false)
  /** The edge the pill snaps to if it is let go now. */
  const nearest = ref<PillPosition>('bottom')
  /** The lifted pill's top-left corner in the layer's pixels. */
  const corner = ref({ left: 0, top: 0 })

  /** Whether a mouse or pen hovers the grip: the drop zones show then too, before a drag (ticket 1145); a finger's tap
   * doesn't count, so it doesn't flash them. */
  const gripHovered = ref(false)
  const showsZones = computed(() => dragging.value || (gripHovered.value && !deps.fixed?.()))

  function onGripPointerEnter(event: PointerEvent) {
    if (event.pointerType !== 'touch') gripHovered.value = true
  }

  function onGripPointerLeave() {
    gripHovered.value = false
  }

  let pressed: { id: number; x: number; y: number; grabX: number; grabY: number } | undefined

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 || !pill.value || deps.fixed?.()) return
    const coarse = event.pointerType === 'touch' || event.pointerType === 'pen'
    if (coarse && !grip.value?.contains(event.target as Node | null)) return
    const box = pill.value.getBoundingClientRect()
    pressed = { id: event.pointerId, x: event.clientX, y: event.clientY, grabX: event.clientX - box.left, grabY: event.clientY - box.top }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
  }

  function onPointerMove(event: PointerEvent) {
    const area = layer.value?.getBoundingClientRect()
    if (!pressed || event.pointerId !== pressed.id || !area) return
    if (!dragging.value) {
      if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < DRAG_SLOP_PX) return
      dragging.value = true
      // The pill leaves the pointer behind as it moves, and a captured pointer may never leave the grip: drop the hover.
      gripHovered.value = false
      pill.value?.setPointerCapture?.(pressed.id)
      deps.onStart()
    }
    // In the layer's own px, should CSS zoom draw it larger (ticket 1071).
    const at = ownPoint(layer.value, { clientX: event.clientX - pressed.grabX, clientY: event.clientY - pressed.grabY })
    corner.value = { left: at.x, top: at.y }
    nearest.value = nearestPillEdge({ x: event.clientX, y: event.clientY }, deps.area?.(area) ?? area)
  }

  function onPointerEnd(event: PointerEvent) {
    if (!pressed || event.pointerId !== pressed.id) return
    const wasDragging = dragging.value
    stop()
    if (!wasDragging) return
    if (event.type === 'pointerup') deps.onDrop(nearest.value)
    const swallow = (click: Event) => click.stopPropagation()
    window.addEventListener('click', swallow, { capture: true, once: true })
    // A drag that ends with no click (a different target under the pointer) leaves nothing behind.
    setTimeout(() => window.removeEventListener('click', swallow, true), 0)
  }

  function stop() {
    pressed = undefined
    dragging.value = false
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
  }
  onBeforeUnmount(stop)

  return { dragging, nearest, corner, showsZones, onPointerDown, onGripPointerEnter, onGripPointerLeave }
}
