import { drawZigzag, frameZigzagAtOnce } from './zigzag'
import type { Hand } from '../../../homepage/inside/hand'

/** The drawing already framed (Export needs a Frame); Export opens from the Frame's sheet, with the PDF in view. */
export default async function exported(hand: Hand): Promise<void> {
  await drawZigzag(hand)
  await frameZigzagAtOnce(hand)
  await hand.press('margin-export')
  await hand.hover('export-pdf', 1800)
}
