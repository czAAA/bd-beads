import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BEAD_SKETCHES, MAX_LOOPS, MAX_NUMBERED, bandBead, sequenceOf, through, type BeadSketchLayout } from './beadSketch'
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
    const sketch = BEAD_SKETCHES['peyote-zip']
    const [start, end] = through(sketch.loops![0]!.beads[0]!.at, 'right') as [Point, Point]
    const shown = sketch.front.filter((stroke) => stroke.kind === 'thread' && stroke.wobble === 0).map((stroke) => stroke.points)
    expect(shown).toContainEqual([start, { x: start.x + 6, y: start.y }])
    expect(shown).toContainEqual([end, { x: end.x - 6, y: end.y }])
  })

  it('ends a thread 76px past its last bead at the needle’s eye', () => {
    const sketch = BEAD_SKETCHES['peyote-first-string']
    const points = sketch.over!.at(-1)!.points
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

// HandDrawn card, Drawings › Sequence numbers (ticket 1423).
describe('the sequence a sketch’s loops draw', () => {
  const WITH_LOOPS = SKETCHES.filter(([, sketch]) => sketch.loops)
  const bead = (x: number, y = 0) => ({ at: { x, y }, color: 'base' as const })

  it('numbers each bead by the needle’s first pass, a bead passed again keeping its number', () => {
    const [a, b, c, d] = [bead(0), bead(60), bead(120), bead(180)] as [ReturnType<typeof bead>, ReturnType<typeof bead>, ReturnType<typeof bead>, ReturnType<typeof bead>]
    const unused = bead(240)
    const layout: BeadSketchLayout = {
      width: 300, height: 100, seed: 1, back: [], front: [], beads: [a, b, c, d, unused],
      loops: [{ beads: [a, b, c], direction: 'right' }, { beads: [d, c, a], direction: 'left' }],
    }
    const { numbers, loops } = sequenceOf(layout)
    // a, b, c, d are 1 to 4 whatever the second loop passes again; the bead in no loop has none.
    expect(numbers.map(({ label }) => label)).toEqual(['1', '2', '3', '4'])
    expect(numbers.map(({ at }) => at.x)).toEqual([a, b, c, d].map(({ at }) => at.x + DELICA_BOX.width / 2 + 1.4))
    expect(loops.map(({ label }) => label)).toEqual(['1', '2'])
  })

  it('says no number for a sketch without loops, and refuses a loop through a bead the sketch lacks', () => {
    expect(sequenceOf({ width: 10, height: 10, seed: 1, back: [], front: [], beads: [bead(0)] })).toEqual({ numbers: [], loops: [] })
    const stray = bead(0)
    expect(() => sequenceOf({ width: 10, height: 10, seed: 1, back: [], front: [], beads: [], loops: [{ beads: [stray], direction: 'right' }] })).toThrow()
  })

  it('numbers "How to weave a peyote band" row 3 as the card draws it: 1 to 6 strung, 7, 8, 9 picked up, back through 5, 3 and 1', () => {
    const sketch = BEAD_SKETCHES['peyote-row-three']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    const order = sketch.loops!.map((loop) => loop.beads.map((one) => numbers[firsts.indexOf(one)]!.label))
    expect(order).toEqual([['1', '2', '3', '4', '5', '6'], ['7', '5', '8', '3', '9', '1']])
  })

  it('goes in row 4 through every bead of row 3, from the last one woven, a new bead before each', () => {
    const sketch = BEAD_SKETCHES['peyote-row-four']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    expect(sketch.loops!.at(-1)!.beads.map((one) => numbers[firsts.indexOf(one)]!.label)).toEqual(['10', '9', '11', '8', '12', '7'])
  })

  // Seven wide, row 3 ends on bead 11 with none left to go through (Miyuki's odd count guide).
  it('numbers an odd band’s row 3 with four new beads, and goes back through the last of them', () => {
    const sketch = BEAD_SKETCHES['peyote-odd-row-three']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    const run = sketch.loops!.at(-1)!.beads
    expect(run.map((one) => numbers[firsts.indexOf(one)]!.label)).toEqual(['8', '6', '9', '4', '10', '2', '11'])
    const [enter, leave] = through(run.at(-1)!.at, 'right') as [Point, Point]
    const threads = sketch.over!.flatMap((stroke) => stroke.points)
    const back = threads.findIndex((point, index) => point.x === enter.x && threads[index + 1]?.x === leave.x)
    expect(back).toBeGreaterThan(threads.findIndex((point) => point.x === leave.x))
  })

  it('fills an odd band’s three gaps in row 4: 12 to 14, through row 3’s 10, 9 and 8', () => {
    const sketch = BEAD_SKETCHES['peyote-odd-row-four']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    expect(sketch.loops!.at(-1)!.beads.map((one) => numbers[firsts.indexOf(one)]!.label)).toEqual(['12', '10', '13', '9', '14', '8'])
  })

  it('carries the count on where a Drawing says so: an odd band’s row 5 is 15 to 18, through row 4’s 14, 13 and 12', () => {
    const sketch = BEAD_SKETCHES['peyote-odd-edge']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    expect(sketch.loops!.at(-1)!.beads.map((one) => numbers[firsts.indexOf(one)]!.label)).toEqual(['15', '14', '16', '13', '17', '12', '18'])
  })

  // The thread the Drawing is about lies whole over its beads, so nothing else of it is drawn there.
  it('sets the number of a bead under the thread drawn over it, and draws no thread ends or crossings on the beads', () => {
    const sketch = BEAD_SKETCHES['peyote-row-three']
    const { numbers } = sequenceOf(sketch)
    const first = sketch.loops![0]!.beads[0]!
    expect(numbers[0]!.at.y).toBeGreaterThan(first.at.y + DELICA_BOX.height / 2 + 8)
    expect(numbers[0]!.at.y).toBeLessThan(first.at.y + DELICA_BOX.height - DELICA_BOX.inset - 5)
    // The needle's own tail is the one thread left.
    expect(sketch.front.filter((stroke) => stroke.kind === 'thread')).toHaveLength(1)
  })

  it('numbers "Add a clasp" 1 to 5: the sewn loop’s bead, the one below, the next looped bead, then two more to the one to sew', () => {
    const sketch = BEAD_SKETCHES['slide-clasp']
    const firsts = [...new Set(sketch.loops!.flatMap((loop) => loop.beads))]
    const { numbers } = sequenceOf(sketch)
    const label = (one: (typeof firsts)[number]) => numbers[firsts.indexOf(one)]!.label
    expect(sketch.loops!.map((loop) => loop.beads.map(label))).toEqual([['1', '2', '3'], ['4', '5']])
  })

  it('makes the bead "Add a clasp" ends on, and only that one, the "this one" bead', () => {
    const sketch = BEAD_SKETCHES['slide-clasp']
    expect(sketch.beads.filter((one) => one.color === 'this-one')).toEqual([sketch.loops!.at(-1)!.beads.at(-1)])
  })

  it('numbers "Zip the ends" 1 to 6 along its one zigzag', () => {
    const sketch = BEAD_SKETCHES['peyote-zip']
    expect(sketch.loops!.length).toBe(1)
    expect(sequenceOf(sketch).numbers.map(({ label }) => label)).toEqual(['1', '2', '3', '4', '5', '6'])
  })

  it('gives every loop one arrowhead on its thread, along its way and about 9px long', () => {
    for (const [name, sketch] of WITH_LOOPS) {
      const { loops } = sequenceOf(sketch)
      expect(loops, name).toHaveLength(sketch.loops!.length)
      loops.forEach(({ arrow }, at) => {
        const way = sketch.loops![at]!.direction === 'right' ? 1 : -1
        const [, , tip] = arrow as [Point, Point, Point]
        expect(Math.sign(tip.x - arrow[0]!.x), name).toBe(way)
        expect(Math.abs(tip.x - arrow[0]!.x), name).toBeCloseTo(9)
        // On the thread: its base is where the loop’s first bead is entered.
        expect(arrow[0]!.x, name).toBeCloseTo(through(sketch.loops![at]!.beads[0]!.at, sketch.loops![at]!.direction)[0]!.x)
      })
    }
  })

  it('shows two threads through a bead passed twice: dashed between 6px solid ends, 6px above and below the hole', () => {
    const sketch = BEAD_SKETCHES['peyote-next-bead']
    const twice = sketch.loops![0]!.beads[0]!
    const [start] = through(twice.at, 'right') as [Point, Point]
    const lines = sketch.front.filter((stroke) => stroke.kind === 'thread' && stroke.points[0]!.x >= start.x && stroke.points[0]!.x < start.x + 40 && Math.abs(stroke.points[0]!.y - start.y) === 6)
    // Two passes, each solid, dashed, solid: the earlier loop below the hole, the later above.
    expect(lines.map((stroke) => stroke.kind === 'thread' && stroke.dashed === true)).toEqual([false, true, false, false, true, false])
    const [lower, upper] = [lines.filter((stroke) => stroke.points[0]!.y === start.y + 6), lines.filter((stroke) => stroke.points[0]!.y === start.y - 6)]
    expect([lower.length, upper.length]).toEqual([3, 3])
    expect(lower[0]!.points).toEqual([{ x: start.x, y: start.y + 6 }, { x: start.x + 6, y: start.y + 6 }])
    // That bead has no single thread end left over it.
    expect(sketch.front.some((stroke) => stroke.kind === 'thread' && stroke.points[0]!.x === start.x && stroke.points[0]!.y === start.y)).toBe(false)
  })

  it('keeps each loop’s number off every bead, and its thread through the loop’s beads in the loop’s way', () => {
    for (const [name, sketch] of WITH_LOOPS) {
      for (const { at, label } of sequenceOf(sketch).loops) {
        const onBead = sketch.beads.some((one) => at.x > one.at.x + 3 && at.x < one.at.x + 41 && at.y > one.at.y + 3 && at.y < one.at.y + 49)
        expect(onBead, `${name} loop ${label}`).toBe(false)
      }
      const path = [...sketch.back, ...(sketch.over ?? [])].flatMap((stroke) => (stroke.kind === 'thread' ? stroke.points : []))
      for (const loop of sketch.loops!) {
        const runs = loop.beads.map((one) => through(one.at, loop.direction))
        // Each bead's hole is run along in the loop's way, in the loop's order.
        const found = runs.map(([enter, leave]) => path.findIndex((point, index) => Math.abs(point.x - enter!.x) < 0.01 && Math.abs(point.y - enter!.y) < 0.01 && Math.abs(path[index + 1]?.x - leave!.x) < 0.01))
        expect(found.every((index) => index >= 0), name).toBe(true)
      }
    }
  })

  it(`stays within ${MAX_LOOPS} loops and ${MAX_NUMBERED} numbered beads`, () => {
    for (const [name, sketch] of WITH_LOOPS) {
      expect(sketch.loops!.length, name).toBeLessThanOrEqual(MAX_LOOPS)
      expect(sequenceOf(sketch).numbers.length, name).toBeLessThanOrEqual(MAX_NUMBERED)
    }
  })
})
