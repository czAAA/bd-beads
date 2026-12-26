import type { FrameRef } from '../domain/grid'
import { fromHex, mix, toHex, WHITE } from '../domain/color'
import { touchingCorner } from './beadLook'
import { HELVETICA_CAP_HEIGHT, helveticaWidth } from '../domain/helvetica'
import type { PageDrawing } from '../domain/pdfContent'
import type { SwatchLetters } from '../domain/swatchLetters'
import { beadRoundness, describeWeave } from '../domain/weave'
import { frameWeave } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { acrossNumber, displayedCellOf, downNumber, emptyCrossArms, RULER_FIT } from './printPages'
import { COLOR_INK, type PrintInk } from './printInk'
import { areaRegion, displayedGrid, mm, PRINT_DPI, PRINT_MARGIN, PRINT_HEADER, PRINT_HEADER_GAP, PRINT_PART_LABEL, PRINT_RULER, rulerBands, type PrintPart, type PrintPlan } from './printPlan'
import { beadInSpace, geometryDrawnAlone, spaceOf } from './space'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { gridToRegion, inGridPx, regionInGridSpace } from './surfaceView'
import { printedRows } from './printedRows'
import { chartCellOf, customChart, partRulerMarks, partRulerSides, type ChartBead, type PartRulerMark } from './customChart'
import type { LayoutPoint } from '../domain/frameLayout'
import { laidTurnOf } from '../domain/framePlacement'
import { type Layered } from '../domain/layerRecord'
import type { PrintText } from './printText'

// PDF operators, sharp at any zoom (ADR 0043). The Layer geometry places every bead and this draws what it is told.
// Layout is in the plan's px (150 dpi); the drawing is in points.

/** Points per layout px, and per millimetre. */
export const K = 72 / PRINT_DPI
export const mmPt = (value: number) => (value * 72) / 25.4

const LINE_CELL = mmPt(0.1)
/** `print-line-five`: a Custom frame's Seams. */
const LINE_FIVE = mmPt(0.18)
/** `print-pad-line` and `print-pad-radius`. */
const PAD_LINE = mmPt(0.2)
const PAD_RADIUS = mmPt(2)
const OVERLAP_LINE = mmPt(0.5)
/** `print-letter`, in points: the most a ruler number takes, and the Swatch letter on a 3 mm bead. */
const LETTER_PT = 6.5
/** The key's swatch is drawn like a 3 mm bead whatever the chart's bead. */
const KEY_SWATCH_MM = 3
/** From the chart to a column number's baseline (its cap top at the bottom), and to a row number's side. */
const COLUMN_NUMBER_GAP_MM = 1.5
const ROW_NUMBER_GAP_MM = 1.3
/** `print-rim-gap`: how far the rim stands clear of the outermost beads. */
const RIM_GAP_MM = 1
/** `print-ruler` less the rim's gap and the number's own. */
const ROW_NUMBER_ROOM_MM = PRINT_RULER / mm(1) - RIM_GAP_MM - ROW_NUMBER_GAP_MM
/** `print-overlap-tint`: how far toward white. */
const OVERLAP_TINT = 0.6
/** `--print-letter-squeeze`: horizontal scale of a two-letter Swatch letter, in percent. */
const LETTER_SQUEEZE = 72

/** `print-letter` on 3 mm, scaled with the bead, its cap height a little more of a small bead (0.6 at 1.8 mm, 0.55
 * from 3 mm) so it still reads: about 4.3 pt at 1.8 mm. @internal Its test checks the sizes on their own. */
export function letterPt(beadMm: number): number {
  const share = 0.6 - 0.05 * Math.min(1, Math.max(0, (beadMm - 1.8) / 1.2))
  return (LETTER_PT * (beadMm / 3) * share) / 0.55
}

function tint(hex: string, amount: number): string {
  const rgb = fromHex(hex)
  return rgb ? toHex(mix(rgb, WHITE, amount)) : hex
}

