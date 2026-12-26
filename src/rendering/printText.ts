import { beadLabel, formFactorName } from '../domain/beads'
import { computeColorQuantities, estimatedGrams, formatGrams, hasEmptyPositions } from '../domain/beadQuantities'
import { projectPalette } from '../domain/palette'
import type { ColorCatalog } from '../domain/colorCatalog'
import { listedColorName } from '../i18n/colorName'
import { nameAlone } from '../i18n/colorLabel'
import { rotationSwapsAxes, type FrameRef } from '../domain/grid'
import { paintedFrameBox, shownDimensions } from '../domain/projectExtent'
import { frameWeave } from '../domain/layerWeave'
import { resolveProjectBead } from '../domain/projectBead'
import type { Project } from '../domain/project'
import { estimatedSizeMm, formatSizeMm } from '../domain/projectSize'
import { beadsPerGram } from '../domain/printGrams'
import { groupThousands } from '../domain/formatNumber'
import { plural } from '../i18n/plural'
import { techniqueName } from '../i18n/techniqueName'
import type { Locale, Translations } from '../i18n/translations'
import { wordChartOf, type WordChart, type WordRun, type WordSide, type WordSpine } from '../domain/wordChart'
import { orderStepLabel } from '../i18n/orderStep'
import { fillBlanks } from '../domain/fillBlanks'
import { rowLabel } from '../domain/rowNumbers'
import { laidTurnOf, withLaidTurn } from '../domain/framePlacement'
import { projectNameOf, frameById } from '../domain/layerRecord'
import { withFrameSheet } from '../domain/frameSheet'
import { pieceFaceOf } from '../domain/pieceFaces'
import { largeBeadsActs } from './pageOneLayout'
import { printTones } from '../domain/printTones'

interface PrintedColor {
  hex: string
  name: string
  /** None for a color known by its hex alone. */
  nameAlone?: string
  beads: string
  grams?: string
  /** The catalog code, which page 1's Beads needed prints in its own column (it is also in `name`). */
  code?: string
  /** Every printed chart is lettered. */
  letter?: string
}

/** Words, or a run: its count printed with its bead's swatch, an empty position's when it has no letter. */
export type PrintedRunPart = { text: string } | { count: number; letter?: string }

/** Never wrapped apart: a run, a corner pair in its brackets, or a side's last run with the bar after it. */
export type PrintedRunUnit = readonly PrintedRunPart[]

/** `label` is `3`, `1&2` or a Drop's `7–9`; `first` and `last` are its lowest and highest number. */
export interface PrintedWordRow {
  label: string
  first: number
  last: number
  marker?: 'L' | 'R'
  /** Where the rows turn back to the other side of the first: printed above the row, never apart from it. */
  otherEndNote?: string
  runs: PrintedRunUnit[]
}

interface PrintedWordChart {
  title: string
  /** The key's last item, when the Schema has empty positions. */
  empty?: string
  notes: string[]
  rows: PrintedWordRow[]
}

/** Kept on the device. Cover page (on at first) opens the PDF on it, Black and white draws the pages after it in one
 * ink, Large beads keeps every chart bead at 3 mm or more, Word chart adds the written rows' pages. */
export interface PrintChoices {
  cover?: boolean
  blackAndWhite?: boolean
  /** Off at first: an empty position is bare paper. */
  emptyGrid?: boolean
  largeBeads?: boolean
  wordChart?: boolean
}

// Worked out as words before drawing. It carries the print choices too, so the page count, the File size estimate and
// the export read one plan.
export interface PrintText {
  frame: FrameRef
  locale: Locale
  /** The Frame's name, else the Project's. */
  name: string
  techniqueWord: string
  maker: string
  /** "Sep 26, 2026 · 14:32" */
  exportedAt: string
  metaLine: string
  /** "Miyuki Delica 11/0"; none for an unknown Bead. */
  beadName?: string
  colors: PrintedColor[]
  /** "22 colors" */
  colorsCount: string
  /** "4 800 beads" and "≈ 24 g": the Total both ways. */
  totalBeads: string
  totalGrams?: string
  gramsNote?: string
  /** The last item of page 1's key, when the Schema has empty positions: the chart's cross named. */
  empty?: string
  wordChart?: PrintedWordChart
  /** Only where it acts: a piece that prints at 3 mm or more without it never carries it. */
  largeBeads?: boolean
  /** The PDF opens on the Cover page, and page 1 is its second page. */
  cover?: boolean
  /** Each color's tone as a share of black, by hex, with Black and white on. */
  tones?: Readonly<Record<string, number>>
  emptyGrid?: boolean
  labels: Translations['print']
}

export function headerMaker(maker: string): string {
  return maker.length > 32 ? `${maker.slice(0, 31).trimEnd()}…` : maker
}

const FIRST_ROW_KEY = { top: 'firstTop', right: 'firstRight', bottom: 'firstBottom', left: 'firstLeft' } as const

