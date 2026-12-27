import { findBead, type Bead } from '../domain/beads'
import { DELICA_BOX, hatching, overshoots, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'

// Beads of every Form factor in the Drawings' one pen (HandDrawn card), centred on 0, 0. A Delica from its side is
// HandDrawnDelica's.

/** The Delica 11/0 is drawn 38px for 1.3 mm; every bead is at its scale. */
const PX_PER_MM = 29
/** The same pen as HandDrawnDelica's. */
const SEED = 77

/** Across the hole, in mm: Miyuki's own, TOHO's from shops, all approximate. Only the end view shows it. */
const HOLE_MM: Readonly<Record<string, number>> = { 'miyuki/delica/11-0': 0.7, 'miyuki/round/11-0': 0.8, 'toho/round/11-0': 0.7, 'toho/cube/1.5mm': 1.1 }

export interface BeadForm {
  fill: string
  hatching: string
  inner: string[]
  gloss: string
  outlines: string[]
}

export function drawnBead(id: string): Bead {
  const bead = findBead(id)
  if (!bead || !(id in HOLE_MM)) throw new Error(`${id}: no bead the Drawings know`)
  return bead
}

/** As drawn, in px. */
export function drawnSize(bead: Bead): { length: number; height: number } {
  if (bead.formFactor.id === 'delica') return { length: DELICA_BOX.width - 2 * DELICA_BOX.inset, height: DELICA_BOX.height - 2 * DELICA_BOX.inset }
  return { length: bead.widthMm * PX_PER_MM, height: bead.heightMm * PX_PER_MM }
}

/** Clockwise from the top. */
const circle = (radius: number, points: number): Point[] =>
  Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * 2 * Math.PI
    return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) }
  })

const SOFT = 3.2
const CUT = 0.8

/** A box with near-sharp corners, clockwise from the top's middle, and the edges an overshoot carries on. */
function box(width: number, height: number): { shape: Point[]; edges: [Point, Point][] } {
  const [x, y] = [width / 2, height / 2]
  const quarter = [{ x: x - SOFT, y: -y + 0.2 }, { x: x - CUT, y: -y + CUT }, { x, y: -y + SOFT }]
  const right = [...quarter, { x, y: 0 }, ...quarter.map((point) => ({ x: point.x, y: -point.y })).reverse()]
  const left = right.map((point) => ({ x: -point.x, y: point.y })).reverse()
  return {
    shape: [{ x: 0, y: -y }, ...right, { x: 0, y }, ...left],
    edges: [-1, 1].flatMap((across) => [-1, 1].flatMap((down): [Point, Point][] => [
      [{ x: 0, y: down * y }, { x: across * (x - SOFT), y: down * y }],
      [{ x: across * x, y: 0 }, { x: across * x, y: down * (y - SOFT) }],
    ])),
  }
}

function cubeSide(size: number): BeadForm {
  const { shape, edges } = box(size, size)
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
  const { shape, edges } = box(size, size)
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
  const rim = (x: number, bow: number) => [{ x, y: -12 }, { x: x + bow, y: 0 }, { x, y: 12 }]
  return {
    fill: smoothPath(shape, true),
    hatching: hatching(0, half - 14, half - 5, SEED + 1),
    inner: [wobblyLine(rim(-radius + 5, -0.6), SEED + 2, 0.4), wobblyLine(rim(radius - 5, 0.6), SEED + 3, 0.4)],
    gloss: wobblyLine([{ x: -radius + 9, y: -half + 14 }, { x: -radius + 12.5, y: -half + 9.5 }, { x: -radius + 18, y: -half + 6.5 }], SEED + 4, 0.3),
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

/** Lying on its side, its hole running left to right. None for a Delica, which is HandDrawnDelica. */
export function sideForm(bead: Bead): BeadForm | undefined {
  const { length, height } = drawnSize(bead)
  if (bead.formFactor.id === 'delica') return undefined
  return bead.formFactor.id === 'cube' ? cubeSide(length) : roundSide(length, height)
}

/** Seen from its end, looking into the hole, which the page shows through (even-odd). */
export function endForm(bead: Bead): BeadForm {
  const { height } = drawnSize(bead)
  const hole = (HOLE_MM[bead.id]! * PX_PER_MM) / 2
  return bead.formFactor.id === 'cube' ? cubeEnd(height, hole) : ringEnd(height / 2, hole)
}

/** A `::drawing[name]` of one bead with its sizes, by its name. */
export const SIZED_BEADS: Readonly<Record<string, string>> = {
  'bead-sizes': 'miyuki/delica/11-0',
  'bead-sizes-cube': 'toho/cube/1.5mm',
  'bead-sizes-round-miyuki': 'miyuki/round/11-0',
  'bead-sizes-round-toho': 'toho/round/11-0',
}

/** `::drawing[bead-shapes]`: one of each shape on one thread. */
export const SHAPES_FIGURE = { width: 210, height: 100 }