export function beadsAreRound(project: Layered, ref: FrameRef): boolean {
  const weave = frameWeave(project, ref)
  return beadRoundness(weave.technique, weave.cell) * CELL_SIZE_PX >= CELL_SIZE_PX * 0.4
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** In px from the part's top left corner. */
interface PlacedBead {
  box: Box
  /** Where the lines run, a half bead over in an offset row or column. */
  cell: Box
  color: string | null
  /** Counted from the part's first column and row (the overlap's included). */
  across: number
  down: number
}

/** Each bead in view where the Layer geometry places it, through the page's transform. @internal Its test checks
 * where each bead lands on its own. */
export function placeBeads(project: Project, plan: PrintPlan, part: PrintPart, ref: FrameRef): PlacedBead[] {
  const first = { across: part.firstAcross - part.overlapAcross, down: part.firstDown - part.overlapDown }
  const last = { across: part.lastAcross - first.across, down: part.lastDown - first.down }
  const weave = frameWeave(project, ref)
  const description = describeWeave(weave)
  const size = cellSizePx(weave.technique, weave.cell)
  const space = spaceOf(project, false, ref)
  const matrix = gridToRegion(space.extent, part.region, plan.zoom, laidTurnOf(project, ref))
  const [a, b, c, d, e, f] = matrix
  const at = (x: number, y: number): [number, number] => [a * x + c * y + e, b * x + d * y + f]
  const rectOf = (x: number, y: number, width: number, height: number): Box => {
    const [x1, y1] = at(x, y)
    const [x2, y2] = at(x + width, y + height)
    return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }
  }
  const geometry = geometryDrawnAlone(project, ref)
  const seen = regionInGridSpace(space.extent, part.region, plan.zoom, laidTurnOf(project, ref))
  const inView = { x: seen.left / CELL_SIZE_PX, y: seen.top / CELL_SIZE_PX, width: (seen.right - seen.left) / CELL_SIZE_PX, height: (seen.bottom - seen.top) / CELL_SIZE_PX }
  const placed: PlacedBead[] = []
  for (const position of geometry.positionsIn(inView)) {
    const { x, y, width, height } = inGridPx(geometry.place(position)!.box)
    const box = rectOf(x, y, width, height)
    // A bead's cell ends where the bead below it starts. Its position names its column and row, through the turn, so a
    // staggered row (brick stitch) or column (peyote) stays in its own.
    const below = { row: position.row + 1, column: position.column }
    const share = Math.min(height, description.box(below, size.width, size.height).y - y)
    const cell = rectOf(x, y, width, share)
    const shown = displayedCellOf(project, position, ref)
    const across = shown.across - first.across
    const down = shown.down - first.down
    // Beads past the part's edge belong to its neighbour.
    if (across < 0 || down < 0 || across > last.across || down > last.down) continue
    placed.push({ box, cell, color: beadInSpace(project, space, position.row, position.column, ref), across, down })
  }
  return placed
}

/** Segments `[x1, y1, x2, y2]`, collinear neighbours joined into one. */
class Edges {
  private readonly runs = { h: new Map<number, [number, number][]>(), v: new Map<number, [number, number][]>() }

  add(horizontal: boolean, at: number, from: number, to: number) {
    const lines = horizontal ? this.runs.h : this.runs.v
    const key = Math.round(at * 100)
    const run = lines.get(key) ?? []
    run.push([Math.min(from, to), Math.max(from, to)])
    lines.set(key, run)
  }

  segments(x: number, y: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = []
    for (const [horizontal, lines] of [[true, this.runs.h], [false, this.runs.v]] as const) {
      for (const [key, run] of lines) {
        const at = key / 100
        const sorted = [...run].sort((p, q) => p[0] - q[0])
        let [from, to] = sorted[0]!
        const flush = () => out.push(horizontal ? [x + from, y + at, x + to, y + at] : [x + at, y + from, x + at, y + to])
        for (const [start, end] of sorted.slice(1)) {
          if (start <= to + 0.05) {
            to = Math.max(to, end)
          } else {
            flush()
            ;[from, to] = [start, end]
          }
        }
        flush()
      }
    }
    return out.map(([x1, y1, x2, y2]) => [x1 * K, y1 * K, x2 * K, y2 * K])
  }
}

