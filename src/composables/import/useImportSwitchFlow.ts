import { computed, ref } from 'vue'
import { mostRecentlyUpdated } from '../../domain/projectLibrary'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { FlowDeps } from '../shell/flowDeps'

export interface ImportSwitchFlowDeps extends Pick<FlowDeps, 'currentProject' | 'dialogs'> {
  /** Under names the library doesn't hold yet; hands back what joined. */
  addProjects: (projects: Project[]) => Project[]
  openProject: (id: string) => void
  /** False when the device refused it. */
  saveNow: () => Promise<boolean>
}

export interface JoinedImport {
  projects: Project[]
  /** The name a Project came with, by its id, where the library already held that name. */
  takenNames: ReadonlyMap<string, string>
}

/** The import joins the library at once, so the question only asks where to be. Touches no history. Deps are lazy. */
export function useImportSwitchFlow(deps: ImportSwitchFlowDeps) {
  /** The registry holds it shallowly, like the library. */
  const pendingImport = deps.dialogs.question<JoinedImport>('import-switch')

  /** Whether Save and open, offered when the last save failed, was tried and the device refused it too. */
  const importSaveRefused = ref(false)

  /** The same pick the library makes for an empty library. */
  const pendingImportOpens = computed(() => (pendingImport.value ? mostRecentlyUpdated(pendingImport.value.projects) : undefined))

  /** `replaced` ones are already in the library, in the place of the held one of their id. The question is not asked
   * for the open Project itself. */
  function onImportProjects(imported: Project[], replaced: Project[] = []) {
    const open = deps.currentProject()
    const added = imported.length > 0 ? deps.addProjects(imported) : []
    const joined = [...added, ...replaced.filter((project) => project.id !== open?.id)]
    if (!open || joined.length === 0) return
    const cameAs = new Map(imported.map((project) => [project.id, projectNameOf(project)]))
    const takenNames = new Map<string, string>()
    for (const project of joined) {
      const name = cameAs.get(project.id)
      if (name !== undefined && name !== projectNameOf(project)) takenNames.set(project.id, name)
    }
    importSaveRefused.value = false
    pendingImport.value = { projects: joined, takenNames }
  }

  function onKeepCurrentAfterImport() {
    pendingImport.value = undefined
  }

  function onSwitchToImported() {
    const opens = pendingImportOpens.value
    pendingImport.value = undefined
    if (opens) deps.openProject(opens.id)
  }

  /** Opens the import only once the save gets through; otherwise the question says it didn't. */
  async function onSaveBeforeImportSwitch() {
    const asked = pendingImport.value
    importSaveRefused.value = !(await deps.saveNow())
    if (!importSaveRefused.value && pendingImport.value === asked) onSwitchToImported()
  }

  return {
    pendingImport,
    pendingImportOpens,
    importSaveRefused,
    onImportProjects,
    onKeepCurrentAfterImport,
    onSwitchToImported,
    onSaveBeforeImportSwitch,
  }
}
