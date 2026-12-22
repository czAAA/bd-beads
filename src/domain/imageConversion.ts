import { beadSampler } from './beadSampler'
import { toHex, type Rgb } from './color'
import { fillBlanks } from './fillBlanks'
import { type GridDimensions } from './grid'
import { describeWeave, type Technique, type TechniqueSettings } from './weave'
import type { PixelCrop } from './convertSize'
import type { ImageSize } from './imageFraming'

/** Pure functions over a decoded picture; file reading and decoding live in imageDecode.ts so tests can use
 * hand-built pixel data. */

/** RGBA, four bytes per pixel, row by row. Not `ImageData` (browser-only), so tests can build one; a real
 * `ImageData` satisfies it. */
export interface PixelData extends ImageSize {
  data: ArrayLike<number>
}

/** A pixel this transparent or more leaves its cell unpainted: there is no half-bead, and 50% is the only
 * non-arbitrary line. */
export const ALPHA_THRESHOLD = 128

/** A pixel too transparent to weave, or a cell that falls off the picture. */
export const NO_COLOR = -1

/** 0xRRGGBB, or NO_COLOR below half alpha; partly transparent pixels composite over white. A number, not a string,
 * since a drag samples tens of thousands per move. @internal Its test checks a pixel's color on its own. */
export function pixelPackedAt(image: PixelData, x: number, y: number): number {
  const at = (y * image.width + x) * 4
  const alpha = image.data[at + 3] ?? 0
  // Opaque, as most pixels are: the area rule reads every pixel of every bead's area, so skip the compositing.
  if (alpha === 255) return ((image.data[at] ?? 0) << 16) | ((image.data[at + 1] ?? 0) << 8) | (image.data[at + 2] ?? 0)
  if (alpha < ALPHA_THRESHOLD) {
    return NO_COLOR
  }

  const over = alpha / 255
  const onWhite = (channel: number) => Math.round(channel * over + 255 * (1 - over))

  return (
    (onWhite(image.data[at] ?? 0) << 16) | (onWhite(image.data[at + 1] ?? 0) << 8) | onWhite(image.data[at + 2] ?? 0)
  )
}

export function packedToHex(packed: number): string {
  return toHex(unpacked(packed))
}

export function unpacked(packed: number): Rgb {
  return { r: (packed >> 16) & 0xff, g: (packed >> 8) & 0xff, b: packed & 0xff }
}

interface ImageFormat {
  mimeType: string
  /** A brand name, so it reads the same in every language. */
  label: string
  extensions: readonly string[]
}

/** File input `accept`, media-type check, extension fallback and helper text all read this, so the UI's promise and
 * the validation cannot drift apart. @internal Its test checks every format against the file checks. */
export const ACCEPTED_IMAGE_FORMATS: readonly ImageFormat[] = [
  { mimeType: 'image/png', label: 'PNG', extensions: ['.png'] },
  { mimeType: 'image/jpeg', label: 'JPEG', extensions: ['.jpg', '.jpeg'] },
  { mimeType: 'image/gif', label: 'GIF', extensions: ['.gif'] },
  { mimeType: 'image/webp', label: 'WebP', extensions: ['.webp'] },
]

/** @internal Tests try a file just over the cap. A picture's pixels, not its bytes, are what reading it costs, and
 * one with too many is read smaller (readSize), so the cap only keeps out a file no phone or camera writes. */
export const IMAGE_MAX_MEGABYTES = 50
/** @internal Tests try a file just over the cap. */
export const IMAGE_MAX_BYTES = IMAGE_MAX_MEGABYTES * 1024 * 1024
/** A canvas any browser draws, an iPad's included, and far more than the 1280 beads the converter's long side takes. */
const IMAGE_MAX_MEGAPIXELS = 16
/** @internal Tests read a picture just over the cap. */
export const IMAGE_MAX_PIXELS = IMAGE_MAX_MEGAPIXELS * 1_000_000

/** iPhone photos get their own rejection message: browsers can't decode them. Matched on extension too, because a
 * phone often supplies no media type. */
const HEIC_FORMAT: ImageFormat = {
  mimeType: 'image/heic',
  label: 'HEIC',
  extensions: ['.heic', '.heif'],
}
const HEIC_MIME_TYPES = ['image/heic', 'image/heif']

/** Turned away on purpose: no native resolution to sample, and rendering arbitrary markup from a file is a security
 * surface this feature doesn't need. */
const SVG_FORMAT: ImageFormat = { mimeType: 'image/svg+xml', label: 'SVG', extensions: ['.svg'] }

/** Each has its own localised message (`convertImage.errors`). */
export type ImageRejection =
  | 'heic'
  | 'svg'
  | 'unsupportedFormat'
  | 'tooLarge'
  | 'tooManyPixels'
  | 'decodeFailed'

export interface ImageFileFacts {
  name: string
  type: string
  size: number
}

function hasExtension(name: string, format: ImageFormat): boolean {
  const lower = name.toLowerCase()
  return format.extensions.some((extension) => lower.endsWith(extension))
}

function isFormat(file: ImageFileFacts, format: ImageFormat, mimeTypes = [format.mimeType]): boolean {
  return mimeTypes.includes(file.type.toLowerCase()) || (file.type === '' && hasExtension(file.name, format))
}

/** Of any kind, one Convert image takes or turns away (HEIC, SVG): by its media type or, as a phone often gives
 * none, its ending. */
export function looksLikePicture(file: Pick<ImageFileFacts, 'name' | 'type'>): boolean {
  return file.type.toLowerCase().startsWith('image/') || [...ACCEPTED_IMAGE_FORMATS, HEIC_FORMAT, SVG_FORMAT].some((format) => hasExtension(file.name, format))
}

