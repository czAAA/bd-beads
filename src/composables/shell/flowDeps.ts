import type { Project } from '../../domain/project'
import type { Locale, Translations } from '../../i18n/translations'
import type { ShowToast } from '../ui/useToasts'
import type { Dialogs } from './useDialogs'

/** What most flows need from the shell, which makes it once: a flow picks the ones it uses and adds its own. */
export interface FlowDeps {
  currentProject: () => Project | undefined
  messages: () => Translations
  locale: () => Locale
  showToast: ShowToast
  dialogs: Dialogs
}
