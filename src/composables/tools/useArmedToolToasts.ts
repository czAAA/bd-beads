import { watch, type Ref } from 'vue'
import type { Translations } from '../../i18n/translations'
import type { MessageTone } from '../ui/useToasts'
import { fillBlanks } from '../../domain/fillBlanks'

/** What the armed-mode toasts need: whether the pointer is a finger, the toasts, and the three modes that wait for a
 * tap on the Canvas. */
export interface ArmedToolToastsDeps {
  /** A coarse pointer: a finger has no cursor to show the mode. */
  touch: Readonly<Ref<boolean>>
  showToast: (id: string, text: string, tone?: MessageTone) => void
  dismissToast: (id: string) => void
  messages: () => Translations
  mirrorMarking: () => boolean
  /** Whether the Mirror has its Area: Mirror mode entered then has nothing to mark first. */
  mirrorOn: () => boolean
  picking: () => boolean
  /** Whether the reference image is shown: Pick color then takes its color too (ticket 1119). */
  pictureShown?: () => boolean
  pasteArmed: () => boolean
  /** The Motif Paste mode is armed with, if it is one (spec 1284): its toast names it. */
  pasteName?: () => string | undefined
}

/** On touch, a mode that waits for a tap on the Canvas says what to do next, as a mouse's cursor does (ticket 0845):
 * Mirror mode with no Area yet, paste mode, and Pick color from canvas. Each toast goes when its mode ends. */
export function useArmedToolToasts(deps: ArmedToolToastsDeps) {
  const modes = [
    { id: 'mirror-armed', armed: () => deps.mirrorMarking() && !deps.mirrorOn(), text: (t: Translations) => t.tools.mirrorArmedHint },
    { id: 'paste-armed', armed: deps.pasteArmed, text: (t: Translations) => {
      const name = deps.pasteName?.()
      return name ? fillBlanks(t.projects.motifArmedHint, { name }) : t.tools.pasteArmedHint
    } },
    { id: 'pick-armed', armed: deps.picking, text: (t: Translations) => (deps.pictureShown?.() ? t.tools.pickArmedPictureHint : t.tools.pickArmedHint) },
  ]
  for (const mode of modes) {
    // Watched by what it says, so another Motif armed in a mode already on says its own name.
    watch(() => (mode.armed() ? mode.text(deps.messages()) : undefined), (text) => {
      if (text === undefined) deps.dismissToast(mode.id)
      else if (deps.touch.value) deps.showToast(mode.id, text, 'info')
    })
  }
}
