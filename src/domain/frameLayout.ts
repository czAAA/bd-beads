import type { GridPosition } from './grid'
import { nestedLoops } from './loopedFringe'

// A Custom frame's layout (ADR 0077, spec 0590): its panels and its bead positions, each with a centre and an angle, in
// bead widths from the bounding rectangle's top left. A position is named by its round (row, from the centre) and its
// place in that round (column, round the shape from panel 0), so the beads keep their names when rounds are added.

/** A point of a layout, in bead widths. */
export interface LayoutPoint {
  x: number
  y: number
}

/** One bead position: its name, its panel, its centre and the angle its panel lies at (radians, clockwise on screen). */
export interface LayoutPosition extends GridPosition, LayoutPoint {
  panel: number
  angle: number
}

/** A panel of a layout: the part it belongs to and that part's place in the making order (0 first). A part is beaded on
 * its own, all its panels at once (a round goes round every side), before the joins put the parts together. */
interface LayoutPanel {
  part: number
  order: number
  /** A Fringe earring's strand (ticket 0597): strung top to bottom in one pass, not in rows. */
  strand?: true
  /** The two base beads a Looped fringe's loop joins (ticket 1436), by their places in the base row: a strand whose
   * `positions` run in stringing order, from the first bead round to the second. */
  loop?: readonly [number, number]
  /** The section of the piece it lies in, where one is drawn on apart from the rest: a Fringe earring's top, and its
   * fringe. A Fill keeps to its section, never spreading into another however their beads touch; none, one section. */
  section?: number
}

/** A join between parts, in making order: a zip of two parts' edges, or the join that closes the piece, made last; on a
 * Kaleidocycle (ticket 0877, the Kali Primer) a triangle zipped into its Strip of four and closed into a Tetra, two
 * triangles' Mirror pair laced with Hinge Pins, or two Mirror pairs joined into the ring (its parts both pairs'). */
export interface LayoutJoin {
  step: 'zip' | 'close' | 'tetra' | 'pair' | 'ring'
  parts: readonly number[]
  /** The beads it rings, as indexes into `positions`, where they are not its parts' last rounds facing each other: a
   * Star's ridge row and the round beside it (ticket 0875). */
  beads?: readonly number[]
}

/** A layout's own symmetry (ticket 0706), what Mirror finds a Custom frame's counterparts by: how many turns about its
 * centre map it onto itself (a round shape's side count; one for a Kite or Fringe earring, which only reflect), and its
 * first mirror line through the centre (a Seam's or the spine's) in radians clockwise from straight up on screen. */
export interface LayoutSymmetry {
  fold: number
  line: number
}

/** The angle of a ray from the origin to a point, clockwise from straight up on screen (y down). */
function angleTo({ x, y }: LayoutPoint): number {
  return Math.atan2(x, -y)
}

/** What a Frame shape's panel builder makes of its settings. */
export interface FrameLayout {
  positions: readonly LayoutPosition[]
  panels: readonly LayoutPanel[]
  /** The joins that put its parts together once they are beaded, in making order; none for a shape of one part. */
  joins: readonly LayoutJoin[]
  /** The bounding rectangle, in bead widths: the Frame's footprint is the rows and columns that cover it. */
  width: number
  height: number
  /** The middle of the shape: where a Triangle's Seams meet, a Star's arms, a Kaleidocycle's hole. */
  centre: LayoutPoint
  /** The Seams between panels and parts, each a line, as far as the bounding rectangle. */
  seams: readonly (readonly [LayoutPoint, LayoutPoint])[]
  /** Its symmetry about its centre (ticket 0706); none for a layout with no mirror line, a turned grid's. */
  symmetry?: LayoutSymmetry
  /** How far a bead of it reaches out across its panel, in bead widths: a round shape's Bead's depth (ticket 0723). */
  beadDepth: number
  /** Beads that touch though the chart draws them apart, as pairs of indexes into `positions`: a peyote bead and those
   * of the round before that it sits between, which a steep Seam lifts off a corner pair (ticket 0723). */
  links?: readonly (readonly [number, number])[]
  /** Its rows woven as peyote's lines are (ticket 0814): the first in one pass, every later one in two, the beads of the
   * columns that sit higher, then those of the columns half a bead lower, named here; a Fringe earring's peyote top. */
  twoPasses?: { lower: readonly number[] }
  /** How many of its rows one pass weaves together (ticket 1438), in the blocks `blockStart` counts: a Fringe earring's
   * brick stitch top at a Drop above 1; none where every row is a pass of its own. */
  rowsAPass?: number
  /** Its rows worked back and forth across a spine (ticket 0874): each from one wing's end to the spine pair, its beads
   * named 0 and 1, and out along the other wing, the next row back; a Kite's. */
  acrossSpine?: true
  /** The finished face of a piece whose back is beaded as its mirror (ticket 0875, a Star): each round goes round front
   * and back, so Row order reads the back from the face, and a count takes each bead twice but these, on both (the
   * tips), as indexes into `positions`. */
  back?: { shared: readonly number[] }
  /** Two copies of one piece side by side (a pair of earrings): the vector from the first's beads to the second's, in
   * bead widths. Mirror lays the second as the first's reflection, Repeat as its copy. */
  pair?: LayoutPoint
  /** How much of its width and height is drawn space rather than beading (a Fringe earring's room for a ruler, ticket
   * 1371): left out of the Estimated size. */
  slack?: LayoutPoint
}

/** Beads whose outlines lie this close touch, in bead widths (ticket 0723): side by side, end to end, a corner pair at
 * its corner, or a Fringe earring's strand a quarter bead under the top. A packed round shape's column lies over half a
 * bead off the next but for the beads that touch, so those are not reached by distance alone. */
const TOUCHING = 0.3

const layouts = new Map<string, FrameLayout>()
/** The most beads the remembered layouts hold between them: a handle drag builds every size it passes, which at the
 * biggest is millions (ticket 1347). */
const REMEMBERED_BEADS = 200_000
let rememberedBeads = 0

/** A layout built once per kind and size, while it is among the last used. */
function remembered(key: string, build: () => FrameLayout): FrameLayout {
  const known = layouts.get(key)
  const layout = known ?? build()
  // Last used goes last, so the first are the ones to go.
  layouts.delete(key)
  layouts.set(key, layout)
  if (known) return layout
  rememberedBeads += layout.positions.length
  for (const [old, each] of layouts) {
    if (rememberedBeads <= REMEMBERED_BEADS || old === key) break
    layouts.delete(old)
    rememberedBeads -= each.positions.length
  }
  return layout
}

/** One part worked in Rounds from its own centre, at 0, 0: its positions (columns counted within the part, panels
 * within it) and the corners of its outline. */
interface RoundsPart {
  positions: LayoutPosition[]
  corners: LayoutPoint[]
  beadDepth: number
  links: [number, number][]
}

/** Geometric peyote in Rounds from the centre (research: custom-frame-beading-order.md) on a polygon of equal sides,
 * its corners at these angles, charted as a bead artist charts it (ticket 0723): a panel a side, round n with n beads a
 * side, each bead a width along it and `depth` out, stacked end to end in columns from the Seam at their end. */
