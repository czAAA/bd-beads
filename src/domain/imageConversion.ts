import { beadSampler } from './beadSampler'
import { toHex, type Rgb } from './color'
import { fillBlanks } from './fillBlanks'
import { type GridDimensions } from './grid'
import { describeWeave, type Technique, type TechniqueSettings } from './weave'
import type { PixelCrop } from './convertSize'
import { type ImageSize, type PreviewLattice } from './imageFraming'

/** Convert image's conversion (ticket 58, ADR 0010): pixels to cells, and what a picture may be. Pure functions over
 * a decoded picture; file reading and decoding live in imageDecode.ts so tests can use hand-built pixel data. */

/** A decoded picture: RGBA, four bytes per pixel, row by row. Its own interface, not `ImageData` (browser-only), so
 * tests can build one; a real `ImageData` satisfies it. */
export interface PixelData extends ImageSize {
  data: ArrayLike<number>
}

/** A pixel this transparent or more leaves its cell unpainted: there is no half-bead, and 50% is the only
 * non-arbitrary line. A transparent-background icon converts to a shape, not a rectangle. */
export const ALPHA_THRESHOLD = 128

/** What a packed color holds for a pixel that is too transparent to weave, or a cell that falls off the picture. */
export const NO_COLOR = -1

/** A pixel's color as one number 0xRRGGBB, or NO_COLOR below half alpha (see ALPHA_THRESHOLD); partly transparent
 * pixels composite over white. A number, not a string, since a drag samples tens of thousands per move.
 * @internal Its test checks a pixel's color on its own. */
