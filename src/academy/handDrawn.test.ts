import { describe, expect, it } from 'vitest'
import { hatching, overshoots, sketchOutline, smoothPath, wobblyLine } from './handDrawn'

const SQUARE = [
  { x: 0, y: 0 },
  { x: 20, y: 0 },
  { x: 20, y: 20 },
  { x: 0, y: 20 },
]
const EDGES = SQUARE.map((corner, at) => [SQUARE[(at + 3) % 4]!, corner] as const)
/** The numbers a path's data holds, in order. */
const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe('the HandDrawn style (ticket 1394)', () => {
  it('wavers the same way for the same seed, and its own way for another', () => {
    expect(sketchOutline(SQUARE, 5)).toBe(sketchOutline(SQUARE, 5))
    expect(sketchOutline(SQUARE, 5)).not.toBe(sketchOutline(SQUARE, 6))
  })

  it('draws an outline that doesn’t close, stopping about 3.5px short of where it began', () => {
    const path = sketchOutline(SQUARE, 3)
    expect(path).not.toMatch(/Z$/)
    const all = numbers(path)
    const [startX, startY, endX, endY] = [all[0]!, all[1]!, all.at(-2)!, all.at(-1)!]
    expect(Math.hypot(endX - startX, endY - startY)).toBeGreaterThan(2.5)
    expect(Math.hypot(endX - startX, endY - startY)).toBeLessThan(5)
  })

  it('nudges each key point by at most 0.6px', () => {
    const start = numbers(sketchOutline(SQUARE, 8)).slice(0, 2)
    expect(Math.abs(start[0]!)).toBeLessThanOrEqual(0.6)
    expect(Math.abs(start[1]!)).toBeLessThanOrEqual(0.6)
  })

  it('overshoots two or three corners by 4 to 5px', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const strokes = overshoots(EDGES, seed)
      expect(strokes.length).toBeGreaterThanOrEqual(2)
      expect(strokes.length).toBeLessThanOrEqual(3)
    }
    // The top edge's stroke into its right corner runs past x = 20.
    const [past] = overshoots([[SQUARE[0]!, SQUARE[1]!]], 1).map((stroke) => numbers(stroke)[2]!)
    expect(past! - 20).toBeGreaterThanOrEqual(4)
    expect(past! - 20).toBeLessThanOrEqual(5)
  })

  it('hatches with 4 to 6 strokes, each leaning from vertical', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const strokes = hatching(20, 0, 10, seed).split('M').filter(Boolean)
      expect(strokes.length).toBeGreaterThanOrEqual(4)
      expect(strokes.length).toBeLessThanOrEqual(6)
      for (const stroke of strokes) {
        const [x1, y1, x2, y2] = numbers(stroke)
        const lean = (Math.atan2(Math.abs(x1! - x2!), Math.abs(y2! - y1!)) * 180) / Math.PI
        expect(lean).toBeGreaterThan(18)
        expect(lean).toBeLessThan(22)
      }
    }
  })

  it('smooths through every point as curves, and wobbles a line by at most its amplitude', () => {
    expect(smoothPath(SQUARE, true)).toMatch(/^M0 0C.*Z$/)
    expect(smoothPath(SQUARE).match(/C/g)).toHaveLength(3)
    const ends = numbers(wobblyLine([{ x: 0, y: 6 }, { x: 100, y: 6 }], 4, 1.5))
    expect(Math.abs(ends[1]! - 6)).toBeLessThanOrEqual(1.5)
  })
})
