import { describe, expect, it } from 'vitest'
import { drawConvertGrid } from './convertGrid'

/** The grid drawn alone on a clear canvas, its first bead's corner at 40, 40; reads one pixel's opacity. */
function drawn(bead: number, beads: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 200
  canvas.height = 200
  const context = canvas.getContext('2d')!
  context.translate(40, 40)
  drawConvertGrid(context, {
    weave: { technique: 'loom' },
    cell: { width: bead, height: bead },
    offset: { x: 0, y: 0 },
    columns: beads,
    rows: beads,
    roundness: 0,
    pixelRatio: 1,
    colors: { canvas: '#000000', ink: '#ffffff', gapAlpha: 0.9, edgeAlpha: 0.7 },
    edge: 1.5,
  })
  return (x: number, y: number) => context.getImageData(40 + x, 40 + y, 1, 1).data[3]!
}

describe('drawConvertGrid (ConvertImage card, Step 3)', () => {
  it('draws only the gaps over the picture, and filled beads three past it', () => {
    const alpha = drawn(20, 4)
    expect(alpha(10, 10)).toBe(0)
    expect(alpha(20, 10)).toBeGreaterThan(150)
    expect(alpha(-10, 10)).toBe(255)
    expect(alpha(80 + 50, 10)).toBe(255)
  })

  it('draws beads too small to read in blocks of 8', () => {
    const alpha = drawn(2, 40)
    // No gap between two beads, one between two blocks.
    expect(alpha(8, 8)).toBe(0)
    expect(alpha(16, 8)).toBeGreaterThan(150)
  })
})
