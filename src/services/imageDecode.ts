import { ImageConversionError, readSize, type DecodeImage } from '../domain/imageConversion'
import type { ImageSize } from '../domain/imageFraming'

// Apart from domain/imageConversion.ts because jsdom decodes no images; callers take a `DecodeImage` so a test can pass
// synthetic pixels.

export interface DecodedSource {
  drawable: CanvasImageSource
  width: number
  height: number
  release: () => void
}

// For browsers without createImageBitmap; the object URL must outlive the load.
function decodeViaImageElement(file: Blob): Promise<DecodedSource> {
  return new Promise<DecodedSource>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const element = document.createElement('img')

    element.addEventListener('load', () => {
      URL.revokeObjectURL(url)
      resolve({
        drawable: element,
        width: element.naturalWidth,
        height: element.naturalHeight,
        release: () => {},
      })
    })
    element.addEventListener('error', () => {
      URL.revokeObjectURL(url)
      reject(new ImageConversionError('decodeFailed'))
    })

    element.src = url
  })
}

/** An animated GIF decodes as its first frame on either path; deliberate, since a Project is a still picture. */
export async function decodeSource(file: Blob): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    return { drawable: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
  }
  return decodeViaImageElement(file)
}

/** A browser without a 2D context can't read pictures at all; one that can't draw or read this canvas is out of
 * memory for it. */
function drawnPixels(drawable: CanvasImageSource, { width, height }: ImageSize): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new ImageConversionError('decodeFailed')
  try {
    context.imageSmoothingQuality = 'high'
    context.drawImage(drawable, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  } catch {
    throw new ImageConversionError('tooManyPixels')
  }
}

// Read smaller past the limit (readSize). Format and bytes are checked earlier (validateImageFile). Throws only for a
// picture the browser can't open or the device has no memory to draw even smaller.
export const decodeImageFile: DecodeImage = async (file) => {
  let source: DecodedSource
  try {
    source = await decodeSource(file)
  } catch (error) {
    throw error instanceof ImageConversionError ? error : new ImageConversionError('decodeFailed')
  }

  try {
    const { width, height } = source
    if (width === 0 || height === 0) {
      throw new ImageConversionError('decodeFailed')
    }

    const read = readSize({ width, height })
    const pixels = drawnPixels(source.drawable, read)
    const smaller = read.width !== width || read.height !== height
    return { width: read.width, height: read.height, data: pixels.data, ...(smaller && { ownSize: { width, height } }) }
  } finally {
    source.release()
  }
}
