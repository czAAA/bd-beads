import { DEMO_TECHNIQUE } from '../../../homepage/inside/demoProjects'
import type { Hand } from '../../../homepage/inside/hand'

/** The button that opens a picker, and the picker's option. */
const button = (hand: Hand, testid: string) => () => hand.root.querySelector(`[data-testid="${testid}"] .panel-picker__button`)
const option = (hand: Hand, value: string) => () => hand.root.querySelector(`.panel-picker__option[data-value="${value}"]`)

/** New Project in the Menu, set to Peyote (the demo's Technique) and Miyuki Delica 11/0, then Create Project. */
export default async function setup(hand: Hand): Promise<void> {
  await hand.press('strip-menu')
  await hand.press('menu-new-project')
  await hand.press(button(hand, 'new-project-technique'))
  await hand.press(option(hand, DEMO_TECHNIQUE))
  await hand.press(button(hand, 'bead-brand'))
  await hand.press(option(hand, 'miyuki'))
  await hand.press(button(hand, 'bead-type'))
  await hand.press(option(hand, 'delica'))
  await hand.press(button(hand, 'bead-size'))
  await hand.press(option(hand, 'miyuki/delica/11-0'))
  await hand.hover('create-project', 900)
  await hand.press('create-project')
}
