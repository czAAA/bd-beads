import { projectDimensions } from '../domain/projectExtent'
import { frameWeave } from '../domain/layerWeave'
import { rotationSwapsAxes, type Rotation, type FrameRef } from '../domain/grid'
import { describeWeave, type Weave } from '../domain/weave'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { displayedExtentPx, beadStepPx, type Region } from './surfaceView'
import { laidTurnOf } from '../domain/framePlacement'
import { frameById, type Layered } from '../domain/layerRecord'

// Every px of the plan is at this dpi.

export const PRINT_DPI = 150
export function mm(value: number): number {
  return (value * PRINT_DPI) / 25.4
}

/** At least `print-bead-min`, or `print-bead-stretch` only to keep the whole Schema on one sheet, and at most
 * `print-bead-max`; a PDF of several chart pages keeps its bead to 3 mm. */
export const PRINT_BEAD_MIN_MM = 1.8
/** @internal The token test holds it to `print-bead-stretch`. */
export const PRINT_BEAD_STRETCH_MM = 1.6
/** @internal The token test holds it to `print-bead-max`. */
export const PRINT_BEAD_MAX_MM = 9
const PART_BEAD_MAX_MM = 3
/** `print-bead-large`: the smallest bead with Large beads on. */
export const PRINT_BEAD_LARGE_MM = 3
/** Two-letter Swatch letters (more than 26 colors) do not read on a smaller bead. */
export const PRINT_BEAD_TWO_LETTER_MM = 2.2
export const PRINT_MARGIN = mm(10)
export const PRINT_HEADER = mm(12)
/** Between the header and the first pad. */
export const PRINT_HEADER_GAP = mm(3)
const PRINT_FOOTER = mm(6)
/** Between the last pad and the footer's band, and the key's height: 6.5 mm and 4.5 mm a row of colors. */
const PRINT_KEY_GAP = mm(3)
function printKeyHeight(rows: number): number {
  return mm(6.5 + 4.5 * rows)
}
/** On each side of a chart; the overview's board also stands `PRINT_BOARD_PAD` in from its rulers, a chart page's
 * pad does not. */
export const PRINT_RULER = mm(5)
/** What peyote's second column of row numbers adds to a ruler, beside its rows or, lying sideways, above them. */
const SECOND_COLUMN = { beside: mm(3.5), above: mm(2) }

/** The room a ruler takes left and right of the chart, and above and below it. */
export function rulerBands(project: Layered, ref: FrameRef): { x: number; y: number } {
  const frame = frameById(project, ref)
  const two = !!frame && !frame.shape && describeWeave(frameWeave(project, ref)).twoPasses
  const across = rotationSwapsAxes(laidTurnOf(project, ref))
  return { x: PRINT_RULER + (two && !across ? SECOND_COLUMN.beside : 0), y: PRINT_RULER + (two && across ? SECOND_COLUMN.above : 0) }
}
export const PRINT_BOARD_PAD = mm(2.5)
/** For a part's own "part B · columns 101–130 · rows 1–100" above its pad when parts share a sheet; `PRINT_PART_GAP`
 * is the gap between pads. */
export const PRINT_PART_LABEL = mm(5)
const PRINT_PART_GAP = mm(6)

export interface PageSize {
  width: number
  height: number
}

/** At 150 dpi: every page of the PDF. */
export const A4_PORTRAIT: PageSize = { width: 1240, height: 1754 }

/** Inside the margins, header, color key of `keyRows` rows and footer. @internal Its test checks what a chart page
 * leaves on its own. */
export function chartArea(page: PageSize, keyRows = 1): PageSize {
  return {
    width: page.width - PRINT_MARGIN * 2,
    height: page.height - PRINT_MARGIN * 2 - PRINT_HEADER - PRINT_HEADER_GAP - PRINT_FOOTER - PRINT_KEY_GAP - printKeyHeight(keyRows),
  }
}

export interface PrintPart {
  /** 1 when the chart is whole on page 1, else a chart page after page 1 and its list pages; small parts share one. */
  page: number
  /** From 0. */
  across: number
  down: number
  /** In reading order: A, B, C ... Z, AA. */
  letter: string
  /** From 0, across and down as displayed (a turned Project's rows run across). */
  firstAcross: number
  lastAcross: number
  firstDown: number
  lastDown: number
  /** The beads of the part before it that it repeats at its left and its top (0 on the first part's outer edges). */
  overlapAcross: number
  overlapDown: number
  /** In the whole displayed chart at the plan's zoom, in px, its overlap included. */
  region: Region
  /** Its pad (rulers and beads) and, where the sheet is shared, the label above it, in px from the top left of the
   * page's chart area. */
  place: Region
}

