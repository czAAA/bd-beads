import { describe, expect, it } from 'vitest'
import { toHex } from '../../domain/color'
import {
  centrePixelBeads,
  convertAt,
  distanceTo,
  loneBeads,
  photoPicture,
  photoRegionAt,
  PHOTO_BACKGROUND,
  PHOTO_BOX,
  PHOTO_DISC,
  PHOTO_SIZE,
  PIXEL_ART,
  PIXEL_ART_PALETTE,
  pixelArtPicture,
  previewBeads,
  transparentPicture,
  drawPicture,
  type Enlargement,
} from '../../testUtils/samplerPictures'

// The sampler's reference suite (ticket 0888, spec 0761): synthetic pictures only, each converted at rest through the
// wizard's state and checked for what the maker would see. The sampler's threshold changes only with this green.

describe('Convert image sampling: pixel art', () => {
  const expected = PIXEL_ART.map((line) => line.map((index) => toHex(PIXEL_ART_PALETTE[index]!)))

  it('is exactly the pixel grid on a mark', async () => {
    const wizard = await convertAt(pixelArtPicture(32), 8)

    expect(wizard.gridWidth.value).toBe(4)
    expect(previewBeads(wizard)).toEqual(expected)
  })

  // Ticket 0762's first limit: between marks it could miss at 2.1 to 2.25 picture pixels a bead. Every size from 2 to
  // 8 pixels a cell, an eighth of a pixel apart, either way of enlarging.
  const sizes = Array.from({ length: 49 }, (_size, at) => 16 + at)
  it.each<Enlargement>(['round', 'floor'])('is exactly the pixel grid between marks, each cell 2 to 8 pixels, enlarged by %s', async (enlargement) => {
    const missed: number[] = []
    for (const size of sizes) {
      const wizard = await convertAt(pixelArtPicture(size, enlargement), 8)
      if (JSON.stringify(previewBeads(wizard)) !== JSON.stringify(expected)) missed.push(size)
    }

    expect(missed).toEqual([])
  })
})

describe('Convert image sampling: photos', () => {
  const photo = photoPicture()
  const PER = 6
  const WIDTH = PHOTO_SIZE / PER
  /** The beads whose whole area is one region: that region's color. */
  const inside = Array.from({ length: WIDTH }, (_row, row) =>
    Array.from({ length: WIDTH }, (_column, column) => {
      const corners = [
        photoRegionAt(column * PER, row * PER),
        photoRegionAt(column * PER + PER - 1, row * PER),
        photoRegionAt(column * PER, row * PER + PER - 1),
        photoRegionAt(column * PER + PER - 1, row * PER + PER - 1),
      ]
      return corners.every((corner) => corner === corners[0]) ? corners[0] : undefined
    }),
  )

  it('has fewer lone beads than the centre pixels have, matched to the same colors', async () => {
    const wizard = await convertAt(photo, WIDTH)
    const centre = loneBeads(centrePixelBeads(wizard))
    const area = loneBeads(previewBeads(wizard))

    expect(centre).toBeGreaterThan(40)
    expect(area).toBeLessThan(centre / 4)
  })

  it('gives each region a color close to its own', async () => {
    const grid = previewBeads(await convertAt(photo, WIDTH))

    for (const region of [PHOTO_BACKGROUND, PHOTO_DISC, PHOTO_BOX]) {
      const counts = new Map<string, number>()
      inside.forEach((line, row) =>
        line.forEach((at, column) => {
          if (at === region) counts.set(grid[row]![column]!, (counts.get(grid[row]![column]!) ?? 0) + 1)
        }),
      )
      const [mostly] = [...counts].sort((one, other) => other[1] - one[1])[0]!
      expect(distanceTo(mostly, region)).toBeLessThan(0.03)
    }
  })
})

describe('Convert image sampling: transparency', () => {
  it('leaves the beads empty where the picture is transparent, as before', async () => {
    const grid = previewBeads(await convertAt(transparentPicture(), 10))

    for (const line of grid) {
      expect(line.slice(0, 5)).toEqual([undefined, undefined, undefined, undefined, undefined])
      expect(line.slice(5)).toEqual(Array(5).fill('#dc1e28'))
    }
  })
})

describe('Convert image sampling: a moving handle', () => {
  it('shows each bead’s centre pixel while a handle moves, and its area at rest', async () => {
    // Red on the left with a white pixel at each 4 px bead's centre, white on the right.
    const picture = drawPicture(40, 40, (x, y) => (x < 20 && (x % 4 !== 2 || y % 4 !== 2) ? [220, 30, 40] : [255, 255, 255]))
    const wizard = await convertAt(picture, 10)
    expect(previewBeads(wizard)[0]![0]).toBe('#dc1e28')

    expect(centrePixelBeads(wizard)[0]![0]).toBe('#ffffff')
    expect(previewBeads(wizard)[0]![0]).toBe('#dc1e28')
  })
})
