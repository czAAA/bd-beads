import type { Weave } from '../domain/weave'
import { boxLoop, SAME_PX } from './areaOutline'
import { beadFill, drawsTouching, edgeLineOf, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX } from './cellSize'
import { cornerOf, drawnCornerOf, inLayer, RAISE_PX, type PassCell } from './passCells'
import { angleKey, lyingOf, type Lying } from './rowOutline'

// Where two round beads of the current row touch, under and over the raised beads themselves.

/** In layer px, so it follows the zoom: two touching beads' edges side by side. */
const EDGE_LINE_PX = 1.5

type Point = { x: number; y: number }

export interface ShownBead {
  bead: PassCell
  color: string
  dimmed: boolean
  theme: ProjectTheme
}

/** Its ends are upright in the layer turned back by `angle`. */
interface Seam {
  from: Point
  to: Point
  angle: number
  /** What each bead shows, the left or upper one first. */
  fills: [string, string]
  corner: number
  /** None unless both beads are as light as the ground. */
  line?: string
}

function sharedSide({ box: a }: Lying, { box: b }: Lying): [Point, Point] | undefined {
  const [left, right] = [Math.max(a.x, b.x), Math.min(a.x + a.width, b.x + b.width)]
  const [top, bottom] = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)]
  const [across, down] = [right - left, bottom - top]
  if (Math.abs(across) < SAME_PX && down > SAME_PX) return [{ x: left, y: top }, { x: left, y: bottom }]
  if (Math.abs(down) < SAME_PX && across > SAME_PX) return [{ x: left, y: top }, { x: right, y: top }]
  return undefined
}

/** The sides that touching round beads lying at one angle share, once each. */
export function rowSeams(beads: readonly ShownBead[], weave: Weave): Seam[] {
  const lying = beads
    .filter(({ theme }) => drawsTouching(cornerOf(weave, 0), CELL_SIZE_PX, theme))
    .map((shown) => ({ ...shown, ...lyingOf(shown.bead) }))
    .sort((a, b) => angleKey(a) - angleKey(b) || a.box.x - b.box.x)
  return lying.flatMap((a, at) => {
    const seams: Seam[] = []
    for (const b of lying.slice(at + 1)) {
      if (angleKey(b) !== angleKey(a) || b.box.x > a.box.x + a.box.width + SAME_PX) break
      const side = sharedSide(a, b)
      if (!side) continue
      const [from, to] = side
      const above = from.y === to.y && b.box.y < a.box.y
      const [first, second] = above ? [b, a] : [a, b]
      const line = edgeLineOf(first.color, first.dimmed, first.theme)
      const bothEdged = line && edgeLineOf(second.color, second.dimmed, second.theme)
      seams.push({
        from,
        to,
        angle: a.angle,
        fills: [beadFill(first.color, first.dimmed, first.theme), beadFill(second.color, second.dimmed, second.theme)],
        corner: drawnCornerOf(weave, RAISE_PX, a.theme),
        line: bothEdged ? line : undefined,
      })
    }
    return seams
  })
}

/** Fills along the seam: `before` to its left or above, `after` the other way, and `past` its ends. */
function fillAlong(context: DrawingContext, { from, to, angle }: Seam, color: string, { before = 0, after = 0, past = 0 }): void {
  const [left, top, right, bottom] = from.y === to.y ? [from.x - past, from.y - before, to.x + past, to.y + after] : [from.x - before, from.y - past, to.x + after, to.y + past]
  const corners = inLayer({ centre: { x: 0, y: 0 }, angle }, boxLoop({ x: left, y: top, width: right - left, height: bottom - top }))
  context.fillStyle = color
  context.beginPath()
  corners.forEach(({ x, y }, at) => (at ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.fill()
}

/** Under the beads: the dark star left between their round corners takes their color. */
export function closeStars(context: DrawingContext, seams: readonly Seam[]): void {
  const pointKey = ({ x, y }: Point, seam: Seam) => `${Math.round(x * 10)},${Math.round(y * 10)},${angleKey(seam)}`
  const ends = new Map<string, number>()
  for (const seam of seams) for (const end of [seam.from, seam.to]) ends.set(pointKey(end, seam), (ends.get(pointKey(end, seam)) ?? 0) + 1)
  for (const seam of seams) {
    if (seam.fills[0] === seam.fills[1]) fillAlong(context, seam, seam.fills[0], { before: seam.corner, after: seam.corner, past: RAISE_PX })
  }
  // Inside a Drop's block three or more beads meet, of two colors too: there each fills its own corner.
  for (const seam of seams) {
    if (seam.fills[0] === seam.fills[1] || ![seam.from, seam.to].some((end) => ends.get(pointKey(end, seam))! > 2)) continue
    fillAlong(context, seam, seam.fills[0], { before: seam.corner })
    fillAlong(context, seam, seam.fills[1], { after: seam.corner })
  }
}

/** Over the beads, which are drawn without their own pale edges: raised, each would cover half of its neighbour's. */
export function drawEdgeLines(context: DrawingContext, seams: readonly Seam[]): void {
  context.save()
  context.lineWidth = EDGE_LINE_PX
  context.lineCap = 'butt'
  for (const { from, to, angle, line } of seams) {
    if (!line) continue
    const [start, end] = inLayer({ centre: { x: 0, y: 0 }, angle }, [from, to]) as [Point, Point]
    context.strokeStyle = line
    context.beginPath()
    context.moveTo(start.x, start.y)
    context.lineTo(end.x, end.y)
    context.stroke()
  }
  context.restore()
}
