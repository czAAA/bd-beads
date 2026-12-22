import { drawZigzag, frameZigzagAtOnce } from './zigzag'
import type { Hand } from '../../../homepage/inside/hand'

/** Already framed, because Export needs a Frame. */
export default async function exported(hand: Hand): Promise<void> {
  await drawZigzag(hand)
  await frameZigzagAtOnce(hand)
  await hand.press('margin-export')
  await hand.hover('export-pdf', 1800)
}