function roundsPart(angles: readonly number[], rounds: number, depth: number): RoundsPart {
  const sides = angles.length
  const cot = (angle: number) => 1 / Math.tan(angle / 2)
  // How far a Seam from the centre to a corner of this angle runs out from a side for each width along it.
  const slope = (angle: number) => Math.tan(angle / 2)
  // Each side turns from the one before by the corner between them; side i runs from the corner it shares with side
  // i - 1 (along +) to the one it shares with side i + 1 (along -).
  const sideAngles = [0]
  for (let side = 1; side < sides; side += 1) sideAngles.push(sideAngles[side - 1]! + Math.PI - angles[side - 1]!)
  const frame = (side: number) => {
    const angle = sideAngles[side]!
    return { angle, along: { x: Math.cos(angle), y: Math.sin(angle) }, normal: { x: -Math.sin(angle), y: Math.cos(angle) } }
  }
  const positions: LayoutPosition[] = []
  const links: [number, number][] = []
  // Where each bead is in `positions`, by round, side and column: a bead sits between the two of the round before.
  const indexOf = new Map<string, number>()
  let outline = 0
  for (let round = 0; round < rounds; round += 1) {
    for (let side = 0; side < sides; side += 1) {
      const { angle, along, normal } = frame(side)
      const [ahead, behind] = [slope(angles[(side + sides - 1) % sides]!), slope(angles[side]!)]
      // The middle column stands where its first bead touches both Seams: off the side's middle on a rhombus.
      const middle = (behind - ahead) / (2 * (ahead + behind))
      for (let place = 0; place <= round; place += 1) {
        // Placed from the side's end that meets the panel before towards the next, so a round runs on round the shape.
        const column = round - 2 * place
        const offset = middle + column
        const first = depth / 2 + (column < 0 ? (0.5 - offset) * behind : (0.5 + offset) * ahead)
        const out = first + ((round - Math.abs(column)) / 2) * depth
        outline = Math.max(outline, out + depth / 2)
        for (const before of [column - 1, column + 1]) {
          const under = indexOf.get(`${round - 1}:${side}:${before}`)
          if (under !== undefined) links.push([under, positions.length])
        }
        indexOf.set(`${round}:${side}:${column}`, positions.length)
        positions.push({ row: round, column: side * (round + 1) + place, panel: side, angle, x: normal.x * out + along.x * offset, y: normal.y * out + along.y * offset })
      }
    }
  }
  // The outline's sides touch the outermost beads, its corners where the Seams reach them.
  const corners = angles.map((angle, side) => {
    const { along, normal } = frame(side)
    return { x: normal.x * outline - along.x * outline * cot(angle), y: normal.y * outline - along.y * outline * cot(angle) }
  })
  return { positions, corners, beadDepth: depth, links }
}

/** A part turned so that one of its corners points back to a point, the part lying out from it at an angle: its centre
 * that far from the point, or as far as the corner reaches, so the corner lands on it. */
function placedPart(part: RoundsPart, corner: number, at: LayoutPoint, outwards: number, distance?: number): RoundsPart {
  const reach = part.corners[corner]!
  const turn = outwards + Math.PI - Math.atan2(reach.y, reach.x)
  const away = distance ?? Math.hypot(reach.x, reach.y)
  const centre = { x: at.x + away * Math.cos(outwards), y: at.y + away * Math.sin(outwards) }
  const moved = ({ x, y }: LayoutPoint) => ({ x: centre.x + x * Math.cos(turn) - y * Math.sin(turn), y: centre.y + x * Math.sin(turn) + y * Math.cos(turn) })
  return {
    positions: part.positions.map((position) => ({ ...position, ...moved(position), angle: position.angle + turn })),
    corners: part.corners.map(moved),
    beadDepth: part.beadDepth,
    links: part.links,
  }
}

/** A part's Seams: from its centre to each corner. */
function partSeams(part: RoundsPart, centre: LayoutPoint): [LayoutPoint, LayoutPoint][] {
  return part.corners.map((corner) => [centre, corner])
}

/** Parts put together: their positions named on, part after part (column = the part's place × its round's beads + the
 * bead's column in the part), so a bead keeps its name when the Part size changes. */
function joinedParts(parts: readonly RoundsPart[]): { positions: LayoutPosition[]; panels: LayoutPanel[]; links: [number, number][] } {
  const positions: LayoutPosition[] = []
  const panels: LayoutPanel[] = []
  const links: [number, number][] = []
  parts.forEach((part, index) => {
    const sides = part.corners.length
    const firstPanel = panels.length
    // One at a time: a big part holds more than a call takes arguments (ticket 1347).
    for (const [a, b] of part.links) links.push([positions.length + a, positions.length + b])
    for (let side = 0; side < sides; side += 1) panels.push({ part: index, order: index })
    for (const position of part.positions) {
      positions.push({ ...position, column: index * sides * (position.row + 1) + position.column, panel: firstPanel + position.panel })
    }
  })
  return { positions, panels, links }
}

/** A layout worked out round 0, 0, moved so its beads sit in the middle of a box hugging them: half a bead's diagonal
 * round their centres, not the empty points of the shape's corners. Its Seams stop at the box. */
function boxed(
  raw: Pick<FrameLayout, 'positions' | 'panels' | 'seams' | 'beadDepth' | 'links' | 'symmetry' | 'twoPasses' | 'rowsAPass' | 'back' | 'pair' | 'slack'> & { joins?: readonly LayoutJoin[] },
  middle: LayoutPoint = { x: 0, y: 0 },
): FrameLayout {
  const pad = Math.hypot(0.5, raw.beadDepth / 2)
  const left = Math.min(...raw.positions.map(({ x }) => x)) - pad
  const top = Math.min(...raw.positions.map(({ y }) => y)) - pad
  const width = Math.max(...raw.positions.map(({ x }) => x)) + pad - left
  const height = Math.max(...raw.positions.map(({ y }) => y)) + pad - top
  const shift = ({ x, y }: LayoutPoint) => ({ x: x - left, y: y - top })
  // A Seam runs from its first point, inside the box, towards its second, as far as the box.
  const clipped = (from: LayoutPoint, to: LayoutPoint): LayoutPoint => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const reach = Math.min(1, dx > 0 ? (width - from.x) / dx : dx < 0 ? -from.x / dx : Infinity, dy > 0 ? (height - from.y) / dy : dy < 0 ? -from.y / dy : Infinity)
    return { x: from.x + dx * reach, y: from.y + dy * reach }
  }
  return {
    positions: raw.positions.map((position) => ({ ...position, ...shift(position) })),
    panels: raw.panels,
    joins: raw.joins ?? [],
    width,
    height,
    centre: shift(middle),
    seams: raw.seams.map(([from, to]) => [shift(from), clipped(shift(from), shift(to))] as const),
    beadDepth: raw.beadDepth,
    ...(raw.links ? { links: raw.links } : {}),
    ...(raw.symmetry ? { symmetry: raw.symmetry } : {}),
    ...(raw.twoPasses ? { twoPasses: raw.twoPasses } : {}),
    ...(raw.rowsAPass ? { rowsAPass: raw.rowsAPass } : {}),
    ...(raw.back ? { back: raw.back } : {}),
    ...(raw.pair ? { pair: raw.pair } : {}),
    ...(raw.slack ? { slack: raw.slack } : {}),
  }
}

