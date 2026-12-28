import type { GridPosition } from '../domain/grid'
import type { PickUp } from '../domain/pickUp'
import type { Weave } from '../domain/weave'
import { boxLoop, grownLoop, outlineOf, type Loop } from './areaOutline'
import type { DrawingContext, ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { drawnCornerOf, folded, inLayer, positionKey, RAISE_PX, turnedPoint, type PassCell } from './passCells'
import type { RowLabels } from './rowLabels'

/** In screen px at 100% zoom. `inset` is from the raised bead's edge in to the line's outer side; the lines overlap a
 * little, so nothing shows between them. */
const OUTER_LINE = { color: 'marker', width: 1.6, inset: -2.2 } as const
const CASE_LINE = { color: 'markerCase', width: 3.3, inset: -0.7 } as const
const INNER_LINE = { color: 'marker', width: 1.5, inset: 2.5 } as const
/** The radius of a corner that points in, at the raised bead's edge: softer than the bead's own, it reads as a wave. */
const INNER_CORNER_PX = 4
/** Past any view, in layer px. */
const FAR_PX = 1e5
const TIE_PX = { width: 2.5, case: 1, into: 2 } as const
/** `width` is the same at every zoom, as the needle's thread is; its edge follows the zoom as the outline does. */
const STITCH_PX = { width: 2.25, case: 1 } as const
/** Of the bead's short side, from its middle to where a stitch line stops short of its Letter or label. */
const LETTER_ROOM = 0.36
/** Under this a bead's row has one outline, no stitch lines and no labels. */
const GROUPS_FROM_PX = 14
/** The most of a bead's short side its line covers on one side: under about 10px it thins with the bead. */
const MOST_OF_BEAD = 0.3

type Point = { x: number; y: number }
type Line = [Point, Point]

/** Screen px a px of the line is drawn at, `zoom` being screen px a layer px: it follows the zoom from 75% to 125%. */
function lineScale(zoom: number, bead: { width: number; height: number }): number {
  const { width, inset } = INNER_LINE
  return Math.min(1.25, Math.max(0.75, zoom), (Math.min(bead.width, bead.height) * zoom * MOST_OF_BEAD) / (width + inset))
}

/** Whether a row's beads are large enough for its color groups to show, `zoom` being screen px a layer px. */
export const showsGroups = (zoom: number): boolean => CELL_SIZE_PX * zoom >= GROUPS_FROM_PX

/** From a bead's box to the outer edge of the current row's outline, in screen px. */
export function rowEdgePx(weave: Weave, zoom: number): number {
  return RAISE_PX * zoom - OUTER_LINE.inset * lineScale(zoom, cellSizePx(weave.technique, weave.cell))
}

/** A bead of the row, its box upright in the layer turned back by `angle`. */
export interface Lying {
  angle: number
  box: { x: number; y: number; width: number; height: number }
  centre: Point
}

type Shown = Lying & { written: boolean }

/** Boxes at one angle, or a quarter turn from it, lie on one lattice, so touching beads of a slanted panel join too. */
export function lyingOf(cell: PassCell): Lying {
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

export const angleKey = ({ angle }: { angle: number }) => Math.round(angle * 1e5)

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

/** For each loop, its edges that lie on another's, by where they start. */
function meetingEdges(outlined: readonly Outlined[]): Set<number>[] {
  const meeting = outlined.map(() => new Set<number>())
  const lines = new Map<string, { of: number; edge: number; from: number; to: number }[]>()
  outlined.forEach(({ loop, angle }, of) => loop.forEach((from, edge) => {
    const to = loop[(edge + 1) % loop.length]!
    const across = Math.abs(to.x - from.x) > Math.abs(to.y - from.y)
    const key = `${angleKey({ angle })}|${across}|${Math.round((across ? from.y : from.x) * 10)}`
    const own = { of, edge, from: across ? from.x : from.y, to: across ? to.x : to.y }
    const others = lines.get(key) ?? []
    for (const other of others) {
      // Two outlines side by side run opposite ways there.
      if (other.of === of || (own.to > own.from) === (other.to > other.from)) continue
      const shared = Math.min(Math.max(own.from, own.to), Math.max(other.from, other.to)) - Math.max(Math.min(own.from, own.to), Math.min(other.from, other.to))
      if (shared < 0.1) continue
      meeting[of]!.add(edge)
      meeting[other.of]!.add(other.edge)
    }
    lines.set(key, [...others, own])
  }))
  return meeting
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

/** `cells` are the current pass's on screen, `pickUp` what goes on the needle (none for a join); `zoom` is screen px a
 * layer px. A bead with one of `labels`, or of `letters` where there are none, has it in the middle. `threaded`, the thread goes through the row: no stitch lines. */
export function drawRowOutline(context: DrawingContext, cells: readonly PassCell[], pickUp: PickUp | undefined, { weave, zoom, theme, letters, labels, threaded }: { weave: Weave; zoom: number; theme: ProjectTheme; letters?: Readonly<Record<string, string>>; labels?: RowLabels; threaded?: boolean }): void {
  const px = 1 / zoom
  const scale = lineScale(zoom, cellSizePx(weave.technique, weave.cell)) * px
  const written = ({ position, color }: PassCell) => (labels ? labels.has(positionKey(position)) : color !== null && !!letters?.[color])
  const beads = new Map(cells.map((cell): [string, Shown] => [positionKey(cell.position), { ...lyingOf(cell), written: written(cell) }]))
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
  context.lineJoin = 'miter'
  // Two raised beads overlap by more of the line the closer the zoom, so two groups' lines would cross: past 125% they
  // stay as far apart as there, but cover the raise still.
  const meetingRaise = Math.min(RAISE_PX, Math.max(RAISE_PX * scale, RAISE_PX + OUTER_LINE.inset * scale))
  const meeting = meetingRaise < RAISE_PX ? meetingEdges(outlined) : []
  const raised = drawnCornerOf(weave, RAISE_PX, theme)
  /** Every outline, `out` layer px outward of the raised beads' edge: parallel at each, corners too. */
  const trace = (out: number) => {
    outlined.forEach(({ loop, angle }, of) => {
      const grown = grownLoop(loop, (edge) => (meeting[of]?.has(edge) ? meetingRaise : RAISE_PX) + out)
      traceRounded(context, angle === 0 ? grown : inLayer({ centre: { x: 0, y: 0 }, angle }, grown), raised + out, INNER_CORNER_PX * scale - out)
    })
  }
  const middleOf = ({ inset, width }: typeof OUTER_LINE | typeof CASE_LINE | typeof INNER_LINE) => -(inset + width / 2) * scale
  for (const line of [OUTER_LINE, CASE_LINE, INNER_LINE]) {
    context.save()
    // Raised beads overlap, so a group's outer lines would run on inside the next group. The cut runs along the middle of
    // that one's inner line, which covers it.
    if (line !== INNER_LINE && outlined.length > 1) {
      context.beginPath()
      traceRounded(context, boxLoop({ x: -FAR_PX, y: -FAR_PX, width: FAR_PX * 2, height: FAR_PX * 2 }), 0, 0)
      trace(middleOf(INNER_LINE))
      context.clip('evenodd')
    }
    context.strokeStyle = theme[line.color]
    context.lineWidth = line.width * scale
    context.beginPath()
    trace(middleOf(line))
    context.stroke()
    context.restore()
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
