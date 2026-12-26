import { A4_PORTRAIT, areaRegion, mm, PRINT_BOARD_PAD, PRINT_MARGIN, rulerBands, wholeArea, type PageSize, type TrimmedArea } from './printPlan'
import type { PrintText } from './printText'
import type { Layered } from '../domain/layerRecord'

// Worked out without a canvas so the drawing and the page count agree. Page px at 150 dpi, like the rest of the print
// layout.

/** Between the framed Schema and Beads needed. */
const OVERVIEW_GAP = mm(8)
/** Above the board's top ruler: the "101 →" cut labels of the PDF sit in it. */
export const OVERVIEW_CUT_LABEL = mm(3.5)
export const PAGE_FOOTER = mm(6)
/** Of the room under the title block, at most; the rest of the colors go on list pages. */
export const TABLE_SHARE = 0.4
/** With no colors: the line saying so. */
const TABLE_EMPTY = mm(6)
export const TABLE_COLUMN_GAP = mm(8)

type OverviewWords = Pick<PrintText, 'frame' | 'name' | 'maker' | 'colors'>

/** `head` is over the first row; `end` is the Total and grams note. */
export interface TableRows {
  head: number
  row: number
  end: number
}

export interface ColorsSlice {
  from: number
  count: number
  rowHeight: number
  /** One color to a row as wide as the page, or two columns that read down. */
  columns: 1 | 2
  rows: number
  total: boolean
}

export interface OverviewLayout {
  titleHeight: number
  zoom: number
  extent: { width: number; height: number }
  /** Where the beads' own top-left corner lands, at the top of the room the framed Schema has (page 1 centres it
   * later, atTheFoot). */
  board: { x: number; y: number }
  needed: ColorsSlice & { y: number }
  /** On each list page that follows; none when it all fits. */
  lists: ColorsSlice[]
}

export function titleRows(words: Pick<PrintText, 'name' | 'maker'>): { name: boolean; maker: boolean } {
  return { name: words.name.trim() !== '', maker: words.maker !== '' }
}

export const TITLE_NAME_ROW = mm(10)
export const TITLE_MAKER_ROW = mm(7)
const TITLE_TECH_ROW = mm(7)
const TITLE_GAP = mm(3)

export function titleHeightOf(words: Pick<PrintText, 'name' | 'maker'>): number {
  const rows = titleRows(words)
  return (rows.name ? TITLE_NAME_ROW : 0) + (rows.maker ? TITLE_MAKER_ROW : 0) + TITLE_TECH_ROW + TITLE_GAP
}

export function listHeader(words: Pick<PrintText, 'name'>): number {
  return words.name.trim() === '' ? 0 : mm(9)
}

export function colorsHeight(count: number, table: TableRows, total: boolean, columns: 1 | 2 = 2): number {
  return table.head + (count === 0 ? TABLE_EMPTY : Math.ceil(count / columns) * table.row) + (total ? table.end : 0)
}

/** Only a slice with every color and the Total, and only where it still fits above `bottom`: the room was worked out
 * from the table in two columns, so the chart is never smaller for it. */
export function oneToARow<Slice extends ColorsSlice & { y: number }>(slice: Slice, table: TableRows, bottom: number, slop: number): Slice {
  const fits = slice.from === 0 && slice.total && slice.y + colorsHeight(slice.count, table, true, 1) <= bottom + slop
  return fits ? { ...slice, columns: 1, rows: slice.count } : slice
}

/** `slice.y` is the table's top straight under the chart, and `drop` how far the chart over it moves down to sit
 * centred in the room between the title block and the table. */
export function atTheFoot<Slice extends ColorsSlice & { y: number }>(slice: Slice, table: TableRows, bottom: number): { needed: Slice; drop: number } {
  const y = Math.max(slice.y, bottom - colorsHeight(slice.count, table, slice.total, slice.columns))
  return { needed: { ...slice, y }, drop: (y - slice.y) / 2 }
}

export function listSlices(words: OverviewWords, table: TableRows, from: number, page: PageSize = A4_PORTRAIT): ColorsSlice[] {
  const colors = words.colors.length
  const rowsOnPage = Math.max(1, Math.floor((page.height - PRINT_MARGIN * 2 - PAGE_FOOTER - listHeader(words) - table.head - table.end) / table.row))
  const lists: ColorsSlice[] = []
  for (let next = from; next < colors || lists.length === 0;) {
    const count = Math.min(colors - next, rowsOnPage * 2)
    lists.push({ from: next, count, rowHeight: table.row, columns: 2, rows: Math.ceil(count / 2), total: next + count >= colors })
    next += count
  }
  return lists
}

/** The piece, trimmed to `trim`, is as large as the room the title block and Beads needed (at most its share) leave,
 * at its top and centred across. */
export function overviewLayout(project: Layered, words: OverviewWords, table: TableRows, page: PageSize = A4_PORTRAIT, trim: TrimmedArea = wholeArea(project, words.frame)): OverviewLayout {
  const rowHeight = table.row
  const titleHeight = titleHeightOf(words)
  const top = PRINT_MARGIN + titleHeight
  const bottom = page.height - PRINT_MARGIN - PAGE_FOOTER
  const available = bottom - top
  const colors = words.colors.length

  // All of it when it takes no more than its share, else the rows that fit and the rest on list pages.
  const budget = available * TABLE_SHARE
  const whole = colorsHeight(colors, table, true) <= budget
  const fitting = Math.max(1, Math.floor((budget - table.head) / rowHeight)) * 2
  const onPageOne = whole ? colors : Math.min(colors, fitting)
  const needed: ColorsSlice = { from: 0, count: onPageOne, rowHeight, columns: 2, rows: Math.ceil(onPageOne / 2), total: whole }
  const tableHeight = colorsHeight(onPageOne, table, whole)

  const wide = areaRegion(project, trim, words.frame)
  const bands = rulerBands(project, words.frame)
  const inset = { x: bands.x + PRINT_BOARD_PAD, y: bands.y + PRINT_BOARD_PAD }
  const room = available - tableHeight - OVERVIEW_GAP
  const widthRoom = page.width - PRINT_MARGIN * 2 - inset.x * 2
  const zoom = Math.max(0.01, Math.min(widthRoom / wide.width, (room - OVERVIEW_CUT_LABEL - inset.y * 2) / wide.height))
  const extent = { width: wide.width * zoom, height: wide.height * zoom }
  const board = { x: PRINT_MARGIN + inset.x + (widthRoom - extent.width) / 2, y: top + OVERVIEW_CUT_LABEL + inset.y }

  const lists = whole ? [] : listSlices(words, table, onPageOne, page)

  return { titleHeight, zoom, extent, board, needed: { ...needed, y: board.y + extent.height + inset.y + OVERVIEW_GAP }, lists }
}
