import { projectDimensions } from '../domain/projectExtent'
import markSvg from '../../docs/design/system/assets/Logos/bd-beads-mark.svg?raw'
import { rotationSwapsAxes, type GridPosition, type FrameRef } from '../domain/grid'
import type { Project } from '../domain/project'
import { drawFlatBead, type BeadDrawer } from './beadLook'
import { PRINT_COLORS } from './printColors'
import type { PrintInk } from './printInk'
import { renderProject } from './projectRenderer'
import { spaceOf } from './space'
import { partRulerSides, type PartRulerMark } from './customChart'
import {
  PRINT_BOARD_PAD,
  PRINT_RULER,
  rulerBands,
  displayedGrid,
  mm,
  type PageSize,
  type PrintPart,
  type PrintPlan,
  type TrimmedArea,
} from './printPlan'
import { OVERVIEW_CUT_LABEL } from './overviewLayout'
import type { PrintText } from './printText'
import { fillBlanks } from '../domain/fillBlanks'
import { laidTurnOf } from '../domain/framePlacement'
import { joinedNumbers, numberRanges, rowLabel } from '../domain/rowNumbers'
import { printedRows, type PrintedRowNumber, type PrintedRows } from './printedRows'
import { type Layered } from '../domain/layerRecord'

// Nothing is drawn behind or over the chart: the sheets are open to share. Paper is 150 dpi; beads are drawn by the
// Project renderer in the light print theme.

// The canvas can't read CSS variables, so these three stacks repeat `docs/design/system/tokens.json` (type.families):
// change them together.
export const SANS = "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
export const MONO = '"DM Mono", "JetBrains Mono", ui-monospace, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", monospace'
export const SERIF = '"Instrument Serif", "Source Serif 4", Georgia, "Songti SC", "Noto Serif CJK SC", serif'

/** Points as px at 150 dpi: nothing prints under 6.5 pt. */
export const pt = (value: number) => (value * 150) / 72

export const font = (weight: string, size: number, family: string) => `${weight} ${pt(size)}px ${family}`

/** Loaded before anything is drawn, with the Cyrillic and Latin Extended subsets for a Russian or Polish export. */
export async function loadPrintFonts(): Promise<void> {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  if (!fonts) return
  const sample = 'Aa Яя Ąą Łł Śś Żż 0123'
  await Promise.all(
    [font('400', 10, SANS), font('600', 10, SANS), font('700', 10, SANS), font('400', 10, MONO), font('italic 400', 10, SERIF)].map((spec) =>
      fonts.load(spec, sample).catch(() => []),
    ),
  )
}

/** From the design system's file (48 × 48). */
const MARK_PARTS = [
  ...[...markSvg.matchAll(/<path d="([^"]+)"/g)].map((match) => ({ path: match[1]! })),
  ...[...markSvg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((match) => ({
    circle: [Number(match[1]), Number(match[2]), Number(match[3])] as const,
  })),
]

/** `strokeWidth` is of the mark's 48 box; left out, a big mark is drawn with the thinner stroke. */
export function drawMark(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, strokeWidth = size >= 64 ? 3.2 : 3.8): void {
  context.save()
  context.translate(x, y)
  context.scale(size / 48, size / 48)
  context.strokeStyle = color
  context.lineWidth = strokeWidth
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const part of MARK_PARTS) {
    if ('path' in part) {
      context.stroke(new Path2D(part.path))
    } else {
      const [cx, cy, r] = part.circle
      context.beginPath()
      context.arc(cx, cy, r, 0, Math.PI * 2)
      context.stroke()
    }
  }
  context.restore()
}

type Point = readonly [number, number]

/** As a share of the radius: where a cubic's control points sit to draw a quarter circle. */
const QUARTER = 0.5522847498

function circleCurve(cx: number, cy: number, r: number): Point[] {
  const k = r * QUARTER
  return [
    [cx + r, cy],
    [cx + r, cy + k], [cx + k, cy + r], [cx, cy + r],
    [cx - k, cy + r], [cx - r, cy + k], [cx - r, cy],
    [cx - r, cy - k], [cx - k, cy - r], [cx, cy - r],
    [cx + k, cy - r], [cx + r, cy - k], [cx + r, cy],
  ]
}