const SHARED_LABEL = PRINT_PART_LABEL

/** Under the header; page 1's begins under its title block. */
const CHART_PAGE_AREA = { x: PRINT_MARGIN, y: PRINT_MARGIN + PRINT_HEADER + PRINT_HEADER_GAP }

/** In px, rulers included. */
function padOf(part: PrintPart, shared: boolean, area: { x: number; y: number }, bands: { x: number; y: number }): Box {
  return {
    x: area.x + part.place.x,
    y: area.y + part.place.y + (shared ? SHARED_LABEL : 0),
    width: part.region.width + bands.x * 2,
    height: part.region.height + bands.y * 2,
  }
}

/** Of its cell's width, so a two-letter one stays inside it. */
const LETTER_ROOM = 0.9

/** At `largest` pt, or smaller where the letter would be wider than the box; its baseline is half the cap height
 * below the middle. */
function letterAt(content: PageDrawing, letter: string, box: Box, color: string, largest: number, face: 'bold' | 'regular' = 'bold'): void {
  const squeeze = letter.length > 1 ? LETTER_SQUEEZE : 100
  const wide = (helveticaWidth(letter, face, largest) * squeeze) / 100
  const size = Math.min(largest, (largest * box.width * K * LETTER_ROOM) / wide)
  const x = (box.x + box.width / 2) * K
  const baseline = (box.y + box.height / 2) * K + (HELVETICA_CAP_HEIGHT * size) / 2
  content.text(letter, x, baseline, { face, size, color, ...(letter.length > 1 ? { scale: squeeze } : {}) }, 'center')
}

export function drawKeySwatch(content: PageDrawing, x: number, y: number, hex: string, letter: string, round: boolean, ink: PrintInk): void {
  const size = mm(KEY_SWATCH_MM)
  content.roundRect(x * K, y * K, size * K, size * K, round ? touchingCorner(size * K, size * K) : 0, { fill: ink.fill(hex), stroke: ink.colors.lineStrong, lineWidth: LINE_CELL })
  letterAt(content, letter, { x, y, width: size, height: size }, ink.letter(hex), letterPt(KEY_SWATCH_MM))
}

/** An overlap bead is paper in one ink, else its color toward white. */
function fillOf(hex: string, overlap: boolean, ink: PrintInk): string {
  if (!overlap) return ink.fill(hex)
  return ink.oneInk ? ink.colors.paper : tint(hex, OVERLAP_TINT)
}

function letterOf(hex: string, overlap: boolean, ink: PrintInk): { color: string; face: 'bold' | 'regular' } {
  if (!overlap) return { color: ink.letter(hex), face: 'bold' }
  return ink.oneInk ? { color: ink.colors.ink, face: 'regular' } : { color: ink.colors.muted, face: 'bold' }
}

/** Never in the overlap, which is paper. */
function isSolid(hex: string | null, overlap: boolean, ink: PrintInk): boolean {
  return hex !== null && !overlap && ink.solid(hex)
}

/** Half the paper between two solid black beads, round each one's fill. */
const SOLID_INSET = mm(0.1)

/** The same for both beads the edge lies between. */
const edgeKey = (horizontal: boolean, at: number, from: number, to: number) => [horizontal ? 'h' : 'v', at, Math.min(from, to), Math.max(from, to)].map((value) => (typeof value === 'number' ? Math.round(value * 100) : value)).join(':')

interface ChartLook {
  emptyGrid: boolean
}

const DEFAULT_LOOK: ChartLook = { emptyGrid: false }

export function chartLookOf(words: Pick<PrintText, 'emptyGrid'>): ChartLook {
  return { emptyGrid: !!words.emptyGrid }
}

function outset(box: Box, by: number): Box {
  return { x: box.x - by, y: box.y - by, width: box.width + by * 2, height: box.height + by * 2 }
}

