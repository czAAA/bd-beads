import type { PickUp } from '../domain/pickUp'
import { drawUpright, fillShape, fillUpright, letterInk, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX } from './cellSize'
import { positionKey, RAISE_PX, turnedPoint, type PassCell } from './passCells'
import { showsGroups } from './rowOutline'
import { MONO_FONT } from './rulerRenderer'

/** `share` is of the bead's short side; `least` and `most` are screen px. */
interface LabelSize {
  weight: number
  share: number
  least: number
  most: number
}
const COUNT: LabelSize = { weight: 700, share: 0.62, least: 8, most: 15 }
const ORDER: LabelSize = { weight: 500, share: 0.5, least: 0, most: 13 }
/** Under this, in screen px, a bead has no number of its own. */
const ORDER_FROM_PX = 16
/** What the outline takes of a bead's two sides, in screen px. */
const EDGE_PX = 5
/** DM Mono's, in em. */
const DIGIT_WIDTH = 0.62

/** `share` is of the bead's short side; `pad` and `height` are in em, `off` how far its middle is out from the row's
 * edge, of its own size that way; the rest are screen px, `edge` the marker's line and `case` past it. */
const TAB = { share: 0.42, least: 9, most: 12, pad: 0.7, height: 1.25, off: 0.2, corner: 4, edge: 1.5, case: 1 } as const

/** By `positionKey` of its bead. */
export type RowLabels = ReadonlyMap<string, string>

/** What the current row's beads say in place of their Letters: `labels` on them, `tabs` on the row's edge. */
export interface RowNumbers {
  labels: RowLabels
  tabs?: RowLabels
  size: LabelSize
}

/** On the bead each color group starts with: how many beads it holds, none for one alone, then the color's Letter where
 * `letters` has it. Empty positions have none. */
