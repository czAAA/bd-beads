import { keyOf, quarterTurnMatrix, type Matrix, type FrameLayout, type LayoutPoint, type LayoutPosition } from './frameLayout'
import type { GridPosition } from './grid'
import { describeTechnique, describeWeave, STRAND_TECHNIQUE, type Technique, type Weave } from './weave'

// A Custom frame drawn in parts (a Fringe earring's top and its fringe, on each earring of a pair) gives each part a grid
// of its own (ticket 1370, ADR 0109): a Selection, Paste and Rotate over a part count in its rows and columns. A part's
// cell outside the Frame's own numbering is told apart by its column, so a Selection needs no field of its own for it.

/** A part's columns are numbered from its own multiple of this: far past the rectangle's and past any part's width. */
const PART_STRIDE = 10_000

/** Which way a bead's hole lies as seen: the thread across or down. */
type BeadDirection = 'across' | 'down'

/** What a copied bead must meet to be pasted on a part (ticket 1370). */
export interface BeadKind {
  technique: Technique
  direction: BeadDirection
}

/** The bead direction of a Technique's thread as seen on a layer lying at `turns` quarter turns. */
export function beadKind(technique: Technique, turns: number): BeadKind {
  const down = describeTechnique(technique).threadDirection === 'topToBottom'
  return { technique, direction: down !== (turns % 2 !== 0) ? 'down' : 'across' }
}

export interface PartGrid {
  /** The grid's Weave, its cell as deep as the layout packs its beads. */
  weave: Weave
  kind: BeadKind
  /** The quarter turns the Frame lies at. */
  turns: number
  /** From the part's own rows and columns, in cell widths, to the Frame's rectangle's. */
  ownToLaid: Matrix
  /** The part's column 0 as a Selection names it. */
  base: number
  /** Whether it is a fringe's strands, whose columns are numbered as well as its rows (ticket 1371). */
  strands: boolean
  /** The rows and columns of its own that hold its beads (ticket 1371). */
  span: { row: number; column: number; rows: number; columns: number }
  /** How many of its rows, from its first, have their numbers beside them: a diamond's lower rows have the strands there,
   * whose own numbers stand in that line (ticket 1433). */
  numberedRows: number
  /** The row the numbers over one of its columns (its own) stand over: its first, or in the notch under a diamond, where
   * a strand starts a row or more lower, that strand's own (ticket 1433). */
  numbersOver(column: number): number
  /** The box its beads cover in the Frame's rectangle, in cell widths (ticket 1371). */
  box: { x: number; y: number; width: number; height: number }
  /** Where the middle of one of its cells (its own column) lies in the rectangle, in cell widths (ticket 1371). */
  centre(cell: GridPosition): LayoutPoint
  /** The name of the bead in a cell of the part (its own column), none where the part has no bead there. */
  nameAt(cell: GridPosition): GridPosition | undefined
  /** The part's beads by name, each with its own cell. */
  cells: readonly { name: GridPosition; cell: GridPosition }[]
  /** The cell of the part under a point of the rectangle, in cell widths, as a Selection names it. */
  cellAt(point: LayoutPoint): GridPosition
  /** How far a point of the rectangle lies from the box round the part's beads. */
  distance(point: LayoutPoint): number
  /** How far it lies from the middle of its nearest bead. */
  toBead(point: LayoutPoint): number
}

export interface PartGrids {
  /** Every part, in the layout's order. */
  all: readonly PartGrid[]
  /** The part a Selection's column is of, none for a column of the rectangle. */
  of(column: number): PartGrid | undefined
  /** The part a point of the rectangle lies on, or the nearest: where two parts' boxes both hold it, as a diamond's and
   * its fringe's do, the one with the nearest bead (ticket 1433). */
  at(point: LayoutPoint): PartGrid
  /** Whether a point of the rectangle is over a part with no rows and columns to count in, or nearest to it: a Looped
   * fringe's loops (ticket 1436), where no Selection begins. */
  gridless(point: LayoutPoint): boolean
}

/** How a layout lies in its Frame's rectangle. */
interface Placed {
  scale: number
  x: number
  y: number
}

