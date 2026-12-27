import { describe, expect, it } from 'vitest'
import { ZIP_FIGURES, type ZipFigure } from './zipFigures'

const FIGURES = Object.entries(ZIP_FIGURES) as [string, ZipFigure][]
const numbers = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number)
const points = (d: string) => numbers(d).flatMap((x, at, all) => (at % 2 ? [] : [{ x, y: all[at + 1]! }]))
/** The longest thread: the run to the needle. */
const run = (figure: ZipFigure) => points(figure.marks.filter(({ kind }) => kind === 'thread').map(({ d }) => d).sort((a, b) => b.length - a.length)[0]!)

describe('the Drawings of "Zip the ends"', () => {
  it('numbers the beads 1 to 7, the first the one the thread comes out of', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['peyote-zip']
    expect(labels.map(({ label }) => label)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    // Once open, once pulled together.
    expect(marks.filter(({ color }) => color === 'this-one')).toHaveLength(2)
  })

  it('runs the thread down the middle of each numbered bead, where its hole is, clear of its number', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['peyote-zip']
    const beads = marks.filter(({ kind }) => kind === 'body').map(({ d }) => {
      const [xs, ys] = [points(d).map(({ x }) => x), points(d).map(({ y }) => y)]
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
    })
    for (const { label, at } of labels) {
      const bead = beads.find(({ left, right, top, bottom }) => at.x > left && at.x < right && at.y > top && at.y < bottom)!
      const middle = (bead.left + bead.right) / 2
      const inside = run(ZIP_FIGURES['peyote-zip']).filter(({ x, y }) => y > bead.top && y < bead.bottom && x > bead.left && x < bead.right)
      expect(inside.some(({ x }) => Math.abs(x - middle) < 1.5), label).toBe(true)
      expect(inside.every(({ x }) => Math.abs(x - at.x) > 8), label).toBe(true)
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