/** Across and down from 0, from the first bead to the last. Parts and rulers keep the whole Schema's places, so its
 * first row and column are its offset into the Schema. */
export interface TrimmedArea {
  firstAcross: number
  lastAcross: number
  firstDown: number
  lastDown: number
  /** The displayed index the part's numbers count from, when a Selection's export goes on from a whole chart's;
   * absent: `firstAcross` and `firstDown`, counting from 1 at the trimmed chart. */
  numberFrom?: { across: number; down: number }
}

export interface PrintPlan {
  frame: FrameRef
  page: PageSize
  /** Its parts cut these, and nothing outside them. */
  trim: TrimmedArea
  /** One bead is CELL_SIZE_PX × zoom px on every chart page, `beadMm` millimetres. */
  zoom: number
  beadMm: number
  partsAcross: number
  partsDown: number
  parts: PrintPart[]
  /** Every page of the PDF but the Word chart's. */
  pageCount: number
  /** 2 when the Cover page opens the PDF, else 1. */
  pageOneNumber: number
  /** In rows of colors, the same on every chart page. */
  keyRows: number
}

type Shape = Layered

// As the Project shows (turned, its rows run across at a quarter turn); the steps are at zoom 1.
export function displayedGrid(project: Shape, ref: FrameRef) {
  const rotation = laidTurnOf(project, ref)
  const weave = frameWeave(project, ref)
  const { columns, rows } = projectDimensions(project, ref)
  const step = beadStepPx(weave)
  const cell = cellSizePx(weave.technique, weave.cell)
  return rotationSwapsAxes(rotation)
    ? { across: rows, down: columns, stepAcross: step.down, stepDown: step.across, beadAcross: cell.height, beadDown: cell.width }
    : { across: columns, down: rows, stepAcross: step.across, stepDown: step.down, beadAcross: cell.width, beadDown: cell.height }
}

/** At zoom 1. */
function blockExtent(weave: Weave, rotation: Rotation, across: number, down: number): PageSize {
  const { columns, rows } = rotationSwapsAxes(rotation) ? { columns: down, rows: across } : { columns: across, rows: down }
  return displayedExtentPx(weave.technique, columns, rows, 1, rotation, weave.cell)
}

/** What a Schema with no beads prints. */
export function wholeArea(project: Shape, ref: FrameRef): TrimmedArea {
  const grid = displayedGrid(project, ref)
  return { firstAcross: 0, lastAcross: grid.across - 1, firstDown: 0, lastDown: grid.down - 1 }
}

/** At zoom 1, as the Project renderer lays the beads. */
export function areaRegion(project: Shape, area: TrimmedArea, ref: FrameRef): Region {
  const grid = displayedGrid(project, ref)
  const extent = blockExtent(frameWeave(project, ref), laidTurnOf(project, ref), area.lastAcross - area.firstAcross + 1, area.lastDown - area.firstDown + 1)
  return { x: area.firstAcross * grid.stepAcross, y: area.firstDown * grid.stepDown, ...extent }
}

/** `print-part-overlap`: columns or rows of the part before it that a part repeats, so the sheets line up. @internal
 * Its test holds the overlap to the token. */
export const PRINT_PART_OVERLAP = 2

/** A, B ... Z, AA, AB ... @internal Its test checks the naming past Z. */
export function partLetter(index: number): string {
  let name = ''
  for (let rest = index; rest >= 0; rest = Math.floor(rest / 26) - 1) name = String.fromCharCode(65 + (rest % 26)) + name
  return name
}

/** For the rounding of a board that exactly fills a sheet. */
const FIT_SLOP = 1

interface Shelf {
  y: number
  height: number
  used: number
}

/** First fit, so a small part fills a gap on an earlier sheet. A sheet's last shelf grows for a taller box where the
 * sheet has room, so a strip that repeats rows of the one before still stands beside it. A box too big for an empty
 * sheet still gets one. */
