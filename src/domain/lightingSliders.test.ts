import { describe, expect, it } from 'vitest'
import { toOklab } from './color'
import type { PixelData } from './imageConversion'
import { litPicture, SLIDERS_AT_REST } from './lightingSliders'
import { drawPicture as picture } from '../testUtils/samplerPictures'

const pixel = (image: PixelData, x: number, y: number) => {
  const at = (y * image.width + x) * 4
  return { r: image.data[at]!, g: image.data[at + 1]!, b: image.data[at + 2]!, a: image.data[at + 3]! }
}
const chroma = (color: { r: number; g: number; b: number }) => Math.hypot(toOklab(color).a, toOklab(color).b)

describe('Brightness, Contrast and Saturation (ticket 0908, ConvertImage card DS-3)', () => {
  const sliders = (moved: Partial<typeof SLIDERS_AT_REST>) => ({ ...SLIDERS_AT_REST, ...moved })
  const colorful = picture(20, 10, (x, y) => (y === 0 ? [12, 2, 4, 255] : [40 + x * 8, 200 - y * 12, 90 + x * 3, x === 0 ? 0 : 255]))

  it('at rest change nothing, byte for byte', () => {
    expect(Array.from(litPicture(colorful, SLIDERS_AT_REST).data)).toEqual(Array.from(colorful.data))
  })

  it('Brightness lightens and darkens the middle, black staying black and white white', () => {
    const grey = picture(3, 1, (x) => [[0, 0, 0], [128, 128, 128], [255, 255, 255]][x]!.concat(255) as [number, number, number, number])
    const lighter = litPicture(grey, sliders({ brightness: 25 }))
    const darker = litPicture(grey, sliders({ brightness: -25 }))
    expect(pixel(lighter, 1, 0).r).toBeGreaterThan(150)
    expect(pixel(darker, 1, 0).r).toBeLessThan(105)
    for (const image of [lighter, darker]) {
      expect(pixel(image, 0, 0).r).toBe(0)
      expect(pixel(image, 2, 0).r).toBe(255)
    }
  })

  it('Contrast pulls the greys apart or together round the middle', () => {
    const greys = picture(2, 1, (x) => (x === 0 ? [96, 96, 96, 255] : [160, 160, 160, 255]))
    const spread = (image: PixelData) => pixel(image, 1, 0).r - pixel(image, 0, 0).r
    expect(spread(litPicture(greys, sliders({ contrast: 50 })))).toBeGreaterThan(100)
    expect(spread(litPicture(greys, sliders({ contrast: -50 })))).toBeLessThan(40)
  })

  it('Saturation makes colors greyer down to grey at its end, or brighter, a grey staying grey', () => {
    const rose = picture(2, 1, (x) => (x === 0 ? [180, 110, 120, 255] : [120, 120, 120, 255]))
    const grey = pixel(litPicture(rose, sliders({ saturation: -50 })), 0, 0)
    expect(grey.r).toBe(grey.g)
    expect(grey.g).toBe(grey.b)
    const brighter = litPicture(rose, sliders({ saturation: 30 }))
    expect(chroma(pixel(brighter, 0, 0))).toBeGreaterThan(chroma(pixel(rose, 0, 0)) * 1.3)
    expect(pixel(brighter, 1, 0)).toEqual(pixel(rose, 1, 0))
  })

  it('keep every pixel’s transparency', () => {
    expect(pixel(litPicture(colorful, sliders({ brightness: 20, saturation: 20 })), 0, 3).a).toBe(0)
  })
})
