import { keyOf, quarterTurnMatrix, type Matrix, type FrameLayout, type LayoutPoint, type LayoutPosition } from './frameLayout'
import type { GridPosition } from './grid'
import { loopRadii } from './loopedFringe'
import { describeTechnique, describeWeave, STRAND_TECHNIQUE, type Technique, type Weave } from './weave'

// A Selection, Paste and Rotate count in a part's own rows and columns, told apart by its columns' numbers (ADR 0109).
// A Looped fringe's loops curve: over them a Selection counts in the cells of the Frame's rectangle.

/** A part's columns are numbered from its own multiple of this: far past the rectangle's and past any part's width. */
const PART_STRIDE = 10_000

/** The bead's hole as seen: the thread across or down. */
type BeadDirection = 'across' | 'down'

/** What a copied bead must meet to be pasted on a part. */
export interface BeadKind {
  technique: Technique
  direction: BeadDirection
}

/** As seen on a layer lying at `turns` quarter turns. */
export function beadKind(technique: Technique, turns: number): BeadKind {
  const down = describeTechnique(technique).threadDirection === 'topToBottom'
  return { technique, direction: down !== (turns % 2 !== 0) ? 'down' : 'across' }
}

/** A grid of the part's own or its rectangle's cells. */
interface Part {
  /** Of the cells it counts in. */
  weave: Weave
  /** Quarter turns those cells lie at. */
  turns: number
  /** From those rows and columns, in cell widths, to the Frame's rectangle's. */
  ownToLaid: Matrix
  /** The part's column 0 as a Selection names it. */
  base: number
  /** Round its beads, in the Frame's rectangle, in cell widths. */
  box: { x: number; y: number; width: number; height: number }
  /** `point` is in the rectangle, in cell widths; the cell is as a Selection names it. */
  cellAt(point: LayoutPoint): GridPosition
  /** From the box round the part's beads. */
  distance(point: LayoutPoint): number
  /** From the middle of its nearest bead. */
  toBead(point: LayoutPoint): number
}

/** Its Weave's cell is as deep as the layout packs its beads. */
export interface PartGrid extends Part {
  grid: true
  kind: BeadKind
  /** A fringe's strands: its columns are numbered as well as its rows. */
  strands: boolean
  /** The rows and columns of its own that hold its beads. */
  span: { row: number; column: number; rows: number; columns: number }
  /** From its first: a diamond's lower rows have the strands beside them, whose own numbers stand in that line. */
  numberedRows: number
  /** The row the numbers over one of its own columns stand over: its first, or in the notch under a diamond, where a
   * strand starts a row or more lower, that strand's own. */
  numbersOver(column: number): number
  /** In the rectangle, in cell widths; `cell` is in its own columns. */
  centre(cell: GridPosition): LayoutPoint
  /** `cell` is in its own columns; none where the part has no bead there. */
  nameAt(cell: GridPosition): GridPosition | undefined
  cells: readonly { name: GridPosition; cell: GridPosition }[]
}

/** Where the ruler numbers a loop. */
interface LoopEnd {
  /** From 1 at the outermost, as Row order counts it: a middle strand's is the last. */
  number: number
  /** The base bead it hangs from, by its place in the base row. */
  column: number
  /** Its top edge, over the middle of its first bead, in the rectangle. */
  at: LayoutPoint
}

/** One part, with no rows and columns to number, only each loop's two ends. */
export interface LoopPart extends Part {
  grid: false
  /** These beads alone: what a Selection over them holds and a Paste there lands on. */
  layout: FrameLayout
  /** In the order of the base row. */
  ends: readonly LoopEnd[]
  /** From the loops to their top, a unit step in the rectangle. */
  up: LayoutPoint
  /** How far down its sides hang straight before the curve, a bead at least, in the rectangle's cell widths. */
  straight: number
}

export interface PartGrids {
  /** In the layout's order. */
  all: readonly PartGrid[]
  /** In the layout's order. */
  loops: readonly LoopPart[]
  /** None for a column of the rectangle. */
  of(column: number): PartGrid | LoopPart | undefined
  /** Or the nearest: where two parts' boxes both hold the point, as a diamond's and its fringe's do, the one with
   * the nearest bead. */
  at(point: LayoutPoint): PartGrid | LoopPart
}

interface Placed {
  scale: number
  x: number
  y: number
}

const applied = ([a, b, c, d, e, f]: Matrix, { x, y }: LayoutPoint): LayoutPoint => ({ x: a * x + c * y + e, y: b * x + d * y + f })

/** Of a quarter-turn matrix, scaled or not. */
function inverted([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c
  const [ia, ib, ic, id] = [d / det, -b / det, -c / det, a / det]
  return [ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)]
}

/** Inside a cell, so a centre on the line between two cells always falls in the same one. */
const EPSILON = 1e-6

/** The origin is moved by whole lines until the Weave's stagger falls where the beads' does; also how far off the
 * beads then lie in all. */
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

function distanceTo({ x, y }: LayoutPoint, box: { left: number; top: number; right: number; bottom: number }): number {
  return Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom))
}

