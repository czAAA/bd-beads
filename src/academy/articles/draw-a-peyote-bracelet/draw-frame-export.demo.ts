import { ZIGZAG_FRAME, ZIGZAG_STROKES, closeUp, frameZigzag } from './zigzag'
import type { Hand } from '../../../homepage/inside/hand'
import { demoSwatchId } from '../../../homepage/inside/demoProjects'
import { beadsOn, pickSwatch } from '../../../homepage/inside/handSteps'

/** The Article's steps below it, in their order. */
export default async function drawFrameExport(hand: Hand): Promise<void> {
  await closeUp(hand)
  await pickSwatch(hand, demoSwatchId('R'))
  await hand.press('pill-tool-paint')
  for (const stroke of ZIGZAG_STROKES) await hand.stroke(beadsOn(ZIGZAG_FRAME, stroke))
  await frameZigzag(hand)
  await hand.press('margin-export')
  await hand.hover('export-pdf', 1800)
}
