import { PdfContent } from '../domain/pdfContent'
import { K } from './chartVector'
import { PRINT_COLORS } from './printColors'
import { drawMark, font, markCurves, MONO, SANS, text } from './printPages'
import { mm, PRINT_MARGIN, type PageSize } from './printPlan'
import type { PrintText } from './printText'
import { qrMatrix } from './qrCode'

/** Never translated. */
const COVER_ADDRESS = 'openbeads.com'
/** @internal The Cover page's test reads the code back. */
export const COVER_URL = `https://${COVER_ADDRESS}`

/** The mark at the left, as tall as the three lines; its ink, not its box, is flush with the margin. */
const MARK = mm(12.85)
/** Of the mark's 48 box: the small mark file's stroke, for both marks here. */
const MARK_STROKE = 4.2
/** The ink's left edge in the 48 box: the leftmost bead's, less half the stroke. */
const MARK_INK_LEFT = 6.16 - MARK_STROKE / 2
const LINES_INDENT = mm(14)
const QR = mm(18.2)
const NUMBER_GAP = mm(4)

/** In layout px. */
export interface PageLink {
  x: number
  y: number
  width: number
  height: number
  uri: string
}

/** In layout px: the bottom is the same line Page 1's footer stands on. @internal The Cover page's test holds the
 * board and its caption above `top`. */
export function coverFooterBox(page: PageSize) {
  const bottom = page.height - PRINT_MARGIN
  return {
    numberBaseline: bottom - mm(1),
    dateBaseline: bottom - mm(1),
    tagBaseline: bottom - mm(4.8),
    brandBaseline: bottom - mm(8.9),
    mark: { x: PRINT_MARGIN - (MARK * MARK_INK_LEFT) / 48, y: bottom - mm(12.65), size: MARK },
    textX: PRINT_MARGIN + LINES_INDENT,
    qr: { x: page.width - PRINT_MARGIN - QR, y: bottom - mm(0.1) - QR, size: QR },
    /** The board and its caption close above it; the code rises higher, clear of them at the right. */
    top: bottom - mm(13.1),
  }
}

const QR_MODULES = 29
/** The three corner squares a scanner finds the code by, as `[row, column]` of their top-left module. */
const FINDER = 7
const FINDERS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, QR_MODULES - FINDER],
  [QR_MODULES - FINDER, 0],
]
const inFinder = (row: number, column: number) => FINDERS.some(([r, c]) => row >= r && row < r + FINDER && column >= c && column < c + FINDER)
const CLEARED = 9
const CLEARED_FIRST = (QR_MODULES - CLEARED) / 2
const CLEARED_LAST = CLEARED_FIRST + CLEARED - 1
/** The middle 9 × 9 modules, less the first and last of its bottom row, are cleared for the logo. @internal The code's
 * test compares the rest with the signed-off matrix. */
export function inLogo(row: number, column: number): boolean {
  if (row < CLEARED_FIRST || row > CLEARED_LAST || column < CLEARED_FIRST || column > CLEARED_LAST) return false
  return !(row === CLEARED_LAST && (column === CLEARED_FIRST || column === CLEARED_LAST))
}
/** A strand's height, as a share of a module. */
const STRAND = 0.88
/** The outer frame, its paper ring and its inner bead, in modules. */
const EYE_RADII = [2, 1.2, 1] as const
/** The logo's 48 box in modules, its ink 8 wide and in the code's middle: the ink is 40 of the box, centred on (24, 21). */
const LOGO = 9.6
const LOGO_AT = [QR_MODULES / 2 - (24 * LOGO) / 48, QR_MODULES / 2 - (21 * LOGO) / 48] as const

/** Vector in `pdf` (points) when there is one, else drawn on the page's canvas. */
function drawQr(context: CanvasRenderingContext2D, box: { x: number; y: number; size: number }, pdf?: PdfContent): void {
  const matrix = qrMatrix(COVER_URL)
  const module = box.size / matrix.length
  const shape = (x: number, y: number, width: number, height: number, radius: number, color: string) => {
    const [left, top, wide, high, round] = [box.x + x * module, box.y + y * module, width * module, height * module, radius * module]
    if (pdf) pdf.roundRect(left * K, top * K, wide * K, high * K, round * K, { fill: color })
    else {
      context.fillStyle = color
      context.beginPath()
      context.roundRect(left, top, wide, high, round)
      context.fill()
    }
  }
  const strung = (row: number, column: number) => matrix[row]![column] === true && !inFinder(row, column) && !inLogo(row, column)
  // Dark modules side by side in a row are one strand with round ends; nothing joins downward.
  matrix.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      if (!strung(r, c)) continue
      let length = 1
      while (c + length < row.length && strung(r, c + length)) length += 1
      shape(c, r + (1 - STRAND) / 2, length, STRAND, STRAND / 2, PRINT_COLORS.ink)
      c += length
    }
  })
  for (const [r, c] of FINDERS) {
    shape(c, r, FINDER, FINDER, EYE_RADII[0], PRINT_COLORS.accentStrong)
    shape(c + 1, r + 1, FINDER - 2, FINDER - 2, EYE_RADII[1], PRINT_COLORS.paper)
    shape(c + 2, r + 2, FINDER - 4, FINDER - 4, EYE_RADII[2], PRINT_COLORS.accentStrong)
  }
  const [x, y, size] = [box.x + LOGO_AT[0] * module, box.y + LOGO_AT[1] * module, LOGO * module]
  if (pdf) pdf.curves(markCurves(x * K, y * K, size * K), ((MARK_STROKE * size) / 48) * K, PRINT_COLORS.accent)
  else drawMark(context, x, y, size, PRINT_COLORS.accent, MARK_STROKE)
}

/** Always in color, as the Cover page is. Returns the links to lay over the address and the code, in layout px. */
export function drawCoverFooter(context: CanvasRenderingContext2D, page: PageSize, words: PrintText, pageNumber: number, pageCount: number, pdf?: PdfContent): PageLink[] {
  const { labels } = words
  const box = coverFooterBox(page)
  const { textX, mark } = box
  drawMark(context, mark.x, mark.y, mark.size, PRINT_COLORS.accent, MARK_STROKE)
  const made = text(context, `${labels.madeWith} `, textX, box.brandBaseline, font('400', 11, SANS), PRINT_COLORS.muted)
  const address = text(context, COVER_ADDRESS, textX + made, box.brandBaseline, font('600', 11, SANS), PRINT_COLORS.ink)
  text(context, labels.coverTag, textX, box.tagBaseline, font('400', 7.5, SANS), PRINT_COLORS.muted)
  text(context, words.exportedAt, textX, box.dateBaseline, font('400', 7, MONO), PRINT_COLORS.muted)

  drawQr(context, box.qr, pdf)
  text(context, `${pageNumber} / ${pageCount}`, box.qr.x - NUMBER_GAP, box.numberBaseline, font('400', 7, MONO), PRINT_COLORS.muted, 'right')

  return [
    { x: textX + made, y: box.brandBaseline - mm(3.5), width: address, height: mm(4.5), uri: COVER_URL },
    { x: box.qr.x, y: box.qr.y, width: box.qr.size, height: box.qr.size, uri: COVER_URL },
  ]
}
