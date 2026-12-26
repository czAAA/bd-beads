import { drawBeadLetter, PRINT_THEME } from './beadLook'
import { chartLookOf, drawChartParts, K } from './chartVector'
import { listHeader, TABLE_COLUMN_GAP, TITLE_MAKER_ROW, TITLE_NAME_ROW, titleRows, type ColorsSlice } from './overviewLayout'
import { NEEDED_COLUMNS, NEEDED_HEADING, type PageOneLayout } from './pageOneLayout'
import { blankPage, drawBoard, drawEmptySwatch, drawMark, drawPartOverviewRulers, drawParts, drawRulers, font, MONO, partLabel, pt, SANS, SERIF, text, wrap } from './printPages'
import { COLOR_INK, printInkOf, type PrintInk } from './printInk'
import { areaRegion, displayedGrid, mm, PRINT_MARGIN, type PageSize, type PrintPlan, type TrimmedArea } from './printPlan'
import type { PrintText } from './printText'
import { geometryDrawnAlone } from './space'
import { partRulerMarks } from './customChart'
import { printedRows } from './printedRows'
import { fillBlanks } from '../domain/fillBlanks'
import { PdfContent } from '../domain/pdfContent'
import type { Project } from '../domain/project'
import type { SwatchLetters } from '../domain/swatchLetters'

const RULE = pt(0.75)
const SWATCH = mm(3.6)
/** From a column's right edge: grams end at the edge, beads at this, the code starts at the last, the color name has
 * the rest. */
const BEADS_RIGHT = mm(12)
const CODE_LEFT = BEADS_RIGHT + mm(22)
const CODE_ROOM = mm(12)
const NAME_LEFT = mm(5.5)
/** The code's and the beads' heads share theirs. @internal Its test checks every language's column heads against it. */
export const NEEDED_ROOM = { grams: BEADS_RIGHT - mm(1), codeAndBeads: CODE_LEFT - BEADS_RIGHT - mm(1) }

/** "Opaque Red (#E63746)", or the hex alone for a color with no name. A name too long for its room ends in "…"; the hex
 * is always whole. @internal Its test checks where a long name is cut. */
export function neededLine(context: CanvasRenderingContext2D, labels: PrintText['labels'], color: Pick<PrintText['colors'][number], 'hex' | 'nameAlone'>, style: string, room: number): string {
  const hex = color.hex.toUpperCase()
  if (!color.nameAlone) return hex
  context.font = style
  const lineOf = (name: string) => fillBlanks(labels.colorWithHex, { name, hex })
  let line = lineOf(color.nameAlone)
  for (let kept = color.nameAlone.length - 1; kept > 0 && context.measureText(line).width > room; kept--) {
    line = lineOf(`${color.nameAlone.slice(0, kept).replace(/[\s·]+$/, '')}…`)
  }
  return line
}

/** When 5 beads are narrower than this, the overview's ruler numbers stand every 10. */
const MIN_FIVE_STEP = mm(5.5)

function drawTitleBlock(context: CanvasRenderingContext2D, page: PageSize, words: PrintText, ink: PrintInk): void {
  const { colors } = ink
  const width = page.width - PRINT_MARGIN * 2
  const rows = titleRows(words)
  let y = PRINT_MARGIN
  if (rows.name) {
    text(context, words.name.trim(), PRINT_MARGIN, y + pt(19), font('700', 22, SANS), colors.ink, 'left', width)
    y += TITLE_NAME_ROW
  }
  if (rows.maker) {
    text(context, fillBlanks(words.labels.byMaker, { maker: words.maker }), PRINT_MARGIN, y + pt(11), font('italic 400', 13, SERIF), colors.muted, 'left', width)
    y += TITLE_MAKER_ROW
  }
  text(context, [words.techniqueWord, words.metaLine].join(' · '), PRINT_MARGIN, y + pt(6), font('400', 7.5, MONO), colors.muted, 'left', width)
}

/** An empty position is bare board, under its cross with `emptyGrid`; no letters. */
function drawOverview(context: CanvasRenderingContext2D, project: Project, overview: NonNullable<PageOneLayout['overview']>, trim: TrimmedArea, plan: PrintPlan, labels: PrintText['labels'], emptyGrid: boolean, ink: PrintInk): void {
  const board = { ...overview.board, ...overview.extent }
  const ref = plan.frame
  const piece = areaRegion(project, trim, ref)
  drawBoard(context, project, { x: piece.x * overview.zoom, y: piece.y * overview.zoom, width: piece.width * overview.zoom, height: piece.height * overview.zoom }, overview.zoom, board, emptyGrid, ink, ref)
  const grid = displayedGrid(project, ref)
  const every = grid.stepAcross * overview.zoom * 5 >= MIN_FIVE_STEP ? 5 : 10
  // A Custom frame's beads keep no rows and columns to number, but a Fringe earring's parts do.
  const marks = partRulerMarks(project, { x: piece.x * overview.zoom, y: piece.y * overview.zoom, width: overview.extent.width, height: overview.extent.height }, overview.zoom, ref)
  if (marks) drawPartOverviewRulers(context, marks, board, grid.stepAcross * overview.zoom, ink, every)
  if (geometryDrawnAlone(project, ref).grid) drawRulers(context, project, overview.zoom, board, { first: trim.firstAcross, last: trim.lastAcross, ...(trim.numberFrom ? { from: trim.numberFrom.across } : {}) }, { first: trim.firstDown, last: trim.lastDown, ...(trim.numberFrom ? { from: trim.numberFrom.down } : {}) }, ink, ref, every)
  if (plan.parts.length > 1) drawParts(context, project, plan, labels, overview.zoom, board, ink)
}

