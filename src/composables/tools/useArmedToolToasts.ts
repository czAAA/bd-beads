import { watch, type Ref } from 'vue'
import type { Translations } from '../../i18n/translations'
import { fillBlanks } from '../../domain/fillBlanks'
import type { FlowDeps } from '../shell/flowDeps'

export interface ArmedToolToastsDeps extends Pick<FlowDeps, 'messages' | 'showToast'> {
  /** A finger has no cursor to show the mode. */
  touch: Readonly<Ref<boolean>>
  dismissToast: (id: string) => void
  mirrorMarking: () => boolean
  /** With an Area, Mirror mode has nothing to mark first. */
  mirrorOn: () => boolean
  picking: () => boolean
  /** Pick color then takes the reference image's color too. */
  pictureShown?: () => boolean
  pasteArmed: () => boolean
  /** The Motif Paste mode is armed with, if it is one. */
  pasteName?: () => string | undefined
}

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
