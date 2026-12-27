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

  it('runs the thread down the middle of each numbered bead, where its hole is, clear of its number', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['peyote-zip']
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

  it('points the needle at the bottom of bead 8, beside 7, to start back', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['zip-back']
    expect(labels.map(({ label }) => label)).toEqual(['2', '3', '4', '5', '6', '7', '8'])
    const [seven, eight] = labels.slice(-2).map(({ at }) => at)
    expect(eight!.y).toBe(seven!.y)
    const tip = points(marks.find(({ kind }) => kind === 'needle')!.d).reduce((top, at) => (at.y < top.y ? at : top))
    expect(Math.abs(tip.x - eight!.x)).toBeLessThan(3)
    expect(tip.y).toBeGreaterThan(eight!.y)
  })

  it('ties the knot once, from bead 1 to bead 2, round a thread quieter than the reader’s own', () => {
    const { numbers: labels, marks } = ZIP_FIGURES['half-hitch']
    expect(labels.map(({ label }) => label)).toEqual(['1', '2', '1', '2'])
    expect(marks.filter(({ kind }) => kind === 'knot')).toHaveLength(1)
    // Loose, then tight.
    expect(marks.filter(({ kind, tone }) => kind === 'thread' && tone === 'rest')).toHaveLength(2)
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
