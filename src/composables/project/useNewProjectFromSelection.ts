import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { projectNameOf } from '../../domain/layerRecord'
import { selectionProject } from '../../domain/motifProject'
import { SIZE_GATE_BEADS } from '../../domain/openingLimits'
import type { Project } from '../../domain/project'
import { selectionBeadsOver, selectionHasBeads, type Selection } from '../../domain/selection'
import { pluralForm } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import type { MessageTone, ToastAction } from '../ui/useToasts'

/** Why New Project from selection takes nothing of the Selection. */
export type NewProjectRefusal = 'empty' | 'too-big'

/** What it needs from the app shell: the open Project and Selection, the library's add and open, and the Messages. */
export interface NewProjectFromSelectionDeps {
  currentProject: () => Project | undefined
  selection: () => Selection | undefined
  /** Adds Projects to the library under names it doesn't hold yet, handing back what joined; none opens. */
  addProjects: (projects: Project[]) => Project[]
  openProject: (id: string) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
  locale: () => Locale
}

/** New Project from selection (ticket 1316, control `new-project-from-selection`): the Selection's beads, as Copy captures
 * them, become a Project of their own in the library; the open Project and its Selection stay as they are. Deps are lazy. */
export function useNewProjectFromSelection(deps: NewProjectFromSelectionDeps) {
  /** The last answer, kept for the Project and Selection it was found for: the bar asks on every render, and a huge
   * Selection is read bead by bead. */
  let asked: { project: Project; selection: Selection; answer: NewProjectRefusal | undefined } | undefined

  /** Why it would take nothing of the Selection: no bead in it, or more than the size gate lets a Project hold. */
  function refusal(): NewProjectRefusal | undefined {
    const project = deps.currentProject()
    const selection = deps.selection()
    if (!project || !selection) return 'empty'
    if (asked?.project === project && asked.selection === selection) return asked.answer
    const answer = !selectionHasBeads(project, selection) ? 'empty' : selectionBeadsOver(project, selection, SIZE_GATE_BEADS) ? 'too-big' : undefined
    asked = { project, selection, answer }
    return answer
  }

  function make(): void {
    const project = deps.currentProject()
    const selection = deps.selection()
    if (!project || !selection || refusal()) return
    const made = selectionProject(project, selection, projectNameOf(project))
    const joined = made && deps.addProjects([made.project])[0]
    if (!made || !joined) return
    const t = deps.messages()
    const text = fillBlanks(pluralForm(deps.locale(), made.beads, t.projects.newProjectFromSelectionDone), { name: projectNameOf(joined) }, { count: groupThousands(made.beads, deps.locale()) })
    deps.showToast('new-project-from-selection', text, 'success', { label: t.importSwitch.switchButton, run: () => deps.openProject(joined.id) })
  }

  return { refusal, make }
}