const applied = ([a, b, c, d, e, f]: Matrix, { x, y }: LayoutPoint): LayoutPoint => ({ x: a * x + c * y + e, y: b * x + d * y + f })

/** A quarter-turn matrix, scaled or not, undone. */
function inverted([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c
  const [ia, ib, ic, id] = [d / det, -b / det, -c / det, a / det]
  return [ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)]
}

/** A hair inside a cell, so a centre on the line between two cells always falls in the same one. */
const EPSILON = 1e-6

/** The grid of one Weave that best holds these upright bead centres: its origin, moved by whole lines until its stagger
 * falls where the beads' does, and how far off the beads then lie in all. */
function fitted(weave: Weave, centres: readonly LayoutPoint[], depth: number) {
  const description = describeWeave(weave)
  const columns = description.staggers === 'columns'
  const left = Math.min(...centres.map(({ x }) => x)) - 0.5
  const top = Math.min(...centres.map(({ y }) => y)) - depth / 2
  const cycle = columns ? description.columnCycle : description.rowCycle
  let best: { origin: LayoutPoint; cells: GridPosition[]; off: number } | undefined
  for (let step = 0; step < cycle; step += 1) {
    const origin = { x: left - (columns ? step : 0), y: top - (columns ? 0 : step * depth) }
    let off = 0
    const cells = centres.map(({ x, y }) => {
      const cell = description.nearestPosition(x - origin.x + EPSILON, y - origin.y + EPSILON, 1, depth)
      const centre = description.center(cell, 1, depth)
      off += Math.abs(centre.x - (x - origin.x)) + Math.abs(centre.y - (y - origin.y))
      return cell
    })
    if (!best || off < best.off - EPSILON) best = { origin, cells, off }
  }
  return best!
}

/** How far a point lies from a box. */
function distanceTo({ x, y }: LayoutPoint, box: { left: number; top: number; right: number; bottom: number }): number {
  return Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom))
}

/** The part grids of a layout whose panels are in sections, none for any other: `layout` as it lies, turned `turns`
 * quarters, placed in its Frame's rectangle. A Looped fringe's loops curve, so they have none (ticket 1436). */
