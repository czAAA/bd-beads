import { describe, expect, it } from 'vitest'
import { CLASP_FIGURES } from './claspFigures'
import type { ZipFigure } from './zipFigures'

const FIGURES = Object.entries(CLASP_FIGURES) as [string, ZipFigure][]
const points = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }))
const labels = (figure: ZipFigure) => figure.numbers.map(({ label }) => label)

describe('the Drawings of "Add a clasp"', () => {
  it('numbers the beads as the steps name them', () => {
    expect(labels(CLASP_FIGURES['slide-first'])).toEqual(['1'])
    expect(labels(CLASP_FIGURES['slide-next'])).toEqual(['1', '2', '3'])
    expect(labels(CLASP_FIGURES['slide-clasp'])).toEqual(['1', '2', '3', '4', '5'])
    expect(labels(CLASP_FIGURES['toggle-clasp'])).toEqual(['1', '2', '3', '4', '5'])
    expect(labels(CLASP_FIGURES['clasp-button'])).toEqual(['1', '2', '3', '4', '5'])
    expect(labels(CLASP_FIGURES['clasp-loop'])).toEqual(['1', '2'])
  })

  it('has one "this one" bead in each Drawing with a thread, and none in a kind’s own', () => {
    for (const [name, { marks }] of FIGURES) {
      expect(marks.filter(({ color }) => color === 'this-one'), name).toHaveLength(name.endsWith('-kind') ? 0 : 1)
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
