import type { PixelData } from './imageConversion'

/** The Lighting popover's sliders (ticket 0908, ConvertImage card DS-3): set by hand, the one change Convert image makes
 * to a picture's colors before it becomes beads. */
export type LightingSlider = 'brightness' | 'contrast' | 'saturation'
export const LIGHTING_SLIDERS: readonly LightingSlider[] = ['brightness', 'contrast', 'saturation']
export type LightingSliders = Readonly<Record<LightingSlider, number>>
/** Each slider's ends, and its middle, which changes nothing. */
export const LIGHTING_SLIDER_LEAST = -50
export const LIGHTING_SLIDER_MOST = 50
export const SLIDERS_AT_REST: LightingSliders = { brightness: 0, contrast: 0, saturation: 0 }
/** Whether every slider stands at its middle. */
export const slidersAtRest = (sliders: LightingSliders) => LIGHTING_SLIDERS.every((name) => sliders[name] === 0)

/** Brightness and Contrast as one table, 0 to 255 in and out, the same for each channel: Brightness bends the middle
 * (a gamma from 2 to 0.5 over the slider), black and white kept; Contrast then scales the distance from the middle grey,
 * halved to doubled. */
function toneTable({ brightness, contrast }: LightingSliders): Uint8ClampedArray {
  const gamma = 2 ** (-brightness / LIGHTING_SLIDER_MOST)
  const scale = 2 ** (contrast / LIGHTING_SLIDER_MOST)
  const table = new Uint8ClampedArray(256)
  for (let value = 0; value < 256; value += 1) table[value] = Math.round(255 * (0.5 + ((value / 255) ** gamma - 0.5) * scale))
  return table
}

/** The picture through the sliders: a new picture of the same size, each pixel's transparency kept. What the beads are
 * sampled from (and Compare shows), so the found colors and counts follow. Sliders at rest add nothing, so the picture
 * comes out exactly as it went in. */
export function litPicture(picture: PixelData, sliders: LightingSliders = SLIDERS_AT_REST): PixelData {
  const data = Uint8ClampedArray.from(picture.data)
  if (!slidersAtRest(sliders)) adjust(data, toneTable(sliders), 1 + sliders.saturation / LIGHTING_SLIDER_MOST)
  return { width: picture.width, height: picture.height, data }
}

/** Every pixel through the sliders, in place: the tone table, then its distance from its own grey scaled by Saturation.
 * The grey is `luma`'s, written out with no color object, as it runs on every step of a drag over the whole picture. */
function adjust(data: Uint8ClampedArray, tone: Uint8ClampedArray, saturation: number): void {
  for (let index = 0; index < data.length; index += 4) {
    const red = tone[data[index]!]!
    const green = tone[data[index + 1]!]!
    const blue = tone[data[index + 2]!]!
    if (saturation === 1) {
      data[index] = red
      data[index + 1] = green
      data[index + 2] = blue
      continue
    }
    const grey = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    data[index] = Math.round(grey + (red - grey) * saturation)
    data[index + 1] = Math.round(grey + (green - grey) * saturation)
    data[index + 2] = Math.round(grey + (blue - grey) * saturation)
  }
}
