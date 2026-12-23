import { chordLine, chordParts, type Chord, type Keyboard } from '../../domain/chord'
import { deviceKeyboard } from '../../composables/ui/useKeyHints'
import type { Translations } from '../../i18n/translations'
import type { IconName } from './icons'

/** The control registry's `ControlAction`, seen structurally (ADR 0020: `ui/` imports from no feature folder).
 * `deps` is whatever the action's `enabled` and `disabledBody` read. */
export interface ControlActionLike {
  icon?: IconName
  name: (t: Translations) => string
  body?: (t: Translations) => string
  /** Where the usual body would speak of hovering or clicking. */
  touchBody?: (t: Translations) => string
  chords: readonly Chord[]
  /** A key the action shows without owning it: Done, Cancel and Clear selection show Back out's `Esc`. */
  shownKey?: string
  enabled?: (deps: never) => boolean
  disabledBody?: (t: Translations, deps: never) => string
}

/** The first chord as the shortcuts help writes it for the keyboard (`⌘S` or `Ctrl+S`). */
export function actionKey(action: ControlActionLike | undefined, keyboard: Keyboard = deviceKeyboard()): string | undefined {
  if (!action) return undefined
  const [first] = action.chords
  return first ? chordLine(chordParts(first, keyboard)) : action.shownKey
}