/** The Cover page's is always in color. */
function drawFooter(context: CanvasRenderingContext2D, page: PageSize, words: PrintText, pageNumber: number, pageCount: number, ink: PrintInk = COLOR_INK): void {
  const { colors } = ink
  const baseline = page.height - PRINT_MARGIN - mm(1)
  drawMark(context, PRINT_MARGIN, baseline - mm(3.4), mm(4), colors.accent)
  const brand = text(context, 'openbeads', PRINT_MARGIN + mm(5.5), baseline, font('700', 7.5, SANS), colors.ink)
  text(context, words.exportedAt, PRINT_MARGIN + mm(5.5) + brand + mm(2), baseline, font('400', 7.5, MONO), colors.muted)
  text(context, `${pageNumber} / ${pageCount}`, page.width - PRINT_MARGIN, baseline, font('400', 7.5, MONO), colors.muted, 'right')
}

function rule(context: CanvasRenderingContext2D, x: number, y: number, width: number, color: string, lineWidth: number): void {
  context.strokeStyle = color
  context.lineWidth = lineWidth
  context.beginPath()
  context.moveTo(x, y)
  context.lineTo(x + width, y)
  context.stroke()
}

/** The chart's cross on an empty swatch, then "empty", as the Word chart's key ends. */
function drawEmptyItem(context: CanvasRenderingContext2D, empty: string, right: number, top: number, ink: PrintInk): void {
  const named = text(context, empty, right, top + mm(3.5), font('400', 7.5, SANS), ink.colors.ink, 'right')
  const size = mm(3)
  drawEmptySwatch(context, right - named - mm(1.6) - size, top + mm(3.5) - pt(2.8) - size / 2, size, pt(0.5), ink)
}

/** The heading names the Bead and, with `empty`, the chart's cross; an unknown Bead has no name, no grams and no
 * note. */
