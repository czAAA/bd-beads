import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { duplicateProject } from '../../domain/projectName'
import type { Locale, Translations } from '../../i18n/translations'
import type { MessageTone, ToastAction } from '../ui/useToasts'

/** What it needs from the app shell: the library's Projects and add, the reference image's picture, and the Messages. */
export interface DuplicateProjectDeps {
  find: (id: string) => Project | undefined
  /** Adds Projects to the library under names it doesn't hold yet, handing back what joined; none opens. */
  addProjects: (projects: Project[]) => Project[]
  /** A Project's reference image picture, if it has one kept. */
  pictureOf: (id: string) => Promise<Blob | undefined>
  keepPicture: (id: string, blob: Blob) => Promise<void>
  openProject: (id: string) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
  locale: () => Locale
}

/** Duplicate on the library page (ticket 1315, control `duplicate-project`): a copy of the Project joins the library under
 * the next free name, with its reference image's picture; it opens nothing, and a toast names it with an Open. */
export function useDuplicateProject(deps: DuplicateProjectDeps) {
  async function duplicate(id: string): Promise<void> {
    const project = deps.find(id)
    if (!project) return
    const [copy] = deps.addProjects([duplicateProject(project, projectNameOf(project))])
    if (!copy) return
    const picture = copy.referenceImage ? await deps.pictureOf(id) : undefined
    if (picture) await deps.keepPicture(copy.id, picture)
    const t = deps.messages()
    deps.showToast('duplicate-project', fillBlanks(t.projects.duplicated, { name: projectNameOf(copy) }), 'success', { label: t.importSwitch.switchButton, run: () => deps.openProject(copy.id) })
  }
  return { duplicate }
}
