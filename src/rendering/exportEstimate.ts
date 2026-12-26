import type { FrameRef } from '../domain/grid'
import { forEachBead, type BeadMap, type Rect } from '../domain/canvas'
import type { Project } from '../domain/project'
import { CELL_SIZE_PX } from './cellSize'
import { COVER_BOARD, coverPageLayout } from './coverPageLayout'
import { pageOneLayout, underLargeBeads } from './pageOneLayout'
import { chartOnPageOne, mm, PRINT_DPI, wholeArea, type TrimmedArea } from './printPlan'
import type { PrintedWordRow, PrintText } from './printText'
import { pdfPageCount } from './wordChartPages'
import { withLaidTurn } from '../domain/framePlacement'
import { beadsOfLayer, frameById } from '../domain/layerRecord'

// Every figure is lifted to sit at or above 65 real Projects measured on 2026-10-27 (8 to 237 beads a side, 1 to 300
// colors, three Techniques). Content it cannot see (noise, one bead on a big empty board) can leave a file well under
// it.

export interface ExportFacts {
  /** In Beads needed. */
  colors: number
  /** The trimmed chart's cells, the beads on it, and where a bead's color differs from the next below or to the
   * right. */
  cells: number
  filled: number
  edges: number
  /** All the empty positions with Empty grid on, else none. */
  crosses: number
  /** Page 1's Beads needed colors, the overview's zoom when the chart is cut into parts, and the colors on each list
   * page after it. */
  pageOneColors: number
  overviewZoom?: number
  lists: number[]
  /** The zoom is the picture's whatever the switch says; the PDF opens on the Cover page only with it on. */
  coverZoom: number
  pdfCover: boolean
  /** The chart pages after page 1, and the area of every part of the chart, on page 1 or on them, in grid units. */
  sheets: number
  partArea: number
  /** 0 with the Word chart off. */
  wordPages: number
  wordRows: number
  wordChars: number
  pdfPages: number
  /** On, the words carry Large beads only where it acts; off, the plan prints a bead under 3 mm. */
  largeBeadsActs: boolean
}

/** `count` is files (PNG, always one) or pages (PDF). */
export interface SizeEstimate {
  bytes: number
  count: number
}

/** An empty position counts as a color. The cost of a page of beads follows these, not the Frame's size. */
function beadsOf(frame: Pick<Rect, 'rows' | 'columns'>, beads: BeadMap): { filled: number; edges: number } {
  const at = new Map<number, string>()
  forEachBead(beads, (row, column, hex) => at.set(row * frame.columns + column, hex))
  let edges = 0
  for (const [key, hex] of at) {
    const row = Math.floor(key / frame.columns)
    if (key - row * frame.columns + 1 < frame.columns && at.get(key + 1) !== hex) edges += 1
    if (row + 1 < frame.rows && at.get(key + frame.columns) !== hex) edges += 1
  }
  return { filled: at.size, edges }
}

function cellsIn(area: TrimmedArea): number {
  return (area.lastAcross - area.firstAcross + 1) * (area.lastDown - area.firstDown + 1)
}

/** What a run's swatch weighs on a Word chart page, in characters of its text. */
const SWATCH_CHARACTERS = 8

function rowCharacters(row: PrintedWordRow): number {
  const characters = (part: PrintedWordRow['runs'][number][number]) => ('text' in part ? part.text.length : String(part.count).length + SWATCH_CHARACTERS)
  return row.runs.flat().reduce((sum, part) => sum + characters(part), 0)
}

