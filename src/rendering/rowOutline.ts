import { BLACK, WHITE, contrastRatio, mix, type Rgb } from '../domain/color'
import type { GridPosition } from '../domain/grid'
import type { PickUp } from '../domain/pickUp'
import type { Weave } from '../domain/weave'
import { grownLoop, outlineOf, type Loop } from './areaOutline'
import { parseColor, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { boxPath, drawnCornerOf, folded, inLayer, positionKey, RAISE_PX, turnedPoint, type PassCell } from './passCells'
import type { RowLabels } from './rowLabels'

// The current row (BeadBoard card, Current row marks; ticket 1546): one double rim round it, every bead in it standing
// apart in a bed of `markerCase`.

/** The rim's lines by their distance `d` out, in screen px at 100% zoom, from the outside in; they overlap a little, so
 * nothing shows between them. `d` counts from `INSET` outside the cell, so the gap to the rim is the gap between beads. */
const RIM = [
  { color: 'marker', from: 2.8, to: 4.1 },
  { color: 'markerCase', from: 1.2, to: 2.9 },
  { color: 'marker', from: 0, to: 1.3 },
] as const
const RIM_REACH = RIM[0].to
/** The bed runs on to here, under the inner line. */
const BED_TO = 0.6
/** Each bead is shown this far inside its own cell on every side: half the gap. */
const INSET = 1
/** In grid px, the least corner a shown bead has. */
const LEAST_CORNER = 1.2
/** As a share of the bead's short side, the corner of a bead whose rim runs round it concentric. */
const ROUND_CORNER = 0.3
/** A corner that points in has this radius less `d`, never more than one that points out on the same line. */
const INNER_CORNER = 6
/** A bead under this against the case color has a line inside its edge, this far off its own color. */
const LINE_CONTRAST = 1.5
/** The width of that line, in screen px at 100% zoom. */
const EDGE_LINE = 1
/** `width` is the same at every zoom, as the needle's thread is; its edge follows the zoom as the rim does. */
const STITCH_PX = { width: 2.25, case: 1 } as const
/** Of the bead's short side, from its middle to where a stitch line stops short of its Letter or label. */
const LETTER_ROOM = 0.36
/** Under this a bead's row has only its rim: no gaps, no stitch lines and no labels. */
const GROUPS_FROM_PX = 14
/** The screen px the thinning below goes by: the rim, less the hair past them. */
const THINNING_PX = 4
/** The most of a bead's short side a line of that many covers: under about 10px the rim thins with the bead. */
const MOST_OF_BEAD = 0.3

type Point = { x: number; y: number }
type Line = [Point, Point]

/** Screen px a px of the rim is drawn at, `zoom` being screen px a layer px: it follows the zoom from 75% to 125%. */
function lineScale(zoom: number, bead: { width: number; height: number }): number {
  return Math.min(1.25, Math.max(0.75, zoom), (Math.min(bead.width, bead.height) * zoom * MOST_OF_BEAD) / THINNING_PX)
}

/** Whether a row's beads are large enough to stand apart and be counted, `zoom` being screen px a layer px. */
export const showsGroups = (zoom: number): boolean => CELL_SIZE_PX * zoom >= GROUPS_FROM_PX

/** From a bead's box to the outer edge of the current row's rim, in screen px. */
export function rowEdgePx(weave: Weave, zoom: number): number {
  return (INSET + RIM_REACH) * lineScale(zoom, cellSizePx(weave.technique, weave.cell))
}

/** A bead of the row, its box upright in the layer turned back by `angle`. */
interface Lying {
  angle: number
  box: { x: number; y: number; width: number; height: number }
  centre: Point
}

type Shown = Lying & { written: boolean; color: string | null }

/** Boxes at one angle, or a quarter turn from it, lie on one lattice, so touching beads of a slanted panel join too. */
function lyingOf(cell: PassCell): Lying {
  const bead = folded(cell)
  const { x, y, width, height, turned } = bead
  if (!turned) return { angle: 0, box: { x, y, width, height }, centre: { x: x + width / 2, y: y + height / 2 } }
  const quarters = Math.round(turned.angle / (Math.PI / 2))
  const lean = turned.angle - quarters * (Math.PI / 2)
  const angle = Math.abs(lean) < 1e-6 ? 0 : lean
  const [across, down] = quarters % 2 === 0 ? [width, height] : [height, width]
  const [u, v] = turnedPoint({ centre: { x: 0, y: 0 }, angle: -angle }, turned.centre.x, turned.centre.y)
  return { angle, box: { x: u - across / 2, y: v - down / 2, width: across, height: down }, centre: turned.centre }
}

const angleKey = ({ angle }: { angle: number }) => Math.round(angle * 1e5)

interface Outlined {
  loop: Loop
  angle: number
}

/** One loop round each run of touching beads that lie at one angle. */
function loopsRound(beads: readonly Lying[]): Outlined[] {
  const byAngle = new Map<number, Lying[]>()
  for (const bead of beads) byAngle.set(angleKey(bead), [...(byAngle.get(angleKey(bead)) ?? []), bead])
  return [...byAngle.values()].flatMap((lying) => outlineOf(lying.map(({ box }) => box)).map((loop) => ({ loop, angle: lying[0]!.angle })))
}

/** `corner` is the radius of a corner that points out, `inner` of one that points in. Where an edge is too short for its
 * two corners both shrink by the same share. */
function traceRounded(context: DrawingContext, loop: Loop, corner: number, inner: number): void {
  const after = (at: number) => loop[(at + 1) % loop.length]!
  const long = loop.map((point, at) => Math.hypot(after(at).x - point.x, after(at).y - point.y))
  const wanted = loop.map((point, at) => {
    const [before, next] = [loop.at(at - 1)!, after(at)]
    // Round the beads clockwise, and round a hole the other way, a corner that turns right points out.
    const out = (point.x - before.x) * (next.y - point.y) - (point.y - before.y) * (next.x - point.x) > 0
    return Math.max(0, out ? corner : inner)
  })
  const fits = long.map((length, at) => Math.min(1, length / (wanted[at]! + wanted[(at + 1) % loop.length]! || 1)))
  const radii = wanted.map((radius, at) => radius * Math.min(fits.at(at - 1)!, fits[at]!))
  const [last, first] = [loop.at(-1)!, loop[0]!]
  const share = radii.at(-1)! / long.at(-1)!
  context.moveTo(last.x + (first.x - last.x) * share, last.y + (first.y - last.y) * share)
  loop.forEach((point, at) => context.arcTo(point.x, point.y, after(at).x, after(at).y, radii[at]!))
  context.closePath()
}

function between(a: Point, b: Point): { long: number; at: (along: number) => Point } {
  const long = Math.hypot(b.x - a.x, b.y - a.y)
  const way = { x: (b.x - a.x) / long, y: (b.y - a.y) / long }
  return { long, at: (along) => ({ x: a.x + way.x * along, y: a.y + way.y * along }) }
}

function strokeCased(context: DrawingContext, lines: readonly Line[], { width, edge, color }: { width: number; edge: number; color: string }, theme: ProjectTheme): void {
  if (lines.length === 0) return
  for (const [tone, wide] of [[theme.markerCase, width + edge * 2], [color, width]] as const) {
    context.strokeStyle = tone
    context.lineWidth = wide
    context.beginPath()
    for (const [from, to] of lines) {
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
    }
    context.stroke()
  }
}

const rgbOf = (color: string): Rgb => parseColor(color) ?? BLACK

/** `color` mixed toward black until it stands `LINE_CONTRAST` off itself, toward white where black can't get there. */
function edgeColorOf(color: string): string {
  const own = rgbOf(color)
  for (const end of [BLACK, WHITE]) {
    for (let share = 0.01; share <= 1; share += 0.01) {
      const { r, g, b } = mix(own, end, share)
      const mixed = { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
      if (contrastRatio(own, mixed) >= LINE_CONTRAST) return `rgb(${mixed.r}, ${mixed.g}, ${mixed.b})`
    }
  }
  return color
}

/** A bead's box `by` px inside its cell, added to the path. */
function shownPath(context: DrawingContext, { angle, box, centre }: Lying, by: number, radius: number): void {
  const [width, height] = [box.width - by * 2, box.height - by * 2]
  const place = angle === 0 ? { x: box.x + by, y: box.y + by } : { x: -width / 2, y: -height / 2, turned: { centre, angle } }
  boxPath(context, { ...place, width, height }, Math.max(0, radius))
}

/** `cells` are the current pass's on screen, `pickUp` what goes on the needle (none for a join); `zoom` is screen px a
 * layer px. A bead with one of `labels`, or of `letters` where there are none, has it in the middle. `threaded`, the thread goes through the row: no stitch lines. */
export function drawRowOutline(context: DrawingContext, cells: readonly PassCell[], pickUp: PickUp | undefined, { weave, zoom, theme, letters, labels, threaded }: { weave: Weave; zoom: number; theme: ProjectTheme; letters?: Readonly<Record<string, string>>; labels?: RowLabels; threaded?: boolean }): void {
  if (cells.length === 0) return
  const px = 1 / zoom
  const size = cellSizePx(weave.technique, weave.cell)
  const scale = lineScale(zoom, size) * px
  const lift = INSET * scale
  const written = ({ position, color }: PassCell) => (labels ? labels.has(positionKey(position)) : color !== null && !!letters?.[color])
  const beads = new Map(cells.map((cell): [string, Shown] => [positionKey(cell.position), { ...lyingOf(cell), written: written(cell), color: cell.color }]))
  const shown = (positions: readonly GridPosition[]) => positions.map((position) => beads.get(positionKey(position)))
  const large = showsGroups(zoom)
  const outlined = loopsRound([...beads.values()])

  const own = drawnCornerOf(weave, 0, theme)
  const corner = Math.max(own, drawnCornerOf(weave, RAISE_PX, theme) - RAISE_PX - lift, LEAST_CORNER)
  const round = Math.min(1, own / (ROUND_CORNER * Math.min(size.width, size.height)))
  /** The rim at `d`, each loop parallel to the next, corners too. */
  const trace = (d: number, loops: readonly Outlined[] = outlined) => {
    const out = corner + (INSET * scale + lift + d * scale) * round
    const inner = Math.max(0, Math.min((INNER_CORNER - d) * scale, out))
    for (const { loop, angle } of loops) {
      const grown = grownLoop(loop, lift + d * scale)
      traceRounded(context, angle === 0 ? grown : inLayer({ centre: { x: 0, y: 0 }, angle }, grown), out, inner)
    }
  }

  context.save()
  context.setLineDash([])
  context.lineCap = 'butt'
  context.lineJoin = 'miter'
  if (large) {
    context.fillStyle = theme.markerCase
    // An angle at a time: where two panels' rims lie over each other, one even-odd path would cancel.
    for (const angle of new Set([...beads.values()].map(angleKey))) {
      context.beginPath()
      trace(BED_TO, outlined.filter((each) => angleKey(each) === angle))
      for (const bead of beads.values()) if (angleKey(bead) === angle) shownPath(context, bead, INSET * scale, corner)
      context.fill('evenodd')
    }
    const under = rgbOf(theme.markerCase)
    for (const bead of beads.values()) {
      if (bead.color === null || contrastRatio(rgbOf(bead.color), under) >= LINE_CONTRAST) continue
      context.fillStyle = edgeColorOf(bead.color)
      context.beginPath()
      shownPath(context, bead, INSET * scale, corner)
      shownPath(context, bead, (INSET + EDGE_LINE) * scale, corner - EDGE_LINE * scale)
      context.fill('evenodd')
    }
  }
  for (const line of RIM) {
    context.strokeStyle = theme[line.color]
    context.lineWidth = (line.to - line.from) * scale
    context.beginPath()
    trace((line.from + line.to) / 2)
    context.stroke()
  }

  if (large && !threaded && pickUp?.stitches) {
    /** From each bead to the one picked up next. A Star's face bead follows itself, picked up for both sides. */
    const steps = (positions: readonly GridPosition[], of: (from: Shown, to: Shown) => Line): Line[] => {
      const on = shown(positions)
      return on.slice(1).flatMap((to, at) => {
        const from = on[at]
        return from && to && from !== to ? [of(from, to)] : []
      })
    }
    const room = ({ written, box }: Shown) => (written ? LETTER_ROOM * Math.min(box.width, box.height) : 0)
    const lines = pickUp.stitches.flatMap((stitch) => steps(stitch, (from, to): Line => {
      const { long, at } = between(from.centre, to.centre)
      return [at(room(from)), at(long - room(to))]
    }))
    context.lineCap = 'round'
    strokeCased(context, lines, { width: STITCH_PX.width * px, edge: STITCH_PX.case * scale, color: theme.thread }, theme)
  }
  context.restore()
}