/** A Triangle (3 corners) or Warped Square (4) in Rounds from the centre: one part, a panel a side, round n with
 * k × n beads, a Seam from the centre to each corner, its beads packed by the Bead's `depth` (ticket 0723). */
export function roundsLayout(corners: number, rounds: number, depth: number): FrameLayout {
  return remembered(`rounds:${corners}:${rounds}:${depth}`, () => {
    const part = roundsPart(Array.from({ length: corners }, () => Math.PI - (2 * Math.PI) / corners), rounds, depth)
    // A Seam to a corner is a mirror line of a regular polygon.
    const symmetry = { fold: corners, line: angleTo(part.corners[0]!) }
    return boxed({ ...joinedParts([part]), seams: partSeams(part, { x: 0, y: 0 }), beadDepth: part.beadDepth, symmetry })
  })
}

/** A Star's five arms meet at its centre with this angle each. */
const STAR_ARMS = 5
const STAR_ARM = (2 * Math.PI) / STAR_ARMS

/** A Star (research: the MiniStar; ticket 0875) as its finished face: five arms, one up, each rows of 1 … R … 1 along
 * its ridge. Square j, centred on a notch, is arm j's half facing arm j + 1, arm j's ridge (its partial last round) and
 * arm j + 1's half facing it, round n n beads a half; the back mirrors the face, the squares zipped along the ridges. */
export function starLayout(partSize: number, depth: number): FrameLayout {
  return remembered(`star:${partSize}:${depth}`, () => {
    const slope = Math.tan(STAR_ARM / 2)
    // The ridge's first bead, where the first beads of neighbouring arms touch at their corners. Rows lie a little
    // further apart than peyote's, as far as lets five arms fill a flat circle.
    const first = 0.5 + depth / 2 / slope
    const outwards = (arm: number) => -Math.PI / 2 + (arm % STAR_ARMS) * STAR_ARM
    const bead = (arm: number, along: number, across: number, row: number, column: number, panel: number): LayoutPosition => {
      const angle = outwards(arm)
      return { row, column, panel, angle, x: along * Math.cos(angle) - across * Math.sin(angle), y: along * Math.sin(angle) + across * Math.cos(angle) }
    }
    const positions: LayoutPosition[] = []
    const panels: LayoutPanel[] = []
    const ridges: number[][] = []
    const besideRidge: number[][] = []
    for (let square = 0; square < STAR_ARMS; square += 1) {
      const [own, next] = [2 * square, 2 * square + 1]
      panels.push({ part: square, order: square }, { part: square, order: square })
      for (let round = 1; round < partSize; round += 1) {
        // Round n lies k = R - n rows off the ridges, named round the square: arm j's half out from the centre, then arm
        // j + 1's back in.
        const off = partSize - round
        const column = square * 2 * round
        for (let place = 0; place < round; place += 1) positions.push(bead(square, first + off + 2 * place, off * slope, round - 1, column + place, own))
        if (round === partSize - 1) besideRidge[(square + 1) % STAR_ARMS] = Array.from({ length: round }, (_unused, place) => positions.length + place)
        for (let place = 0; place < round; place += 1) positions.push(bead(square + 1, first + off + 2 * (round - 1 - place), -off * slope, round - 1, column + round + place, next))
      }
      // Its last round, arm j's ridge, named as its round's first half would be.
      ridges[square] = Array.from({ length: partSize }, (_unused, place) => positions.length + place)
      for (let place = 0; place < partSize; place += 1) positions.push(bead(square, first + 2 * place, 0, partSize - 1, square * 2 * partSize + place, own))
    }
    // A Seam down each valley, from the centre to the notch, where the outlines of the arms either side meet.
    const notch = (first + partSize - 1) / Math.cos(STAR_ARM / 2)
    const seams = Array.from({ length: STAR_ARMS }, (_unused, arm): [LayoutPoint, LayoutPoint] => {
      const valley = outwards(arm) + STAR_ARM / 2
      return [{ x: 0, y: 0 }, { x: notch * Math.cos(valley), y: notch * Math.sin(valley) }]
    })
    // Squares j and j + 1 are zipped along arm j + 1's ridges: its ridge row and square j's round beside it.
    const zip = (square: number): number[] => [...ridges[(square + 1) % STAR_ARMS]!, ...besideRidge[(square + 1) % STAR_ARMS]!]
    const joins: LayoutJoin[] = [
      ...[0, 1, 2, 3].map((square): LayoutJoin => ({ step: 'zip', parts: [square, square + 1], beads: zip(square) })),
      { step: 'close', parts: [4, 0], beads: zip(4) },
    ]
    const back = { shared: ridges.map((ridge) => ridge[ridge.length - 1]!) }
    // A valley is a mirror line of the Star, through the arm across from it.
    const symmetry = { fold: STAR_ARMS, line: STAR_ARM / 2 }
    return boxed({ positions, panels, joins, seams, beadDepth: depth, symmetry, back })
  })
}

/** The centre of a placed part: the middle of its corners (a rhombus's and a triangle's centres are their corners'). */
function middleOf(part: RoundsPart): LayoutPoint {
  return { x: part.corners.reduce((sum, { x }) => sum + x, 0) / part.corners.length, y: part.corners.reduce((sum, { y }) => sum + y, 0) / part.corners.length }
}

/** How far a Kaleidocycle's triangles stand from the middle, in bead widths: the hole, and the gap between triangles. */
const KALEIDOCYCLE_HOLE = 1

/** A Kaleidocycle (research: the CGB Kali Primer) drawn as its finished face: six peyote Triangles of Part size beads a
 * side round a hole, each beaded on its own, then joined as the primer joins them (ticket 0877): each zipped into its
 * Strip and Tetra, the face's Mirror pairs laced on gaps 1–2, 3–4, 5–6, then the pairs joined into the ring off this face. */
