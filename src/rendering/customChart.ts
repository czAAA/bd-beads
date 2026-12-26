import type { FrameRef, GridPosition } from '../domain/grid'
import { colorAt } from '../domain/canvas'
import { frameWeave } from '../domain/layerWeave'
import { projectDimensions } from '../domain/projectExtent'
import type { LayoutPoint } from '../domain/frameLayout'
import { CELL_SIZE_PX } from './cellSize'
import { geometryDrawnAlone } from './space'
import { gridToRegion, projectExtentPx, type Region } from './surfaceView'
import { laidTurnOf } from '../domain/framePlacement'
import { frameRowOrder } from '../domain/rowProgress'
import { beadsOfLayer, type Layered, frameById } from '../domain/layerRecord'

// A Custom frame's beads lie at angles, not on rows and columns, so a chart page places each one where its Layer
// geometry puts it, through the same transform as the rest of the page.

/** `x` and `y` are its centre, in px from the region's top left; the angle has the page's turn in it. */
export interface ChartBead {
  x: number
  y: number
  angle: number
  width: number
  height: number
  color: string | null
}

/** None for an upright Frame without a shape. Every bead is given, wherever it lies: the caller keeps those of its
 * own part. */
export function customChart(project: Layered, region: Region, zoom: number, ref: FrameRef): { beads: ChartBead[]; seams: [LayoutPoint, LayoutPoint][] } | undefined {
  const frame = frameById(project, ref)
  const geometry = geometryDrawnAlone(project, ref)
  if (!frame || geometry.grid) return undefined
  const weave = frameWeave(project, ref)
  // The Frame drawn on its own, as a chart is: its first position at 0, 0.
  const { rows, columns } = projectDimensions(project, ref)
  const extent = projectExtentPx(weave.technique, columns, rows, weave.cell)
  const [a, b, c, d, e, f] = gridToRegion(extent, region, zoom, laidTurnOf(project, ref))
  const at = ({ x, y }: LayoutPoint): LayoutPoint => ({ x: a * x + c * y + e, y: b * x + d * y + f })
  // A point of the Layer geometry, in bead widths, in grid px.
  const inGrid = ({ x, y }: LayoutPoint): LayoutPoint => ({ x: x * CELL_SIZE_PX, y: y * CELL_SIZE_PX })
  // The page's own quarter turn, read off the transform's first column.
  const turn = Math.atan2(b, a)
  const beads = beadsOfLayer(project, ref)!
  return {
    beads: geometry.positions().map((position) => {
      const { box, angle } = geometry.place(position)!
      return {
        ...at(inGrid({ x: box.x + box.width / 2, y: box.y + box.height / 2 })),
        angle: angle + turn,
        width: box.width * CELL_SIZE_PX * zoom,
        height: box.height * CELL_SIZE_PX * zoom,
        color: colorAt(beads, position.row, position.column),
      }
    }),
    seams: geometry.seams().map(([from, to]) => [at(inGrid(from)), at(inGrid(to))]),
  }
}

export function chartCellOf(point: LayoutPoint, stepAcross: number, stepDown: number): { across: number; down: number } {
  return { across: Math.floor(point.x / stepAcross), down: Math.floor(point.y / stepDown) }
}

/** In the region's px. `across` the page, its numbers run along x, above and below the part, else down y, left and
 * right of it. */
export interface PartRulerMark {
  across: boolean
  value: number
  /** Along its ruler: the middle of its column or row. */
  at: number
  /** Top and bottom, or left and right. */
  near: number
  far: number
  /** Printed on one side alone: a loop's, toward its top, `far` then only as deep as it hangs straight. */
  only?: -1 | 1
}

/** Counted as the Canvas counts them: a top's rows as woven, strands from 1 at the left as the page shows it, loops
 * from the outermost in, at both ends of each. None for a Frame not drawn in parts. */
