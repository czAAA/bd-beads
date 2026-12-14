import { clamp } from './clamp'
import type { PixelData } from './imageConversion'
import type { ImageSize } from './imageFraming'
import type { PictureKind } from './pictureKind'

/** The part of the picture to weave, in picture pixels from its top-left corner: the whole picture, or A part. */
export interface PixelCrop {
  x: number
  y: number
  width: number
  height: number
}

/** The part's handles on the preview, in Tab order round it (ConvertImage card): four corners, four edge bars. */
export const CROP_HANDLES = ['topLeft', 'top', 'topRight', 'right', 'bottomRight', 'bottom', 'bottomLeft', 'left'] as const
export type CropHandle = (typeof CROP_HANDLES)[number]
/** What a drag holds on the crop: a handle, or with `move` the crop itself (ticket 1382). */
export type CropGrip = CropHandle | 'move'

/** The crop with a handle's edges moved by a pixel delta, in the picture's pixels (tickets 1340, 1341): the other edges
 * stay put, the part stays on the picture with at least `least` pixels a side (fewer only where the picture is smaller). */
export function cropPulled(crop: PixelCrop, handle: CropHandle, dx: number, dy: number, picture: ImageSize, least: number): PixelCrop {
  const lower = handle.toLowerCase()
  const axis = (start: number, extent: number, by: number, length: number, low: boolean, high: boolean) => {
    const atLeast = Math.min(least, length)
    let from = start
    let to = start + extent
    if (low) from = clamp(Math.round(from + by), 0, to - atLeast)
    if (high) to = clamp(Math.round(to + by), from + atLeast, length)
    return [from, to - from] as const
  }
  const [x, width] = axis(crop.x, crop.width, dx, picture.width, lower.includes('left'), lower.includes('right'))
  const [y, height] = axis(crop.y, crop.height, dy, picture.height, handle.startsWith('top'), handle.startsWith('bottom'))
  return { x, y, width, height }
}

/** The crop moved whole by a pixel delta, its size kept, stopping at the picture's edges (ticket 1382). */
export function cropMoved(crop: PixelCrop, dx: number, dy: number, picture: ImageSize): PixelCrop {
  return { ...crop, x: clamp(Math.round(crop.x + dx), 0, picture.width - crop.width), y: clamp(Math.round(crop.y + dy), 0, picture.height - crop.height) }
}

/** The whole picture as the part: weave Whole picture. */
export function fullCrop({ width, height }: ImageSize): PixelCrop {
  return { x: 0, y: 0, width, height }
}

/** The part turned with the picture a quarter turn clockwise (Turn 90°, ticket 0898): the same piece of the picture,
 * in the turned picture's pixels. `image` is the picture before the turn. */
export function partTurned(part: PixelCrop, image: ImageSize): PixelCrop {
  return { x: image.height - part.y - part.height, y: part.x, width: part.height, height: part.width }
}

/** The part flipped with the picture left to right (Flip left to right, ticket 0898). */
export function partFlipped(part: PixelCrop, image: ImageSize): PixelCrop {
  return { ...part, x: image.width - part.x - part.width }
}

/** Beads on a side beyond which the reference image's Convert to beads is off: it draws its beads on the Canvas as it is
 * moved. Convert image has its own cap (convertGrid's MAX_GRID). */
export const LARGE_SCHEMA_BEADS = 300

/** The Width a beginner's piece opens at (ticket 0863): about 60 beads, 9 cm in a 1.5 mm Bead. */
const OPENING_WIDTH_BEADS = 60
/** How far from OPENING_WIDTH_BEADS an exact block may be and still be the opening Width: a fifth either way. */
const OPENING_MARK_REACH = OPENING_WIDTH_BEADS / 5
/** The whole n × n pixel blocks one bead may stand for exactly. */
const BLOCKS_PX = [32, 16, 8, 4, 2, 1]

/** The Width the Grid step opens at (tickets 0863, 0889, 1354): a small piece. Flat art takes the whole-block Width
 * nearest 60 if one is near, else 60, or one bead per pixel if narrower; a photo 60. The Grid width's ends hold it. */
export function startingWidth(part: ImageSize, kind: PictureKind = 'flat'): number {
  if (kind === 'photo') return OPENING_WIDTH_BEADS
  if (part.width <= OPENING_WIDTH_BEADS) return part.width
  const off = (width: number) => Math.abs(width - OPENING_WIDTH_BEADS)
  const exact = BLOCKS_PX.filter((n) => part.width % n === 0)
    .map((n) => part.width / n)
    .filter((width) => off(width) <= OPENING_MARK_REACH)
    .sort((a, b) => off(a) - off(b))[0]
  return exact ?? OPENING_WIDTH_BEADS
}

/** A picture's pixels moved to new places: `from` names the source pixel of each target pixel. */
function remap(image: PixelData, width: number, height: number, from: (x: number, y: number) => number): PixelData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = from(x, y) * 4
      const target = (y * width + x) * 4
      data[target] = image.data[source]!
      data[target + 1] = image.data[source + 1]!
      data[target + 2] = image.data[source + 2]!
      data[target + 3] = image.data[source + 3]!
    }
  }
  return { width, height, data }
}

/** Turn 90° (spec 0645): the picture a quarter turn clockwise, before sampling, so its width and height swap. */
export function turnPicture(image: PixelData): PixelData {
  return remap(image, image.height, image.width, (x, y) => (image.height - 1 - x) * image.width + y)
}

/** Flip (spec 0645): the picture mirrored left to right, before sampling. */
export function flipPicture(image: PixelData): PixelData {
  return remap(image, image.width, image.height, (x, y) => y * image.width + (image.width - 1 - x))
}

/** The picture a quarter turn counterclockwise: what a turned grid samples, so its rows stay the Frame's own. */
export function turnPictureBack(image: PixelData): PixelData {
  return remap(image, image.height, image.width, (x, y) => x * image.width + (image.width - 1 - y))
}