export function partGrids(layout: FrameLayout, weave: Weave, turns: number, placed: Placed): PartGrids | undefined {
  const sections = new Map<number, LayoutPosition[]>()
  for (const position of layout.positions) {
    const section = layout.panels[position.panel]?.section
    if (section === undefined) continue
    const held = sections.get(section)
    if (held) held.push(position)
    else sections.set(section, [position])
  }
  if (sections.size === 0) return undefined
  const looped = new Set(layout.panels.flatMap(({ section, loop }) => (loop ? [section] : [])))
  const loops = [...sections].flatMap(([section, positions]) => {
    if (!looped.has(section)) return []
    const [xs, ys] = [positions.map(({ x }) => placed.x + x * placed.scale), positions.map(({ y }) => placed.y + y * placed.scale)]
    const reach = (Math.max(1, layout.beadDepth) / 2) * placed.scale
    return [{ left: Math.min(...xs) - reach, top: Math.min(...ys) - reach, right: Math.max(...xs) + reach, bottom: Math.max(...ys) + reach }]
  })

  const depth = layout.beadDepth
  const quarter = ((turns % 4) + 4) % 4
  const upright = quarter % 2 ? { width: layout.height, height: layout.width } : { width: layout.width, height: layout.height }
  const [a, b, c, d, e, f] = quarterTurnMatrix(quarter, upright)
  const uprightToRect: Matrix = [a * placed.scale, b * placed.scale, c * placed.scale, d * placed.scale, placed.x + e * placed.scale, placed.y + f * placed.scale]
  const rectToUpright = inverted(uprightToRect)
  const cell = { aspect: depth, roundness: weave.cell?.roundness ?? describeWeave(weave).roundness }

  const centresOf = (positions: readonly LayoutPosition[]) => positions.map((position) => applied(rectToUpright, { x: placed.x + position.x * placed.scale, y: placed.y + position.y * placed.scale }))
  const grids = [...sections].filter(([section]) => !looped.has(section)).map(([section, positions]) => {
    const strands = !!layout.panels[positions[0]!.panel]!.strand
    const centres = centresOf(positions)
    // A fringe is a plain grid; under a peyote top its strands hang stepped, so on the top's own where that fits better.
    const own: Weave = { technique: weave.technique, techniqueSettings: weave.techniqueSettings, cell }
    const weaves: Weave[] = strands ? [{ technique: STRAND_TECHNIQUE, cell }, own] : [own]
    const [grid, gridWeave] = weaves.map((each) => [fitted(each, centres, depth), each] as const).reduce((best, next) => (next[0].off < best[0].off - EPSILON ? next : best))
    const cells = positions.map(({ row, column }, index) => ({ name: { row, column }, cell: grid.cells[index]! }))
    const names = new Map(cells.map((each) => [keyOf(each.cell), each.name]))
    const [left, top] = [Math.min(...centres.map((centre) => centre.x)) - 0.5, Math.min(...centres.map((centre) => centre.y)) - depth / 2]
    const [right, bottom] = [Math.max(...centres.map((centre) => centre.x)) + 0.5, Math.max(...centres.map((centre) => centre.y)) + depth / 2]
    const [ua, ub, uc, ud] = uprightToRect
    const at = applied(uprightToRect, grid.origin)
    const ownToLaid: Matrix = [ua, ub, uc, ud, at.x, at.y]
    const rectToOwn = inverted(ownToLaid)
    const base = (section + 1) * PART_STRIDE
    const description = describeWeave(gridWeave)
    const [rows, columns] = [cells.map((each) => each.cell.row), cells.map((each) => each.cell.column)]
    const span = { row: Math.min(...rows), column: Math.min(...columns), rows: Math.max(...rows) - Math.min(...rows) + 1, columns: Math.max(...columns) - Math.min(...columns) + 1 }
    // A top's fringe is the section after it: the strands hang beside every row under their own first.
    const fringe = strands || looped.has(section + 1) ? undefined : sections.get(section + 1)
    const fringeTop = fringe ? Math.min(...centresOf(fringe).map(({ y }) => y)) - depth / 2 : Infinity
    const numberedRows = Math.max(...cells.flatMap(({ cell }, index) => (centres[index]!.y < fringeTop ? [cell.row - span.row + 1] : [])))
    const starts = new Map<number, number>()
    cells.forEach(({ cell }, index) => {
      if (strands && cell.row < (starts.get(cell.column) ?? Infinity)) starts.set(cell.column, centres[index]!.y - depth / 2 - top >= depth - EPSILON ? cell.row : span.row)
    })
    const [from, to] = [applied(uprightToRect, { x: left, y: top }), applied(uprightToRect, { x: right, y: bottom })]
    const box = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
    const part: PartGrid = {
      weave: gridWeave,
      kind: beadKind(strands ? STRAND_TECHNIQUE : weave.technique, strands ? quarter + 1 : quarter),
      turns: quarter,
      ownToLaid,
      base,
      strands,
      span,
      numberedRows,
      numbersOver: (column) => starts.get(column) ?? span.row,
      box,
      centre: (cell) => applied(ownToLaid, description.center(cell, 1, depth)),
      cells,
      nameAt: (cell) => names.get(keyOf(cell)),
      cellAt: (point) => {
        const { x, y } = applied(rectToOwn, point)
        const found = description.nearestPosition(x, y, 1, depth)
        return { row: found.row, column: found.column + base }
      },
      distance: (point) => {
        return distanceTo(applied(rectToUpright, point), { left, top, right, bottom })
      },
      toBead: (point) => {
        const { x, y } = applied(rectToUpright, point)
        return Math.min(...centres.map((centre) => Math.hypot(centre.x - x, centre.y - y)))
      },
    }
    return part
  })

  const at = (point: LayoutPoint) => {
    const least = Math.min(...grids.map((part) => part.distance(point)))
    const near = grids.filter((part) => part.distance(point) === least)
    return near.length === 1 ? near[0]! : near.reduce((best, part) => (part.toBead(point) < best.toBead(point) ? part : best))
  }
  return {
    all: grids,
    of: (column) => grids.find((part) => Math.abs(column - part.base) < PART_STRIDE / 2),
    at,
    gridless: (point) => loops.length > 0 && Math.min(...loops.map((box) => distanceTo(point, box))) < at(point).distance(point),
  }
}
