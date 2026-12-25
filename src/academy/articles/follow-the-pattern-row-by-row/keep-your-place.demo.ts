import type { Hand } from '../../../homepage/inside/hand'

export { project } from '../start-a-peyote-band/row-done.demo'

/** Long enough to see the marks move, in ms. */
const LOOK = 1100

/** Three rows woven, one taken out and woven again. */
export default async function keepYourPlace(hand: Hand): Promise<void> {
  await hand.wait(LOOK)
  for (const press of ['next', 'next', 'next', 'previous', 'next']) {
    await hand.press(`margin-progress-${press}`)
    await hand.wait(LOOK)
  }
}
