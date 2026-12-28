import { describe, expect, it } from 'vitest'
import type { Weave } from '../domain/weave'
import { recordingContext } from '../testUtils/recordingContext'
import { PROJECT_THEMES, type ProjectTheme } from './beadLook'
import { closeStars, drawEdgeLines, rowSeams, type ShownBead } from './rowSeams'

const ROUND: Weave = { technique: 'loom', cell: { aspect: 1, roundness: 0.5 } }
const SQUARE: Weave = { technique: 'loom', cell: { aspect: 1, roundness: 0 } }
const { light, dark } = PROJECT_THEMES
const [RED, WHITE] = ['#c8323c', '#ffffff']

const shownAt = (x: number, y: number, color: string, theme: ProjectTheme = dark): ShownBead => ({ bead: { x, y, width: 20, height: 20, color, position: { row: y / 20, column: x / 20 } }, color, dimmed: false, theme })

/** Each fill's color and box: left, top, right, bottom. */
function fills(beads: ShownBead[], weave = ROUND) {
  const { context, calls } = recordingContext()
  closeStars(context, rowSeams(beads, weave))
  let points: number[][] = []
  return calls.flatMap(({ name, args, fillStyle }) => {
    if (name === 'beginPath') points = []
    if (name === 'moveTo' || name === 'lineTo') points.push(args as number[])
    if (name !== 'fill') return []
    const [xs, ys] = [points.map(([x]) => x!), points.map(([, y]) => y!)]
    return [{ color: fillStyle, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((px) => Math.round(px * 10) / 10) }]
  })
}

function lines(beads: ShownBead[], weave = ROUND) {
  const { context, calls } = recordingContext()
  drawEdgeLines(context, rowSeams(beads, weave))
  return calls.filter(({ name }) => name === 'moveTo' || name === 'lineTo').map(({ args, strokeStyle }) => [strokeStyle, ...args])
}

describe('the star where round beads of the current row meet (ticket 1529)', () => {
  it('takes the color of two beads of one color, a raised corner to each side and to the raised edges', () => {
    // A raised round bead's corner is 0.3 of its 22px.
    expect(fills([shownAt(0, 0, RED), shownAt(20, 0, RED)])).toEqual([{ color: RED, box: [13.4, -1, 26.6, 21] }])
  })

  it('stays between two colors, beads that do not touch, and beads that are not round', () => {
    expect(fills([shownAt(0, 0, RED), shownAt(20, 0, WHITE)])).toEqual([])
    expect(fills([shownAt(0, 0, RED), shownAt(40, 0, RED)])).toEqual([])
    expect(fills([shownAt(0, 0, RED), shownAt(20, 0, RED)], SQUARE)).toEqual([])
  })

  it('is each bead\'s own color in its own corner where a Drop\'s beads of two colors meet', () => {
    const block = [shownAt(0, 0, RED), shownAt(20, 0, WHITE), shownAt(0, 20, RED), shownAt(20, 20, WHITE)]
    const [red, white] = [RED, WHITE].map((color) => fills(block).filter((fill) => fill.color === color).map(({ box }) => box))

    expect(red).toContainEqual([13.4, 0, 20, 20])
    expect(white).toContainEqual([20, 0, 26.6, 20])
  })
})

describe('the line between two round beads as light as the ground (ticket 1529)', () => {
  it('lies on the seam from end to end, darker than the bead by 1.5:1', () => {
    expect(lines([shownAt(0, 0, WHITE, light), shownAt(20, 0, WHITE, light)])).toEqual([
      ['rgb(209, 209, 209)', 20, 0],
      ['rgb(209, 209, 209)', 20, 20],
    ])
  })

  it('is only where both beads have an edge of their own outside the row', () => {
    expect(lines([shownAt(0, 0, WHITE, light), shownAt(20, 0, RED, light)])).toEqual([])
    expect(lines([shownAt(0, 0, WHITE), shownAt(20, 0, WHITE)])).toEqual([])
    expect(lines([shownAt(0, 0, WHITE, light), shownAt(20, 0, WHITE, light)], SQUARE)).toEqual([])
  })
})
