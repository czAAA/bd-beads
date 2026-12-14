import { computed, ref, shallowRef, type ShallowRef } from 'vue'
import { cropMoved, cropPulled, fullCrop, partFlipped, partTurned, type CropGrip, type CropHandle, type PixelCrop } from '../../domain/convertSize'
import type { PixelData } from '../../domain/imageConversion'

/** The fewest picture pixels the crop has on a side (ConvertImage card, ticket 1341). */
const LEAST_CROP_PX = 8

/** What the crop needs of its page: the picture, the bead size on show, and what a new crop starts over. */
export interface ConvertCropDeps {
  image: ShallowRef<PixelData | undefined>
  /** The picture pixels one bead covers now: what an arrow key moves a handle by. */
  pixelsPerBead: () => { x: number; y: number }
  /** The part changed on leaving the step: the grid's offset starts again (ticket 1354); its Grid width stays. */
  onCrop: () => void
}

const same = (a: PixelCrop, b: PixelCrop) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

/** The crop on the picture (ConvertImage card, tickets 1340, 1341): always a part of the picture in its pixels, set by
 * free handles on the Crop step and converted only when the step is left, as if the picture had been opened cropped. Never
 * remembered (ADR 0010): a new picture opens on the whole. */
export function useConvertCrop({ image, pixelsPerBead, onCrop }: ConvertCropDeps) {
  /** The part of the picture converted: none while the whole is. */
  const cut = shallowRef<PixelCrop>()
  /** Whether crop mode is on, and the part its handles hold meanwhile. */
  const cropping = ref(false)
  const draft = shallowRef<PixelCrop>()
  /** The part a drag or a key began on. */
  let start: PixelCrop | undefined

  function enter() {
    const picture = image.value
    if (!picture) return
    draft.value = cut.value ?? fullCrop(picture)
    cropping.value = true
  }

  /** Leaves crop mode and converts the part; an unchanged crop converts nothing. */
  function done() {
    const picture = image.value
    const next = draft.value
    cropping.value = false
    draft.value = undefined
    start = undefined
    if (!picture || !next || same(next, cut.value ?? fullCrop(picture))) return
    cut.value = same(next, fullCrop(picture)) ? undefined : next
    onCrop()
  }

  /** A part set from outside (the reference image's own crop, ticket 1354), crop mode following it. */
  function preset(part: PixelCrop) {
    cut.value = part
    if (draft.value) draft.value = part
  }

  function beginCrop() {
    start = draft.value
  }

  /** A handle moves its edge or corner, `move` the whole part, by a delta in picture pixels from where the drag or key
   * began. */
  function pullCrop(grip: CropGrip, dx: number, dy: number) {
    const picture = image.value
    if (!start || !picture) return
    draft.value = grip === 'move' ? cropMoved(start, dx, dy, picture) : cropPulled(start, grip, dx, dy, picture, LEAST_CROP_PX)
  }

  function endCrop() {
    start = undefined
  }

  /** Turn 90° or Flip: the part turns or flips with the picture. `picture` is the picture before it did. */
  function moveWith(picture: PixelData, how: 'turn' | 'flip') {
    const move = how === 'turn' ? partTurned : partFlipped
    if (cut.value) cut.value = move(cut.value, picture)
    if (draft.value) draft.value = move(draft.value, picture)
  }

  /** A new picture opens on the whole: nothing cropped, crop mode off. */
  function clear() {
    cut.value = undefined
    draft.value = undefined
    cropping.value = false
    start = undefined
  }

  /** Keep all: the handles back round the whole picture. */
  function keepAll() {
    const picture = image.value
    if (picture && draft.value) draft.value = fullCrop(picture)
  }

  return {
    cut,
    cropping,
    shown: draft,
    enter,
    done,
    preset,
    /** Whether the handles hold less than the whole picture, so Keep all has something to put back. */
    trimmed: computed(() => !!draft.value && !!image.value && !same(draft.value, fullCrop(image.value))),
    beginCrop,
    pullCrop,
    endCrop,
    /** A focused handle's arrow: one bead at the size on show, ten with Shift. */
    nudgeCrop: (handle: CropHandle, columns: number, rows: number) => {
      const per = pixelsPerBead()
      beginCrop()
      pullCrop(handle, columns * per.x, rows * per.y)
      endCrop()
    },
    moveWith,
    clear,
    keepAll,
  }
}
