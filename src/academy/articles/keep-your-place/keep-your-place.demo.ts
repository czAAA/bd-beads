import type { Hand } from '../../../homepage/inside/hand'
import { LOOK } from '../weave-a-peyote-band/row-done.demo'

export { project } from '../weave-a-peyote-band/row-done.demo'

export default async function keepYourPlace(hand: Hand): Promise<void> {
  await hand.wait(LOOK)
  for (const press of ['next', 'next', 'next', 'previous', 'next']) {
    await hand.press(`margin-progress-${press}`)
    await hand.wait(LOOK)
  }
}
