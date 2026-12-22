import { computed, ref, shallowRef, type ShallowRef } from 'vue'
import { cropMoved, cropPulled, fullCrop, partFlipped, partTurned, type CropGrip, type CropHandle, type PixelCrop } from '../../domain/convertSize'
import type { PixelData } from '../../domain/imageConversion'

/** The fewest picture pixels the crop has on a side. */
const LEAST_CROP_PX = 8

export interface ConvertCropDeps {
  image: ShallowRef<PixelData | undefined>
  /** What an arrow key moves a handle by. */
  pixelsPerBead: () => { x: number; y: number }
  /** The part changed on leaving the step: the grid's offset starts again; its Grid width stays. */
  onCrop: () => void
}

const same = (a: PixelCrop, b: PixelCrop) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

/** A part of the picture in its pixels, converted only when the step is left, as if the picture had been opened
 * cropped. Never remembered (ADR 0010): a new picture opens on the whole. */
export function useConvertCrop({ image, pixelsPerBead, onCrop }: ConvertCropDeps) {
  /** None while the whole picture is converted. */
  const cut = shallowRef<PixelCrop>()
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

  /** An unchanged crop converts nothing. */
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

  /** The reference image's own crop; crop mode follows it. */
  function preset(part: PixelCrop) {
    cut.value = part
    if (draft.value) draft.value = part
  }

  function beginCrop() {
    start = draft.value
  }

  /** By a delta in picture pixels from where the drag or key began. */
  function pullCrop(grip: CropGrip, dx: number, dy: number) {
    const picture = image.value
    if (!start || !picture) return
    draft.value = grip === 'move' ? cropMoved(start, dx, dy, picture) : cropPulled(start, grip, dx, dy, picture, LEAST_CROP_PX)
  }

  function endCrop() {
    start = undefined
  }

  /** `picture` is the picture before it turned or flipped. */
  function moveWith(picture: PixelData, how: 'turn' | 'flip') {
    const move = how === 'turn' ? partTurned : partFlipped
    if (cut.value) cut.value = move(cut.value, picture)
    if (draft.value) draft.value = move(draft.value, picture)
  }

  function clear() {
    cut.value = undefined
    draft.value = undefined
    cropping.value = false
    start = undefined
  }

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
    trimmed: computed(() => !!draft.value && !!image.value && !same(draft.value, fullCrop(image.value))),
    beginCrop,
    pullCrop,
    endCrop,
    /** One bead at the size on show, ten with Shift. */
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