export function kaleidocycleLayout(partSize: number, depth: number): FrameLayout {
  return remembered(`kaleidocycle:${partSize}:${depth}`, () => {
    const triangle = roundsPart([Math.PI / 3, Math.PI / 3, Math.PI / 3], partSize, depth)
    const centre = { x: 0, y: 0 }
    const outwards = (part: number) => -Math.PI / 2 + (part * Math.PI) / 3
    const apex = (part: number) => ({ x: KALEIDOCYCLE_HOLE * Math.cos(outwards(part)), y: KALEIDOCYCLE_HOLE * Math.sin(outwards(part)) })
    const parts = Array.from({ length: 6 }, (_unused, part) => placedPart(triangle, 0, apex(part), outwards(part)))
    const side = Math.hypot(triangle.corners[0]!.x - triangle.corners[1]!.x, triangle.corners[0]!.y - triangle.corners[1]!.y)
    const gaps = parts.map((_part, part): [LayoutPoint, LayoutPoint] => {
      // Down the middle of the gap to the next triangle, from the hole out as far as the triangles' sides.
      const from = { x: (apex(part).x + apex((part + 1) % 6).x) / 2, y: (apex(part).y + apex((part + 1) % 6).y) / 2 }
      const towards = outwards(part) + Math.PI / 6
      return [from, { x: from.x + side * Math.cos(towards), y: from.y + side * Math.sin(towards) }]
    })
    const joins: LayoutJoin[] = [
      ...parts.map((_part, part): LayoutJoin => ({ step: 'tetra', parts: [part] })),
      ...[0, 2, 4].map((part): LayoutJoin => ({ step: 'pair', parts: [part, part + 1] })),
      ...[0, 2, 4].map((part): LayoutJoin => ({ step: 'ring', parts: [part, part + 1, (part + 2) % 6, (part + 3) % 6], beads: [] })),
    ]
    // The gap between two triangles is a mirror line of the ring, through the gap across from it.
    const symmetry = { fold: parts.length, line: Math.PI / 6 }
    return boxed({ ...joinedParts(parts), joins, seams: [...parts.flatMap((part) => partSeams(part, middleOf(part))), ...gaps], beadDepth: triangle.beadDepth, symmetry }, centre)
  })
}

/** A Kite row's beads a wing, its spine bead included (ticket 0874): a wing gains a bead every two rows, so the rows from
 * the point (row 0 first) hold 2, 2, 4, 4, 6 … beads. */
function kiteWingBeads(row: number): number {
  return Math.floor(row / 2) + 1
}

/** A Kite (ticket 0874): two flat peyote wings on a herringbone spine, in Rows from its point, its beads a width along
 * a wing's rows and `depth` across, each row half a depth on and a width nearer the spine. A bead is named by its row
 * and its place out from the spine, the left wing's even and the right's odd, so it keeps its name when Rows change. */
export function kiteLayout(rows: number, depth: number): FrameLayout {
  return remembered(`kite:${rows}:${depth}`, () => {
    // The right wing's rows rise outwards at 90 degrees less the peyote lattice's angle, atan(depth / 2).
    const step = Math.hypot(1, depth / 2)
    const outwards = { x: depth / 2 / step, y: -1 / step }
    // A spine bead's inner corners touch the spine.
    const spine = outwards.x / 2 + depth / 2 / step
    const wings = [
      { side: 0, mirror: -1, angle: Math.PI / 2 - Math.atan(depth / 2) },
      { side: 1, mirror: 1, angle: Math.PI / 2 + Math.atan(depth / 2) },
    ] as const
    const positions: LayoutPosition[] = []
    for (let row = 0; row < rows; row += 1) {
      for (const { side, mirror, angle } of wings) {
        for (let place = 0; place < kiteWingBeads(row); place += 1) {
          const x = mirror * (spine + 2 * place * outwards.x)
          positions.push({ row, column: 2 * place + side, panel: side, angle, x, y: row * step + 2 * place * outwards.y })
        }
      }
    }
    // The spine runs from the point down past the last row's pair.
    const seam: [LayoutPoint, LayoutPoint] = [{ x: 0, y: 0 }, { x: 0, y: rows * step }]
    const laid = boxed({ positions, panels: wings.map(() => ({ part: 0, order: 0 })), seams: [seam], beadDepth: depth, symmetry: MIRRORED_ACROSS }, { x: 0, y: ((rows - 1) * step) / 2 })
    return { ...laid, acrossSpine: true }
  })
}

/** The symmetry of a shape that only reflects across its upright middle (ticket 0706): a Kite about its spine, a Fringe
 * earring about the middle of its top. */
const MIRRORED_ACROSS: LayoutSymmetry = { fold: 1, line: 0 }

/** A Fringe earring's settings (ticket 0597): its Width, its top's rows and shape, and its strands' style and that
 * style's sizes. */
export interface FringeSettings {
  topWidth: number
  topRows: number
  /** The top's shape (ticket 1433): a point over a level base, a diamond, which narrows to a point again under its widest
   * row, an arrowhead (ticket 1434), which narrows there for Lower rows to a level base, or a Long diamond (ticket 1435),
   * a diamond with Body rows between its two points; a point where left out. */
  topShape?: 'point' | 'diamond' | 'arrowhead' | 'longDiamond'
  /** An arrowhead's rows under its widest one. */
  lowerRows?: number
  /** A Long diamond's full-width rows between its points. */
  bodyRows?: number
  fringeStyle: 'straight' | 'v' | 'looped' | 'slanted' | 'tail'
  /** The longest strand of any fringe but a Looped one, which has none. */
  fringeLength?: number
  /** A V's slope (ticket 1431): how many beads longer a strand is than its neighbour out from the middle; a Slanted
   * fringe's (ticket 1432): than its neighbour toward the short side. */
  fringeStep?: number
  /** How many beads lower a tail's outermost strands end than the strands beside it (ticket 1435). */
  tailLength?: number
  /** A Looped fringe's straight beads on each side of a loop before it curves (ticket 1436). */
  loopDrop?: number
  /** Two earrings side by side, the second named from this column on (a pair); one where left out. */
  pair?: boolean
}

/** A strand's beads are named by their row of the fringe from this row down, and by their strand as the column, so
 * neither the top's rows nor a strand's beads are renamed when Top rows, Fringe length or Fringe step change. */
const STRAND_ROW = 1000

/** A pair's second earring is named from this column on, so its beads keep their names as Width changes. A shortcut: a
 * Width is at most 30, so no earring reaches it. */
export const SECOND_EARRING_COLUMN = 1000

/** The empty space between a pair's earrings, in bead widths. */
const EARRING_GAP = 3

/** A body row's name (ticket 0814): its place from the base row up, from this row on. Below the point's, so the rows of
 * the top read from the base up in the order of their names, and apart from them, so the point's beads keep their names
 * as the body grows under it. */
const BODY_ROW = -1000

/** A lower row's name (ticket 1433): its place from the one under the widest row down, from this row on. Past the
 * point's, so Row order's lines go up from the widest row and then down from it, and neither half renames the other. */
const LOWER_ROW = 500

/** The name of the row a top row's block of `drop` rows starts at (ticket 1438), its rows woven in one pass: the body's,
 * the point's and the lower rows' blocks are each counted from their own first row, so none runs from one into another. */
export function blockStart(row: number, drop: number): number {
  const from = row < 0 ? BODY_ROW : row < LOWER_ROW ? 0 : LOWER_ROW
  return from + Math.floor((row - from) / drop) * drop
}

/** Where the Seam lies in the space between a top and its strands, this far under the top's lower edge: clear of the
 * strand ruler under it. */
const SEAM_UNDER_BASE = 0.15

/** The room under the Seam for a strand's number, over its first bead (ticket 1371), in bead widths, and how far a
 * two-digit one reaches either side of its strand's middle. */
const NUMBER_ROOM = 0.85
const NUMBER_REACH = 0.35

/** Where a strand hangs under a top: how far in from the widest row's first bead, and how many rows its column ends below
 * that row. */
