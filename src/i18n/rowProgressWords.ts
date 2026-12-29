import { fillBlanks } from '../domain/fillBlanks'
import { rowLabel } from '../domain/rowNumbers'
import { colorCountsOn, type Layered } from '../domain/layerRecord'
import { pickUpOf } from '../domain/pickUp'
import type { SwatchLetters } from '../domain/swatchLetters'
import type { FrameRef } from '../domain/grid'
import { frameRowOrder, rowProgressPosition } from '../domain/rowProgress'
import { startSideOf } from '../domain/passStart'
import { orderStepLabel } from './orderStep'
import type { Translations } from './translations'

/** A Custom frame's pass in words in place of "Row 3 of 20" (ticket 0594): "Round 3" and "of 9", or where its passes
 * are of several sorts, parts, joins or a Fringe earring's strands or loops, "Part 2, round 3" and "· 8 of 20". `shown` is the
 * pass from 1, on the Frame given (ticket 1218). None for a Frame without a Frame shape. */
function customPassWords(words: Translations['rowProgress'], project: Layered, shown: number, frame: FrameRef): { label: string; of: string } | undefined {
  const order = frameRowOrder(project, frame)
  const step = order.stepOf?.(shown - 1)
  if (!step) return undefined
  // The last pass is a join, a strand or a loop wherever the passes are not all rounds or rows of one part.
  const last = order.stepOf!(order.count - 1)!
  const single = last.kind !== 'join' && last.kind !== 'strand' && last.kind !== 'loop' && last.part === undefined
  const total = order.count
  const of = single ? fillBlanks(words.ofSteps, { total }) : fillBlanks(words.stepOfSteps, { current: shown, total })
  return { label: orderStepLabel(words, step), of }
}

/** The counter in words (ticket 0972): `step` names it ("Row 7 of 10", "Rows 1&2 of 28", "Round 3 of 9", Pattern
 * done), a row by the number its rulers give it (ticket 1508); `short` is "7/10" for a narrow bar; `start` is the end
 * the needle stands at, in words (ticket 1512); `spoken` is what the announcer says. */
export interface RowProgressCount {
  step: string
  short: string
  start?: string
  spoken: string
}

/** The one place the counter's words are put together, for the bar's counter and for every move the announcer says
 * (tickets 0934, 0972; accessibility.md, Screen readers): of the Frame given (ticket 1218). */
export function rowProgressCount(words: Translations['rowProgress'], project: Layered, frame: FrameRef): RowProgressCount {
  const { current, total } = rowProgressPosition(project, frame)
  if (current >= total) return { step: words.patternDone, short: words.patternDone, spoken: words.patternDone }
  const custom = customPassWords(words, project, current + 1, frame)
  const side = startSideOf(project, frame)
  const spoken = (step: string) => (side ? { start: words.startsAt[side], spoken: fillBlanks(words.positionAndStart, { position: step, start: words.startsAt[side] }) } : { spoken: step })
  if (custom) {
    const step = `${custom.label} ${custom.of}`
    return { step, short: `${current + 1}/${total}`, ...spoken(step) }
  }
  const order = frameRowOrder(project, frame)
  const numbers = order.numbersOf(current)!
  const rows = rowLabel(numbers)
  const step = numbers.last > numbers.first
    ? fillBlanks(words.rowsPosition, { rows, total: order.lastNumber! })
    : fillBlanks(words.announcePosition, { unit: words.positionLabel, current: rows, total: order.lastNumber! })
  return { step, short: `${rows}/${order.lastNumber}`, ...spoken(step) }
}

/** The current row's runs, "5 A, 2 B, 3 empty"; none while Color counts is off, nor for a row
 * with no bead. */
function rowBeads(words: Translations['rowProgress'], project: Layered & { paletteLetters?: SwatchLetters }, frame: FrameRef): string | undefined {
  const groups = colorCountsOn(project, frame) ? (pickUpOf(project, frame)?.groups ?? []) : []
  if (!groups.some(({ color }) => color !== null)) return undefined
  return groups.map(({ color, positions: { length: count } }) => (color === null ? fillBlanks(words.emptyBeads, { count }) : `${count} ${project.paletteLetters?.[color] ?? '?'}`)).join(', ')
}

/** What the announcer says after a move of the row pointer (ticket 0934; accessibility.md, Screen readers): the counter's words, of
 * the Frame given, else the first, then the end the row starts at and its beads (ticket 1517); without those two where
 * no needle is drawn (the Homepage's cuff). */
export function rowProgressAnnouncement(words: Translations['rowProgress'], project: Layered & { paletteLetters?: SwatchLetters }, frame: FrameRef, start = true): string {
  const { step, spoken } = rowProgressCount(words, project, frame)
  if (!start) return step
  const beads = rowBeads(words, project, frame)
  return beads ? fillBlanks(words.positionAndBeads, { position: spoken, beads }) : spoken
}
