import { describe, expect, it } from 'vitest'
import { loupeCone, loupePlace, loupeZoom, onRim } from './convertLoupe'

const view = { x: 0, y: 0, width: 1000, height: 700 }
const lens = { size: 176, gap: 24, margin: 8 }

describe('the converter loupe (ticket 1360)', () => {
  it('magnifies the bead to the fill of the lens, held between the least and the most', () => {
    const zoom = { inner: 168, fill: 0.45, min: 2, max: 8 }
    expect(loupeZoom({ width: 10, height: 18.9 }, zoom)).toBeCloseTo(4)
    expect(loupeZoom({ width: 2, height: 3 }, zoom)).toBe(8)
    expect(loupeZoom({ width: 100, height: 60 }, zoom)).toBe(2)
  })

  it('stands above the bead where there is room for it and the gap', () => {
    expect(loupePlace({ x: 500, y: 300, width: 20, height: 20 }, view, lens)).toEqual({ x: 510, y: 188, above: true })
  })

  it('stands below when the bead is near the top', () => {
    expect(loupePlace({ x: 500, y: 40, width: 20, height: 20 }, view, lens)).toEqual({ x: 510, y: 172, above: false })
  })

  it('takes the side with more room when neither holds it', () => {
    const short = { ...view, height: 200 }
    expect(loupePlace({ x: 500, y: 140, width: 20, height: 20 }, short, lens).above).toBe(true)
    expect(loupePlace({ x: 500, y: 30, width: 20, height: 20 }, short, lens).above).toBe(false)
  })

  it('is held inside the view at the sides, the view scrolled or not', () => {
    expect(loupePlace({ x: 0, y: 300, width: 10, height: 10 }, view, lens).x).toBe(96)
    expect(loupePlace({ x: 1290, y: 300, width: 10, height: 10 }, { ...view, x: 300 }, lens).x).toBe(1204)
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