/** By the Frame's own turn alone, as the export draws it (`withLaidTurn`). */
export function exportFacts(shown: Project, words: PrintText, ref: FrameRef): ExportFacts | undefined {
  const project = withLaidTurn(shown, undefined, ref)
  const frame = frameById(project, ref)
  if (!frame) return undefined
  const pageOne = pageOneLayout(project, words)
  const { plan } = pageOne
  const { filled, edges } = beadsOf(frame, beadsOfLayer(project, ref)!)
  const pdfPages = pdfPageCount(plan, words)
  const cells = Math.max(filled, Math.round((frame.columns * frame.rows * cellsIn(plan.trim)) / cellsIn(wholeArea(project, ref))))
  return {
    colors: words.colors.length,
    cells,
    filled,
    edges,
    crosses: words.emptyGrid ? cells - filled : 0,
    pageOneColors: pageOne.needed.count,
    ...(pageOne.overview ? { overviewZoom: pageOne.overview.zoom } : {}),
    lists: pageOne.lists.map((list) => list.count),
    coverZoom: coverPageLayout(project, ref, undefined, undefined, COVER_BOARD + COVER_BOARD_GROWTH).zoom,
    pdfCover: !!words.cover,
    sheets: chartOnPageOne(plan) ? 0 : new Set(plan.parts.map((part) => part.page)).size,
    partArea: plan.parts.reduce((sum, part) => sum + (part.lastAcross - part.firstAcross + 1) * (part.lastDown - part.firstDown + 1), 0),
    wordPages: pdfPages - plan.pageCount,
    wordRows: words.wordChart?.rows.length ?? 0,
    wordChars: words.wordChart?.rows.reduce((sum, row) => sum + rowCharacters(row), 0) ?? 0,
    pdfPages,
    largeBeadsActs: !!words.largeBeads || underLargeBeads(plan),
  }
}

/** Read between the three dpi the exports are drawn at. */
function atDpi(figures: Readonly<Record<150 | 300 | 450, readonly number[]>>, dpi: number): number[] {
  const [low, high] = dpi <= 300 ? ([150, 300] as const) : ([300, 450] as const)
  const t = Math.min(1, Math.max(0, (dpi - low) / (high - low)))
  return figures[low].map((value, index) => value + (figures[high][index]! - value) * t)
}

/** Over `print-cover-board`: the board takes the room a short title block leaves. */
const COVER_BOARD_GROWTH = mm(10)

/** Measured 2026-10-30: a constant, the colors it lists, the board's cells, the beads and their edges, and the
 * crosses on empty positions, the last four each by the bead's size on the page. */
const OVERVIEW_BYTES = {
  150: [22_755, 5_637, 31.54, 59.12, 66.82, 130],
  300: [83_519, 9_703, 38.82, 116.38, 132.67, 340],
  450: [155_841, 23_447, 45.09, 140.36, 143.94, 540],
} as const

/** 15 pieces measured 2026-11-20 at each dpi, 5 × 5 to 250 × 250, 1 to 90 colors: a constant, then by the bead's
 * size in device px: the beads, their area, the color edges, the edges again by the bead's size up to
 * `COVER_SHORT_EDGE_MM`, and the area by the colors (up to 100). The constants were raised on 2026-12-26 for the footer's
 * bigger code and mark (ticket 1522). */
const COVER_PAGE_BYTES = {
  150: [162_000, 0, 0.0794, 0, 0.292, 2.02],
  300: [362_000, 0.63, 0, 0.898, 0.225, 0.462],
  450: [637_000, 0.146, 0, 1.36, 0.129, 0.373],
} as const
const COVER_COLORS = 100
const COVER_SHORT_EDGE_MM = 2.5

function coverBytes(facts: ExportFacts, dpi: number, zoom: number): number {
  const [base, perBead, perArea, perEdge, perShortEdge, perColorArea] = atDpi(COVER_PAGE_BYTES, dpi) as [number, number, number, number, number, number]
  const bead = (CELL_SIZE_PX * zoom * dpi) / PRINT_DPI
  const short = Math.min(bead, (mm(COVER_SHORT_EDGE_MM) * dpi) / PRINT_DPI)
  const area = facts.filled * bead * bead
  const edges = facts.edges * bead
  const full = base + perBead * facts.filled * bead + perArea * area + perEdge * edges + perShortEdge * edges * short + (perColorArea * area * Math.min(facts.colors, COVER_COLORS)) / COVER_COLORS
  return full * BEADS_PACKED
}

/** Packed to 256 colors, a page of words weighs about half its 300 dpi full-color figures below, and a page of beads
 * packed with row filters about four fifths of its figures (measured 2026-11-21). */
const WORDS_PACKED = 0.5
/** At this many Project colors a page's 256 no longer hold them and the smoothing shades: it stays full color. */
const WORDS_FULL_COLOR_AT = 90
const BEADS_PACKED = 0.8