/** By where Row 1 would be, so the rows from a start in the middle go to the other edge. */
const MIDDLE_START_KEY = { top: 'middleToBottom', right: 'middleToLeft', bottom: 'middleToTop', left: 'middleToRight' } as const

const START_KEY = { centre: 'firstCentre', point: 'firstPoint', base: 'firstBase', widest: 'firstWidest', lowestWidest: 'firstLowestWidest', loops: 'firstBaseLoops', parts: 'partsThenJoins' } as const

/** A Fringe earring's starts where its top's rows go back and forth (brick stitch); the others keep their own. */
const MARKED_START_KEY = { ...START_KEY, base: 'markedBase', widest: 'markedWidest', lowestWidest: 'markedLowestWidest', loops: 'markedBaseLoops' } as const

/** Where the Word chart's line on runs draws a bead: an outlined swatch with the letter C. */
export const RUN_NOTE_BEAD = '\ufffc'

/** `2 ▢`: the count and its bead. */
function runUnits(runs: readonly WordRun[]): PrintedRunUnit[] {
  return runs.map((run) => [{ count: run.count, ...(run.letter ? { letter: run.letter } : {}) }])
}

/** `(2 ▢)` or `(1 ▢ 1 ▢)`, kept together; none for no pair. */
function pairUnits(runs: readonly WordRun[]): PrintedRunUnit[] {
  return runs.length > 0 ? [[{ text: '(' }, ...runUnits(runs).flat(), { text: ')' }]] : []
}

/** Each side its corner pair in brackets, then its singles' runs, the sides apart at a `|` kept with the side it
 * ends. */
function sidesUnits(sides: readonly WordSide[]): PrintedRunUnit[] {
  return sides.flatMap(({ corner, singles }, index) => {
    const units = [...pairUnits(corner), ...runUnits(singles)]
    if (index === sides.length - 1 || units.length === 0) return units
    return [...units.slice(0, -1), [...units.at(-1)!, { text: '|' }]]
  })
}

/** A Kite row: its runs up to the middle pair, the pair in brackets as a corner pair is, then the rest. */
function spineUnits({ before, pair, after }: WordSpine): PrintedRunUnit[] {
  return [...runUnits(before), ...pairUnits(pair), ...runUnits(after)]
}

/** A Drop's line: each stack in its brackets, a run of one color too (`(2 ▢)`). */
function stackUnits(stacks: readonly WordRun[][]): PrintedRunUnit[] {
  return stacks.flatMap(pairUnits)
}

/** Led by a Custom frame's pass in words ("Round 3:"), or the pass alone where it lists no beads (a join). */
function rowUnits(step: string | undefined, runs: PrintedRunUnit[]): PrintedRunUnit[] {
  if (!step) return runs
  return runs.length > 0 ? [[{ text: `${step}:` }], ...runs] : [[{ text: step }]]
}

/** Letters and numbers stay as they are. A Custom frame's line names its round, row, part or join before its runs. */
function wordChartText(chart: WordChart, t: Translations['print']['wordChart'], steps: Translations['rowProgress']): PrintedWordChart {
  // By the ruler's number, the first row woven: 1 but for a Selection's export.
  const row = chart.rows[0]?.number ?? 1
  const next = chart.rows.find((each) => each.otherEnd)?.number
  const edgeNote = next === undefined ? fillBlanks(t[FIRST_ROW_KEY[chart.firstEdge]], { row }) : fillBlanks(t[MIDDLE_START_KEY[chart.firstEdge]], { row, next })
  const notes = [chart.start ? t[(chart.marked ? MARKED_START_KEY : START_KEY)[chart.start]] : edgeNote]
  // Row 1 at the left or right: the rows run down the picture. A Custom frame's `firstEdge` is always the top, and it
  // says so itself.
  const down = chart.down || chart.firstEdge === 'left' || chart.firstEdge === 'right'
  if (!chart.marked && !chart.start) notes.push(down ? t.loomReadDown : t.loomRead)
  if (chart.count) notes.push(chart.count === 'even' ? t.evenCount : t.oddCount)
  if (chart.marked) notes.push(down ? t.sidesDown : t.sides)
  notes.push(fillBlanks(t.runNote, { bead: RUN_NOTE_BEAD }))
  if (chart.earrings) notes.push(chart.earrings === 'copy' ? t.earringsCopy : t.earringsTwo)
  if (chart.rows.some((row) => row.sides)) notes.push(t.pairNote)
  if (chart.rows.some((row) => row.spine)) notes.push(t.middlePairNote)
  if (chart.rows.some((row) => row.stacks)) notes.push(t.stackNote)
  return {
    title: t.title,
    ...(chart.hasEmpty ? { empty: t.empty } : {}),
    notes,
    rows: chart.rows.map((row) => ({
      label: rowLabel({ first: row.number, last: row.last ?? row.number }),
      first: row.number,
      last: row.last ?? row.number,
      ...(row.marker ? { marker: row.marker } : {}),
      ...(row.otherEnd ? { otherEndNote: fillBlanks(t.otherEnd, { row: row.otherEnd }) } : {}),
      runs: rowUnits(row.step && orderStepLabel(steps, row.step), row.sides ? sidesUnits(row.sides) : row.spine ? spineUnits(row.spine) : row.stacks ? stackUnits(row.stacks) : runUnits(row.runs)),
    })),
  }
}

