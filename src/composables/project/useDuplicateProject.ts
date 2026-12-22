import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { duplicateProject } from '../../domain/projectName'
import type { FlowDeps } from '../shell/flowDeps'

export interface DuplicateProjectDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast'> {
  find: (id: string) => Project | undefined
  /** Under names the library doesn't hold yet, handing back what joined; none opens. */
  addProjects: (projects: Project[]) => Project[]
  pictureOf: (id: string) => Promise<Blob | undefined>
  keepPicture: (id: string, blob: Blob) => Promise<void>
  openProject: (id: string) => void
}

/** Under the next free name, with its reference image's picture. It opens nothing: a toast offers Open. */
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