/** The ruler numbers, at `rulerPt`, stand outside the rim. */
function drawPart(content: PageDrawing, project: Project, plan: PrintPlan, part: PrintPart, pad: Box, letters: SwatchLetters, rulerPt: number, look: ChartLook, ink: PrintInk): void {
  const grid = displayedGrid(project, plan.frame)
  const stepAcross = grid.stepAcross * plan.zoom
  const stepDown = grid.stepDown * plan.zoom
  const bands = rulerBands(project, plan.frame)
  const chart: Box = { x: pad.x + bands.x, y: pad.y + bands.y, width: part.region.width, height: part.region.height }
  const lastAcross = part.lastAcross - (part.firstAcross - part.overlapAcross)
  const lastDown = part.lastDown - (part.firstDown - part.overlapDown)
  const firstIndexAcross = part.firstAcross - part.overlapAcross
  const firstIndexDown = part.firstDown - part.overlapDown
  const inOverlap = (bead: PlacedBead) => bead.across < part.overlapAcross || bead.down < part.overlapDown

  const rim = outset(chart, mm(RIM_GAP_MM))
  const { colors } = ink
  content.roundRect(rim.x * K, rim.y * K, rim.width * K, rim.height * K, PAD_RADIUS, { stroke: colors.faint, lineWidth: PAD_LINE })

  const custom = customChart(project, part.region, plan.zoom, plan.frame)
  if (custom) {
    const trimmed = areaRegion(project, plan.trim, plan.frame)
    const whole = { x: trimmed.x * plan.zoom - part.region.x, y: trimmed.y * plan.zoom - part.region.y, width: trimmed.width * plan.zoom, height: trimmed.height * plan.zoom }
    drawCustomPart(content, project, part, chart, custom, letters, { across: stepAcross, down: stepDown }, letterPt(plan.beadMm), look.emptyGrid && whole, ink, plan.frame)
    drawOverlapLine(content, part, pad, chart, stepAcross, stepDown, ink)
    const marks = partRulerMarks(project, part.region, plan.zoom, plan.frame)
    if (marks) drawPartRulerNumbers(content, rim, chart, marks, { across: stepAcross, down: stepDown }, { across: part.overlapAcross * stepAcross, down: part.overlapDown * stepDown }, rulerPt, colors)
    return
  }

  const beads = placeBeads(project, plan, part, plan.frame)
  const round = beadsAreRound(project, plan.frame)

  // A solid black bead stands apart by paper, with no hairline round it. A round bead's edge is drawn with its fill:
  // where two touch, the later fill covers the earlier's half of the line and its own edge lies on it, so they share
  // one hairline.
  const solid = (bead: PlacedBead) => isSolid(bead.color, inOverlap(bead), ink)
  const filled = beads.filter((bead) => bead.color !== null).sort((p, q) => (p.color! < q.color! ? -1 : 1))
  for (const bead of filled) {
    const fill = fillOf(bead.color!, inOverlap(bead), ink)
    // A square bead fills its cell, so staggered beads don't overlap.
    const { x, y, width, height } = round ? bead.box : bead.cell
    const inset = solid(bead) ? SOLID_INSET : 0
    const left = (chart.x + x + inset) * K
    const top = (chart.y + y + inset) * K
    const wide = (width - inset * 2) * K
    const tall = (height - inset * 2) * K
    if (round) {
      content.roundRect(left, top, wide, tall, touchingCorner(wide, tall), solid(bead) ? { fill } : { fill, stroke: colors.lineStrong, lineWidth: LINE_CELL })
    } else {
      content.fillRect(left, top, wide, tall, fill)
    }
  }

  // A round empty position wears a round bead's edge while Empty grid is on.
  for (const { box, color } of beads) {
    if (!round || color !== null || !look.emptyGrid) continue
    const [wide, tall] = [box.width * K, box.height * K]
    content.roundRect((chart.x + box.x) * K, (chart.y + box.y) * K, wide, tall, touchingCorner(wide, tall), { stroke: colors.lineStrong, lineWidth: LINE_CELL })
  }

  // Over the fills, so a shared edge is one hairline. A round bead carries its own edge alone. No edge touching a solid
  // black bead is drawn, so paper keeps it apart.
  const apart = new Set(beads.filter(solid).flatMap(({ cell }) => [
    edgeKey(false, cell.x, cell.y, cell.y + cell.height),
    edgeKey(false, cell.x + cell.width, cell.y, cell.y + cell.height),
    edgeKey(true, cell.y, cell.x, cell.x + cell.width),
    edgeKey(true, cell.y + cell.height, cell.x, cell.x + cell.width),
  ]))
  const borders = new Edges()
  const addBorder = (horizontal: boolean, at: number, from: number, to: number) => {
    if (!apart.has(edgeKey(horizontal, at, from, to))) borders.add(horizontal, at, from, to)
  }
  for (const { cell, color } of beads) {
    if (round || (color === null && !look.emptyGrid)) continue
    addBorder(false, cell.x, cell.y, cell.y + cell.height)
    addBorder(false, cell.x + cell.width, cell.y, cell.y + cell.height)
    addBorder(true, cell.y, cell.x, cell.x + cell.width)
    addBorder(true, cell.y + cell.height, cell.x, cell.x + cell.width)
  }
  content.lines(borders.segments(chart.x, chart.y), LINE_CELL, colors.lineStrong)

  content.lines(beads.filter((bead) => bead.color === null && look.emptyGrid).flatMap((bead) => {
    const { x, y, width, height } = round ? bead.box : bead.cell
    return emptyCross(chart.x + x + width / 2, chart.y + y + height / 2, Math.min(width, height))
  }), LINE_CELL, colors.faint)

  // Over the lines, whatever the Letters toggle says.
  for (const bead of beads) {
    if (bead.color === null) continue
    const { x, y, width, height } = round ? bead.box : bead.cell
    const { color, face } = letterOf(bead.color, inOverlap(bead), ink)
    letterAt(content, letters[bead.color] ?? '?', { x: chart.x + x, y: chart.y + y, width, height }, color, letterPt(plan.beadMm), face)
  }

  drawOverlapLine(content, part, pad, chart, stepAcross, stepDown, ink)

  // The Frame's rows are numbered as woven, on whichever ruler they run along; the other counts across the page.
  const woven = printedRows(project, plan.frame)
  const numbers = (across: boolean, first: number, count: number, overlap: number, middle: (index: number) => number, numberOf: (index: number) => number): RulerNumber[] =>
    Array.from({ length: count }, (_, index) => {
      const faint = index < overlap
      if (woven?.across !== across) return [{ text: String(numberOf(first + index)), at: middle(index), overlap: faint, outer: false }]
      return woven.at(first + index).map(({ text, off, outer }) => ({ text, at: middle(index) + off * plan.zoom, overlap: faint, outer }))
    }).flat()
  const columns = numbers(true, firstIndexAcross, lastAcross + 1, part.overlapAcross, (index) => chart.x + index * stepAcross + (grid.beadAcross * plan.zoom) / 2, (index) => acrossNumber(plan.trim, index))
  const rows = numbers(false, firstIndexDown, lastDown + 1, part.overlapDown, (index) => chart.y + index * stepDown + (grid.beadDown * plan.zoom) / 2, (index) => downNumber(plan.trim, index))
  drawRulerNumbers(content, rim, columns, rows, rulerPt, colors)
}