/** A Kaleidocycle's Word chart is one face of the piece. */
function withFaceNote(chart: PrintedWordChart, project: Project, t: Translations['print']['wordChart'], ref: FrameRef): PrintedWordChart {
  const face = pieceFaceOf(frameById(project, ref)?.shape)
  if (!face) return chart
  const note = fillBlanks(t.faceNote, { parts: face.parts, total: face.total })
  return { ...chart, notes: [...chart.notes.slice(0, 1), note, ...chart.notes.slice(1)] }
}

/** An empty maker's name prints none (ADR 0060). The Word chart follows its own switch, never Letters. `catalogs` name the
 * added codes in Beads needed; one that is missing leaves its colors their hex. */
export function printText(shown: Project, t: Translations, locale: Locale, at: Date, choices: PrintChoices = {}, ref: FrameRef, catalogs: readonly ColorCatalog[] = []): PrintText {
  // Named by the Frame's own turn alone, as the export draws it.
  const project = withLaidTurn(shown, undefined, ref)
  const bead = resolveProjectBead(project)
  const maker = (project.makerName ?? '').trim()
  // The tech line gives the trimmed size: the box round the Frame's beads, measured as a Frame of that size.
  const box = paintedFrameBox(project, ref)
  const measured = box ? withFrameSheet(project, { ...frameById(project, ref)!, columns: box.columns, rows: box.rows }, { frame: ref }) : project
  const { columns, rows } = shownDimensions(measured, ref)
  const [across, down] = rotationSwapsAxes(laidTurnOf(project, ref)) ? [rows, columns] : [columns, rows]
  const size = `${across}×${down}`
  const estimate = bead ? formatSizeMm(estimatedSizeMm(measured, bead, undefined, ref), { mm: t.form.unitMm, cm: t.form.unitCm }, locale) : undefined
  const beadName = bead ? beadLabel(bead) : t.projects.unknownBeadLabel
  const technique = techniqueName(t, frameWeave(project, ref).technique)
  const grams = (count: number) => {
    const weight = estimatedGrams(count, bead)
    return weight === undefined ? undefined : formatGrams(weight, t.quantities.gramsUnit, locale)
  }

  const wordChart = choices.wordChart ? wordChartOf(project, ref) : undefined
  const palette = projectPalette(project)
  const quantities = computeColorQuantities(project, palette, ref)
  const total = quantities.reduce((sum, quantity) => sum + quantity.count, 0)
  const perGram = bead && beadsPerGram(bead)
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(at)
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at)

  const text: PrintText = {
    frame: ref,
    locale,
    name: frameById(project, ref)?.name?.trim() || projectNameOf(project),
    techniqueWord: technique,
    maker,
    exportedAt: `${date} · ${time}`,
    metaLine: estimate
      ? fillBlanks(t.print.metaLine, { size, bead: beadName, estimate })
      : fillBlanks(t.print.metaLineNoEstimate, { size, bead: beadName }),
    ...(bead ? { beadName } : {}),
    colors: quantities.map((quantity) => {
      const color = palette.byId(quantity.colorId)
      const named = nameAlone(t, color, catalogs.find((catalog) => catalog.id === color?.catalog))
      const letter = project.paletteLetters?.[quantity.hex]
      return {
        hex: quantity.hex,
        name: listedColorName(t, color, quantity.hex),
        ...(named ? { nameAlone: named } : {}),
        beads: groupThousands(quantity.count, locale),
        grams: grams(quantity.count),
        ...(color?.code ? { code: color.code } : {}),
        ...(letter ? { letter } : {}),
      }
    }),
    colorsCount: plural(locale, quantities.length, t.a11y.colorsCount),
    totalBeads: plural(locale, total, t.print.beadsCount),
    totalGrams: grams(total),
    gramsNote:
      perGram && bead
        ? `${fillBlanks(t.print.gramsNote, { count: groupThousands(perGram, locale), bead: `${formFactorName(bead.formFactor)} ${bead.size}` })} ${t.print.spares}`
        : undefined,
    // The key names the cross only while the chart draws it.
    ...(choices.emptyGrid && hasEmptyPositions(project, ref) ? { empty: t.print.wordChart.empty } : {}),
    wordChart: wordChart && withFaceNote(wordChartText(wordChart, t.print.wordChart, t.rowProgress), project, t.print.wordChart, ref),
    ...(choices.cover ? { cover: true } : {}),
    ...(choices.blackAndWhite ? { tones: printTones(quantities) } : {}),
    ...(choices.emptyGrid ? { emptyGrid: true } : {}),
    labels: t.print,
  }
  // Only where it makes the beads bigger: a remembered "on" does nothing on a small piece.
  return choices.largeBeads && largeBeadsActs(project, text) ? { ...text, largeBeads: true } : text
}
