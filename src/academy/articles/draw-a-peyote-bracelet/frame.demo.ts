import { drawZigzag, frameZigzag } from './zigzag'
import type { Hand } from '../../../homepage/inside/hand'

export default async function frame(hand: Hand): Promise<void> {
  await drawZigzag(hand)
  await frameZigzag(hand)
}
