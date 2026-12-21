import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BEAD_SKETCHES, bandBead, through } from './beadSketch'
import { DELICA_BOX, type Point } from './handDrawn'

const SKETCHES = Object.entries(BEAD_SKETCHES)

describe('the HandDrawn steps of weaving and finishing (ticket 1401)', () => {
  it('lays a peyote band’s beads side by side, each half a bead above or below its neighbour', () => {
    const origin = { x: 10, y: 100 }
    const [first, next] = [bandBead(origin, 0, 0), bandBead(origin, 1, 1)]
    // 46px apart: the 38px bead and an 8px gap where the thread shows (HandDrawn card, One pen).
    expect(next.x - first.x).toBe(46)
    expect(first.y - next.y).toBeCloseTo((DELICA_BOX.height - 6) / 2)
  })

  it('threads a bead through its hole, at its middle height, either way', () => {
    const at = { x: 0, y: 0 }
    const [enter, leave] = through(at, 'right')
    expect(enter!.y).toBe(DELICA_BOX.height / 2)
    expect(leave!.x).toBeGreaterThan(enter!.x)
    expect(through(at, 'left')).toEqual([leave, enter])
  })

  // HandDrawn card, Drawings: one pen, three bead roles, at most one "this one".
  it('has at most one "this one" bead in a Drawing', () => {
    const many = SKETCHES.filter(([, sketch]) => sketch.beads.filter((bead) => bead.color === 'this-one').length > 1).map(([name]) => name)
    expect(many).toEqual([])
  })

  it('shows the thread 6px into each bead it runs through, at both ends', () => {
    const sketch = BEAD_SKETCHES['peyote-first-string']
    const [start, end] = through(sketch.beads[1]!.at, 'right') as [Point, Point]
    const shown = sketch.front.filter((stroke) => stroke.kind === 'thread' && stroke.wobble === 0).map((stroke) => stroke.points)
    expect(shown).toContainEqual([start, { x: start.x + 6, y: start.y }])
    expect(shown).toContainEqual([end, { x: end.x - 6, y: end.y }])
  })

  it('ends a thread 76px past its last bead at the needle’s eye', () => {
    const sketch = BEAD_SKETCHES['peyote-first-string']
    const [thread] = sketch.back
    const points = thread!.points
    const last = through(sketch.beads.at(-1)!.at, 'right')[1]!
    expect(points.at(-1)!.x - last.x).toBeCloseTo(76)
  })

  it('keeps every bead inside its sketch’s box, and the sketch within the Drawing’s 720px', () => {
    const outside = SKETCHES.flatMap(([name, sketch]) =>
      sketch.beads.filter(({ at }) => at.x < 0 || at.y < 0 || at.x + DELICA_BOX.width > sketch.width || at.y + DELICA_BOX.height > sketch.height).map(({ at }) => `${name} ${at.x},${at.y}`),
    )
    expect(outside).toEqual([])
    expect(SKETCHES.filter(([, sketch]) => sketch.width > 720).map(([name]) => name)).toEqual([])
  })

  // An `ink` thread disappears into the bead outlines (HandDrawn card, Thread).
  it.each(['BeadSketch.vue', 'NeedleThroughBead.vue'])('draws the thread of %s in the Drawing’s thread color, never in ink', (file) => {
    const source = readFileSync(resolve(__dirname, file), 'utf8')
    const rule = /__thread \{([^}]*)\}/.exec(source)![1]!
    expect(rule).toContain('stroke: var(--drawing-thread);')
    expect(rule).toContain('stroke-width: var(--drawing-thread-width);')
  })
})
