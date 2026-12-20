import type { DemoFrame } from '../../../homepage/inside/demoProjects'
import { beadsOn, cornersOf, pickColor, pressSelectionBar } from '../../../homepage/inside/handSteps'
import type { Hand } from '../../../homepage/inside/hand'

// What the Frame and Export demos draw on (ticket 1418): a short red zigzag, two beads wide, in a Frame of its own on the
// demo's Canvas (a peyote Frame starts on an even column).

/** Where the zigzag lies on the Canvas: 12 beads along, 6 lines across, in the middle of the demo's view. */
export const ZIGZAG_FRAME: DemoFrame = { row: 22, column: 12, rows: 12, columns: 6 }

/** The zigzag's beads by line and how far along: each step across moves one line, two beads wide. */
/** The zigzag's period along the piece and how far across it swings: up and down in steps of one line. */
const PERIOD = 8
const SWING = PERIOD / 2

const ZIGZAG: readonly (readonly [number, number])[] = Array.from({ length: ZIGZAG_FRAME.rows }, (_, along) => {
  const phase = along % PERIOD
  const step = phase < SWING ? phase : PERIOD - phase
  return [[step, along], [step + 1, along]] as const
}).flat()

/** How much nearer than the demo's own view these demos look: the zigzag is small beside the piece it is made for. */
const CLOSE_UP = 2.5

/** The view brought close to the zigzag's place, at once. */
export async function closeUp(hand: Hand): Promise<void> {
  hand.canvas.setZoom(hand.canvas.zoom.value * CLOSE_UP)
  await hand.frame()
}

/** The zigzag laid at once, in red: what the demo has drawn before its own steps. */
export async function drawZigzag(hand: Hand): Promise<void> {
  await closeUp(hand)
  hand.canvas.onSelectTool('paint')
  await pickColor(hand, 'R')
  hand.lay(beadsOn(ZIGZAG_FRAME, ZIGZAG))
  await hand.frame()
}

/** Select, a drag round the zigzag, then Frame in the Selection's bar. */
export async function frameZigzag(hand: Hand): Promise<void> {
  await hand.press('pill-tool-select')
  await hand.drag(...cornersOf(ZIGZAG_FRAME))
  await hand.hover('context-bar-frame', 900)
  await pressSelectionBar(hand, 'frame', () => hand.canvas.onFrameFromSelection())
}

/** The same Frame with no ghost move: for a demo that is about what comes after it. */
export async function frameZigzagAtOnce(hand: Hand): Promise<void> {
  hand.canvas.onSelectTool('select')
  hand.lay(cornersOf(ZIGZAG_FRAME))
  hand.canvas.onFrameFromSelection()
  await hand.frame()
}