interface StrandPlace {
  x: number
  base: number
}

/** The space between a top and its strands on an earring's left half (tickets 1371, 1433), from the top's beads and
 * where its strands hang: the Seam's height at x, clear of every bead, sloping as the lower edge does, and how far under
 * its column a strand starts, the same for each, so every number has its room under the Seam. */
function underTop(beads: readonly LayoutPoint[], strands: readonly StrandPlace[], depth: number): { seam(x: number): number; gap: number } {
  const middle = (strands[0]!.x + strands.at(-1)!.x) / 2
  const half = strands.slice(0, Math.ceil(strands.length / 2))
  // The rows from the outer strand to the first of the deepest ones, a peyote column's half a row aside: 0 when level.
  const deepest = Math.floor(half.at(-1)!.base)
  const notch = deepest - Math.floor(strands[0]!.base)
  const slope = notch ? (notch * depth) / half.findIndex(({ base }) => Math.floor(base) === deepest) : 0
  const edge = Math.max(...beads.filter(({ x }) => x <= middle).map(({ x, y }) => y - slope * x)) + depth / 2
  const seam = (x: number) => edge + slope * (Math.min(x, middle) + 0.5) + SEAM_UNDER_BASE
  // A steep Seam (a high Drop) must clear the strand's inner corner too.
  const start = (x: number) => (slope ? Math.max(seam(x + NUMBER_REACH) + NUMBER_ROOM, seam(x + 0.5) + SEAM_UNDER_BASE) : seam(x) + NUMBER_ROOM)
  return { seam, gap: Math.max(...half.map(({ x, base }) => start(x) - base * depth - depth / 2)) }
}

/** The Fringe step where none is set or saved: every V's before it was a size (ticket 1431). */
export const DEFAULT_FRINGE_STEP = 2

/** The fringe's row a strand starts on, the top's lower edge over it (ticket 1431), counted from the one under the base
 * row (`fringeBase`): `base` is how many rows its column ends below that row. A peyote column's half a row lowers its
 * strand but starts it no row later. */
function fringeUpperEdge(base: number): number {
  return Math.floor(base)
}

/** How many of a tail fringe's strands on each side end early (ticket 1435): about a quarter of them, so the tail
 * between is about half as wide as the fringe, in its middle at every Width, and at least a strand. */
function strandsBesideTail(strands: number): number {
  return Math.round(strands / 4)
}

/** The row a strand ends before, the fringe's bottom edge (StarterGallery card): the middle strand's a Fringe length under
 * the row it starts on, `from`, level there straight, in a V a Fringe step higher a strand out, beside a tail its Tail
 * length higher (ticket 1435); a Slanted fringe's last that deep, each before it a step higher (ticket 1432). */
function fringeBottomEdge({ fringeStyle, fringeLength = 0, fringeStep = DEFAULT_FRINGE_STEP, tailLength = fringeStep }: FringeSettings, from: number, strand: number, last: number): number {
  if (fringeStyle === 'straight') return from + fringeLength
  if (fringeStyle === 'slanted') return from + fringeLength - fringeStep * (last - strand)
  const v = from + fringeLength - fringeStep * Math.floor(Math.abs(strand - last / 2))
  const beside = fringeStyle === 'tail' && Math.min(strand, last - strand) < strandsBesideTail(last + 1)
  return beside ? v + fringeStep - tailLength : v
}

/** The most a tail may hang past the strands beside it (ticket 1435) for the Fringe length to leave each of them a bead;
 * under 1 where it is too short for any tail. */
export function tailRoom(settings: FringeSettings, top: FringeTop): number {
  const { strands } = fringeBase(settings, top)
  const from = rowsUnder(settings, top, Math.floor((strands - 1) / 2))
  const beside = Array.from({ length: strandsBesideTail(strands) }, (_unused, strand) => fringeBottomEdge({ ...settings, tailLength: 0 }, from, strand, strands - 1) - rowsUnder(settings, top, strand))
  return Math.min(...beside) - 1
}

/** The row a strand starts on and the one it ends before, its length what lies between: never less than one bead. */
function strandEnds(settings: FringeSettings, bases: readonly number[], strand: number): { start: number; end: number } {
  const start = fringeUpperEdge(bases[strand]!)
  const from = fringeUpperEdge(bases[Math.floor((bases.length - 1) / 2)]!)
  return { start, end: Math.max(start + 1, fringeBottomEdge(settings, from, strand, bases.length - 1)) }
}

/** How a Fringe earring's top is woven (ticket 0814), read from its Technique's geometry, never its name: rows that
 * shift half a bead every Drop rows (brick stitch), straight rows (loom), or columns that shift half a bead every Drop
 * columns (peyote); and whether a line after the first takes two passes, as peyote's do. */
export interface FringeTop {
  lines: 'shiftedRows' | 'rows' | 'columns'
  drop: number
  twoPasses: boolean
}

/** A brick-stitch top of 1-drop, as a Fringe earring was made before it could be woven otherwise. */
const BRICK_TOP: FringeTop = { lines: 'shiftedRows', drop: 1, twoPasses: false }

/** How many blocks of Drop a peyote top's Width makes, and its middle block's place. */
function peyoteBlocks(topWidth: number, drop: number): { blocks: number; middle: number } {
  const blocks = Math.max(1, Math.floor(topWidth / drop))
  return { blocks, middle: (blocks - 1) / 2 }
}

/** How many blocks of Drop a peyote top's column lies out from its middle one. */
function blockOut(topWidth: number, drop: number, column: number): number {
  return Math.abs(Math.floor(column / drop) - peyoteBlocks(topWidth, drop).middle)
}

/** The rows a Fringe earring's point takes to taper from its Width (ticket 0814): brick stitch a stitch a row block, to
 * one bead (ticket 1336; an older file's W−1 rows read as the point cut one row short, the same pair on top); loom a bead off each side a row, to one or two; peyote its middle column's, a stitch less a block outwards, to
 * one. */
export function fringePointRows(topWidth: number, top: FringeTop = BRICK_TOP): number {
  if (top.lines === 'shiftedRows') return topWidth * top.drop
  if (top.lines === 'rows') return Math.ceil(topWidth / 2)
  return peyoteBlocks(topWidth, top.drop).middle + 1
}

/** The full-width rows under a top's point (ticket 0814): a Long diamond's Body rows (ticket 1435), or a point's Top rows
 * beyond what it tapers by, which only a layout asked for directly has. */
function fringeBodyRows({ topWidth, topRows, bodyRows = 0 }: FringeSettings, top: FringeTop): number {
  return bodyRows + Math.max(0, topRows - fringePointRows(topWidth, top))
}

/** Whether a top narrows to a point again under its widest row: a diamond, a Long one too (ticket 1435). */
export function isDiamond(topShape: FringeSettings['topShape']): boolean {
  return topShape === 'diamond' || topShape === 'longDiamond'
}

/** What of a Fringe earring's settings shapes its top's lower edge. */
type LowerEdge = Pick<FringeSettings, 'topWidth' | 'topShape' | 'lowerRows'>

