import { ImageConversionError, validateImageFile } from '../domain/imageConversion'
import type { ReferencePicture } from '../domain/referenceImage'
import { decodeSource } from './imageDecode'

// jsdom decodes no images, so the flow takes these as dependencies and a test hands in its own.

export interface PreparedPicture {
  blob: Blob
  picture: ReferencePicture
}

export interface DrawablePicture {
  image: CanvasImageSource
  url: string
  release: () => void
}

const MAX_SIDE_PX = 2048
const MAX_STORED_BYTES = 1024 * 1024
/** Best first, before the picture is made smaller. */
const QUALITIES = [0.9, 0.8, 0.7, 0.6]
/** Down to `MIN_SIDE_PX`. */
const STEP_DOWN = 0.8
const MIN_SIDE_PX = 64

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** Such a picture is kept as WebP or PNG, never JPEG. */
function hasTransparency(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = context.getImageData(0, 0, width, height)
  for (let at = 3; at < data.length; at += 4) if (data[at]! < 255) return true
  return false
}

/** The last try where none is within the byte cap. */
async function encoded(canvas: HTMLCanvasElement, transparent: boolean): Promise<Blob | null> {
  let last: Blob | null = null
  for (const quality of QUALITIES) {
    last = await canvasBlob(canvas, 'image/webp', quality)
    // A browser that can't write WebP writes PNG instead: fall back to JPEG for an opaque picture.
    if (!last || last.type !== 'image/webp') break
    if (last.size <= MAX_STORED_BYTES) return last
  }
  if (last?.type === 'image/webp') return last
  if (transparent) return canvasBlob(canvas, 'image/png')
  for (const quality of QUALITIES) {
    last = await canvasBlob(canvas, 'image/jpeg', quality)
    if (!last || last.size <= MAX_STORED_BYTES) return last
  }
  return last
}

/** WebP where the browser writes it, else JPEG, or PNG with transparency; stepped down until it is at most 1 MB. */
export async function preparePicture(file: File): Promise<PreparedPicture> {
  const rejection = validateImageFile(file)
  if (rejection) throw new ImageConversionError(rejection)
  const source = await decodeSource(file).catch(() => {
    throw new ImageConversionError('decodeFailed')
  })
  try {
    if (source.width === 0 || source.height === 0) throw new ImageConversionError('decodeFailed')
    let scale = Math.min(1, MAX_SIDE_PX / Math.max(source.width, source.height))
    let transparent: boolean | undefined
    for (;;) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(source.width * scale))
      canvas.height = Math.max(1, Math.round(source.height * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new ImageConversionError('decodeFailed')
      context.drawImage(source.drawable, 0, 0, canvas.width, canvas.height)
      transparent ??= hasTransparency(context, canvas.width, canvas.height)
      const blob = await encoded(canvas, transparent)
      if (!blob) throw new ImageConversionError('decodeFailed')
      if (blob.size <= MAX_STORED_BYTES || Math.max(canvas.width, canvas.height) * STEP_DOWN < MIN_SIDE_PX) {
        return { blob, picture: { name: file.name, type: blob.type, width: canvas.width, height: canvas.height, bytes: blob.size } }
      }
      scale *= STEP_DOWN
    }
  } finally {
    source.release()
  }
}

export async function drawablePicture(blob: Blob): Promise<DrawablePicture> {
  const source = await decodeSource(blob)
  const url = URL.createObjectURL(blob)
  return {
    image: source.drawable,
    url,
    release: () => {
      source.release()
      URL.revokeObjectURL(url)
    },
  }
}