/** A path of the mark's file, which uses only absolute M, V and C. */
function pathCurve(path: string): Point[] {
  const points: Point[] = []
  for (const [, command, values] of path.matchAll(/([MVC])([^MVC]+)/g)) {
    const numbers = values!.trim().split(/[\s,]+/).map(Number)
    if (command === 'V') {
      // A straight line as a cubic: its control points on its ends.
      const from = points.at(-1)!
      const to: Point = [from[0], numbers[0]!]
      points.push(from, to, to)
    } else {
      for (let at = 0; at < numbers.length; at += 2) points.push([numbers[at]!, numbers[at + 1]!])
    }
  }
  return points
}

/** The mark `drawMark` draws, for a PDF: each curve its start, then three points a cubic. */
export function markCurves(x: number, y: number, size: number): Point[][] {
  const place = ([px, py]: Point): Point => [x + (px * size) / 48, y + (py * size) / 48]
  return MARK_PARTS.map((part) => ('path' in part ? pathCurve(part.path) : circleCurve(...part.circle)).map(place))
}

export function text(context: CanvasRenderingContext2D, value: string, x: number, y: number, style: string, color: string, align: CanvasTextAlign = 'left', maxWidth?: number): number {
  context.font = style
  context.fillStyle = color
  context.textAlign = align
  context.textBaseline = 'alphabetic'
  context.fillText(value, x, y, maxWidth)
  return context.measureText(value).width
}

