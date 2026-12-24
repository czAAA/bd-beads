import { describe, expect, it } from 'vitest'
import { cutCorners, grownLoop, outlineOf } from './areaOutline'

const box = (x: number, y: number, width = 10, height = 10) => ({ x, y, width, height })
const points = (loop: { x: number; y: number }[]) => loop.map(({ x, y }) => [x, y])

describe('outlineOf', () => {
  it('runs clockwise round boxes that touch, as one loop of its corners alone', () => {
    expect(outlineOf([box(0, 0), box(10, 0), box(20, 0)]).map(points)).toEqual([[[0, 0], [30, 0], [30, 10], [0, 10]]])
  })

  it('steps round staggered columns, as peyote\'s lie', () => {
    const [loop, ...others] = outlineOf([box(0, 0, 10, 20), box(10, 5, 10, 20)])

    expect(others).toEqual([])
    expect(points(loop!)).toEqual([[0, 0], [10, 0], [10, 5], [20, 5], [20, 25], [10, 25], [10, 20], [0, 20]])
  })

  it('keeps boxes that touch by a corner alone as a loop each', () => {
    expect(outlineOf([box(0, 0), box(10, 10)]).map(points)).toEqual([
      [[0, 0], [10, 0], [10, 10], [0, 10]],
      [[10, 10], [20, 10], [20, 20], [10, 20]],
    ])
  })

  it('runs the other way round a hole', () => {
    const ring = [box(0, 0, 30, 10), box(0, 10), box(20, 10), box(0, 20, 30, 10)]

    expect(outlineOf(ring).map(points)).toEqual([
      [[0, 0], [30, 0], [30, 30], [0, 30]],
      [[20, 10], [10, 10], [10, 20], [20, 20]],
    ])
  })

  it('reads edges a float apart as one', () => {
    expect(outlineOf([box(0, 0), box(10.000001, 0)])).toHaveLength(1)
    expect(outlineOf([box(0, 0), box(10.000001, 0)])[0]).toHaveLength(4)
  })
})

describe('grownLoop', () => {
  it('moves every edge out of the area, an inner corner too', () => {
    const [loop] = outlineOf([box(0, 0, 10, 20), box(10, 10)])

    expect(points(grownLoop(loop!, 1))).toEqual([[-1, -1], [11, -1], [11, 9], [21, 9], [21, 21], [-1, 21]])
  })
})

describe('cutCorners', () => {
  const [loop] = outlineOf([box(0, 0, 10, 20), box(10, 10)])

  it('cuts each corner that points out straight, touching the rounded one, and leaves an inner one sharp', () => {
    const cut = 4 * (2 - Math.SQRT2)
    const drawn = cutCorners(loop!, 4)

    expect(drawn).toHaveLength(11)
    expect(drawn.slice(0, 2)).toEqual([{ x: 0, y: cut }, { x: cut, y: 0 }])
    expect(drawn).toContainEqual({ x: 10, y: 10 })
  })

  it('follows the rounded corner in the edges asked for', () => {
    const [square] = outlineOf([box(0, 0)])
    const drawn = cutCorners(square!, 4, 3)
    expect(drawn).toHaveLength(16)
    for (const { x, y } of drawn.slice(0, 4)) expect(Math.hypot(x - 4, y - 4)).toBeCloseTo(4)
    expect(drawn[0]!.x).toBeCloseTo(0)
    expect(drawn[3]!.y).toBeCloseTo(0)
  })

  it('takes no more than half an edge from each end', () => {
    const [square] = outlineOf([box(0, 0)])

    expect(cutCorners(square!, 100)[1]).toEqual({ x: 5, y: 0 })
  })

  it('leaves a square corner as it is', () => {
    expect(cutCorners(loop!, 0)).toEqual(loop)
  })
})