function drawNeeded(context: CanvasRenderingContext2D, page: PageSize, words: PrintText, letters: SwatchLetters, slice: ColorsSlice, top: number, ink: PrintInk, empty?: string): void {
  const { labels } = words
  const { colors } = ink
  const x = PRINT_MARGIN
  const width = page.width - PRINT_MARGIN * 2
  const heading = text(context, labels.beadsNeeded, x, top + mm(3.5), font('600', 8.5, SANS), colors.ink)
  if (words.beadName) text(context, ` · ${words.beadName}`, x + heading, top + mm(3.5), font('500', 8.5, SANS), colors.ink, 'left', width / 2)
  if (empty) drawEmptyItem(context, empty, x + width, top, ink)
  rule(context, x, top + NEEDED_HEADING - mm(1), width, colors.ink, RULE)

  if (words.colors.length === 0) {
    text(context, labels.noColors, x, top + NEEDED_HEADING + mm(3.5), font('400', 8, SANS), colors.muted, 'left', width)
    return
  }

  const column = slice.columns === 1 ? width : (width - TABLE_COLUMN_GAP) / 2
  const grams = words.colors.some((color) => color.grams)
  const codes = words.colors.some((color) => color.code)
  const head = font('400', 6.5, MONO)
  const headY = top + NEEDED_HEADING + mm(2.6)
  for (const left of [x, x + column + TABLE_COLUMN_GAP].slice(0, slice.count > slice.rows ? 2 : 1)) {
    const right = left + column
    text(context, labels.columnColor.toLowerCase(), left + NAME_LEFT, headY, head, colors.muted)
    if (codes) text(context, labels.columnCode.toLowerCase(), right - CODE_LEFT, headY, head, colors.muted)
    text(context, labels.columnBeads.toLowerCase(), right - BEADS_RIGHT, headY, head, colors.muted, 'right')
    if (grams) text(context, labels.columnGrams.toLowerCase(), right, headY, head, colors.muted, 'right')
  }

  const rowsTop = top + NEEDED_HEADING + NEEDED_COLUMNS
  const { rowHeight } = slice
  const swatch = Math.min(SWATCH, rowHeight * 0.8)
  const name = font('400', 7.5, SANS)
  const number = font('400', 7, MONO)
  const nameRoom = column - CODE_LEFT - NAME_LEFT - mm(1.5)
  words.colors.slice(slice.from, slice.from + slice.count).forEach((color, index) => {
    const left = x + (index < slice.rows ? 0 : column + TABLE_COLUMN_GAP)
    const right = left + column
    const rowTop = rowsTop + (index % slice.rows) * rowHeight
    const middle = rowTop + rowHeight / 2
    const baseline = middle + pt(2.8)
    rule(context, left, rowTop, column, colors.line, pt(0.5))
    context.fillStyle = ink.fill(color.hex)
    context.beginPath()
    context.roundRect(left, middle - swatch / 2, swatch, swatch, swatch * 0.28)
    context.fill()
    context.strokeStyle = colors.lineStrong
    context.lineWidth = pt(0.5)
    context.stroke()
    const letter = letters[color.hex]
    if (letter) drawBeadLetter(context, { x: left, y: middle - swatch / 2, size: swatch, color: color.hex, letter, dimmed: false, theme: PRINT_THEME, ...(ink.oneInk ? { ink: ink.letter(color.hex) } : {}) })
    text(context, neededLine(context, labels, color, name, nameRoom), left + NAME_LEFT, baseline, name, colors.ink, 'left', nameRoom)
    if (color.code) text(context, color.code, right - CODE_LEFT, baseline, number, colors.muted, 'left', CODE_ROOM)
    text(context, color.beads, right - BEADS_RIGHT, baseline, number, colors.ink, 'right')
    if (color.grams) text(context, color.grams, right, baseline, number, colors.ink, 'right')
  })
  if (!slice.total) return

  let y = rowsTop + slice.rows * rowHeight
  rule(context, x, y, width, colors.ink, RULE)
  y += mm(4.4)
  text(context, `${labels.total} · ${words.colorsCount}`, x, y, font('700', 8, SANS), colors.ink, 'left', width / 2)
  const sums = [words.totalBeads, words.totalGrams && `≈ ${words.totalGrams}`].filter(Boolean).join(' · ')
  text(context, sums, x + width, y, font('500', 7.5, MONO), colors.ink, 'right')
  if (words.gramsNote) {
    y += mm(1)
    for (const line of wrap(context, words.gramsNote, font('400', 6.5, SANS), width)) {
      y += pt(9)
      text(context, line, x, y, font('400', 6.5, SANS), colors.muted)
    }
  }
}

/** The chart is drawing in points laid over the picture (ADR 0043). */
export function drawPageOne(project: Project, words: PrintText, layout: PageOneLayout, plan: PrintPlan, scale = 1): { canvas: HTMLCanvasElement; drawing?: string } {
  const { page } = plan
  const { canvas, context } = blankPage(page, scale)
  const ink = printInkOf(words)
  const { colors } = ink
  drawTitleBlock(context, page, words, ink)
  let drawing: string | undefined
  if (layout.overview) {
    drawOverview(context, project, layout.overview, plan.trim, plan, words.labels, !!words.emptyGrid, ink)
  } else {
    const pdf = new PdfContent(page.height * K)
    const pads = drawChartParts(pdf, project, plan, plan.parts, project.paletteLetters ?? {}, layout.area, chartLookOf(words), ink)
    if (plan.parts.length > 1) {
      plan.parts.forEach((part, index) => text(context, partLabel(plan.trim, words.labels, part, printedRows(project, plan.frame)), pads[index]!.x, pads[index]!.y - mm(2), font('400', 7.5, MONO), colors.muted))
    }
    drawing = pdf.toString()
  }
  drawNeeded(context, page, words, project.paletteLetters ?? {}, layout.needed, layout.needed.y, ink, words.empty)
  drawFooter(context, page, words, plan.pageOneNumber, plan.pageCount, ink)
  return { canvas, ...(drawing === undefined ? {} : { drawing }) }
}

/** `index` counts from 0 in `layout.lists`. */
export function drawNeededListPage(project: Project, words: PrintText, layout: PageOneLayout, index: number, plan: PrintPlan, scale = 1): HTMLCanvasElement {
  const { page } = plan
  const { canvas, context } = blankPage(page, scale)
  const ink = printInkOf(words)
  if (listHeader(words) > 0) text(context, words.name.trim(), PRINT_MARGIN, PRINT_MARGIN + pt(12), font('700', 13, SANS), ink.colors.ink, 'left', page.width - PRINT_MARGIN * 2)
  drawNeeded(context, page, words, project.paletteLetters ?? {}, layout.lists[index]!, PRINT_MARGIN + listHeader(words), ink)
  drawFooter(context, page, words, plan.pageOneNumber + 1 + index, plan.pageCount, ink)
  return canvas
}
