// Where the Grid step's loupe opens beside the picture, and what it draws toward the bead (ConvertImage card, tickets 1360, 1380).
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

/** The most of the stage's short side the lens takes, on a small screen (ticket 1380). */
const MOST_OF_STAGE = 0.4

/** The lens's side: `size` px, held to about 40% of the stage's short side on a small screen (ticket 1380). */
export function loupeSize(size: number, stage: { width: number; height: number }): number {
  return Math.min(size, Math.round(MOST_OF_STAGE * Math.min(stage.width, stage.height)))
}

/** Where the lens opens, once (ticket 1380): in the stage's margin beside the picture, the wider side, centred in it;
 * where neither side holds it with `margin` round it, in the stage corner farthest from the bead, `margin` in. */
export function loupeHome(bead: Rectangle, picture: Rectangle, stage: Rectangle, lens: { size: number; margin: number }): Point {
  const half = lens.size / 2
  const left = picture.x - stage.x
  const right = stage.x + stage.width - (picture.x + picture.width)
  const middleY = clamp(stage.y + stage.height / 2, stage.y + lens.margin + half, stage.y + stage.height - lens.margin - half)
  if (Math.max(left, right) >= lens.size + 2 * lens.margin) {
    return { x: right >= left ? picture.x + picture.width + right / 2 : stage.x + left / 2, y: middleY }
  }
  const toRight = bead.x + bead.width / 2 < stage.x + stage.width / 2
  const toBottom = bead.y + bead.height / 2 < stage.y + stage.height / 2
  return {
    x: toRight ? stage.x + stage.width - lens.margin - half : stage.x + lens.margin + half,
    y: toBottom ? stage.y + stage.height - lens.margin - half : stage.y + lens.margin + half,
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