/** Media types plus extensions, for pickers that filter by either. */
export function imageInputAccept(): string {
  return ACCEPTED_IMAGE_FORMATS.flatMap((format) => [format.mimeType, ...format.extensions]).join(',')
}

/** `{formats}` and `{maxSizeMb}` come from the constants the validation enforces, so the UI's promise cannot drift.
 * A sentence holds the ones it needs; `more` gives its other blanks. */
export function formatImageLimits(template: string, more: Readonly<Record<string, string>> = {}): string {
  return fillBlanks(template, {}, {
    formats: ACCEPTED_IMAGE_FORMATS.map((format) => format.label).join(', '),
    maxSizeMb: IMAGE_MAX_MEGABYTES,
    ...more,
  })
}

/** Judged before decoding. A picture with too many pixels is read smaller instead (readSize). */
export function validateImageFile(file: ImageFileFacts): ImageRejection | undefined {
  if (isFormat(file, HEIC_FORMAT, HEIC_MIME_TYPES)) {
    return 'heic'
  }
  if (isFormat(file, SVG_FORMAT)) {
    return 'svg'
  }
  if (!ACCEPTED_IMAGE_FORMATS.some((format) => isFormat(file, format))) {
    return 'unsupportedFormat'
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return 'tooLarge'
  }
  return undefined
}

/** Past IMAGE_MAX_PIXELS made smaller to fit, its shape kept, never refused. */
export function readSize({ width, height }: ImageSize): ImageSize {
  if (width * height <= IMAGE_MAX_PIXELS) return { width, height }
  const scale = Math.sqrt(IMAGE_MAX_PIXELS / (width * height))
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

export const MIN_IMAGE_COLORS = 1
export const DEFAULT_MAX_IMAGE_COLORS = 12
/** A pattern of more would be the picture itself, no one buys that many beads, and a photo's tens of thousands of
 * colors made the wizard take minutes. 256, as a palette image. */
export const MAX_IMAGE_COLORS = 256

/** The part to weave, and the picture pixels each bead stands for along each side. */
interface PartPlacement {
  part: PixelCrop
  pixelsPerBead: { x: number; y: number }
}

type SamplingInput = {
  image: PixelData
  technique: Technique
  /** One left out is its default. */
  techniqueSettings?: TechniqueSettings
} & PartPlacement

/** `area`: the color most of the bead's area has, at rest; `centre`: the one pixel at its centre, fast enough for a
 * moving preview. */
export type SamplingRule = 'centre' | 'area'

/** Row by row, packed (`pixelPackedAt`); NO_COLOR off the picture or for a too-transparent bead. The cells are in
 * picture pixels, a bead step one cell, and the Weave's description places each bead. */
export function sampleBeadsPacked(input: SamplingInput & { dimensions: GridDimensions; rule?: SamplingRule }): Int32Array {
  const { image, dimensions, part, pixelsPerBead } = input
  const description = describeWeave(input)
  const packed = new Int32Array(dimensions.rows * dimensions.columns).fill(NO_COLOR)
  // A staggered line's last bead reaches half a bead past the part: one cell of slack keeps it on the picture.
  const onPicture = (at: number, length: number, slack: number) => (at >= length && at < length + slack ? length - 1 : at)
  const slackX = Math.max(1, pixelsPerBead.x)
  const slackY = Math.max(1, pixelsPerBead.y)
  const readArea = input.rule === 'area' ? beadSampler(image, pixelsPerBead, (x, y) => pixelPackedAt(image, x, y), NO_COLOR) : undefined
  for (let row = 0; row < dimensions.rows; row += 1) {
    for (let column = 0; column < dimensions.columns; column += 1) {
      const { x, y } = description.center({ row, column }, pixelsPerBead.x, pixelsPerBead.y)
      const sourceX = onPicture(Math.floor(x + part.x), image.width, slackX)
      const sourceY = onPicture(Math.floor(y + part.y), image.height, slackY)
      if (sourceX >= 0 && sourceX < image.width && sourceY >= 0 && sourceY < image.height) {
        packed[row * dimensions.columns + column] = readArea
          ? readArea(x + part.x, y + part.y)
          : pixelPackedAt(image, sourceX, sourceY)
      }
    }
  }
  return packed
}

/** As `#rrggbb` (undefined for no bead), and how many beads each covers. */
export function frameColors(
  sampled: Int32Array,
  dimensions: GridDimensions,
): { raw: (string | undefined)[][]; counts: Map<string, number> } {
  const hexes = new Map<number, string>()
  const counts = new Map<string, number>()
  const raw = Array.from({ length: dimensions.rows }, (_row, row) =>
    Array.from({ length: dimensions.columns }, (_cell, column) => {
      const color = sampled[row * dimensions.columns + column]!
      if (color === NO_COLOR) {
        return undefined
      }
      let hex = hexes.get(color)
      if (hex === undefined) {
        hex = packedToHex(color)
        hexes.set(color, hex)
      }
      counts.set(hex, (counts.get(hex) ?? 0) + 1)
      return hex
    }),
  )
  return { raw, counts }
}

/** Its own size is held where it was read smaller, for the size line. @internal Named outside only by tests that
 * hand one to the wizard. */
export interface ReadPicture extends PixelData {
  ownSize?: ImageSize
}

/** The real one is services/imageDecode's decodeImageFile; a test supplies its own. */
export type DecodeImage = (file: Blob) => Promise<ReadPicture>

/** Carries which of the localised reasons to show. */
export class ImageConversionError extends Error {
  readonly reason: ImageRejection

  constructor(reason: ImageRejection) {
    super(`Image cannot be converted: ${reason}`)
    this.name = 'ImageConversionError'
    this.reason = reason
  }
}