export function pixelPackedAt(image: PixelData, x: number, y: number): number {
  const at = (y * image.width + x) * 4
  const alpha = image.data[at + 3] ?? 0
  // Opaque, as most pixels are: nothing to composite, and the area rule reads every pixel of every bead's area.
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

/** A packed color (see pixelPackedAt) as the `#rrggbb` a grid cell stores. */
export function packedToHex(packed: number): string {
  return toHex(unpacked(packed))
}

/** A packed color (see pixelPackedAt) as its channels. */
export function unpacked(packed: number): Rgb {
  return { r: (packed >> 16) & 0xff, g: (packed >> 8) & 0xff, b: packed & 0xff }
}

/** A picture format Convert image accepts, named the way the file input, the validation and the helper text each
 * need it. */
interface ImageFormat {
  mimeType: string
  /** A brand name, so it reads the same in every language. */
  label: string
  extensions: readonly string[]
}

/** The accepted formats, in one place: file input `accept`, media-type check, extension fallback and helper text
 * all read this, so the UI's promise and the validation cannot drift apart.
 * @internal Its test checks every format against the file checks. */
export const ACCEPTED_IMAGE_FORMATS: readonly ImageFormat[] = [
  { mimeType: 'image/png', label: 'PNG', extensions: ['.png'] },
  { mimeType: 'image/jpeg', label: 'JPEG', extensions: ['.jpg', '.jpeg'] },
  { mimeType: 'image/gif', label: 'GIF', extensions: ['.gif'] },
  { mimeType: 'image/webp', label: 'WebP', extensions: ['.webp'] },
]

/** @internal Tests try a file just over the cap. 50, up from 10 (ticket 0931): a picture's pixels, not its bytes, are what
 * reading it costs, and a picture with too many is read smaller (readSize), so the cap only keeps out a file no phone
 * or camera writes as PNG, JPEG, GIF or WebP. */
export const IMAGE_MAX_MEGABYTES = 50
/** @internal Tests try a file just over the cap. */
export const IMAGE_MAX_BYTES = IMAGE_MAX_MEGABYTES * 1024 * 1024
/** The most pixels a picture is read at (readSize): a canvas any browser draws, an iPad's included, and far more than
 * the 1280 beads the converter's long side takes. */
const IMAGE_MAX_MEGAPIXELS = 16
/** @internal Tests read a picture just over the cap. */
export const IMAGE_MAX_PIXELS = IMAGE_MAX_MEGAPIXELS * 1_000_000

/** HEIC/HEIF (iPhone photos) gets its own rejection message: browsers can't decode it. Matched on extension too,
 * because a phone often supplies no media type. */
const HEIC_FORMAT: ImageFormat = {
  mimeType: 'image/heic',
  label: 'HEIC',
  extensions: ['.heic', '.heif'],
}
const HEIC_MIME_TYPES = ['image/heic', 'image/heif']

/** SVG, turned away on purpose (ticket 58): no native resolution to sample, and rendering arbitrary markup from a
 * file is a security surface this feature doesn't need. */
const SVG_FORMAT: ImageFormat = { mimeType: 'image/svg+xml', label: 'SVG', extensions: ['.svg'] }

/** Why a picture can't be converted. Each has its own localised message (see i18n's convertImage.errors). */
export type ImageRejection =
  | 'heic'
  | 'svg'
  | 'unsupportedFormat'
  | 'tooLarge'
  | 'tooManyPixels'
  | 'decodeFailed'

/** What a file input hands over, and all the file-level validation needs of it. */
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

/** Whether a file is a picture of any kind, one Convert image takes or turns away (HEIC, SVG): by its media type or,
 * as a phone often gives none, its ending. Open Project file points such a file at Convert image (ticket 0859). */
export function looksLikePicture(file: Pick<ImageFileFacts, 'name' | 'type'>): boolean {
  return file.type.toLowerCase().startsWith('image/') || [...ACCEPTED_IMAGE_FORMATS, HEIC_FORMAT, SVG_FORMAT].some((format) => hasExtension(file.name, format))
}

/** The `accept` attribute for the file input: the media types plus their extensions, for pickers that filter by
 * either. */
export function imageInputAccept(): string {
  return ACCEPTED_IMAGE_FORMATS.flatMap((format) => [format.mimeType, ...format.extensions]).join(',')
}

/** Fills `{formats}` and `{maxSizeMb}` into a localised sentence, so the numbers the UI promises
 * are the constants the validation enforces (ticket 58's "cannot drift apart"). A sentence holds the ones it needs;
 * `more` gives the other blanks a sentence may hold, such as the device's paste key (ticket 0846). */
export function formatImageLimits(template: string, more: Readonly<Record<string, string>> = {}): string {
  return fillBlanks(template, {}, {
    formats: ACCEPTED_IMAGE_FORMATS.map((format) => format.label).join(', '),
    maxSizeMb: IMAGE_MAX_MEGABYTES,
    ...more,
  })
}

/** Whether a chosen file can be converted, judged before decoding: format and size. A picture with too many pixels is
 * read smaller instead (readSize). */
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

/** The size a picture is read at (ticket 0931): its own, or, past IMAGE_MAX_PIXELS, made smaller to fit, its shape kept,
 * never refused. */
export function readSize({ width, height }: ImageSize): ImageSize {
  if (width * height <= IMAGE_MAX_PIXELS) return { width, height }
  const scale = Math.sqrt(IMAGE_MAX_PIXELS / (width * height))
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

/** How many colors a conversion keeps when the wizard opens (the Colors slider's start, ticket 0747), or every color
 * the picture has where that is fewer. Floor 1, down from 2 (ticket 177, ADR 0010): quantization is unconditional. */
export const MIN_IMAGE_COLORS = 1
export const DEFAULT_MAX_IMAGE_COLORS = 12
/** The most colors the Colors slider offers (ticket 0747): a pattern of more would be the picture itself, no one buys
 * that many beads, and a photo's tens of thousands of colors made the wizard take minutes. 256, as a palette image. */
export const MAX_IMAGE_COLORS = 256

/** Where the picture sits under the Frame (ticket 0747): the part to weave, and the picture pixels each bead stands
 * for along each side (convertSize's Sizing: whole and equal on a mark, the picture's shape between marks). */
interface PartPlacement {
  part: PixelCrop
  pixelsPerBead: { x: number; y: number }
}

/** What the picture, its placement and the Technique's geometry are, for one pass of sampling. */
type SamplingInput = {
  image: PixelData
  technique: Technique
  /** The settings of the Project being made (ticket 0625): its Drop; one left out is its default. */
  techniqueSettings?: TechniqueSettings
} & PartPlacement

/** How a bead's color is read from the picture (ticket 0888): `area`, the color most of its area has unless a thin line
 * crosses it (beadSampler), at rest; `centre`, the one pixel at its centre, fast enough for a moving preview. */
export type SamplingRule = 'centre' | 'area'

/** The picture's raw colors for each bead of the preview's lattice (see partLattice), row by row, packed (see
 * pixelPackedAt), by the rule asked (centre by default); NO_COLOR off the picture or for a too-transparent bead. The
 * cells are in picture pixels, a bead step one cell, and the Weave's description places each bead (ticket 0622). */
export function sampleLatticePacked(input: SamplingInput & { lattice: PreviewLattice; rule?: SamplingRule }): Int32Array {
  const { image, lattice, part, pixelsPerBead } = input
  const description = describeWeave(input)
  // The frame's corner: its first row is never shifted.
  const { x: originX, y: originY } = description.origin({ row: lattice.frameRow, column: lattice.frameColumn }, pixelsPerBead.x, pixelsPerBead.y)
  const packed = new Int32Array(lattice.rows * lattice.columns).fill(NO_COLOR)
  // A staggered line's last bead reaches half a bead past the part: one cell of slack keeps it on the picture.
  const onPicture = (at: number, length: number, slack: number) => (at >= length && at < length + slack ? length - 1 : at)
  const slackX = Math.max(1, pixelsPerBead.x)
  const slackY = Math.max(1, pixelsPerBead.y)
  const readArea = input.rule === 'area' ? beadSampler(image, pixelsPerBead, (x, y) => pixelPackedAt(image, x, y), NO_COLOR) : undefined
  for (let row = 0; row < lattice.rows; row += 1) {
    for (let column = 0; column < lattice.columns; column += 1) {
      const { x, y } = description.center({ row, column }, pixelsPerBead.x, pixelsPerBead.y)
      const sourceX = onPicture(Math.floor(x - originX + part.x), image.width, slackX)
      const sourceY = onPicture(Math.floor(y - originY + part.y), image.height, slackY)
      if (sourceX >= 0 && sourceX < image.width && sourceY >= 0 && sourceY < image.height) {
        packed[row * lattice.columns + column] = readArea
          ? readArea(x - originX + part.x, y - originY + part.y)
          : pixelPackedAt(image, sourceX, sourceY)
      }
    }
  }
  return packed
}

/** The Frame's own sampled colors from a lattice (see sampleLatticePacked), as `#rrggbb` (undefined for no bead), and
 * how many beads each covers: only the frame's cells take part, so panning never changes the colors found in it. */
export function frameColors(
  sampled: Int32Array,
  lattice: PreviewLattice,
  dimensions: GridDimensions,
): { raw: (string | undefined)[][]; counts: Map<string, number> } {
  const hexes = new Map<number, string>()
  const counts = new Map<string, number>()
  const raw = Array.from({ length: dimensions.rows }, (_row, row) =>
    Array.from({ length: dimensions.columns }, (_cell, column) => {
      const color = sampled[(row + lattice.frameRow) * lattice.columns + column + lattice.frameColumn]!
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

/** A picture as read: its pixels, and its own size where it was read smaller (readSize), for the size line.
 * @internal Named outside only by tests that hand one to the wizard. */
export interface ReadPicture extends PixelData {
  ownSize?: ImageSize
}

/** How a picture is turned into pixels. The real one is services/imageDecode's decodeImageFile; a test supplies its
 * own. */
export type DecodeImage = (file: Blob) => Promise<ReadPicture>

/** A file that can't be converted, carrying which of the localised reasons to show (see ImageRejection). */
export class ImageConversionError extends Error {
  readonly reason: ImageRejection

  constructor(reason: ImageRejection) {
    super(`Image cannot be converted: ${reason}`)
    this.name = 'ImageConversionError'
    this.reason = reason
  }
}
