import { computed, ref, watch, type Ref } from 'vue'
import type { GridPosition } from '../../../domain/grid'
import type { Project } from '../../../domain/project'
import { finishedRowsOfFrames } from '../../../domain/rowProgress'
import type { Scroll } from '../../../rendering/surfaceView'

type Pointed = Pick<PointerEvent, 'clientX' | 'clientY'>

interface FinishedRowsDeps {
  props: { project: Project; zoom: number; scroll: Scroll }
  /** A press on a finished row then toggles its dimming. */
  marksShown: Ref<boolean>
  beadUnder: (at: Pointed) => GridPosition | undefined
}

/** Finished rows show their normal color while hovered by mouse/Pencil, or toggled by a tap. View only, not saved or
 * Undo. */
export function useFinishedRows({ props, marksShown, beadUnder }: FinishedRowsDeps) {
  const hovered = ref(false)
  const restored = ref(false)
  const showFinished = computed(() => hovered.value || restored.value)
  /** Of a mouse or a Pencil, so the hover can be asked again when the Project moves under it. */
  let hoverPoint: Pointed | undefined

  function isFinished(bead: GridPosition | undefined): boolean {
    return bead !== undefined && finishedRowsOfFrames(props.project)(bead)
  }

  // What is under a still pointer changes when the canvas moves or zooms, or the weaver's row does (Undo, Row
  // progress).
  watch([() => props.project, () => props.zoom, () => props.scroll], () => {
    if (hoverPoint) hovered.value = isFinished(beadUnder(hoverPoint))
  })

  /** A finger has no true hover: only a mouse or a Pencil restores the rows, and only by being over one of them. */
  function hoverFinished(event: PointerEvent, bead: GridPosition | undefined): void {
    hoverPoint = event.pointerType === 'touch' ? undefined : { clientX: event.clientX, clientY: event.clientY }
    hovered.value = hoverPoint !== undefined && isFinished(bead)
  }

  function leaveFinished(): void {
    hovered.value = false
    hoverPoint = undefined
  }

  /** A press on a finished row never draws (the lock), and, while its dimming shows, toggles the finished rows
   * between dimmed and normal. Not a second finger's. */
  function pressFinished(event: PointerEvent, bead: GridPosition): void {
    if (marksShown.value && isFinished(bead) && !(event.pointerType === 'touch' && !event.isPrimary)) restored.value = !restored.value
  }

  return { showFinished, hoverFinished, leaveFinished, pressFinished }
}
