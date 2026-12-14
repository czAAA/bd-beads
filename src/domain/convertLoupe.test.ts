import { describe, expect, it } from 'vitest'
import { loupeCone, loupeHome, loupeSize, loupeZoom, onRim } from './convertLoupe'

const view = { x: 0, y: 0, width: 1000, height: 700 }
const lens = { size: 176, gap: 24, margin: 8 }

describe('the converter loupe (ticket 1360)', () => {
  it('magnifies the bead to the fill of the lens, held between the least and the most', () => {
    const zoom = { inner: 168, fill: 0.45, min: 2, max: 8 }
    expect(loupeZoom({ width: 10, height: 18.9 }, zoom)).toBeCloseTo(4)
    expect(loupeZoom({ width: 2, height: 3 }, zoom)).toBe(8)
    expect(loupeZoom({ width: 100, height: 60 }, zoom)).toBe(2)
  })

  it('opens in the stage’s margin beside the picture, on the wider side, centred in it', () => {
    // The picture 600 wide from x 100: 100 px left of it, 300 right.
    const picture = { x: 0, y: 0, width: 600, height: 500 }
    const stage = { x: -100, y: -100, width: 1000, height: 700 }
    expect(loupeHome({ x: 10, y: 10, width: 20, height: 20 }, picture, stage, lens)).toEqual({ x: 750, y: 250 })
    const leftWide = { ...stage, x: -300 }
    expect(loupeHome({ x: 10, y: 10, width: 20, height: 20 }, picture, leftWide, lens)).toEqual({ x: -150, y: 250 })
  })

  it('opens in the stage corner farthest from the bead when there is no room beside the picture', () => {
    const picture = { x: 0, y: 0, width: 1000, height: 700 }
    expect(loupeHome({ x: 100, y: 100, width: 20, height: 20 }, picture, view, lens)).toEqual({ x: 904, y: 604 })
    expect(loupeHome({ x: 900, y: 100, width: 20, height: 20 }, picture, view, lens)).toEqual({ x: 96, y: 604 })
  })

  it('is 264 px, held to 40% of the stage’s short side on a small screen', () => {
    expect(loupeSize(264, { width: 1400, height: 900 })).toBe(264)
    expect(loupeSize(264, { width: 390, height: 500 })).toBe(156)
  })

  it('joins the bead’s two near corners to the lens’s tangent points', () => {
    const points = loupeCone({ x: 100, y: 0 }, 50, { x: 90, y: 100, width: 20, height: 10 })!
    expect(points).toHaveLength(4)
    const [t0, near0, near1, t1] = points
    expect([near0, near1].map((p) => p.y)).toEqual([100, 100])
    for (const tangent of [t0!, t1!]) expect(Math.hypot(tangent.x - 100, tangent.y)).toBeCloseTo(50)
    expect(Math.sign(t0!.x - 100)).toBe(Math.sign(near0!.x - 100))
    expect(Math.sign(t1!.x - 100)).toBe(Math.sign(near1!.x - 100))
  })

  it('goes round the bead’s nearest corner when the lens is at a slant, never across the bead', () => {
    const points = loupeCone({ x: 0, y: 0 }, 50, { x: 100, y: 100, width: 20, height: 20 })!
    expect(points).toHaveLength(5)
    expect(points[2]).toEqual({ x: 100, y: 100 })
  })

  it('has no cone while the lens covers the bead', () => {
    expect(loupeCone({ x: 100, y: 100 }, 88, { x: 90, y: 90, width: 20, height: 20 })).toBeUndefined()
  })

  it('places a control on the rim by its angle from 12 o’clock', () => {
    expect(onRim(88, 0)).toEqual({ x: 88, y: 0 })
    expect(onRim(88, 180).y).toBe(176)
    expect(onRim(88, 90).x).toBe(176)
  })
})
