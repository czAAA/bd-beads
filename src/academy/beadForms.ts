import { findBead, offeredBeads, type Bead } from '../domain/beads'
import { hatching, overshoots, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'

// Beads of every Form factor and size in the Drawings' one pen (HandDrawn card), centred on 0, 0. A Delica 11/0 at 29px
// to 1 mm has HandDrawnDelica's own strokes.

/** The same pen as HandDrawnDelica's. */
const SEED = 77

/** Across the hole, in mm: Miyuki's own, TOHO's from shops, all approximate. Only an end view needs it. */
const HOLE_MM: Readonly<Record<string, number>> = { 'miyuki/delica/11-0': 0.7, 'miyuki/round/11-0': 0.8, 'toho/cube/1.5mm': 1.1 }

export interface BeadForm {
  fill: string
  hatching: string
  inner: string[]
  gloss: string
  outlines: string[]
}

export function drawnBead(id: string): Bead {
  const bead = findBead(id)
  if (!bead) throw new Error(`${id}: no such bead`)
  return bead
}

/** Clockwise from the top. */
const circle = (radius: number, points: number): Point[] =>
  Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * 2 * Math.PI
    return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) }
  })

/** A box, clockwise from the top's middle, and the edges an overshoot carries on. */
function box(width: number, height: number, soft: number, cut: number): { shape: Point[]; edges: [Point, Point][] } {
  const [x, y] = [width / 2, height / 2]
  const quarter = [{ x: x - soft, y: -y + 0.2 }, { x: x - cut, y: -y + cut }, { x, y: -y + soft }]
  const right = [...quarter, { x, y: 0 }, ...quarter.map((point) => ({ x: point.x, y: -point.y })).reverse()]
  const left = right.map((point) => ({ x: -point.x, y: point.y })).reverse()
  return {
    shape: [{ x: 0, y: -y }, ...right, { x: 0, y }, ...left],
    edges: [-1, 1].flatMap((across) => [-1, 1].flatMap((down): [Point, Point][] => [
      [{ x: 0, y: down * y }, { x: across * (x - soft), y: down * y }],
      [{ x: across * x, y: 0 }, { x: across * x, y: down * (y - soft) }],
    ])),
  }
}

function delicaSide(length: number, height: number): BeadForm {
  const k = length / 38
  const { shape, edges } = box(length, height, 6 * k, 1.6 * k)
  const [x, y] = [length / 2, height / 2]
  const rim = (at: number, bow: number) => [{ x: at, y: -y + 4 * k }, { x: at + bow, y: 0 }, { x: at, y: y - 4 * k }]
  return {
    fill: smoothPath(shape, true),
    hatching: hatching(0, y - 10 * Math.max(1, k * 0.8), y - 2.5 * k, SEED + 1),
    inner: [wobblyLine(rim(-x + 6.5 * k, -1.2 * k), SEED + 2, 0.4), wobblyLine(rim(x - 6.5 * k, 1.2 * k), SEED + 3, 0.4)],
    gloss: wobblyLine([{ x: -x + 11 * k, y: -y + 6.5 * k }, { x: -x + 15 * k, y: -y + 5 * k }, { x: -x + 20 * k, y: -y + 4.8 * k }], SEED + 4, 0.3),
    outlines: [sketchOutline(shape, SEED + 5), ...overshoots(edges, SEED + 6)],
  }
}

function cubeSide(size: number): BeadForm {
  const { shape, edges } = box(size, size, 3.2, 0.8)
  const half = size / 2
  const [rim, short] = [half - 4.5, half - 8]
  // Flat faces: the bevel runs round all four sides.
  const bevel: Point[][] = [
    [{ x: -rim, y: -short }, { x: -rim, y: 0 }, { x: -rim, y: short }],
    [{ x: rim, y: -short }, { x: rim, y: 0 }, { x: rim, y: short }],
    [{ x: -short, y: -rim }, { x: 0, y: -rim }, { x: short, y: -rim }],
    [{ x: -short, y: rim }, { x: 0, y: rim }, { x: short, y: rim }],
  ]
  return {
    fill: smoothPath(shape, true),
    hatching: hatching(0, half - 14.5, half - 7, SEED + 1),
    inner: bevel.map((line, at) => wobblyLine(line, SEED + 10 + at, 0.4)),
    gloss: wobblyLine([{ x: -half + 9.5, y: -half + 10.5 }, { x: -half + 14, y: -half + 9.8 }, { x: -half + 19, y: -half + 9.8 }], SEED + 4, 0.3),
    outlines: [sketchOutline(shape, SEED + 5), ...overshoots(edges, SEED + 6)],
  }
}

/** The hole is a square on its corner; `reach` is from its middle to a corner. */
function cubeEnd(size: number, reach: number): BeadForm {
  const { shape, edges } = box(size, size, 3.2, 0.8)
  const half = size / 2
  const corners = [{ x: 0, y: -reach }, { x: reach, y: 0 }, { x: 0, y: reach }, { x: -reach, y: 0 }]
  const between = (from: Point, to: Point, part: number): Point => ({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part })
  // Points close to each corner keep the sides between them straight.
  const hole = corners.flatMap((corner, at) => {
    const next = corners[(at + 1) % corners.length]!
    return [corner, between(corner, next, 0.12), between(corner, next, 0.5), between(corner, next, 0.88)]
  })
  return {
    fill: smoothPath(shape, true) + smoothPath(hole, true),
    hatching: hatching(half - 12, half - 8.5, half - 3, SEED + 1),
    inner: [],
    gloss: wobblyLine([{ x: -half + 5, y: -half + 7 }, { x: -half + 9, y: -half + 5.4 }, { x: -half + 14, y: -half + 5.2 }], SEED + 4, 0.3),
    outlines: [sketchOutline(hole, SEED + 9), sketchOutline(shape, SEED + 5), ...overshoots(edges, SEED + 6)],
  }
}