interface RulerNumber {
  text: string
  at: number
  overlap: boolean
  /** In the second of peyote's two columns, farther from the chart. */
  outer: boolean
}

/** Between peyote's two columns, as a share of the numbers' size. */
const COLUMN_GAP_SHARE = 5 / 11

/** The largest, at most `print-letter`, at which the widest column number fits `print-ruler-fit` of a column and the
 * widest row number's digits fit a row and the band's width. @internal Its test checks the card's sizes on their
 * own. */
export function rulerNumberPt(project: Layered, plan: PrintPlan, parts: readonly PrintPart[]): number {
  const grid = displayedGrid(project, plan.frame)
  const woven = printedRows(project, plan.frame)
  // "1&2" spans peyote's two columns, so a single number sizes them.
  const widestWoven = woven && (woven.two ? String(Math.max(...Array.from({ length: woven.across ? grid.across : grid.down }, (_, index) => woven.at(index)).flat().map(({ last }) => last), 0)) : woven.widest)
  const widestColumn = woven?.across ? widestWoven! : String(Math.max(...parts.map((part) => acrossNumber(plan.trim, part.lastAcross))))
  const widestRow = woven && !woven.across ? widestWoven! : String(Math.max(...parts.map((part) => downNumber(plan.trim, part.lastDown))))
  const columnPt = grid.stepAcross * plan.zoom * K
  const rowPt = grid.stepDown * plan.zoom * K
  return Math.min(
    LETTER_PT,
    (RULER_FIT * columnPt) / helveticaWidth(widestColumn, 'regular', 1),
    (RULER_FIT * rowPt) / HELVETICA_CAP_HEIGHT,
    mmPt(ROW_NUMBER_ROOM_MM) / helveticaWidth(widestRow, 'regular', 1),
  )
}