/** The row a top's strands hang from: how many there are, how far in from the widest row's first bead the first hangs, and
 * how many rows below the widest row it lies. The widest row itself, but an arrowhead's lowest (ticket 1434), as far
 * in as its Lower rows narrow it: half a bead a side a block in brick stitch, a bead in loom, a block of Drop in peyote. */
export function fringeBase({ topWidth, topShape, lowerRows = 0 }: LowerEdge, top: FringeTop): { strands: number; inset: number; level: number } {
  if (topShape !== 'arrowhead') return { strands: topWidth, inset: 0, level: 0 }
  const inset = top.lines === 'shiftedRows' ? Math.ceil(lowerRows / top.drop) / 2 : lowerRows * top.drop
  return { strands: topWidth - 2 * inset, inset, level: lowerRows }
}

/** How many rows a strand's column ends below the level of its fringe's base (ticket 1433), down to its own lowest bead:
 * only a diamond's do. There a brick column's beads lie on every other block of Drop rows, so it goes two blocks deeper a
 * column toward the middle; loom goes a row, peyote a row a block. */
export function rowsUnder({ topWidth, topShape }: LowerEdge, top: FringeTop, column: number): number {
  if (!isDiamond(topShape)) return 0
  if (top.lines === 'columns') return peyoteBlocks(topWidth, top.drop).middle - blockOut(topWidth, top.drop, column)
  const inward = Math.min(column, topWidth - 1 - column)
  return top.lines === 'shiftedRows' ? 2 * top.drop * inward : inward
}

/** Where a top's strands hang, from the left: under each bead of its base. A peyote top's lower columns end `below` more. */
function strandPlaces(settings: FringeSettings, top: FringeTop, below: (column: number) => number = () => 0): StrandPlace[] {
  const { strands, inset, level } = fringeBase(settings, top)
  return Array.from({ length: strands }, (_unused, strand) => ({ x: inset + strand, base: level + rowsUnder(settings, top, strand) + below(inset + strand) }))
}

/** A row-woven top's row a number of steps in from its widest: how many beads, and how far in its first lies. */
function rowIn(topWidth: number, top: FringeTop, step: number): { beads: number; x: number } {
  return top.lines === 'shiftedRows' ? { beads: topWidth - step, x: step / 2 } : { beads: topWidth - 2 * step, x: step }
}

/** A row-woven top (ticket 0814): its body from the base up, brick stitch's blocks of Drop rows a bead fewer every other
 * one; its point, a stitch shorter on each side a block or loom row; a diamond's lower rows, its point upside down
 * (ticket 1433), or an arrowhead's, as many of them as its Lower rows. Returns where its strands hang. */
function rowsTop(settings: FringeSettings, top: FringeTop, positions: LayoutPosition[], depth: number): StrandPlace[] {
  const { topWidth, topRows, topShape } = settings
  const point = fringePointRows(topWidth, top)
  const body = fringeBodyRows(settings, top)
  const shifted = top.lines === 'shiftedRows'
  for (let line = 0; line < body; line += 1) {
    const inset = shifted ? Math.floor(line / top.drop) % 2 : 0
    for (let column = 0; column < topWidth - inset; column += 1) positions.push({ row: BODY_ROW + line, column, panel: 0, angle: 0, x: inset / 2 + column, y: -line * depth })
  }
  for (let row = 0; row < Math.min(topRows, point); row += 1) {
    const { beads, x } = rowIn(topWidth, top, Math.floor(row / top.drop))
    for (let column = 0; column < beads; column += 1) positions.push({ row, column, panel: 0, angle: 0, x: x + column, y: -(body + row) * depth })
  }
  for (let line = 0; line < (isDiamond(topShape) ? point - top.drop : fringeBase(settings, top).level); line += 1) {
    const { beads, x } = rowIn(topWidth, top, Math.floor(line / top.drop) + 1)
    for (let column = 0; column < beads; column += 1) positions.push({ row: LOWER_ROW + line, column, panel: 0, angle: 0, x: x + column, y: (line + 1) * depth })
  }
  return strandPlaces(settings, top)
}

/** A peyote top (ticket 0814): columns a stitch shorter a block of Drop outwards, every other block half a bead lower,
 * each named from its base up, body then point, then a diamond's lower beads from the base down (ticket 1433), or as many
 * of them as an arrowhead's Lower rows. Returns where its strands hang, a lower column's half a row lower. */
function columnsTop(settings: FringeSettings, top: FringeTop, positions: LayoutPosition[], depth: number): StrandPlace[] {
  const { topWidth, topRows, topShape } = settings
  const { level } = fringeBase(settings, top)
  const point = fringePointRows(topWidth, top)
  const body = fringeBodyRows(settings, top)
  const below = (column: number) => (blockOut(topWidth, top.drop, column) % 2) / 2
  for (let column = 0; column < topWidth; column += 1) {
    const out = blockOut(topWidth, top.drop, column)
    const under = topShape === 'arrowhead' ? Math.min(level, point - 1 - out) : rowsUnder(settings, top, column)
    const base = below(column) * depth
    for (let line = 0; line < body; line += 1) positions.push({ row: BODY_ROW + line, column, panel: 0, angle: 0, x: column, y: base - line * depth })
    for (let row = 0; row < Math.min(topRows, point - out); row += 1) positions.push({ row, column, panel: 0, angle: 0, x: column, y: base - (body + row) * depth })
    for (let line = 0; line < under; line += 1) positions.push({ row: LOWER_ROW + line, column, panel: 0, angle: 0, x: column, y: base + (line + 1) * depth })
  }
  return strandPlaces(settings, top, below)
}

/** A Fringe earring (tickets 0597, 0814): a top in brick stitch, loom or peyote, its point (cut off by fewer Top rows)
 * over a full-width body, a diamond's lower point (ticket 1433) or an arrowhead's lower rows (ticket 1434); under each
 * bead of its base a strand, or loops joining them two by two (ticket 1436); a Seam between. */