function packSheets(sizes: PageSize[], area: PageSize): { sheet: number; x: number; y: number }[] {
  const sheets: Shelf[][] = []
  return sizes.map((size) => {
    for (const [sheet, shelves] of sheets.entries()) {
      for (const shelf of shelves) {
        const tall = shelf === shelves.at(-1) ? area.height - shelf.y : shelf.height
        if (shelf.used + size.width <= area.width + FIT_SLOP && size.height <= tall + FIT_SLOP) {
          const x = shelf.used
          shelf.used += size.width + PRINT_PART_GAP
          shelf.height = Math.max(shelf.height, size.height)
          return { sheet, x, y: shelf.y }
        }
      }
      const last = shelves.at(-1)
      const y = last ? last.y + last.height + PRINT_PART_GAP : 0
      if (y + size.height <= area.height + FIT_SLOP) {
        shelves.push({ y, height: size.height, used: size.width + PRINT_PART_GAP })
        return { sheet, x: 0, y }
      }
    }
    sheets.push([{ y: 0, height: size.height, used: size.width + PRINT_PART_GAP }])
    return { sheet: sheets.length - 1, x: 0, y: 0 }
  })
}

interface Span {
  first: number
  last: number
}

/** The beads each part owns along each side. */
interface Cut {
  across: Span[]
  down: Span[]
}

/** As equal as whole beads allow: a 150 side is "75 + 75", never "100 + 50". Each part but the first also repeats
 * PRINT_PART_OVERLAP beads of the one before. */
function cutSide(from: number, total: number, count: number): Span[] {
  return Array.from({ length: count }, (_, index) => ({ first: from + Math.round((total * index) / count), last: from + Math.round((total * (index + 1)) / count) - 1 }))
}

/** A cut prefers to fall on a ruler's ten. */
const CUT_STEP = 10

/** As the rulers count, from the first part's first bead (a part starts at 11, 21… 61). None when the cuts are there
 * already or a part would be left under half the size of another. */
function snappedSide(sides: Span[]): Span[] | undefined {
  const from = sides[0]!.first
  const edges = [from, ...sides.slice(1).map((side) => from + Math.round((side.first - from) / CUT_STEP) * CUT_STEP), sides.at(-1)!.last + 1]
  const owned = sides.map((_, index) => edges[index + 1]! - edges[index]!)
  if (owned.some((beads) => beads * 2 < Math.max(...owned))) return undefined
  if (sides.every((side, index) => side.first === edges[index])) return undefined
  return sides.map((_, index) => ({ first: edges[index]!, last: edges[index + 1]! - 1 }))
}

/** As cut: `region` is in the whole chart at zoom 1, its overlap included. */
type Block = Omit<PrintPart, 'page' | 'place'>

function blocksOf(project: Shape, cut: Cut, ref: FrameRef): Block[] {
  const grid = displayedGrid(project, ref)
  const drawn = frameWeave(project, ref)
  const blocks: Block[] = []
  // No overlap on the first part's outer edges, where the printed chart starts.
  const start = { across: cut.across[0]!.first, down: cut.down[0]!.first }
  cut.down.forEach(({ first: firstDown, last: lastDown }, down) => {
    cut.across.forEach(({ first: firstAcross, last: lastAcross }, across) => {
      const overlapAcross = Math.min(PRINT_PART_OVERLAP, firstAcross - start.across)
      const overlapDown = Math.min(PRINT_PART_OVERLAP, firstDown - start.down)
      const extent = blockExtent(drawn, laidTurnOf(project, ref), lastAcross - firstAcross + 1 + overlapAcross, lastDown - firstDown + 1 + overlapDown)
      const region = { x: (firstAcross - overlapAcross) * grid.stepAcross, y: (firstDown - overlapDown) * grid.stepDown, ...extent }
      blocks.push({ across, down, letter: partLetter(blocks.length), firstAcross, lastAcross, firstDown, lastDown, overlapAcross, overlapDown, region })
    })
  })
  return blocks
}

/** Whole px across and down. */
function regionAt(block: Block, zoom: number): Region {
  const { x, y, width, height } = block.region
  return { x: x * zoom, y: y * zoom, width: Math.ceil(width * zoom), height: Math.ceil(height * zoom) }
}

/** `rulerBands`, of the chart being planned. */
type Bands = ReturnType<typeof rulerBands>

function largestZoom(blocks: Block[], area: PageSize, bands: Bands): number {
  const room = { width: area.width - bands.x * 2, height: area.height - bands.y * 2 }
  return Math.min(...blocks.map(({ region }) => Math.min(room.width / region.width, room.height / region.height)))
}

/** A pad and room for the label a shared sheet puts above it; a pad as tall as the sheet has none to spare and is
 * alone on it. */
function boxesAt(blocks: Block[], zoom: number, area: PageSize, bands: Bands): PageSize[] {
  return blocks.map((block) => {
    const { width, height } = regionAt(block, zoom)
    return { width: width + bands.x * 2, height: Math.min(height + bands.y * 2 + PRINT_PART_LABEL, area.height) }
  })
}

