// Where the Grid step's loupe stands beside the one bead, and what it draws toward it (ConvertImage card, ticket 1360).
// Everything is in the picture box's px but the zoom, a multiple of the stage's scale.
import { clamp } from './clamp'

interface Point {
  x: number
  y: number
}
interface Rectangle extends Point {
  width: number
  height: number
}

/** The bead's longer side takes `fill` of the lens's inside, the zoom held between `min` and `max`. */
export function loupeZoom(bead: { width: number; height: number }, lens: { inner: number; fill: number; min: number; max: number }): number {
  return clamp((lens.fill * lens.inner) / Math.max(bead.width, bead.height), lens.min, lens.max)
}

/** The lens's centre beside the bead: above where the view has room for it and the gap, or more room than below; held
 * `margin` inside the view at the sides. */
export function loupePlace(bead: Rectangle, view: Rectangle, lens: { size: number; gap: number; margin: number }): Point & { above: boolean } {
  const half = lens.size / 2
  const roomAbove = bead.y - view.y
  const roomBelow = view.y + view.height - (bead.y + bead.height)
  const above = roomAbove >= lens.size + lens.gap || roomAbove >= roomBelow
  return {
    x: clamp(bead.x + bead.width / 2, view.x + lens.margin + half, view.x + view.width - lens.margin - half),
    y: above ? bead.y - lens.gap - half : bead.y + bead.height + lens.gap + half,
    above,
  }
}

/** The wedge from the bead's outline to the lens: the tangent point, the bead's corners facing the lens, the other
 * tangent point. None while the lens reaches the bead's middle. */
export function loupeCone(centre: Point, radius: number, bead: Rectangle): Point[] | undefined {
  const middle = { x: bead.x + bead.width / 2, y: bead.y + bead.height / 2 }
  const length = Math.hypot(middle.x - centre.x, middle.y - centre.y)
  if (length <= radius) return undefined
  // Across the line from the lens to the bead: which corners stand farthest out to each side.
  const across = { x: -(middle.y - centre.y) / length, y: (middle.x - centre.x) / length }
  const offset = (from: Point, point: Point) => (point.x - from.x) * across.x + (point.y - from.y) * across.y
  const far = (point: Point) => Math.hypot(point.x - centre.x, point.y - centre.y)
  const corners = [
    { x: bead.x, y: bead.y },
    { x: bead.x + bead.width, y: bead.y },
    { x: bead.x + bead.width, y: bead.y + bead.height },
    { x: bead.x, y: bead.y + bead.height },
  ]
  const outer = (sign: 1 | -1) => {
    const most = Math.max(...corners.map((corner) => sign * offset(middle, corner)))
    return corners.filter((corner) => sign * offset(middle, corner) > most - 0.5).sort((a, b) => far(a) - far(b))[0]!
  }
  const tangent = (corner: Point, sign: 1 | -1) => {
    const base = Math.atan2(corner.y - centre.y, corner.x - centre.x)
    const open = Math.acos(Math.min(radius / far(corner), 1))
    const [a, b] = [base + open, base - open].map((angle) => ({ x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) }))
    return sign * offset(centre, a!) > sign * offset(centre, b!) ? a! : b!
  }
  const one = outer(1)
  const other = outer(-1)
  const nearest = [...corners].sort((a, b) => far(a) - far(b))[0]!
  const between = far(nearest) < Math.min(far(one), far(other)) - 0.5 ? [nearest] : []
  return [tangent(one, 1), one, ...between, other, tangent(other, -1)]
}

/** A point on a circle of `radius` standing in its own box, `degrees` clockwise from 12 o'clock. */
export function onRim(radius: number, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  return { x: radius + radius * Math.sin(angle), y: radius - radius * Math.cos(angle) }
}