/** Round `edge`, the chart's rim: a column number centred, 1.5 mm out; a row number on its letter baseline, 1.3 mm
 * out. */
function drawRulerNumbers(content: PageDrawing, edge: Box, columns: readonly RulerNumber[], rows: readonly RulerNumber[], size: number, colors: PrintInk['colors']): void {
  const cap = HELVETICA_CAP_HEIGHT * size
  const number = ({ text, overlap }: RulerNumber, x: number, baseline: number, align: 'left' | 'center' | 'right') =>
    content.text(text, x, baseline, { face: 'regular', size, color: overlap ? colors.faint : colors.muted }, align)
  const gap = size * COLUMN_GAP_SHARE
  // A second column of row numbers stands clear of the widest of the first.
  const aside = Math.max(0, ...rows.filter(({ text }) => !text.includes('&')).map(({ text }) => helveticaWidth(text, 'regular', size))) + gap
  for (const column of columns) {
    const out = column.outer ? cap + gap : 0
    number(column, column.at * K, (edge.y - mm(COLUMN_NUMBER_GAP_MM)) * K - out, 'center')
    number(column, column.at * K, (edge.y + edge.height + mm(COLUMN_NUMBER_GAP_MM)) * K + cap + out, 'center')
  }
  for (const row of rows) {
    const baseline = row.at * K + cap / 2
    const out = row.outer ? aside : 0
    number(row, (edge.x - mm(ROW_NUMBER_GAP_MM)) * K - out, baseline, 'right')
    number(row, (edge.x + edge.width + mm(ROW_NUMBER_GAP_MM)) * K + out, baseline, 'left')
  }
}

/** In beads, in the drawn space: clear of the Seam. */
const INNER_NUMBER_OFF = 0.45

/** On all four sides of each part: outside `edge`, the rim, where the part's side is the chart's, else beside the
 * part. Those of this page's cells alone. */
function drawPartRulerNumbers(content: PageDrawing, edge: Box, chart: Box, marks: readonly PartRulerMark[], step: { across: number; down: number }, overlap: { across: number; down: number }, size: number, colors: PrintInk['colors']): void {
  const cap = HELVETICA_CAP_HEIGHT * size
  for (const mark of marks) {
    const { across, value, at } = mark
    const [length, depth, along, out] = across ? [chart.width, chart.height, step.down, overlap.across] : [chart.height, chart.width, step.across, overlap.down]
    const color = at < out ? colors.faint : colors.muted
    for (const { side, sign, outer } of partRulerSides(mark, length, depth, along)) {
      const text = (x: number, baseline: number, align: 'left' | 'center' | 'right') => content.text(String(value), x, baseline, { face: 'regular', size, color }, align)
      const inner = side + sign * INNER_NUMBER_OFF * along
      if (across) {
        const x = (chart.x + at) * K
        if (!outer) text(x, (chart.y + inner) * K + cap / 2, 'center')
        else if (sign < 0) text(x, (edge.y - mm(COLUMN_NUMBER_GAP_MM)) * K, 'center')
        else text(x, (edge.y + edge.height + mm(COLUMN_NUMBER_GAP_MM)) * K + cap, 'center')
      } else {
        const baseline = (chart.y + at) * K + cap / 2
        if (!outer) text((chart.x + inner) * K, baseline, 'center')
        else if (sign < 0) text((edge.x - mm(ROW_NUMBER_GAP_MM)) * K, baseline, 'right')
        else text((edge.x + edge.width + mm(ROW_NUMBER_GAP_MM)) * K, baseline, 'left')
      }
    }
  }
}