function sheetCount(placed: { sheet: number }[]): number {
  return placed.reduce((most, { sheet }) => Math.max(most, sheet + 1), 0)
}

function sheetsAt(blocks: Block[], zoom: number, area: PageSize, bands: Bands): number {
  return sheetCount(packSheets(boxesAt(blocks, zoom, area, bands), area))
}

/** Far finer than a print can show. */
const SEARCH_STEPS = 16

/** None when not even `low` holds. */
function largestWhere(holds: (zoom: number) => boolean, low: number, high: number): number | undefined {
  if (!holds(low)) return undefined
  if (holds(high)) return high
  let [yes, no] = [low, high]
  for (let step = 0; step < SEARCH_STEPS; step += 1) {
    const middle = (yes + no) / 2
    if (holds(middle)) yes = middle
    else no = middle
  }
  return yes
}

/** `sheets` counts page 1. */
interface Choice {
  cut: Cut
  zoom: number
  onPageOne: boolean
  sheets: number
}

/** Left out, `pageOne` (the room page 1 leaves its chart) is a chart page's, and `trim` the whole Schema. */
export interface PlanOptions {
  frame: FrameRef
  page?: PageSize
  listPages?: number
  keyRows?: number
  floorMm?: number
  pageOne?: PageSize
  trim?: TrimmedArea
}

export function chartOnPageOne(plan: PrintPlan): boolean {
  return plan.parts.every((part) => part.page === plan.pageOneNumber)
}

/** The Cover page counts as a page, so every page number after it, and every page a page points at, moves on by one.
 * The chart is planned as it was. */
export function afterCoverPage(plan: PrintPlan): PrintPlan {
  return { ...plan, pageOneNumber: plan.pageOneNumber + 1, pageCount: plan.pageCount + 1, parts: plan.parts.map((part) => ({ ...part, page: part.page + 1 })) }
}

/** The most strips a long narrow Schema is folded into, and the further part counts tried past the fewest that fit. */
const MOST_STRIPS = 16
const MORE_PARTS = 3
/** Too small to see on paper: a plan of more parts must beat a plan of fewer by more than this. */
const BEAD_GAIN_MM = 0.05

/** Whole on page 1 at `print-bead-stretch` or more, or in strips there, else equal parts on the fewest sheets that
 * keep the bead at `floorMm` or more, at the largest bead they allow; cuts on a 10 where the parts still fit. */
