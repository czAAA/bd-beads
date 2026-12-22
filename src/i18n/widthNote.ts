import { fillBlanks } from '../domain/fillBlanks'
import { describeWeave, type Weave } from '../domain/weave'
import type { Translations } from './translations'

/** Why a Fringe earring's Width moved as its top's Weave changed: a peyote top keeps a middle column (ticket 0814), and
 * any other is a diamond's, no wider than its Drop leaves it whole (ticket 1433). For the setup and the Message. */
export function widthNote(words: Translations['frame'], weave: Weave, count: number): string {
  return fillBlanks(describeWeave(weave).staggers === 'columns' ? words.oddWidthNote : words.diamondWidthNote, { count })
}
