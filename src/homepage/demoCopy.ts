import type { ProjectLibrary } from '../composables/project/useProjectLibrary'
import { withDefaultMakerName } from '../domain/makerName'
import { projectNameOf } from '../domain/layerRecord'
import type { OpeningView } from '../domain/openingAddress'
import type { Project } from '../domain/project'
import { duplicateProject } from '../domain/projectName'
import type { PictureStore } from '../services/pictureStore'

/** Taken at the press. The picture is kept beside the demo's library, not in the Project. */
export interface DemoSnapshot {
  project: Project
  picture?: Blob
  view?: OpeningView
}

export interface DemoCopyDeps {
  library: Pick<ProjectLibrary, 'addProjects'>
  pictures: PictureStore
  /** Empty when none is set. */
  makerName?: string
}

/** Under a new id, its name made free beside theirs as an import's is. Gives the copy's id. */
export async function keepDemoCopy(snapshot: Pick<DemoSnapshot, 'project' | 'picture'>, deps: DemoCopyDeps): Promise<string> {
  const { project, picture } = snapshot
  const [copy] = deps.library.addProjects([withDefaultMakerName(duplicateProject(project, projectNameOf(project)), deps.makerName ?? '')])
  if (picture && copy!.referenceImage) await deps.pictures.put(copy!.id, picture)
  return copy!.id
}