export function planPrint(project: Shape, options: PlanOptions): PrintPlan {
  const { frame, page = A4_PORTRAIT, listPages = 0, keyRows = 1, floorMm = PRINT_BEAD_MIN_MM, trim = wholeArea(project, frame) } = options
  const printed = { across: trim.lastAcross - trim.firstAcross + 1, down: trim.lastDown - trim.firstDown + 1 }
  const area = chartArea(page, keyRows)
  const first = options.pageOne ?? area
  const areaOf = (choice: { onPageOne: boolean }) => (choice.onPageOne ? first : area)
  const zoomOf = (beadMm: number) => mm(beadMm) / CELL_SIZE_PX
  // A raised floor (two-letter Swatch letters) has no stretch.
  const stretch = floorMm > PRINT_BEAD_MIN_MM ? floorMm : Math.min(floorMm, PRINT_BEAD_STRETCH_MM)
  const floor = zoomOf(floorMm)
  const bands = rulerBands(project, frame)
  const zoomFor = (blocks: Block[], room: PageSize) => largestZoom(blocks, room, bands)
  const sheetsFor = (blocks: Block[], zoom: number, room: PageSize) => sheetsAt(blocks, zoom, room, bands)
  const cutInto = (across: number, down: number): Cut => ({ across: cutSide(trim.firstAcross, printed.across, across), down: cutSide(trim.firstDown, printed.down, down) })
  const choices: Choice[] = []

  const whole = cutInto(1, 1)
  const wholeZoom = Math.min(zoomOf(PRINT_BEAD_MAX_MM), zoomFor(blocksOf(project, whole, frame), first))
  if (wholeZoom >= zoomOf(stretch)) choices.push({ cut: whole, zoom: wholeZoom, onPageOne: true, sheets: 1 })

  // A Schema under a part page's bead whole may fold into strips side by side, or stacked, on page 1.
  const onOneSheet = (blocks: Block[]) => (zoom: number) => zoom <= zoomFor(blocks, first) && sheetsFor(blocks, zoom, first) === 1
  if (wholeZoom < zoomOf(PART_BEAD_MAX_MM)) {
    for (let count = 2; count <= MOST_STRIPS; count += 1) {
      for (const cut of [count <= printed.down ? cutInto(1, count) : undefined, count <= printed.across ? cutInto(count, 1) : undefined]) {
        if (!cut) continue
        const zoom = largestWhere(onOneSheet(blocksOf(project, cut, frame)), floor, zoomOf(PRINT_BEAD_MAX_MM))
        if (zoom !== undefined) choices.push({ cut, zoom, onPageOne: true, sheets: 1 })
      }
    }
  }

  // Each at the largest bead a sheet allows up to a part page's; small parts share one.
  const partCap = zoomOf(Math.max(PART_BEAD_MAX_MM, floorMm))
  const fewest = (total: number, fits: (count: number) => boolean) => {
    let count = 1
    while (count < total && !fits(count)) count += 1
    return count
  }
  const fewestAcross = fewest(printed.across, (count) => zoomFor(blocksOf(project, cutInto(count, 1), frame), { width: area.width, height: Infinity }) >= floor)
  const fewestDown = fewest(printed.down, (count) => zoomFor(blocksOf(project, cutInto(1, count), frame), { width: Infinity, height: area.height }) >= floor)
  for (let across = fewestAcross; across <= Math.min(printed.across, fewestAcross + MORE_PARTS); across += 1) {
    for (let down = fewestDown; down <= Math.min(printed.down, fewestDown + MORE_PARTS); down += 1) {
      if (across * down === 1) continue
      const cut = cutInto(across, down)
      const blocks = blocksOf(project, cut, frame)
      const zoom = Math.min(partCap, zoomFor(blocks, area))
      if (zoom >= floor) choices.push({ cut, zoom, onPageOne: false, sheets: 1 + sheetsFor(blocks, zoom, area) })
    }
  }

  // The fewest pages, then the largest bead, and of beads alike the fewest parts.
  const partsIn = (choice: Choice) => choice.cut.across.length * choice.cut.down.length
  const best = [...choices].sort((a, b) => partsIn(a) - partsIn(b)).reduce<Choice | undefined>((most, choice) =>
    !most || choice.sheets < most.sheets || (choice.sheets === most.sheets && choice.zoom > most.zoom + zoomOf(BEAD_GAIN_MM)) ? choice : most, undefined)
    ?? { cut: whole, zoom: wholeZoom, onPageOne: true, sheets: 1 }
  const room = areaOf(best)

  // Cuts on a multiple of 10 where the parts still fit at that bead on as many sheets.
  let { cut } = best
  const keeps = (tried: Cut) => {
    const blocks = blocksOf(project, tried, frame)
    return best.zoom <= zoomFor(blocks, room) && sheetsFor(blocks, best.zoom, room) === best.sheets - (best.onPageOne ? 0 : 1)
  }
  const across = snappedSide(cut.across)
  if (across && keeps({ ...cut, across })) cut = { ...cut, across }
  const down = snappedSide(cut.down)
  if (down && keeps({ ...cut, down })) cut = { ...cut, down }

  const { zoom } = best
  const blocks = blocksOf(project, cut, frame)
  const sizes = boxesAt(blocks, zoom, room, bands)
  const placed = packSheets(sizes, room)
  const sheets = sheetCount(placed)
  // A Schema whole on one sheet is centred across it; parts keep the left margin.
  const centred = blocks.length === 1
  const parts = blocks.map((block, index) => {
    const { sheet, x, y } = placed[index]!
    const size = sizes[index]!
    const onPage = best.onPageOne ? 1 : sheet + 2 + listPages
    return { ...block, region: regionAt(block, zoom), page: onPage, place: { x: centred ? Math.max(0, (room.width - size.width) / 2) : x, y, ...size } }
  })
  const pageCount = 1 + listPages + (best.onPageOne ? 0 : sheets)
  return { frame, page, trim, zoom, beadMm: (zoom * CELL_SIZE_PX) / mm(1), partsAcross: cut.across.length, partsDown: cut.down.length, parts, pageCount, pageOneNumber: 1, keyRows }
}

export function continuation(plan: PrintPlan, part: PrintPart): { right?: number; below?: number } {
  const at = (across: number, down: number) => plan.parts.find((other) => other.across === across && other.down === down)?.page
  return { right: at(part.across + 1, part.down), below: at(part.across, part.down + 1) }
}
