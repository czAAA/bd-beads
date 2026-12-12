import { describeWeave, type Weave, type WeaveDescription } from '../domain/weave'
import { BEAD_GAP_PX, beadOutline, LIGHT_THEME } from './beadLook'
import { addTilePath, tileColorOf } from './tonalTiles'

// The Grid step's tiles over the picture (ConvertImage card D2, ticket 1354): the editor's tiles, unfilled on the
// picture and filled past it. Drawn as one repeating tile of the lattice, so a grid of a million beads costs one fill.

/** Beads drawn as one tile where each is too small on screen to read, as at the cap. */
const BLOCK = 8
/** A bead's shorter side on screen under which the grid is drawn in blocks. */
const LEAST_BEAD_PX = 5
/** How many beads the grid runs past the picture on every side, for lining up. */
const MARGIN_BEADS = 3

/** The grid in screen px, in the Frame's own rows and columns from the part's own corner. */
export interface ConvertGridDrawing {
  weave: Weave
  /** One bead's size. */
  cell: { width: number; height: number }
  /** Where the first bead's cell starts. */
  offset: { x: number; y: number }
  columns: number
  rows: number
  /** How much of its shorter side a bead's corner is rounded by. */
  roundness: number
  pixelRatio: number
  /** The stage's `canvas`, which a margin tile is made from, `ink` for the gap, and the gap's strengths (0 to 1). */
  colors: { canvas: string; ink: string; gapAlpha: number; edgeAlpha: number }
  /** The `canvas` edge each side of a gap, in screen px. */
  edge: number
}

/** The grid as it is tiled: its beads drawn, and the repeating tile's size and the boxes it holds. */
type Lattice = Omit<ConvertGridDrawing, 'weave'> & ReturnType<WeaveDescription['tile']>

/** The lattice's repeating tile painted once into a bitmap, as a pattern laid from the grid's offset. */
function pattern(context: CanvasRenderingContext2D, { cell, offset, pixelRatio, roundness, size, beads }: Lattice, paint: (pen: CanvasRenderingContext2D, path: (inset?: number) => void) => void) {
  const bitmap = document.createElement('canvas')
  bitmap.width = Math.max(1, Math.round(size.width * pixelRatio))
  bitmap.height = Math.max(1, Math.round(size.height * pixelRatio))
  const pen = bitmap.getContext('2d')
  if (!pen) return null
  pen.scale(bitmap.width / size.width, bitmap.height / size.height)
  const corner = roundness * Math.min(cell.width, cell.height)
  // A staggered bead crosses the tile's edge: each is drawn with its copies a tile away.
  const copies = beads.flatMap((bead) => [-1, 0, 1].flatMap((across) => [-1, 0, 1].map((down) => ({ ...bead, x: bead.x + across * size.width, y: bead.y + down * size.height }))))
  const path = (inset = 0) => {
    pen.beginPath()
    for (const bead of copies) addTilePath(pen, { ...bead, cornerRadius: corner }, LIGHT_THEME, inset)
  }
  paint(pen, path)
  const made = context.createPattern(bitmap, 'repeat')
  made?.setTransform(new DOMMatrix([size.width / bitmap.width, 0, 0, size.height / bitmap.height, offset.x, offset.y]))
  return made
}

/** Draws the grid: margin beads filled, those on the picture only their gap, `ink` with a `canvas` edge each side. */
export function drawConvertGrid(context: CanvasRenderingContext2D, drawing: ConvertGridDrawing): void {
  const blocks = Math.min(drawing.cell.width, drawing.cell.height) < LEAST_BEAD_PX ? BLOCK : 1
  const cell = { width: drawing.cell.width * blocks, height: drawing.cell.height * blocks }
  // A block stands straight: the stagger is too small to see at this size.
  const tile = blocks === 1 ? describeWeave(drawing.weave).tile(cell.width, cell.height) : { size: cell, beads: [{ x: 0, y: 0, ...cell }] }
  const grid: Lattice = { ...drawing, ...tile, cell, columns: drawing.columns / blocks, rows: drawing.rows / blocks }
  const { offset, columns, rows, colors, edge } = grid
  const inner = { x: offset.x, y: offset.y, width: columns * cell.width, height: rows * cell.height }
  const margin = { x: MARGIN_BEADS * drawing.cell.width, y: MARGIN_BEADS * drawing.cell.height }

  const filled = pattern(context, grid, (pen, path) => {
    path()
    pen.fillStyle = tileColorOf(colors.canvas)
    pen.fill()
  })
  if (filled) {
    context.beginPath()
    context.rect(inner.x - margin.x, inner.y - margin.y, inner.width + 2 * margin.x, inner.height + 2 * margin.y)
    context.rect(inner.x, inner.y, inner.width, inner.height)
    context.fillStyle = filled
    context.fill('evenodd')
  }

  const gaps = pattern(context, grid, (pen, path) => {
    // The edge lies just inside each tile, the gap on the line between two: each one stroke, so no strength adds up.
    // A square bead stands half a gap in from that line; a round one fills its cell.
    const corner = grid.roundness * Math.min(grid.cell.width, grid.cell.height)
    const out = beadOutline({ x: 0, y: 0, ...grid.cell, cornerRadius: corner }, LIGHT_THEME).x
    pen.lineWidth = edge
    pen.globalAlpha = colors.edgeAlpha
    pen.strokeStyle = colors.canvas
    path(edge / 2 + BEAD_GAP_PX / 2 - out)
    pen.stroke()
    pen.lineWidth = BEAD_GAP_PX
    pen.globalAlpha = colors.gapAlpha
    pen.strokeStyle = colors.ink
    path(-out)
    pen.stroke()
  })
  if (!gaps) return
  context.fillStyle = gaps
  context.fillRect(inner.x, inner.y, inner.width, inner.height)
}
