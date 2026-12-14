import type { Ref } from 'vue'
import { normalizeMakerName } from '../../domain/makerName'
import type { Locale, Translations } from '../../i18n/translations'
import { plural } from '../../i18n/plural'
import type { useToasts } from '../ui/useToasts'

export interface DefaultMakerNameDeps {
  /** This device's maker's name, kept by the device preferences. */
  makerName: Ref<string>
  /** Writes a name into the Projects that have none, saying how many took it. */
  fillMakerName: (name: string) => number
  showToast: ReturnType<typeof useToasts>['show']
  messages: () => Translations
  locale: () => Locale
}

/** This device's maker's name, set on the library page (ticket 1383): new Projects start with it, and saving it writes
 * it into the Projects that have none. Clearing it takes it off no Project. */
export function useDefaultMakerName(deps: DefaultMakerNameDeps) {
  function onSave(raw: string): void {
    const name = normalizeMakerName(raw)
    deps.makerName.value = name
    const filled = name ? deps.fillMakerName(name) : 0
    if (filled > 0) deps.showToast('maker-name-added', plural(deps.locale(), filled, deps.messages().projects.makerNameAdded), 'success')
  }
  return { onSave }
}
