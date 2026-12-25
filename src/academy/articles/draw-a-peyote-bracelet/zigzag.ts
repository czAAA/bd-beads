import type { DemoFrame } from '../../../homepage/inside/demoProjects'
import { cornersOf, pressSelectionBar } from '../../../homepage/inside/handSteps'
import type { Hand } from '../../../homepage/inside/hand'

/** In the middle of the demo's view; a peyote Frame starts on an even column. */
export const ZIGZAG_FRAME: DemoFrame = { row: 22, column: 12, rows: 12, columns: 6 }

/** Along the piece, and how far across it swings. */
const PERIOD = 8
const SWING = PERIOD / 2

const stepAt = (along: number) => {
  const phase = along % PERIOD
  return phase < SWING ? phase : PERIOD - phase
}
const line = (offset: number) => Array.from({ length: ZIGZAG_FRAME.rows }, (_, along) => [stepAt(along) + offset, along] as const)

/** Each step across moves one line, two beads wide: a stroke down its one side, and one back up the other. */
export const ZIGZAG_STROKES = [line(0), line(1).reverse()] as const

/** The zigzag is small beside the piece it is made for. */
const CLOSE_UP = 2.5

export async function closeUp(hand: Hand): Promise<void> {
  hand.canvas.canvasView.setZoom(hand.canvas.canvasView.zoom * CLOSE_UP)
  await hand.frame()
}

export async function frameZigzag(hand: Hand): Promise<void> {
  await hand.press('pill-tool-select')
  await hand.drag(...cornersOf(ZIGZAG_FRAME))
  await hand.hover('context-bar-frame', 900)
  await pressSelectionBar(hand, 'frame', () => hand.canvas.selectModes.onFrameFromSelection())
}