function countLabelsOf(groups: PickUp['groups'], letters: Readonly<Record<string, string>> | undefined): RowLabels {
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

/** Each bead's number from 1 in the order they are picked up; an empty position has none and takes none. A Star's face
 * bead, picked up for both sides, says the first of its two. */
function orderLabelsOf(groups: PickUp['groups']): RowLabels {
  const labels = new Map<string, string>()
  groups.flatMap(({ color, positions }) => (color === null ? [] : positions)).forEach((position, at) => {
    const key = positionKey(position)
    if (!labels.has(key)) labels.set(key, `${at + 1}`)
  })
  return labels
}

/** None with both switches off, nor on beads too small for them; `zoom` is screen px a layer px. */
export function rowNumbersOf({ groups }: Pick<PickUp, 'groups'>, { counts, order, letters, zoom }: { counts?: boolean; order?: boolean; letters?: Readonly<Record<string, string>>; zoom: number }): RowNumbers | undefined {
  if (!order || CELL_SIZE_PX * zoom < ORDER_FROM_PX) return counts && showsGroups(zoom) ? { labels: countLabelsOf(groups, letters), size: COUNT } : undefined
  // A bead alone has no count, so no tab for its Letter either.
  const tabs = counts ? countLabelsOf(groups.filter(({ positions }) => positions.length > 1), letters) : undefined
  return { labels: orderLabelsOf(groups), tabs, size: ORDER }
}

const centreOf = ({ x, y, width, height, turned }: PassCell) => turned?.centre ?? { x: x + width / 2, y: y + height / 2 }

/** Upright on the screen however the row lies; `zoom` is screen px a layer px. Nothing is said by a bead that
 * `covered` has: what a press would make of it shows there. */
export function drawRowNumbers(context: DrawingContext, cells: readonly PassCell[], pickUp: PickUp, { labels, tabs, size }: RowNumbers, { zoom, theme, covered }: { zoom: number; theme: Pick<ProjectTheme, 'marker' | 'markerCase'>; covered: ReadonlySet<string> }): void {
  const said = (by: RowLabels, draw: (cell: PassCell, label: string, ink: string) => void) => {
    for (const cell of cells) {
      const key = positionKey(cell.position)
      const label = by.get(key)
      if (label && cell.color !== null && !covered.has(key)) draw(cell, label, letterInk(cell.color))
    }
  }
  said(labels, (cell, label, ink) => {
    const side = Math.min(cell.width, cell.height) * zoom
    const font = Math.max(size.least, Math.min(side * size.share, size.most, (side - EDGE_PX) / (label.length * DIGIT_WIDTH))) / zoom
    context.font = `${size.weight} ${font}px ${MONO_FONT}`
    context.fillStyle = ink
    fillUpright(context, label, centreOf(cell), font)
  })
  if (!tabs) return
  const outOf = rowEdges(context, cells, pickUp)
  said(tabs, (cell, label, ink) => {
    const font = Math.max(TAB.least, Math.min(Math.min(cell.width, cell.height) * zoom * TAB.share, TAB.most)) / zoom
    const [width, height] = [label.length * font * DIGIT_WIDTH + font * TAB.pad, font * TAB.height]
    const { out, seen, edge } = outOf(cell)
    const past = edge + TAB.off * (Math.abs(seen.x) * width + Math.abs(seen.y) * height)
    const { x, y } = centreOf(cell)
    drawUpright(context, { x: x + out.x * past, y: y + out.y * past }, () => {
      for (const [grown, color] of [[TAB.edge + TAB.case, theme.markerCase], [TAB.edge, theme.marker], [0, cell.color!]] as const) {
        const by = grown / zoom
        context.fillStyle = color
        fillShape(context, -width / 2 - by, -height / 2 - by, width + by * 2, height + by * 2, TAB.corner / zoom + by)
      }
      context.font = `${COUNT.weight} ${font}px ${MONO_FONT}`
      context.fillStyle = ink
      fillUpright(context, label, { x: 0, y: 0 }, font)
    })
  })
}

type Point = { x: number; y: number }

/** A row whose way over it leans up by less than this, of 1, runs up and down: its tabs are at its right. */
const UPRIGHT = 0.25
/** Of the layer's px: this near its middle, a bead is no nearer to one edge than to the other. */
const MIDDLE_PX = 0.5

/** The way out of the row at a bead, in its layer (`out`) and on the screen (`seen`), and how far the row's raised edge
 * is that way from the bead's middle: over it on the screen (at its right where the row runs up and down), under it for
 * the lower beads of a stack, and outside a round or a loop, but inside a round for the bead its needle stands at. */
function rowEdges(context: DrawingContext, cells: readonly PassCell[], { kind, stitches, groups }: PickUp): (cell: PassCell) => { out: Point; seen: Point; edge: number } {
  const { a, b, c, d } = context.getTransform()
  const hung = kind === 'strand' || kind === 'loop'
  const first = kind === 'round' ? groups.find(({ color }) => color !== null)?.positions[0] : undefined
  const centres = cells.map(centreOf)
  const middle = { x: centres.reduce((sum, { x }) => sum + x, 0) / cells.length, y: centres.reduce((sum, { y }) => sum + y, 0) / cells.length }
  return (cell) => {
    const at = centreOf(cell)
    const [x, y] = turnedPoint({ centre: { x: 0, y: 0 }, angle: cell.turned?.angle ?? 0 }, hung ? 1 : 0, hung ? 0 : 1)
    const along = (point: Point) => (point.x - at.x) * x + (point.y - at.y) * y
    const screen = { x: a * x + c * y, y: b * x + d * y }
    const long = Math.hypot(screen.x, screen.y) || 1
    const stack = stitches ? cells.filter(({ position }) => position.column === cell.position.column).map((each) => along(centreOf(each))) : [0]
    const [back, on] = [Math.min(...stack), Math.max(...stack)]
    const up = Math.abs(screen.y) > UPRIGHT * long ? screen.y < 0 : screen.x > 0
    const outside = first && positionKey(first) === positionKey(cell.position) ? -1 : 1
    const lean = kind === 'round' || kind === 'loop' ? -along(middle) * outside : -(back + on)
    const way = (Math.abs(lean) > MIDDLE_PX ? lean > 0 : up) ? 1 : -1
    return {
      out: { x: x * way, y: y * way },
      seen: { x: (screen.x / long) * way, y: (screen.y / long) * way },
      edge: (way > 0 ? on : -back) + (hung ? cell.width : cell.height) / 2 + RAISE_PX,
    }
  }
}
