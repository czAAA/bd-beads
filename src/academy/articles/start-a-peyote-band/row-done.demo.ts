import type { Hand } from '../../../homepage/inside/hand'
import { beadsOn, pickColor } from '../../../homepage/inside/handSteps'
import { ZIGZAG_FRAME, ZIGZAG_STROKES, closeUp, frameZigzagAtOnce } from '../draw-a-peyote-bracelet/zigzag'

const PASSES = 5
/** Long enough to see the rings move on, in ms. */
const LOOK = 1100

const EVERY_BEAD = Array.from({ length: ZIGZAG_FRAME.rows }, (_, along) => Array.from({ length: ZIGZAG_FRAME.columns }, (_, line) => [line, along] as const)).flat()

/** A band 6 beads wide, as the Article's even one. */
export default async function rowDone(hand: Hand): Promise<void> {
  await closeUp(hand)
  hand.canvas.selectModes.onSelectTool('paint')
  await pickColor(hand, 'W')
  hand.lay(beadsOn(ZIGZAG_FRAME, EVERY_BEAD))
  await pickColor(hand, 'R')
  for (const stroke of ZIGZAG_STROKES) hand.lay(beadsOn(ZIGZAG_FRAME, stroke))
  await frameZigzagAtOnce(hand)
  await hand.wait(LOOK)
  for (let pass = 0; pass < PASSES; pass++) {
    await hand.press('margin-progress-next')
    await hand.wait(LOOK)
  }
}