/** None for a layout whose panels are in no sections. `layout` lies turned `turns` quarters. */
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
  const depth = layout.beadDepth
  const quarter = ((turns % 4) + 4) % 4
  const upright = quarter % 2 ? { width: layout.height, height: layout.width } : { width: layout.width, height: layout.height }
  const [a, b, c, d, e, f] = quarterTurnMatrix(quarter, upright)
  const uprightToRect: Matrix = [a * placed.scale, b * placed.scale, c * placed.scale, d * placed.scale, placed.x + e * placed.scale, placed.y + f * placed.scale]
  const rectToUpright = inverted(uprightToRect)
  const cell = { aspect: depth, roundness: weave.cell?.roundness ?? describeWeave(weave).roundness }

  const centresOf = (positions: readonly LayoutPosition[]) => positions.map((position) => applied(rectToUpright, { x: placed.x + position.x * placed.scale, y: placed.y + position.y * placed.scale }))
  const nearest = (centres: readonly LayoutPoint[], point: LayoutPoint) => {
    const { x, y } = applied(rectToUpright, point)
    return Math.min(...centres.map((centre) => Math.hypot(centre.x - x, centre.y - y)))
  }
  /** As it lies in the rectangle. */
  const laidBox = ({ left, top, right, bottom }: { left: number; top: number; right: number; bottom: number }) => {
    const [from, to] = [applied(uprightToRect, { x: left, y: top }), applied(uprightToRect, { x: right, y: bottom })]
    return { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
  }

  const loopPart = (section: number, positions: readonly LayoutPosition[]): LoopPart => {
    const centres = centresOf(positions)
    // A loop's bead reaches as far as it is turned to its loop, whichever way the Frame lies.
    const leans = positions.map(({ angle }) => Math.abs(Math.sin(angle - (quarter * Math.PI) / 2)))
    const reaches = leans.map((out) => {
      const along = Math.sqrt(Math.max(0, 1 - out ** 2))
      return { x: (along + out * depth) / 2, y: (out + along * depth) / 2 }
    })
    const upright = {
      left: Math.min(...centres.map(({ x }, index) => x - reaches[index]!.x)),
      top: Math.min(...centres.map(({ y }, index) => y - reaches[index]!.y)),
      right: Math.max(...centres.map(({ x }, index) => x + reaches[index]!.x)),
      bottom: Math.max(...centres.map(({ y }, index) => y + reaches[index]!.y)),
    }
    const panels = [...new Set(positions.map(({ panel }) => panel))].map((panel) => layout.panels[panel]!)
    const width = panels[0]!.loop![0] + panels[0]!.loop![1] + 1
    const radii = loopRadii(width, depth).reverse()
    const middle = (upright.left + upright.right) / 2
    const end = (number: number, column: number, x: number): LoopEnd => ({ number, column, at: applied(uprightToRect, { x, y: upright.top }) })
    const ends = panels.flatMap(({ loop }, at) => (loop ? [end(at + 1, loop[0], middle - radii[at]!), end(at + 1, loop[1], middle + radii[at]!)] : [end(at + 1, (width - 1) / 2, middle)]))
    const [, , c, d] = uprightToRect
    const base = (section + 1) * PART_STRIDE
    const own: Weave = { technique: weave.technique, techniqueSettings: weave.techniqueSettings, cell: weave.cell }
    const description = describeWeave(own)
    return {
      grid: false,
      layout: { ...layout, positions },
      weave: own,
      turns: 0,
      ownToLaid: [1, 0, 0, 1, 0, 0],
      base,
      box: laidBox(upright),
      ends: ends.sort((p, q) => p.column - q.column),
      up: { x: 0 - c / placed.scale, y: 0 - d / placed.scale },
      straight: Math.max(1, positions.filter(({ column }, index) => column === positions[0]!.column && leans[index]! < EPSILON).length) * depth * placed.scale,
      cellAt: ({ x, y }) => {
        const found = description.nearestPosition(x, y, 1, description.cellAspect)
        return { row: found.row, column: found.column + base }
      },
      distance: (point) => distanceTo(applied(rectToUpright, point), upright),
      toBead: (point) => nearest(centres, point),
    }
  }
  const loops = [...sections].filter(([section]) => looped.has(section)).map(([section, positions]) => loopPart(section, positions))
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
    const part: PartGrid = {
      grid: true,
      weave: gridWeave,
      kind: beadKind(strands ? STRAND_TECHNIQUE : weave.technique, strands ? quarter + 1 : quarter),
      turns: quarter,
      ownToLaid,
      base,
      strands,
      span,
      numberedRows,
      numbersOver: (column) => starts.get(column) ?? span.row,
      box: laidBox({ left, top, right, bottom }),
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
      toBead: (point) => nearest(centres, point),
    }
    return part
  })

  const parts = [...grids, ...loops]
  const at = (point: LayoutPoint) => {
    const least = Math.min(...parts.map((part) => part.distance(point)))
    const near = parts.filter((part) => part.distance(point) === least)
    return near.length === 1 ? near[0]! : near.reduce((best, part) => (part.toBead(point) < best.toBead(point) ? part : best))
  }
  return {
    all: grids,
    loops,
    of: (column) => parts.find((part) => Math.abs(column - part.base) < PART_STRIDE / 2),
    at,
  }
}
