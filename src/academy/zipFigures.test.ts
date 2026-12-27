import { describe, expect, it } from 'vitest'
import { ZIP_FIGURES, type ZipFigure } from './zipFigures'

const FIGURES = Object.entries(ZIP_FIGURES) as [string, ZipFigure][]
const numbers = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number)
const points = (d: string) => numbers(d).flatMap((x, at, all) => (at % 2 ? [] : [{ x, y: all[at + 1]! }]))
describe('the Drawings of "Zip the ends"', () => {
  it('numbers the beads 1 to 7, the first the one the thread comes out of', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['peyote-zip']
    expect(labels.map(({ label }) => label)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    // Once open, once pulled together.
    expect(marks.filter(({ color }) => color === 'this-one')).toHaveLength(2)
  })

  it('numbers the way back on from 7, two numbers to each bead of the join, and the hidden end on from 14', () => {
    const labels = (name: keyof typeof ZIP_FIGURES) => ZIP_FIGURES[name].numbers.map(({ label }) => Number(label)).sort((a, b) => a - b)
    expect(labels('zip-back')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
    expect((ZIP_FIGURES['zip-back'] as ZipFigure).numbers.filter(({ quiet }) => quiet).map(({ label }) => label)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(labels('hide-thread')).toEqual([14, 15, 16, 17, 18, 19, 20, 21])
  })

  it.each(['peyote-zip', 'hide-thread'] as const)('runs the thread of %s down the middle of each numbered bead, where its hole is, clear of its number', (name) => {
    const { numbers: labels, marks } = ZIP_FIGURES[name]
    const boxes = (kind: string) => marks.filter((mark) => mark.kind === kind).map(({ d }) => {
      const [xs, ys] = [points(d).map(({ x }) => x), points(d).map(({ y }) => y)]
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
    })
    for (const { label, at } of labels) {
      const bead = boxes('body').find(({ left, right, top, bottom }) => at.x > left && at.x < right && at.y > top && at.y < bottom)!
      const inside = boxes('casing').find(({ left, top, bottom }) => left > bead.left && left < bead.right && top > bead.top && bottom < bead.bottom)!
      expect(inside.right, label).toBeCloseTo(inside.left)
      expect(Math.abs(inside.left - (bead.left + bead.right) / 2), label).toBeLessThan(1.5)
      expect(Math.abs(inside.left - at.x), label).toBeGreaterThan(8)
    }
  })

  it('keeps everything inside the picture, so a card or a phone cuts nothing', () => {
    for (const [name, { width, height, marks }] of FIGURES) {
      const all = marks.flatMap(({ d }) => points(d))
      expect(Math.min(...all.map(({ x }) => x)), name).toBeGreaterThanOrEqual(0)
      expect(Math.min(...all.map(({ y }) => y)), name).toBeGreaterThanOrEqual(0)
      expect(Math.max(...all.map(({ x }) => x)), name).toBeLessThanOrEqual(width)
      expect(Math.max(...all.map(({ y }) => y)), name).toBeLessThanOrEqual(height)
    }
  })
})
