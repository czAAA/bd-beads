import { ref, watch, type Ref } from 'vue'
import type { GridPosition } from '../../../domain/grid'
import { beadColorAt } from '../../../domain/layerBeads'
import type { Project } from '../../../domain/project'
import type { Size } from '../../../rendering/cellSize'
import type { Scroll } from '../../../rendering/surfaceView'

/** In px right of and below the tip: the chip's width with a full hex, until it is measured, and its height, plus
 * the offset. */
const PICK_CHIP_ROOM = { x: 110, y: 40 }
/** In px, its `--space-16` offset. */
const PICK_CHIP_OFFSET = 16

interface PickChipDeps {
  props: { project: Project; zoom: number; scroll: Scroll }
  /** The eyedropper has the pointer. */
  picking: Readonly<Ref<boolean>>
  /** Measured, so a bead color's code and name, longer than a hex, flips at the edge too. */
  pickChipEl: Readonly<Ref<HTMLElement | null | undefined>>
  size: Ref<Size>
}

/** What a press would take, live over beads; none over an empty cell or for a finger. */
export function usePickChip({ props, picking, pickChipEl, size }: PickChipDeps) {
  const pickChip = ref<{ x: number; y: number; hex: string; flipX: boolean; flipY: boolean }>()
  let pickChipRoom = PICK_CHIP_ROOM.x

  function hidePickChip(): void {
    pickChip.value = undefined
  }

  /** `at` is the tip in the surface's own px; none where no pick shows. */
  function placePickChip(at: { x: number; y: number } | undefined, bead: GridPosition | undefined): void {
    const hex = picking.value && at && bead ? beadColorAt(props.project, bead.row, bead.column, bead.layer) : null
    if (!hex || !at) {
      hidePickChip()
      return
    }
    const { x, y } = at
    // Near the right or bottom edge the chip goes to the other side of the tip instead of being cut off.
    pickChip.value = { x, y, hex, flipX: x > size.value.width - pickChipRoom, flipY: y > size.value.height - PICK_CHIP_ROOM.y }
  }

  // Once drawn with its text, the chip's own width decides the flip, before the frame is painted.
  watch(
    pickChip,
    (chip) => {
      const width = pickChipEl.value?.offsetWidth
      if (!chip || !width) return
      pickChipRoom = width + PICK_CHIP_OFFSET
      const flipX = chip.x > size.value.width - pickChipRoom
      if (flipX !== chip.flipX) pickChip.value = { ...chip, flipX }
    },
    { flush: 'post' },
  )

  // A zoom, scroll or end of the pick leaves the chip showing a bead that is no longer under the pointer.
  watch(() => [picking.value, props.zoom, props.scroll.x, props.scroll.y], hidePickChip)

  return { pickChip, placePickChip, hidePickChip }
}
