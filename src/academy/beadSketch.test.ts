import { describe, expect, it } from 'vitest'
import { BEAD_SKETCHES, bandBead, through } from './beadSketch'
import { DRAWINGS } from './drawings'
import { DELICA_BOX } from './handDrawn'

const SKETCHES = Object.entries(BEAD_SKETCHES)

describe('the HandDrawn steps of weaving and finishing (ticket 1401)', () => {
  it('lays a peyote band’s beads side by side, each half a bead above or below its neighbour', () => {
    const origin = { x: 10, y: 100 }
    const [first, next] = [bandBead(origin, 0, 0), bandBead(origin, 1, 1)]
    expect(next.x - first.x).toBeLessThanOrEqual(DELICA_BOX.width)
    expect(first.y - next.y).toBeCloseTo((DELICA_BOX.height - 6) / 2)
  })

  it('threads a bead through its hole, at its middle height, either way', () => {
    const at = { x: 0, y: 0 }
    const [enter, leave] = through(at, 'right')
    expect(enter!.y).toBe(DELICA_BOX.height / 2)
    expect(leave!.x).toBeGreaterThan(enter!.x)
    expect(through(at, 'left')).toEqual([leave, enter])
  })

  it('is a drawing an Article can name, each sketch by its own name', () => {
    expect(SKETCHES.filter(([name]) => !(name in DRAWINGS))).toEqual([])
  })

  // HandDrawn card, No two the same: each drawing its own seed and a tilt within ±3°.
  it('gives every sketch its own seed, and every sketch and bead a tilt within ±3°', () => {
    const seeds = SKETCHES.map(([, sketch]) => sketch.seed)
    expect(new Set(seeds).size).toBe(seeds.length)
    const tilts = SKETCHES.flatMap(([, sketch]) => [sketch.tilt, ...sketch.beads.map((bead) => bead.tilt)])
    expect(tilts.filter((tilt) => Math.abs(tilt) > 3)).toEqual([])
  })

  // Every bead's seed is its sketch's plus its place, so sketches far enough apart never share one.
  it('keeps every bead’s seed apart from every other sketch’s', () => {
    const seeds = SKETCHES.flatMap(([, sketch]) => sketch.beads.map((_, at) => sketch.seed + at))
    expect(new Set(seeds).size).toBe(seeds.length)
  })

  it('keeps every bead inside its sketch’s box, and the sketch narrow enough for a phone', () => {
    const outside = SKETCHES.flatMap(([name, sketch]) =>
      sketch.beads.filter(({ at }) => at.x < 0 || at.y < 0 || at.x + DELICA_BOX.width > sketch.width || at.y + DELICA_BOX.height > sketch.height).map(({ at }) => `${name} ${at.x},${at.y}`),
    )
    expect(outside).toEqual([])
    expect(SKETCHES.filter(([, sketch]) => sketch.width > 340).map(([name]) => name)).toEqual([])
  })
})