/** Against 300 dpi, the figures below. */
const TEXT_AT_DPI = { 150: [0.46], 300: [1], 450: [1.74] } as const

function textAtDpi(dpi: number, colors = 0): number {
  const packed = WORDS_PACKED + (1 - WORDS_PACKED) * Math.min(1, colors / WORDS_FULL_COLOR_AT)
  return atDpi(TEXT_AT_DPI, dpi)[0]! * packed
}

/** At 300 dpi: a list page of Beads needed. */
const LIST_BASE = 60_000
const LIST_PER_COLOR = 4_400
/** At 300 dpi: the picture of page 1's text when it holds the chart, and each color of its Beads needed table. */
const PAGE_ONE_BASE = 110_000
const PAGE_ONE_PER_COLOR = 4_400
/** At 300 dpi: the picture of a chart page's text, and its drawing: a constant, the beads and the grid's area. */
const CHART_PICTURE = 92_400
const CHART_DRAWING = 4_400
const CHART_PER_BEAD = 11.2
const CHART_PER_AREA = 6.6
/** At 300 dpi: a constant, the key by the colors, then the rows and the characters in them. */
const WORD_PAGE = 73_700
const WORD_PAGE_PER_COLOR = 2_600
const WORD_COLORS = 300
const WORD_PER_ROW = 4_460
const WORD_PER_CHARACTER = 113
/** A PNG's header and end; a PDF's page object and stream headers. */
const PNG_OVERHEAD = 200
const PDF_PAGE_OVERHEAD = 2_000

/** An empty position carries its cross only with Empty grid on. */
function overviewBytes(facts: ExportFacts, dpi: number, zoom: number): number {
  const [base, perColor, perCell, perBead, perEdge, perCross] = atDpi(OVERVIEW_BYTES, dpi) as [number, number, number, number, number, number]
  const board = (perCell * facts.cells + perBead * facts.filled + perEdge * facts.edges + perCross * facts.crosses) * zoom
  return (base + perColor * facts.pageOneColors + board) * BEADS_PACKED + PAGE_ONE_PER_COLOR * textAtDpi(dpi, facts.pageOneColors) * facts.pageOneColors
}

/** The overview, or the text round the chart: the chart itself is drawing. */
function pageOneBytes(facts: ExportFacts, dpi: number): number {
  if (facts.overviewZoom !== undefined) return overviewBytes(facts, dpi, facts.overviewZoom)
  return (PAGE_ONE_BASE + PAGE_ONE_PER_COLOR * facts.pageOneColors) * textAtDpi(dpi, facts.pageOneColors)
}

function listBytes(lists: number[], dpi: number): number {
  return lists.reduce((sum, colors) => sum + (LIST_BASE + LIST_PER_COLOR * colors) * textAtDpi(dpi, colors), 0)
}

export function estimatePng(facts: ExportFacts, dpi: number): SizeEstimate {
  return { bytes: Math.ceil(coverBytes(facts, dpi, facts.coverZoom) + PNG_OVERHEAD), count: 1 }
}

/** The Cover page, page 1's text or overview, the list pages and the Word chart are pictures at `dpi`; the chart
 * pages are vector over a picture of their text. */
export function estimatePdf(facts: ExportFacts, dpi: number): SizeEstimate {
  const text = textAtDpi(dpi, facts.colors)
  const count = facts.pdfPages
  const pageOne = pageOneBytes(facts, dpi) + (facts.overviewZoom === undefined ? CHART_DRAWING : 0)
  const charts = facts.sheets * (CHART_PICTURE * text + CHART_DRAWING) + CHART_PER_BEAD * facts.filled + CHART_PER_AREA * facts.partArea
  const wordPages = facts.wordPages * (WORD_PAGE + WORD_PAGE_PER_COLOR * Math.min(facts.colors, WORD_COLORS))
  const word = (wordPages + WORD_PER_ROW * facts.wordRows + WORD_PER_CHARACTER * facts.wordChars) * text
  const cover = facts.pdfCover ? coverBytes(facts, dpi, facts.coverZoom) : 0
  return { bytes: Math.ceil(cover + pageOne + listBytes(facts.lists, dpi) + charts + word + count * PDF_PAGE_OVERHEAD), count }
}