/** Past the overlap the part repeats from the part before. */
function drawOverlapLine(content: PageDrawing, part: PrintPart, pad: Box, chart: Box, stepAcross: number, stepDown: number, ink: PrintInk): void {
  const seam: [number, number, number, number][] = []
  if (part.overlapAcross) seam.push([(chart.x + part.overlapAcross * stepAcross) * K, pad.y * K, (chart.x + part.overlapAcross * stepAcross) * K, (pad.y + pad.height) * K])
  if (part.overlapDown) seam.push([pad.x * K, (chart.y + part.overlapDown * stepDown) * K, (pad.x + pad.width) * K, (chart.y + part.overlapDown * stepDown) * K])
  content.lines(seam, OVERLAP_LINE, ink.colors.accent)
}

/** Liang–Barsky. */
function clippedTo(box: Box, [from, to]: readonly [LayoutPoint, LayoutPoint]): [number, number, number, number] | undefined {
  const dx = to.x - from.x
  const dy = to.y - from.y
  let start = 0
  let end = 1
  for (const [p, q] of [[-dx, from.x - box.x], [dx, box.x + box.width - from.x], [-dy, from.y - box.y], [dy, box.y + box.height - from.y]] as const) {
    if (p === 0) {
      if (q < 0) return undefined
      continue
    }
    const r = q / p
    if (p < 0) start = Math.max(start, r)
    else end = Math.min(end, r)
  }
  return start <= end ? [from.x + start * dx, from.y + start * dy, from.x + end * dx, from.y + end * dy] : undefined
}

/** Centred at `x`, `y` in layout px; the segments are in points. */
function emptyCross(x: number, y: number, size: number): [number, number, number, number][] {
  return emptyCrossArms(x * K, y * K, size * K)
}

/** Measures the turned box: a round bead's rounded corners lie within it. */
function beadWithin(bead: ChartBead, box: Box): boolean {
  const inside = (x: number, y: number) => x >= box.x - 1e-6 && x <= box.x + box.width + 1e-6 && y >= box.y - 1e-6 && y <= box.y + box.height + 1e-6
  const cos = Math.cos(bead.angle)
  const sin = Math.sin(bead.angle)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([across, out]) => {
    const [dx, dy] = [(across! * bead.width) / 2, (out! * bead.height) / 2]
    return inside(bead.x + dx * cos - dy * sin, bead.y + dx * sin + dy * cos)
  })
}

/** With Empty grid on, only an empty position wholly inside `emptyWithin` (the trimmed chart's box) is outlined. No
 * cell lines and no rulers here: a Custom frame's beads keep no rows and columns. */
