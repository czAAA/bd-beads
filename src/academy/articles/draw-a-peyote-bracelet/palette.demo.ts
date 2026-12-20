import { ZIGZAG_FRAME, closeUp } from './zigzag'
import type { Hand } from '../../../homepage/inside/hand'
import { demoSwatchId } from '../../../homepage/inside/demoProjects'
import { beadsOn, pickSwatch } from '../../../homepage/inside/handSteps'

/** The Palette opened from the Tool pill, a color picked, then Paint with it along a line. */
export default async function palette(hand: Hand): Promise<void> {
  await closeUp(hand)
  await pickSwatch(hand, demoSwatchId('R'))
  await hand.press('pill-tool-paint')
  await hand.stroke(beadsOn(ZIGZAG_FRAME, [0, 1, 2, 3, 4, 5].map((along) => [2, along] as const)))
}
