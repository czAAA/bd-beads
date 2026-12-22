import { vi } from 'vitest'
import { markRaw, ref, shallowRef } from 'vue'
import type { LibraryPageContext } from '../composables/shell/useAppShell'
import type { LibraryView } from '../composables/shell/useAppPage'
import type { ActivityLog } from '../domain/activityLog'
import type { Project } from '../domain/project'
import type { ProjectSort } from '../domain/projectSort'
import type { DeletedItem } from '../domain/recentlyDeleted'
import type { SealedProject } from '../domain/sealedProject'
import type { Motif } from '../domain/shelf'

/** What the page draws, an empty library where nothing is given. */
export interface LibraryPageState {
  projects?: Project[]
  sealed?: SealedProject[]
  activeProject?: Project
  shelf?: Motif[]
  deleted?: DeletedItem[]
  view?: LibraryView
  linkedFiles?: ReadonlyMap<string, string>
  sort?: ProjectSort
  projectBytes?: Map<string, number>
  motifBytes?: Map<string, number>
  libraryBytes?: number
  deletedBytes?: number
  persisted?: boolean
  pressed?: boolean
  activity?: ActivityLog
  activityOpen?: boolean
  activitySince?: string
}

/** LibraryPage's context for LibraryPageHost: its state in refs a test can change, every action a spy. */
export function libraryPageContext(state: LibraryPageState = {}) {
  const context = {
    projects: shallowRef(state.projects ?? []),
    sealed: shallowRef(state.sealed ?? []),
    activeProject: shallowRef(state.activeProject),
    openElsewhere: ref(false),
    appPage: { leave: vi.fn(async () => true) },
    libraryView: ref(state.view ?? 'projects'),
    libraryLinkedFiles: shallowRef(state.linkedFiles ?? new Map<string, string>()),
    librarySize: {
      projectBytes: ref(state.projectBytes ?? new Map<string, number>()),
      motifBytes: ref(state.motifBytes ?? new Map<string, number>()),
      total: ref(state.libraryBytes ?? 0),
      deletedBytes: ref(state.deletedBytes ?? 0),
      persisted: ref(state.persisted),
      pressed: ref(state.pressed ?? false),
    },
    shelfFlow: { shelf: shallowRef(state.shelf ?? []), remove: vi.fn(), rename: vi.fn(), move: vi.fn(), saveMotif: vi.fn(), saveShelf: vi.fn() },
    recentlyDeleted: { items: shallowRef(state.deleted ?? []), restore: vi.fn(), drop: vi.fn(), empty: vi.fn() },
    activity: { log: shallowRef(state.activity ?? {}), since: ref(state.activitySince ?? null) },
    activityOpen: ref(state.activityOpen ?? false),
    projectSort: ref(state.sort ?? 'edited'),
    projectSortReversed: ref(false),
    deviceMakerName: ref(''),
    defaultMakerName: { onSave: vi.fn() },
    deleteProject: { onDelete: vi.fn(), onDeleteMany: vi.fn() },
    manageProject: { onRenameProject: vi.fn(), onRequestDeleteAllProjects: vi.fn(), onSaveAndDeleteProject: vi.fn() },
    duplicateFlow: { duplicate: vi.fn() },
    exportFlow: { onExportLibraryFile: vi.fn(), onExportProjectsFile: vi.fn(), onDownloadFileOf: vi.fn() },
    importFile: { onFile: vi.fn() },
    onSelectProject: vi.fn(),
    onNewProject: vi.fn(),
    onConvertImage: vi.fn(),
    onPasteMotif: vi.fn(),
    onAddMotifAsFrame: vi.fn(),
    onMakeProject: vi.fn(),
  }
  // Raw, so a mount that makes its props reactive leaves the refs in it as they are.
  return markRaw(context satisfies { [Name in keyof LibraryPageContext]: unknown })
}