/** One line per entry. */
export function wrap(context: CanvasRenderingContext2D, value: string, style: string, width: number): string[] {
  context.font = style
  const lines: string[] = []
  let line = ''
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && context.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

/** The context is scaled, so everything is drawn in layout px (PRINT_DPI); a PDF at a higher quality draws the same
 * page larger. */
export function blankPage(page: PageSize, scale: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(page.width * scale)
  canvas.height = Math.round(page.height * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No 2D canvas is available to draw the export on.')
  context.scale(scale, scale)
  context.fillStyle = PRINT_COLORS.paper
  context.fillRect(0, 0, page.width, page.height)
  return { canvas, context }
}

export interface Board {
  x: number
  y: number
  width: number
  height: number
}

/** Of an empty position's bead, on the overview and on a chart. @internal Tests measure the chart's cross against
 * it. */
export const EMPTY_CROSS_SHARE = 0.4
/** `print-line-cell`. */
const CROSS_LINE = mm(0.1)

/** The two diagonals, [x1, y1, x2, y2], centred at `x`, `y`, in whatever unit those and `size` are given. */
export function emptyCrossArms(x: number, y: number, size: number): [number, number, number, number][] {
  const arm = (size * EMPTY_CROSS_SHARE) / 2
  return [[x - arm, y - arm, x + arm, y + arm], [x + arm, y - arm, x - arm, y + arm]]
}

/** The bare board, or with `crosses` a small `faint` cross: the mark a chart reader knows as "no bead here", never
 * taken for a pale bead. `lineWidth` is in the bead's own px. */
function crossWhereEmpty(lineWidth: number, crosses: boolean, ink: PrintInk): BeadDrawer {
  return (context, bead) => {
    if (bead.color !== null) return drawFlatBead(context, { ...bead, color: ink.overview(bead.color) })
    if (!crosses) return
    const width = bead.width ?? bead.size
    const height = bead.height ?? bead.size
    context.beginPath()
    for (const [x1, y1, x2, y2] of emptyCrossArms(bead.x + width / 2, bead.y + height / 2, Math.min(width, height))) {
      context.moveTo(x1, y1)
      context.lineTo(x2, y2)
    }
    context.strokeStyle = ink.colors.faint
    context.lineWidth = lineWidth
    context.lineCap = 'butt'
    context.stroke()
  }
}

/** Carries the very cross an empty position carries on the chart. `edge` is the width of its line. */
export function drawEmptySwatch(context: CanvasRenderingContext2D, x: number, y: number, size: number, edge: number, ink: PrintInk): void {
  context.beginPath()
  context.roundRect(x, y, size, size, size * 0.28)
  context.strokeStyle = ink.colors.lineStrong
  context.lineWidth = edge
  context.stroke()
  context.beginPath()
  for (const [x1, y1, x2, y2] of emptyCrossArms(x + size / 2, y + size / 2, size)) {
    context.moveTo(x1, y1)
    context.lineTo(x2, y2)
  }
  context.strokeStyle = ink.colors.faint
  context.lineWidth = CROSS_LINE
  context.lineCap = 'butt'
  context.stroke()
}

/** No letters. In one ink the board is paper in a hairline. */
export function drawBoard(context: CanvasRenderingContext2D, project: Project, region: { x: number; y: number; width: number; height: number }, zoom: number, at: Board, emptyGrid: boolean, ink: PrintInk, ref: FrameRef): void {
  context.beginPath()
  context.roundRect(at.x - PRINT_BOARD_PAD, at.y - PRINT_BOARD_PAD, at.width + PRINT_BOARD_PAD * 2, at.height + PRINT_BOARD_PAD * 2, mm(4))
  if (ink.oneInk) {
    context.strokeStyle = ink.colors.ink
    context.lineWidth = CROSS_LINE
    context.stroke()
  } else {
    context.fillStyle = ink.colors.board
    context.fill()
  }

  // The page may be scaled (blankPage): the beads are drawn at that resolution too, then laid in at layout size.
  const scale = context.getTransform().a
  const tile = document.createElement('canvas')
  tile.width = Math.max(1, Math.ceil(region.width * scale))
  tile.height = Math.max(1, Math.ceil(region.height * scale))
  const tileContext = tile.getContext('2d')
  if (!tileContext) return
  const scaled = { x: region.x * scale, y: region.y * scale, width: tile.width, height: tile.height }
  // The cross's line is `print-line-cell` and at least a device pixel, so it prints at 150 dpi too.
  const crossLine = Math.max(CROSS_LINE * scale, 1) / (zoom * scale)
  renderProject(tileContext, { project, space: spaceOf(project, false, ref), region: scaled, zoom: zoom * scale, theme: ink.overviewTheme, rowMarks: false, drawBead: crossWhereEmpty(crossLine, emptyGrid, ink) })
  context.drawImage(tile, at.x, at.y, tile.width / scale, tile.height / scale)
}

export interface Span {
  first: number
  last: number
  /** The index counted as 1, when not `first` (a Selection's export goes on from a whole chart's numbers). */
  from?: number
}

type RulerShape = Layered

/** Counted from 1 at the trimmed chart's left, whichever way the Schema is turned, so a part from column 61 counts
 * on 61, 62…. The editor keeps its own. */
export function acrossNumber(trim: TrimmedArea, index: number): number {
  return index - (trim.numberFrom?.across ?? trim.firstAcross) + 1
}

/** Counted from 1 at the trimmed chart's top. */
export function downNumber(trim: TrimmedArea, index: number): number {
  return index - (trim.numberFrom?.down ?? trim.firstDown) + 1
}

/** Counted from 0: each quarter turn swaps columns and rows and reverses one axis (composing gridToRegion's per-turn
 * mapping), across at 90° and 180°, down at 180° and 270°, so a bead and the ruler number over it agree at every
 * turn. */
export function displayedCellOf(project: RulerShape, { row, column }: GridPosition, ref: FrameRef): { across: number; down: number } {
  const rotation = laidTurnOf(project, ref)
  const { columns, rows } = projectDimensions(project, ref)
  const [across, down, wide, tall] = rotationSwapsAxes(rotation) ? [row, column, rows, columns] : [column, row, columns, rows]
  const acrossReversed = rotation === 90 || rotation === 180
  const downReversed = rotation === 180 || rotation === 270
  return { across: acrossReversed ? wide - 1 - across : across, down: downReversed ? tall - 1 - down : down }
}

/** `print-ruler-fit`: the most of its room the widest ruler number on a page takes, so neighbours keep a gap. */
export const RULER_FIT = 0.8
/** Between peyote's two columns, as a share of the numbers' size. */
const COLUMN_GAP_SHARE = 5 / 11
/** DM Mono's cap height, as a share of its size: what the overview's row numbers must fit between two numbers. */
const MONO_DIGIT_HEIGHT = 0.7
/** `print-letter`, in points: the largest size. */
const OVERVIEW_NUMBER_PT = 6.5

// Counted as the chart's are, from 1 at `across.first` and `down.first`: the first and every `every`th number, in one
// size, smaller where the widest misses RULER_FIT of the room between two numbers.
export function drawRulers(context: CanvasRenderingContext2D, project: Project, zoom: number, at: Board, across: Span, down: Span, ink: PrintInk, ref: FrameRef, every: 5 | 10 = 10): void {
  const grid = displayedGrid(project, ref)
  const gap = PRINT_BOARD_PAD + PRINT_RULER / 2
  const numberOf = (span: Span, index: number) => index - (span.from ?? span.first) + 1
  const shown = (value: number) => value === 1 || value % every === 0
  // Measured at the largest size: the size shrinks with it where it would not fit.
  const widest = (span: Span) => {
    const count = numberOf(span, span.last)
    return count - (count % every) || 1
  }
  // The Frame's rows are numbered as woven, on whichever ruler they run along; the other counts across the page.
  const woven = printedRows(project, ref)
  context.font = font('400', OVERVIEW_NUMBER_PT, MONO)
  const wide = context.measureText(woven?.across ? woven.widest : String(widest(across))).width
  const fitAcross = wide > 0 ? (RULER_FIT * every * grid.stepAcross * zoom) / wide : 1
  const fitDown = (RULER_FIT * every * grid.stepDown * zoom) / (MONO_DIGIT_HEIGHT * pt(OVERVIEW_NUMBER_PT))
  const size = OVERVIEW_NUMBER_PT * Math.min(1, fitAcross, fitDown)

  context.save()
  context.textBaseline = 'middle'
  context.font = font('400', size, MONO)
  context.fillStyle = ink.colors.muted
  context.textAlign = 'center'
  const label = (value: number, x: number, y: number) => {
    if (shown(value)) context.fillText(String(value), x, y)
  }
  // Peyote's second column stands a number's width, or lying sideways its height, farther out, with a gap between.
  const wideOf = (text: string) => context.measureText(text).width
  const single = woven?.widest.includes('&') ? '000' : (woven?.widest ?? '')
  const aside = woven?.across ? (MONO_DIGIT_HEIGHT + COLUMN_GAP_SHARE) * pt(size) : wideOf(single) + COLUMN_GAP_SHARE * pt(size)
  /** A line of peyote's two rows is one step. */
  const wovenAt = (index: number, at_: (number: PrintedRowNumber, out: number) => void) => {
    for (const number of woven!.at(index)) {
      if (number.line === 1 || number.line % every === 0) at_(number, number.outer ? aside : 0)
    }
  }
  for (let index = across.first; index <= across.last; index += 1) {
    const x = at.x + (index - across.first) * grid.stepAcross * zoom + (grid.beadAcross * zoom) / 2
    if (woven?.across) {
      wovenAt(index, ({ text, off }, out) => {
        context.fillText(text, x + off * zoom, at.y - gap - out)
        context.fillText(text, x + off * zoom, at.y + at.height + gap + out)
      })
    } else {
      label(numberOf(across, index), x, at.y - gap)
      label(numberOf(across, index), x, at.y + at.height + gap)
    }
  }
  for (let index = down.first; index <= down.last; index += 1) {
    const y = at.y + (index - down.first) * grid.stepDown * zoom + (grid.beadDown * zoom) / 2
    if (woven && !woven.across) {
      wovenAt(index, ({ text, off, first, last }, out) => {
        // "1&2" starts where the inner column does and runs outward.
        const past = first === last ? 0 : Math.max(0, wideOf(text) - wideOf(single)) / 2
        context.fillText(text, at.x - gap - out - past, y + off * zoom)
        context.fillText(text, at.x + at.width + gap + out + past, y + off * zoom)
      })
    } else {
      label(numberOf(down, index), at.x - gap, y)
      label(numberOf(down, index), at.x + at.width + gap, y)
    }
  }

  /** Whether the 10th and the 11th stand either side of the line before `index`, as that ruler counts. */
  const afterTen = (span: Span, axis: 'across' | 'down', index: number) => {
    if (woven?.across !== (axis === 'across')) return (numberOf(span, index) - 1) % 10 === 0
    const [before, after] = [woven.at(index - 1)[0]?.line, woven.at(index)[0]?.line]
    return before !== undefined && after !== undefined && Math.floor((before - 1) / 10) !== Math.floor((after - 1) / 10)
  }

  // Every 10 beads, in the gap between the 10th and the 11th: faded on the color pages, solid in one ink.
  context.strokeStyle = ink.colors.ink
  context.globalAlpha = ink.oneInk ? 1 : 0.45
  context.lineWidth = pt(0.5)
  context.beginPath()
  for (let index = across.first + 1; index <= across.last; index += 1) {
    if (!afterTen(across, 'across', index)) continue
    const x = at.x + (index - across.first) * grid.stepAcross * zoom
    context.moveTo(x, at.y - PRINT_BOARD_PAD)
    context.lineTo(x, at.y + at.height + PRINT_BOARD_PAD)
  }
  for (let index = down.first + 1; index <= down.last; index += 1) {
    if (!afterTen(down, 'down', index)) continue
    const y = at.y + (index - down.first) * grid.stepDown * zoom
    context.moveTo(at.x - PRINT_BOARD_PAD, y)
    context.lineTo(at.x + at.width + PRINT_BOARD_PAD, y)
  }
  context.stroke()
  context.restore()
}

/** Round each part of a Fringe earring, with no hairlines. `bead` is one bead on the overview, in px: what the space
 * between parts holds. */
export function drawPartOverviewRulers(context: CanvasRenderingContext2D, marks: readonly PartRulerMark[], at: Board, bead: number, ink: PrintInk, every: 5 | 10): void {
  const gap = PRINT_BOARD_PAD + PRINT_RULER / 2
  context.save()
  context.textBaseline = 'middle'
  context.textAlign = 'center'
  context.font = font('400', Math.min(OVERVIEW_NUMBER_PT, (RULER_FIT * bead) / (MONO_DIGIT_HEIGHT * pt(1))), MONO)
  context.fillStyle = ink.colors.muted
  for (const mark of marks) {
    const { across, value, at: along } = mark
    if (value !== 1 && value % every !== 0) continue
    // The innermost loop's two ends lie side by side: a number too wide to stand twice there is left out.
    if (mark.only && marks.some((other) => other !== mark && other.only && other.value === value && Math.abs(other.at - along) < context.measureText(String(value)).width)) continue
    const [length, depth] = across ? [at.width, at.height] : [at.height, at.width]
    // A side of the piece's own stands its numbers off the board, any other beside its part.
    for (const { side, sign, outer } of partRulerSides(mark, length, depth, bead)) {
      const off = outer ? (sign < 0 ? -gap : depth + gap) : side + (sign * bead) / 2
      context.fillText(String(value), across ? at.x + along : at.x + off, across ? at.y + off : at.y + along)
    }
  }
  context.restore()
}

/** `x` and `y` are its top left; returns its width. */
function pill(context: CanvasRenderingContext2D, value: string, x: number, y: number, color: string, ink: PrintInk, align: 'left' | 'center' | 'right' = 'left'): number {
  context.font = font('700', 6.5, MONO)
  const width = context.measureText(value).width + mm(2.4)
  const left = align === 'left' ? x : align === 'center' ? x - width / 2 : x - width
  context.fillStyle = ink.colors.paper
  context.strokeStyle = ink.colors.accent
  context.lineWidth = pt(0.7)
  context.beginPath()
  context.roundRect(left, y, width, pt(11), pt(5.5))
  context.fill()
  context.stroke()
  text(context, value, left + width / 2, y + pt(8), font('700', 6.5, MONO), color, 'center')
  return width
}

export function drawParts(context: CanvasRenderingContext2D, project: Project, plan: PrintPlan, labels: PrintText['labels'], zoom: number, board: Board, ink: PrintInk): void {
  const grid = displayedGrid(project, plan.frame)
  // The board begins where the plan's trimmed chart does.
  const { trim } = plan
  const across = [...new Set(plan.parts.map((part) => part.firstAcross).filter((first) => first !== trim.firstAcross))]
  const down = [...new Set(plan.parts.map((part) => part.firstDown).filter((first) => first !== trim.firstDown))]
  const bands = rulerBands(project, plan.frame)
  const reach = { x: PRINT_BOARD_PAD + bands.x, y: PRINT_BOARD_PAD + bands.y }
  const xOf = (index: number) => board.x + (index - trim.firstAcross) * grid.stepAcross * zoom
  const yOf = (index: number) => board.y + (index - trim.firstDown) * grid.stepDown * zoom

  context.save()
  context.lineCap = 'butt'
  const stroke = (color: string, width: number) => {
    context.strokeStyle = color
    context.lineWidth = width
    context.beginPath()
    for (const index of across) {
      context.moveTo(xOf(index), board.y - reach.y)
      context.lineTo(xOf(index), board.y + board.height + reach.y)
    }
    for (const index of down) {
      context.moveTo(board.x - reach.x, yOf(index))
      context.lineTo(board.x + board.width + reach.x, yOf(index))
    }
    context.stroke()
  }
  stroke(ink.colors.paper, 4)
  stroke(ink.colors.accent, 2)
  context.restore()

  // A cut across the Frame's rows names its line's numbers, as the ruler does.
  const woven = printedRows(project, plan.frame)
  const cutNumber = (axis: 'across' | 'down', index: number, counted: (index: number) => number) => {
    if (woven?.across !== (axis === 'across')) return String(counted(index))
    const numbers = joinedNumbers(woven.at(index))
    return numbers ? rowLabel(numbers) : ''
  }
  for (const index of across) pill(context, `${cutNumber('across', index, (at) => acrossNumber(trim, at))} →`, xOf(index), board.y - reach.y - OVERVIEW_CUT_LABEL + mm(0.3), ink.colors.accentStrong, ink, 'center')
  for (const index of down) pill(context, `${cutNumber('down', index, (at) => downNumber(trim, at))} ↓`, board.x + board.width - mm(1), yOf(index) - pt(5.5), ink.colors.accentStrong, ink, 'right')

  for (const part of plan.parts) {
    const x = xOf(part.firstAcross)
    const y = yOf(part.firstDown)
    const room = (part.lastAcross - part.firstAcross + 1) * grid.stepAcross * zoom - mm(3)
    const label = (key: 'partPage' | 'partPageShort') => fillBlanks(labels[key], { part: part.letter, page: part.page })
    context.font = font('700', 6.5, MONO)
    const long = label('partPage')
    pill(context, context.measureText(long).width + mm(2.4) <= room ? long : label('partPageShort'), x + mm(1.5), y + mm(1.5), ink.colors.ink, ink)
  }
}

/** "Part B · columns 101–130 · rows 1–100": the overlap left out, columns across and rows down whichever way the
 * Schema is turned. */
export function partLabel(trim: TrimmedArea, labels: PrintText['labels'], part: PrintPart, woven?: PrintedRows): string {
  const run = (axis: 'across' | 'down', first: number, last: number, counted: (index: number) => number) => {
    if (woven?.across !== (axis === 'across')) return `${counted(first)}–${counted(last)}`
    return numberRanges(Array.from({ length: last - first + 1 }, (_, at) => woven.at(first + at)).flat())
  }
  const columns = run('across', part.firstAcross, part.lastAcross, (index) => acrossNumber(trim, index))
  const rows = run('down', part.firstDown, part.lastDown, (index) => downNumber(trim, index))
  return fillBlanks(labels.partArea, { part: part.letter, columns, rows })
}