export function partRulerMarks(project: Layered, region: Region, zoom: number, ref: FrameRef): PartRulerMark[] | undefined {
  const frame = frameById(project, ref)
  const parts = frame?.shape ? geometryDrawnAlone(project, ref).parts : undefined
  if (!frame || !parts) return undefined
  const weave = frameWeave(project, ref)
  const { rows, columns } = projectDimensions(project, ref)
  const [a, b, c, d, e, f] = gridToRegion(projectExtentPx(weave.technique, columns, rows, weave.cell), region, zoom, laidTurnOf(project, ref))
  // A point of the Layer geometry, in bead widths, on the page.
  const onPage = ({ x, y }: LayoutPoint): LayoutPoint => ({ x: (a * x + c * y) * CELL_SIZE_PX + e, y: (b * x + d * y) * CELL_SIZE_PX + f })
  const order = frameRowOrder(project, ref)
  const gridded = parts.all.flatMap(({ span, strands, box, centre, turns, numberedRows, numbersOver, cells }) => {
    // A top's rows are numbered as woven (ticket 1508); strands, and a peyote top, count along the part.
    const woven = new Map(strands ? [] : cells.map(({ name, cell }) => [cell.row, order.marksOf(name)[0]?.first]))
    const [from, to] = [onPage(box), onPage({ x: box.x + box.width, y: box.y + box.height })]
    const lines = (count: number, across: boolean, cellAt: (index: number) => GridPosition) =>
      Array.from({ length: count }, (_, index) => ({ cell: cellAt(index), at: onPage(centre(cellAt(index)))[across ? 'x' : 'y'] }))
        .sort((p, q) => p.at - q.at)
        .map(({ cell, at }, index) => ({ cell, mark: { across, value: index + 1, at, near: across ? Math.min(from.y, to.y) : Math.min(from.x, to.x), far: across ? Math.max(from.y, to.y) : Math.max(from.x, to.x) } }))
    /** Off the strand's own first bead where it hangs in a diamond's notch. */
    const hung = ({ cell, mark }: { cell: GridPosition; mark: PartRulerMark }): PartRulerMark => {
      if (cell.row === span.row) return mark
      const [first, next] = [cell, { ...cell, row: cell.row + 1 }].map((each) => onPage(centre(each))[mark.across ? 'y' : 'x'])
      return { ...mark, [next! > first! ? 'near' : 'far']: first! - (next! - first!) / 2 }
    }
    const turned = turns % 2 === 1
    return [
      ...lines(span.rows, turned, (index) => ({ row: span.row + index, column: span.column })).filter(({ cell }) => cell.row < span.row + numberedRows).map(({ cell, mark }) => ({ ...mark, value: woven.get(cell.row) ?? mark.value })),
      ...(strands ? lines(span.columns, !turned, (index) => ({ row: numbersOver(span.column + index), column: span.column + index })).map(hung) : []),
    ]
  })
  const looped = parts.loops.flatMap(({ ends, up, straight }) => ends.map(({ number, at }): PartRulerMark => {
    const [from, to] = [onPage(at), onPage({ x: at.x - up.x * straight, y: at.y - up.y * straight })]
    const across = Math.abs(to.y - from.y) > Math.abs(to.x - from.x)
    const [top, under] = across ? [from.y, to.y] : [from.x, to.x]
    return { across, value: number, at: across ? from.x : from.y, near: Math.min(top, under), far: Math.max(top, under), only: under > top ? -1 : 1 }
  }))
  return [...gridded, ...looped]
}

/** In beads: a part's side this near the chart's own counts as the chart's, its numbers then outside the board, as a
 * plain Frame's are. */
const OUTER_PART_SIDE = 1.5

/** On a chart `length` along the ruler and `depth` across it. None where the page holds no bead of its row or
 * column. `outer` where the side is the chart's own. `bead` is one bead across. */
export function partRulerSides({ at, near, far, only }: PartRulerMark, length: number, depth: number, bead: number): { side: number; sign: -1 | 1; outer: boolean }[] {
  if (at < 0 || at > length || far <= 0 || near >= depth) return []
  const sides: ReturnType<typeof partRulerSides> = [
    { side: near, sign: -1, outer: near < OUTER_PART_SIDE * bead },
    { side: far, sign: 1, outer: far > depth - OUTER_PART_SIDE * bead },
  ]
  return only ? sides.filter(({ sign }) => sign === only) : sides
}

