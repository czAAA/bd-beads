// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cropMoved, cropPulled, flipPicture, fullCrop, partFlipped, partTurned, startingWidth, turnPicture, turnPictureBack } from './convertSize'
import type { PixelData } from './imageConversion'

/** A picture whose pixel at (x, y) holds red x, green y, so a moved pixel can be told apart. */
function picture(width: number, height: number): PixelData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set([x, y, 0, 255], (y * width + x) * 4)
    }
  }
  return { width, height, data }
}

function pixel(image: PixelData, x: number, y: number): [number, number] {
  const at = (y * image.width + x) * 4
  return [image.data[at]!, image.data[at + 1]!]
}

describe('startingWidth (tickets 0863, 0889)', () => {
  it('opens at a small piece: the whole-block Width nearest 60', () => {
    expect(startingWidth({ width: 240, height: 160 })).toBe(60)
    expect(startingWidth({ width: 200, height: 100 })).toBe(50)
  })

  it('opens at 60 beads where no whole block is near it', () => {
    expect(startingWidth({ width: 1000, height: 500 })).toBe(60)
  })

  it('opens a picture narrower than 60 px at one bead per pixel', () => {
    expect(startingWidth({ width: 32, height: 16 })).toBe(32)
  })

  it('opens a photo at 60 beads whatever blocks its width has', () => {
    expect(startingWidth({ width: 200, height: 100 }, 'photo')).toBe(60)
  })
})

describe('the part of the picture (ticket 0898)', () => {
  const image = { width: 200, height: 100 }

  it('turns with the picture a quarter turn clockwise, on the same piece of it', () => {
    // The top-left 40 × 20 of a 200 × 100 picture is, turned, the top-right 20 × 40 of a 100 × 200 one.
    expect(partTurned({ x: 0, y: 0, width: 40, height: 20 }, image)).toEqual({ x: 80, y: 0, width: 20, height: 40 })
    expect(partTurned({ x: 50, y: 10, width: 60, height: 30 }, image)).toEqual({ x: 60, y: 50, width: 30, height: 60 })
  })

  it('flips with the picture left to right', () => {
    expect(partFlipped({ x: 0, y: 10, width: 40, height: 20 }, image)).toEqual({ x: 160, y: 10, width: 40, height: 20 })
  })

  it('is the whole picture when nothing is cropped', () => {
    expect(fullCrop(image)).toEqual({ x: 0, y: 0, width: 200, height: 100 })
  })
})

describe('cropPulled (tickets 1340, 1341)', () => {
  const size = { width: 100, height: 80 }
  const crop = { x: 20, y: 10, width: 40, height: 30 }

  it('moves a corner by a pixel delta and leaves the other edges', () => {
    expect(cropPulled(crop, 'bottomRight', 7, -3, size, 8)).toEqual({ x: 20, y: 10, width: 47, height: 27 })
    expect(cropPulled(crop, 'topLeft', -5, 4, size, 8)).toEqual({ x: 15, y: 14, width: 45, height: 26 })
  })

  it('moves an edge on its own axis only', () => {
    expect(cropPulled(crop, 'right', 9, 50, size, 8)).toEqual({ x: 20, y: 10, width: 49, height: 30 })
    expect(cropPulled(crop, 'top', 50, -4, size, 8)).toEqual({ x: 20, y: 6, width: 40, height: 34 })
  })

  it('keeps the part on the picture', () => {
    expect(cropPulled(crop, 'topLeft', -99, -99, size, 8)).toEqual({ x: 0, y: 0, width: 60, height: 40 })
    expect(cropPulled(crop, 'bottomRight', 99, 99, size, 8)).toEqual({ x: 20, y: 10, width: 80, height: 70 })
  })

  it('keeps at least the least pixels a side, fewer only where the picture has fewer', () => {
    expect(cropPulled(crop, 'left', 99, 0, size, 8)).toEqual({ x: 52, y: 10, width: 8, height: 30 })
    expect(cropPulled(crop, 'bottom', 0, -99, size, 8)).toEqual({ x: 20, y: 10, width: 40, height: 8 })
    expect(cropPulled({ x: 0, y: 0, width: 5, height: 5 }, 'right', -9, 0, { width: 5, height: 5 }, 8)).toEqual({ x: 0, y: 0, width: 5, height: 5 })
  })

  it('moves by whole pixels', () => {
    expect(cropPulled(crop, 'right', 2.6, 0, size, 8).width).toBe(43)
  })
})

describe('cropMoved (ticket 1382)', () => {
  const size = { width: 100, height: 80 }
  const crop = { x: 20, y: 10, width: 40, height: 30 }

  it('moves the part by whole pixels and keeps its size', () => {
    expect(cropMoved(crop, 7.4, -3, size)).toEqual({ x: 27, y: 7, width: 40, height: 30 })
  })

  it('stops at the picture’s edges', () => {
    expect(cropMoved(crop, -99, -99, size)).toEqual({ x: 0, y: 0, width: 40, height: 30 })
    expect(cropMoved(crop, 99, 99, size)).toEqual({ x: 60, y: 50, width: 40, height: 30 })
  })
})

describe('turn and flip', () => {
  it('turns the picture a quarter clockwise, swapping its sides', () => {
    const turned = turnPicture(picture(3, 2))
    expect([turned.width, turned.height]).toEqual([2, 3])
    // The bottom-left pixel comes to the top-left, the top-left to the top-right.
    expect(pixel(turned, 0, 0)).toEqual([0, 1])
    expect(pixel(turned, 1, 0)).toEqual([0, 0])
    expect(pixel(turned, 1, 2)).toEqual([2, 0])
  })

  it('flips the picture left to right', () => {
    const flipped = flipPicture(picture(3, 2))
    expect([flipped.width, flipped.height]).toEqual([3, 2])
    expect(pixel(flipped, 0, 0)).toEqual([2, 0])
    expect(pixel(flipped, 2, 1)).toEqual([0, 1])
  })
})

describe('turnPictureBack (ticket 1354)', () => {
  it('turns the picture a quarter counterclockwise: Turn 90° undone', () => {
    const original = picture(3, 2)
    const turned = turnPictureBack(original)
    expect([turned.width, turned.height]).toEqual([2, 3])
    expect(turnPicture(turned)).toEqual(original)
  })
})
