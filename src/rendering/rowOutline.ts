import type { GridPosition } from '../domain/grid'
import type { PickUp } from '../domain/pickUp'
import type { Weave } from '../domain/weave'
import { grownLoop, outlineOf, type Loop } from './areaOutline'
import { bodyCorner, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { cornerOf, folded, inLayer, positionKey, RAISE_PX, turnedPoint, type PassCell } from './passCells'
import type { RowLabels } from './rowLabels'

/** In screen px at 100% zoom. `inset` is from the raised bead's edge in to the line's outer side; the lines overlap a
 * little, so nothing shows between them. */
const LINES = [
  { color: 'marker', width: 1.5, inset: -2.2 },
  { color: 'markerCase', width: 3.2, inset: -0.7 },
  { color: 'marker', width: 1.5, inset: 2.5 },
] as const
const TIE_PX = { width: 2.5, case: 1, into: 2 } as const
/** `width` is the same at every zoom, as the needle's thread is; its edge follows the zoom as the outline does. */
const STITCH_PX = { width: 2.25, case: 1 } as const
/** Of the bead's short side, from its middle to where a stitch line stops short of its Letter or label. */
const LETTER_ROOM = 0.36
/** Under this a bead's row has one outline, no stitch lines and no labels. */
const GROUPS_FROM_PX = 14
/** The most of a bead's short side its line covers on one side: under about 10px it thins with the bead. */
const MOST_OF_BEAD = 0.3

type Theme = Pick<ProjectTheme, 'marker' | 'markerCase' | 'thread' | 'ownColorRim'>
type Point = { x: number; y: number }
type Line = [Point, Point]

/** Screen px a px of the line is drawn at, `zoom` being screen px a layer px: it follows the zoom from 75% to 125%. */
function lineScale(zoom: number, bead: { width: number; height: number }): number {
  const { width, inset } = LINES[2]
  return Math.min(1.25, Math.max(0.75, zoom), (Math.min(bead.width, bead.height) * zoom * MOST_OF_BEAD) / (width + inset))
}

/** Whether a row's beads are large enough for its color groups to show, `zoom` being screen px a layer px. */
export const showsGroups = (zoom: number): boolean => CELL_SIZE_PX * zoom >= GROUPS_FROM_PX

/** From a bead's box to the outer edge of the current row's outline, in screen px. */
export function rowEdgePx(weave: Weave, zoom: number): number {
  return RAISE_PX * zoom - LINES[0].inset * lineScale(zoom, cellSizePx(weave.technique, weave.cell))
}

/** A bead of the row, its box upright in the layer turned back by `angle`. */
interface Lying {
  angle: number
  box: { x: number; y: number; width: number; height: number }
  centre: Point
  corner: number
}

type Shown = Lying & { written: boolean }

/** Boxes at one angle, or a quarter turn from it, lie on one lattice, so touching beads of a slanted panel join too. */
function lyingOf(cell: PassCell, weave: Weave): Lying {
  const bead = folded(cell)
  const { x, y, width, height, turned } = bead
  if (!turned) return { angle: 0, box: { x, y, width, height }, centre: { x: x + width / 2, y: y + height / 2 }, corner: cornerOf(weave, 0) }
  const quarters = Math.round(turned.angle / (Math.PI / 2))
  const lean = turned.angle - quarters * (Math.PI / 2)
  const angle = Math.abs(lean) < 1e-6 ? 0 : lean
  const [across, down] = quarters % 2 === 0 ? [width, height] : [height, width]
  const [u, v] = turnedPoint({ centre: { x: 0, y: 0 }, angle: -angle }, turned.centre.x, turned.centre.y)
  return { angle, box: { x: u - across / 2, y: v - down / 2, width: across, height: down }, centre: turned.centre, corner: turned.radius }
}

const angleKey = ({ angle }: Lying) => Math.round(angle * 1e5)

interface Outlined {
  loop: Loop
  angle: number
  bead: Lying
}

/** One loop round each run of touching beads that lie at one angle. */
function loopsRound(beads: readonly Lying[]): Outlined[] {
  const byAngle = new Map<number, Lying[]>()
  for (const bead of beads) byAngle.set(angleKey(bead), [...(byAngle.get(angleKey(bead)) ?? []), bead])
  return [...byAngle.values()].flatMap((lying) => outlineOf(lying.map(({ box }) => box)).map((loop) => ({ loop, angle: lying[0]!.angle, bead: lying[0]! })))
}

/** It starts and ends in the middle of an edge, so it needs no closing. */
function traceRounded(context: DrawingContext, loop: Loop, radius: number): void {
  const [last, first] = [loop.at(-1)!, loop[0]!]
  const start = { x: (last.x + first.x) / 2, y: (last.y + first.y) / 2 }
  const half = loop.map((point, at) => {
    const next = loop[(at + 1) % loop.length]!
    return Math.hypot(next.x - point.x, next.y - point.y) / 2
  })
  context.moveTo(start.x, start.y)
  loop.forEach((point, at) => {
    const next = loop[(at + 1) % loop.length]!
    context.arcTo(point.x, point.y, next.x, next.y, Math.min(radius, half.at(at - 1)!, half[at]!))
  })
  context.lineTo(start.x, start.y)
}

/** From the bead's middle to its raised edge, along the unit vector `way`. */
function reachOf({ box, angle }: Lying, way: Point): number {
  const [u, v] = turnedPoint({ centre: { x: 0, y: 0 }, angle: -angle }, way.x, way.y).map(Math.abs) as [number, number]
  return Math.min(u > 0 ? (box.width / 2 + RAISE_PX) / u : Infinity, v > 0 ? (box.height / 2 + RAISE_PX) / v : Infinity)
}

function between(a: Point, b: Point): { long: number; way: Point; at: (along: number) => Point } {
  const long = Math.hypot(b.x - a.x, b.y - a.y)
  const way = { x: (b.x - a.x) / long, y: (b.y - a.y) / long }
  return { long, way, at: (along) => ({ x: a.x + way.x * along, y: a.y + way.y * along }) }
}

/** From inside one bead's outline to inside the next's; none for two beads that touch. */
function tieOf(a: Lying, b: Lying, into: number): Line | undefined {
  const { long, way, at } = between(a.centre, b.centre)
  const [from, to] = [reachOf(a, way), long - reachOf(b, way)]
  return to > from ? [at(from - into), at(to + into)] : undefined
}

function strokeCased(context: DrawingContext, lines: readonly Line[], { width, edge, color }: { width: number; edge: number; color: string }, theme: Theme): void {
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

/** `cells` are the current pass's on screen, `pickUp` what goes on the needle (none for a join); `zoom` is screen px a
 * layer px. A bead with one of `labels`, or of `letters` where there are none, has it in the middle. `threaded`, the thread goes through the row: no stitch lines. */
export function drawRowOutline(context: DrawingContext, cells: readonly PassCell[], pickUp: PickUp | undefined, { weave, zoom, theme, letters, labels, threaded }: { weave: Weave; zoom: number; theme: Theme; letters?: Readonly<Record<string, string>>; labels?: RowLabels; threaded?: boolean }): void {
  const px = 1 / zoom
  const scale = lineScale(zoom, cellSizePx(weave.technique, weave.cell)) * px
  const written = ({ position, color }: PassCell) => (labels ? labels.has(positionKey(position)) : color !== null && !!letters?.[color])
  const beads = new Map(cells.map((cell): [string, Shown] => [positionKey(cell.position), { ...lyingOf(cell, weave), written: written(cell) }]))
  const shown = (positions: readonly GridPosition[]) => positions.map((position) => beads.get(positionKey(position)))
  /** From each bead to the one picked up next. A Star's face bead follows itself, picked up for both sides. */
  const steps = <T>(positions: readonly GridPosition[], of: (from: Shown, to: Shown) => T | undefined): T[] => {
    const on = shown(positions)
    return on.slice(1).flatMap((to, at) => {
      const from = on[at]
      const step = from && to && from !== to ? of(from, to) : undefined
      return step === undefined ? [] : [step]
    })
  }
  const large = showsGroups(zoom)
  const groups = pickUp?.groups ?? []
  const areas = large && pickUp && !pickUp.stitches ? groups.map(({ positions }) => new Set(shown(positions).filter((bead) => bead !== undefined))) : [new Set(beads.values())]
  const outlined = areas.flatMap((area) => loopsRound([...area]))

  context.save()
  context.setLineDash([])
  context.lineCap = 'butt'
  context.lineJoin = 'round'
  for (const { color, width, inset } of LINES) {
    context.strokeStyle = theme[color]
    context.lineWidth = width * scale
    context.beginPath()
    const by = RAISE_PX - (inset + width / 2) * scale
    for (const { loop, angle, bead } of outlined) {
      const grown = grownLoop(loop, by)
      const corner = bodyCorner(bead.corner + by, bead.box.width + by * 2, bead.box.height + by * 2, theme)
      traceRounded(context, angle === 0 ? grown : inLayer({ centre: { x: 0, y: 0 }, angle }, grown), Math.max(0, corner))
    }
    context.stroke()
  }

  if (!pickUp?.stitches) {
    const ties = groups.flatMap(({ positions }) => steps(positions, (from, to) => tieOf(from, to, TIE_PX.into * scale)))
    strokeCased(context, ties, { width: TIE_PX.width * scale, edge: TIE_PX.case * scale, color: theme.marker }, theme)
  } else if (large && !threaded) {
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
