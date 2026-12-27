import type { PickUp } from '../domain/pickUp'
import { fillUpright, letterInk, type DrawingContext } from './beadLook'
import { folded, positionKey, type PassCell } from './passCells'
import { MONO_FONT } from './rulerRenderer'

/** Of the bead's short side; `least` and `most` are screen px, `edge` what the outline takes of a bead's two sides. */
const LABEL = { share: 0.62, least: 8, most: 15, edge: 5 } as const
/** DM Mono's, in em. */
const DIGIT_WIDTH = 0.62

/** By `positionKey` of its bead. */
export type RowLabels = ReadonlyMap<string, string>

/** On the bead each color group starts with: how many beads it holds, none for one alone, then the color's Letter where
 * `letters` has it. Empty positions have none. */
export function rowLabelsOf(groups: PickUp['groups'], letters: Readonly<Record<string, string>> | undefined): RowLabels {
  const labels = new Map<string, string>()
  for (const { color, positions } of groups) {
    if (color === null) continue
    const key = positionKey(positions[0]!)
    const label = `${positions.length > 1 ? positions.length : ''}${letters?.[color] ?? ''}`
    // A Star's face bead, picked up for both sides, can start two groups: the first is that bead alone.
    if (label && (positions.length > 1 || !labels.has(key))) labels.set(key, label)
  }
  return labels
}

/** Upright on the screen however the row lies; `zoom` is screen px a layer px. */
export function drawRowLabels(context: DrawingContext, cells: readonly PassCell[], labels: RowLabels, zoom: number): void {
  for (const cell of cells) {
    const label = labels.get(positionKey(cell.position))
    if (!label || cell.color === null) continue
    const { x, y, width, height, turned } = folded(cell)
    const side = Math.min(width, height) * zoom
    const size = Math.max(LABEL.least, Math.min(side * LABEL.share, LABEL.most, (side - LABEL.edge) / (label.length * DIGIT_WIDTH))) / zoom
    context.font = `700 ${size}px ${MONO_FONT}`
    context.fillStyle = letterInk(cell.color)
    fillUpright(context, label, turned?.centre ?? { x: x + width / 2, y: y + height / 2 }, size)
  }
}