export function fringeLayout(settings: FringeSettings, top: FringeTop = BRICK_TOP, depth = 1): FrameLayout {
  const { topWidth, topRows, topShape = 'point', lowerRows = 0, bodyRows = 0, fringeStyle, fringeLength, fringeStep = DEFAULT_FRINGE_STEP, tailLength, loopDrop = 0, pair = false } = settings
  return remembered(`fringe:${topWidth}:${topRows}:${topShape}:${lowerRows}:${bodyRows}:${fringeStyle}:${fringeLength}:${fringeStep}:${tailLength}:${loopDrop}:${top.lines}:${top.drop}:${top.twoPasses}:${depth}:${pair}`, () => {
    const shift = topWidth + EARRING_GAP
    const positions: LayoutPosition[] = []
    const panels: LayoutPanel[] = []
    const seams: (readonly [LayoutPoint, LayoutPoint])[] = []
    const lower: number[] = []
    let gap = 0
    // One earring: its top (panel 0 of its own) and a strand under each base bead, then its Seams. Each earring is two
    // sections, its top's numbered 2 × its index and its fringe's the next.
    const earring = (index: number) => {
      const [dx, columns] = [index * shift, index * SECOND_EARRING_COLUMN]
      const first = positions.length
      const strands = top.lines === 'columns' ? columnsTop(settings, top, positions, depth) : rowsTop(settings, top, positions, depth)
      const under = underTop(positions.slice(first), strands, depth)
      gap = under.gap
      const topPanel = panels.length
      panels.push({ part: topPanel, order: topPanel, section: 2 * index })
      for (let at = first; at < positions.length; at += 1) positions[at] = { ...positions[at]!, panel: topPanel }
      // Loops hang level, under the lower columns of a peyote top, so they lie round one centre.
      const loopsTop = Math.max(...strands.map(({ base }) => base)) * depth + depth / 2 + gap
      const inset = strands[0]!.x
      for (const { from, to, beads } of fringeStyle === 'looped' ? nestedLoops(strands.length, loopDrop, depth) : []) {
        const panel = panels.length
        panels.push({ part: panel, order: panel, strand: true, section: 2 * index + 1, ...(from < to ? { loop: [from, to] as const } : {}) })
        for (const { row, column, x, y, angle } of beads) positions.push({ row: STRAND_ROW + row, column: column + Math.floor(inset), panel, angle, x: inset + x, y: loopsTop + y })
      }
      // Rows count from the base's own level, so an arrowhead's strands keep their names as its Lower rows change.
      const { level } = fringeBase(settings, top)
      const bases = strands.map(({ base }) => base - level)
      for (const [strand, { x, base }] of fringeStyle === 'looped' ? [] : strands.entries()) {
        const panel = panels.length
        panels.push({ part: panel, order: panel, strand: true, section: 2 * index + 1 })
        // A pair's second fringe is the first's reflection (ticket 1432): the same strands where its two sides are alike.
        const { start, end } = strandEnds(settings, bases, index === 0 ? strand : strands.length - 1 - strand)
        const lowered = (base - start) * depth
        // Named by the column it hangs in or half a bead right of, so a strand stays put within that half as Lower rows change.
        for (let row = start; row < end; row += 1) positions.push({ row: STRAND_ROW + row, column: Math.floor(x), panel, angle: 0, x, y: lowered + depth + gap + row * depth })
      }
      for (let at = first; at < positions.length; at += 1) positions[at] = { ...positions[at]!, column: positions[at]!.column + columns, x: positions[at]!.x + dx }
      // One level line, under a peyote top's lower columns where its columns end at two heights; down a diamond's two
      // lower edges, a line each (ticket 1433).
      const [side, tip] = [under.seam(inset - 0.5), { x: dx + (topWidth - 1) / 2, y: under.seam(topWidth) }]
      const [left, right] = [{ x: dx + inset - 0.5, y: side }, { x: dx + topWidth - inset - 0.5, y: side }]
      seams.push(...(tip.y === side ? [[left, right] as const] : [[left, tip] as const, [right, tip] as const]))
      if (top.lines === 'columns') lower.push(...Array.from({ length: topWidth }, (_unused, column) => column).filter((column) => blockOut(topWidth, top.drop, column) % 2 > 0).map((column) => column + columns))
    }
    earring(0)
    if (pair) earring(1)
    const middle = { x: ((pair ? shift : 0) + topWidth - 1) / 2, y: 0 }
    // The drawn space is room for a ruler, not beading: the Estimated size leaves out what it has over the bead or so
    // of thread a shallow Bead's strands hang by.
    const slack = { x: 0, y: gap - (1 - Math.min(depth, 1)) }
    return boxed(
      { positions, panels, seams, slack, beadDepth: depth, symmetry: MIRRORED_ACROSS, ...(top.twoPasses ? { twoPasses: { lower } } : {}), ...(top.lines === 'shiftedRows' && top.drop > 1 ? { rowsAPass: top.drop } : {}), ...(pair ? { pair: { x: shift, y: 0 } } : {}) },
      middle,
    )
  })
}

/** How far a top row of a Fringe earring starts in from its base row's first bead, named as `fringeLayout` names it. */
function fringeRowInset(row: number, top: FringeTop): number {
  if (top.lines === 'columns') return 0
  const shifted = top.lines === 'shiftedRows'
  if (row < 0) return shifted ? (Math.floor((row - BODY_ROW) / top.drop) % 2) / 2 : 0
  return shifted ? Math.floor(row / top.drop) / 2 : row
}

/** The name a Fringe earring's bead takes as the handle on one side of its shape moves it from `before` to `after`, so
 * it stays where it lay: `left` takes the columns along (`middle`, both sides, half as far), `top` keeps a top bead
 * as many rows up from the base. `right` and `bottom` keep names, growing where `fringeLayout` already adds. */
export function fringeRenamed(before: FringeSettings, after: FringeSettings, top: FringeTop, side: 'top' | 'right' | 'bottom' | 'left' | 'middle'): (position: GridPosition) => GridPosition {
  const wider = after.topWidth - before.topWidth
  // A peyote top's columns step out from its middle, so its Width grows evenly, half a side, whichever handle moves it.
  const by = side === 'middle' ? Math.trunc(wider / 2) : top.lines === 'columns' && (side === 'left' || side === 'right') ? wider / 2 : side === 'left' ? wider : 0
  if (by) return ({ row, column }) => ({ row, column: column + by })
  if (side !== 'top') return (position) => position
  const [was, now] = [fringeBodyRows(before, top), fringeBodyRows(after, top)]
  return ({ row, column }) => {
    // A diamond's or an arrowhead's lower rows are counted from the widest row down, so they stay as the strands do.
    if (row >= LOWER_ROW) return { row, column }
    const up = row < 0 ? row - BODY_ROW : was + row
    const named = up < now ? BODY_ROW + up : up - now
    return { row: named, column: column + Math.round(fringeRowInset(row, top) - fringeRowInset(named, top)) }
  }
}

/** A 2D transform as a canvas's `transform` takes it. */
export type Matrix = readonly [number, number, number, number, number, number]

/** A block `width` by `height` turned `turns` quarters clockwise with y down, as `turnedLayout` turns one. */
export function quarterTurnMatrix(turns: number, { width, height }: { width: number; height: number }): Matrix {
  if (turns === 1) return [0, 1, -1, 0, height, 0]
  if (turns === 2) return [-1, 0, 0, -1, width, height]
  if (turns === 3) return [0, -1, 1, 0, 0, width]
  return [1, 0, 0, 1, 0, 0]
}

const turnedLayouts = new WeakMap<FrameLayout, FrameLayout[]>()

/** A layout turned a quarter clockwise on screen `turns` times (Rotate Frame, ticket 0594): every bead keeps its name and
 * panel and turns with its panel, and the bounding rectangle's sides swap at each turn. */
