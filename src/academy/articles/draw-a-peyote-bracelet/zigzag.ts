import type { DemoFrame } from '../../../homepage/inside/demoProjects'
import { beadsOn, cornersOf, pickSwatch, pressSelectionBar } from '../../../homepage/inside/handSteps'
import type { Hand } from '../../../homepage/inside/hand'
import { seaGlassSwatchId } from '../../seaGlass'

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
const ZIGZAG: readonly (readonly [number, number])[] = ZIGZAG_STROKES[0].flatMap(([step, along]) => [[step, along], [step + 1, along]] as const)

/** The zigzag is small beside the piece it is made for. */
const CLOSE_UP = 2.5

export async function closeUp(hand: Hand): Promise<void> {
  hand.canvas.canvasView.setZoom(hand.canvas.canvasView.zoom * CLOSE_UP)
  await hand.frame()
}

/** At once: what the demo has drawn before its own steps. */
export async function drawZigzag(hand: Hand): Promise<void> {
  await closeUp(hand)
  hand.canvas.selectModes.onSelectTool('paint')
  await pickSwatch(hand, seaGlassSwatchId('second'))
  hand.lay(beadsOn(ZIGZAG_FRAME, ZIGZAG))
  await hand.frame()
}

export async function frameZigzag(hand: Hand): Promise<void> {
  await hand.press('pill-tool-select')
  await hand.drag(...cornersOf(ZIGZAG_FRAME))
  await hand.hover('context-bar-frame', 900)
  await pressSelectionBar(hand, 'frame', () => hand.canvas.selectModes.onFrameFromSelection())
}

/** With no ghost move: for a demo that is about what comes after it. */
export async function frameZigzagAtOnce(hand: Hand): Promise<void> {
  hand.canvas.selectModes.onSelectTool('select')
  hand.lay(cornersOf(ZIGZAG_FRAME))
  hand.canvas.selectModes.onFrameFromSelection()
  await hand.frame()
}