function drawCustomPart(content: PageDrawing, project: Project, part: PrintPart, chart: Box, custom: NonNullable<ReturnType<typeof customChart>>, letters: SwatchLetters, step: { across: number; down: number }, letterSize: number, emptyWithin: Box | false, ink: PrintInk, ref: FrameRef): void {
  // A part's region reaches past its last cell by a staggered Weave's half bead, onto the next part's: each bead
  // belongs to the part whose cells hold its centre, as the page's key counts it, so none is printed on two pages.
  const cellOf = (bead: ChartBead) => chartCellOf({ x: part.region.x + bead.x, y: part.region.y + bead.y }, step.across, step.down)
  const own = (bead: ChartBead) => {
    const { across, down } = cellOf(bead)
    return across >= part.firstAcross - part.overlapAcross && across <= part.lastAcross && down >= part.firstDown - part.overlapDown && down <= part.lastDown
  }
  const inOverlap = (bead: ChartBead) => {
    const { across, down } = cellOf(bead)
    return across < part.firstAcross || down < part.firstDown
  }
  const round = beadsAreRound(project, ref)
  const beads = custom.beads.filter((bead) => own(bead) && (bead.color !== null || (emptyWithin && beadWithin(bead, emptyWithin))))
  for (const bead of beads) {
    const fill = bead.color === null ? undefined : fillOf(bead.color, inOverlap(bead), ink)
    const solid = isSolid(bead.color, inOverlap(bead), ink)
    const paint = solid ? { fill } : { ...(fill ? { fill } : {}), stroke: fill ? ink.colors.lineStrong : ink.colors.faint, lineWidth: LINE_CELL }
    // A solid black bead gives up its edge to paper, as on a grid.
    const halfWide = bead.width / 2 - (solid ? SOLID_INSET : 0)
    const halfDeep = bead.height / 2 - (solid ? SOLID_INSET : 0)
    if (round) {
      const [wide, deep] = [halfWide * 2 * K, halfDeep * 2 * K]
      content.roundRect((chart.x + bead.x - halfWide) * K, (chart.y + bead.y - halfDeep) * K, wide, deep, touchingCorner(wide, deep), paint, bead.angle)
      continue
    }
    const cos = Math.cos(bead.angle)
    const sin = Math.sin(bead.angle)
    const corner = (across: number, out: number): [number, number] => [(chart.x + bead.x + across * cos - out * sin) * K, (chart.y + bead.y + across * sin + out * cos) * K]
    content.polygon([corner(-halfWide, -halfDeep), corner(halfWide, -halfDeep), corner(halfWide, halfDeep), corner(-halfWide, halfDeep)], paint)
  }
  const local = { x: 0, y: 0, width: part.region.width, height: part.region.height }
  const seams = custom.seams.flatMap((seam) => {
    const cut = clippedTo(local, seam)
    return cut ? [[(chart.x + cut[0]) * K, (chart.y + cut[1]) * K, (chart.x + cut[2]) * K, (chart.y + cut[3]) * K] as [number, number, number, number]] : []
  })
  content.lines(seams, LINE_FIVE, ink.colors.fieldLine)
  content.lines(beads.filter((bead) => bead.color === null).flatMap((bead) => emptyCross(chart.x + bead.x, chart.y + bead.y, Math.min(bead.width, bead.height))), LINE_CELL, ink.colors.faint)
  for (const bead of beads) {
    if (bead.color === null) continue
    const size = Math.min(bead.width, bead.height)
    const { color, face } = letterOf(bead.color, inOverlap(bead), ink)
    letterAt(content, letters[bead.color] ?? '?', { x: chart.x + bead.x - size / 2, y: chart.y + bead.y - size / 2, width: size, height: size }, color, letterSize, face)
  }
}

/** Page 1's whole chart starts at `area`'s top left corner. Returns where each pad sits: the caller's labels and key
 * go by them. */
export function drawChartParts(content: PageDrawing, project: Project, plan: PrintPlan, parts: PrintPart[], letters: SwatchLetters, area = CHART_PAGE_AREA, look = DEFAULT_LOOK, ink: PrintInk = COLOR_INK): Box[] {
  const shared = parts.length > 1
  const bands = rulerBands(project, plan.frame)
  const pads = parts.map((part) => padOf(part, shared, area, bands))
  // One size for every ruler number on the page, its parts or strips together.
  const rulerPt = rulerNumberPt(project, plan, parts)
  parts.forEach((part, index) => drawPart(content, project, plan, part, pads[index]!, letters, rulerPt, look, ink))
  return pads
}