export function turnedLayout(layout: FrameLayout, turns: number): FrameLayout {
  const quarter = ((turns % 4) + 4) % 4
  if (quarter === 0) return layout
  const known = turnedLayouts.get(layout) ?? []
  if (known[quarter]) return known[quarter]!
  const once = (from: FrameLayout): FrameLayout => {
    // A quarter turn clockwise with y down: right becomes down, and what was at the bottom comes to the left.
    const turn = ({ x, y }: LayoutPoint): LayoutPoint => ({ x: from.height - y, y: x })
    return {
      ...from,
      positions: from.positions.map((position) => ({ ...position, ...turn(position), angle: position.angle + Math.PI / 2 })),
      width: from.height,
      height: from.width,
      centre: turn(from.centre),
      seams: from.seams.map(([start, end]) => [turn(start), turn(end)] as const),
      ...(from.symmetry ? { symmetry: { ...from.symmetry, line: from.symmetry.line + Math.PI / 2 } } : {}),
      ...(from.pair ? { pair: { x: -from.pair.y, y: from.pair.x } } : {}),
      ...(from.slack ? { slack: { x: from.slack.y, y: from.slack.x } } : {}),
    }
  }
  let turned = layout
  for (let step = 0; step < quarter; step += 1) turned = once(turned)
  known[quarter] = turned
  turnedLayouts.set(layout, known)
  return turned
}

const indexes = new WeakMap<FrameLayout, Map<string, LayoutPosition>>()

/** A position's key in a layout's index, and in what is keyed by layout position (Row order, a Paste's landings). */
export const keyOf = ({ row, column }: GridPosition): string => `${row}:${column}`

function indexOf(layout: FrameLayout): Map<string, LayoutPosition> {
  let index = indexes.get(layout)
  if (!index) {
    index = new Map(layout.positions.map((position) => [keyOf(position), position]))
    indexes.set(layout, index)
  }
  return index
}

/** The layout's position of that name, or undefined where it has none (a round it does not reach). */
export function layoutPosition(layout: FrameLayout, position: GridPosition): LayoutPosition | undefined {
  return indexOf(layout).get(keyOf(position))
}

/** The position whose bead covers a point, or undefined on a Seam, the centre or Off-shape. */
export function layoutPositionAt(layout: FrameLayout, x: number, y: number): GridPosition | undefined {
  const depth = layout.beadDepth / 2
  for (const position of layout.positions) {
    const dx = x - position.x
    const dy = y - position.y
    const across = dx * Math.cos(position.angle) + dy * Math.sin(position.angle)
    const out = -dx * Math.sin(position.angle) + dy * Math.cos(position.angle)
    if (Math.abs(across) <= 0.5 && Math.abs(out) <= depth) return { row: position.row, column: position.column }
  }
  return undefined
}

/** The bead a point of a layout is on, as a press finds it (its outline holds the point, so a packed bead between two
 * Seams can be aimed at, ticket 0723), else the one a bead put there lands on (`landingAt`); none on a Seam or Off-shape. */
export function beadUnder(layout: FrameLayout, x: number, y: number): LayoutPosition | undefined {
  const pressed = layoutPositionAt(layout, x, y)
  return (pressed && layoutPosition(layout, pressed)) ?? landingAt(layout, x, y)
}

/** How far a point may lie from the nearest bead's centre and still be on the shape, in bead widths: the gaps peyote
 * leaves open, along a round shape's Seams (ticket 0723) or between a Kite's beads, lie a bead from a neighbour. */
const ON_SHAPE = 1.05

/** How near a Seam a bead's centre may not lie, in bead widths: its bead would cross it. */
const SEAM_CLEARANCE = 0.45

/** The distance from a point to a Seam's line. */
function seamDistance({ x, y }: LayoutPoint, [from, to]: readonly [LayoutPoint, LayoutPoint]): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const along = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - from.x - along * dx, y - from.y - along * dy)
}

/** The position a bead put down at a point lands on (Paste and Rotate on a Custom frame, ticket 0594): the nearest one,
 * whose panel is the one under it; none on a Seam, or Off-shape where no bead is near. */
export function landingAt(layout: FrameLayout, x: number, y: number): LayoutPosition | undefined {
  const point = { x, y }
  if (layout.seams.some((seam) => seamDistance(point, seam) < SEAM_CLEARANCE)) return undefined
  let nearest: LayoutPosition | undefined
  let distance = Infinity
  for (const position of layout.positions) {
    const to = Math.hypot(position.x - x, position.y - y)
    if (to < distance) {
      nearest = position
      distance = to
    }
  }
  return distance <= ON_SHAPE ? nearest : undefined
}

const neighbors = new WeakMap<FrameLayout, Map<string, GridPosition[]>>()

/** Whether two beads of a layout touch: their outlines, one width across and the bead depth out, each turned to its
 * panel, lie no more than the touching distance apart along every axis of either. */
function touching(a: LayoutPosition, b: LayoutPosition, depth: number): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return [a.angle, b.angle].every((angle) =>
    [angle, angle + Math.PI / 2].every((axis) => {
      const [x, y] = [Math.cos(axis), Math.sin(axis)]
      // Each outline's half reach along the axis, from its own half width and half depth turned to it.
      const reach = (bead: LayoutPosition) => (Math.abs(Math.cos(bead.angle) * x + Math.sin(bead.angle) * y) + depth * Math.abs(-Math.sin(bead.angle) * x + Math.cos(bead.angle) * y)) / 2
      return Math.abs(dx * x + dy * y) <= reach(a) + reach(b) + TOUCHING
    }),
  )
}

/** The positions whose beads touch this one's, on its panel or across a Seam within its section: where a Fill spreads. */
export function layoutNeighbors(layout: FrameLayout, position: GridPosition): GridPosition[] {
  let lists = neighbors.get(layout)
  if (!lists) {
    lists = new Map()
    // Buckets wider than two touching beads' centres may lie apart, so each bead is measured only against those near it.
    const size = 1.5 * (1 + layout.beadDepth) + TOUCHING
    const buckets = new Map<string, LayoutPosition[]>()
    const bucketOf = (x: number, y: number) => `${Math.floor(x / size)}:${Math.floor(y / size)}`
    for (const each of layout.positions) {
      const key = bucketOf(each.x, each.y)
      buckets.set(key, [...(buckets.get(key) ?? []), each])
    }
    const sectionOf = (bead: LayoutPosition) => layout.panels[bead.panel]?.section
    for (const each of layout.positions) {
      const bucketX = Math.floor(each.x / size)
      const bucketY = Math.floor(each.y / size)
      const near: GridPosition[] = []
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (const other of buckets.get(`${bucketX + dx}:${bucketY + dy}`) ?? []) {
            if (other !== each && sectionOf(other) === sectionOf(each) && touching(each, other, layout.beadDepth)) near.push({ row: other.row, column: other.column })
          }
        }
      }
      lists.set(keyOf(each), near)
    }
    for (const pair of layout.links ?? []) {
      const [a, b] = pair.map((index) => layout.positions[index]!)
      for (const [from, to] of [[a!, b!], [b!, a!]]) {
        const near = lists.get(keyOf(from!))!
        if (!near.some(({ row, column }) => row === to!.row && column === to!.column)) near.push({ row: to!.row, column: to!.column })
      }
    }
    neighbors.set(layout, lists)
  }
  return lists.get(keyOf(position)) ?? []
}