/** A pill: flat where the hole is, rounded at the top and the bottom. */
function roundSide(length: number, height: number): BeadForm {
  const [radius, half] = [length / 2, height / 2]
  const straight = half - radius
  const cap = (from: number, middle: number): Point[] =>
    Array.from({ length: 7 }, (_, index) => {
      const angle = ((from + index * 30) * Math.PI) / 180
      return { x: radius * Math.cos(angle), y: middle + radius * Math.sin(angle) }
    })
  const [top, foot] = [cap(-180, -straight), cap(0, straight)]
  const shape = [...top.slice(3), { x: radius, y: 0 }, ...foot, { x: -radius, y: 0 }, ...top.slice(0, 3)]
  const k = length / 43.5
  const rim = (x: number, bow: number) => [{ x, y: -12 * k }, { x: x + bow, y: 0 }, { x, y: 12 * k }]
  return {
    fill: smoothPath(shape, true),
    hatching: hatching(0, half - 5 * k - 9 * Math.max(0.8, k * 0.8), half - 5 * k, SEED + 1),
    inner: [wobblyLine(rim(-radius + 5 * k, -0.6), SEED + 2, 0.4), wobblyLine(rim(radius - 5 * k, 0.6), SEED + 3, 0.4)],
    gloss: wobblyLine([{ x: -radius + 9 * k, y: -half + 14 * k }, { x: -radius + 12.5 * k, y: -half + 9.5 * k }, { x: -radius + 18 * k, y: -half + 6.5 * k }], SEED + 4, 0.3),
    outlines: [sketchOutline(shape, SEED + 5)],
  }
}

function ringEnd(radius: number, hole: number): BeadForm {
  return {
    fill: smoothPath(circle(radius, 16), true) + smoothPath(circle(hole, 10), true),
    hatching: hatching(0, radius - 10, radius - 3, SEED + 1),
    inner: [],
    gloss: wobblyLine([-0.95, -0.7, -0.45].map((angle) => ({ x: (radius - 5) * Math.sin(angle), y: -(radius - 5) * Math.cos(angle) })), SEED + 4, 0.3),
    outlines: [sketchOutline(circle(hole, 10), SEED + 7), sketchOutline(circle(radius, 16), SEED + 5)],
  }
}

/** Lying on its side, its hole running left to right; `scale` is px to 1 mm. */
export function sideForm(bead: Bead, scale: number): BeadForm {
  const [length, height] = [bead.widthMm * scale, bead.heightMm * scale]
  if (bead.formFactor.id === 'delica') return delicaSide(length, height)
  return bead.formFactor.id === 'cube' ? cubeSide(length) : roundSide(length, height)
}

/** Seen from its end, looking into the hole, which the page shows through (even-odd). */
export function endForm(bead: Bead, scale: number): BeadForm {
  const across = HOLE_MM[bead.id]
  if (!across) throw new Error(`${bead.id}: no hole size to draw its end with`)
  const [height, hole] = [bead.heightMm * scale, (across * scale) / 2]
  return bead.formFactor.id === 'cube' ? cubeEnd(height, hole) : ringEnd(height / 2, hole)
}

/** `::drawing[bead-shapes]`: one of each shape on one thread. */
export const SHAPES_FIGURE = { width: 210, height: 100 }

export interface SizeRow {
  brand: string
  beads: Bead[]
  /** Also seen from its end. */
  end?: Bead
}

const smallestFirst = (brand: string, shape: string) =>
  offeredBeads().filter((bead) => bead.brand.id === brand && bead.formFactor.id === shape).sort((a, b) => a.heightMm - b.heightMm)
const sizeRow = (brand: string, shape: string, end?: string): SizeRow => {
  const beads = smallestFirst(brand, shape)
  return { brand: beads[0]!.brand.name, beads, ...(end && { end: drawnBead(end) }) }
}

/** A `::drawing[name]` of every size of one shape, a row for each maker. */
export const SIZE_ROWS: Readonly<Record<string, SizeRow[]>> = {
  'delica-sizes': [sizeRow('miyuki', 'delica', 'miyuki/delica/11-0')],
  'round-sizes': [sizeRow('miyuki', 'round', 'miyuki/round/11-0'), sizeRow('toho', 'round')],
  'cube-sizes': [sizeRow('toho', 'cube', 'toho/cube/1.5mm')],
}

/** Lengths no maker or shop gives: the app's own estimates, shown with "~". */
export const ESTIMATED_LENGTHS: ReadonlySet<string> = new Set(['toho/round/10-0', 'toho/round/9-0', 'toho/round/7-0', 'toho/round/6-0', 'toho/round/3-0'])
