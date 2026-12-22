import { computed, ref } from 'vue'
import { heldWeave, openLayerOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { libraryRows } from '../../domain/projectLibrary'
import type { SealedProject } from '../../domain/sealedProject'
import type { Motif } from '../../domain/shelf'

/** Deps are lazy. */
export interface LibrarySearchDeps {
  projects: () => readonly Project[]
  /** Listed among the rest by last save. */
  sealed: () => readonly SealedProject[]
  shelf: () => readonly Motif[]
  activeProjectId: () => string | undefined
}

/** Shared by the library page and the Menu's Projects library. The open layer's Weave says which Technique's section
 * the Shelf opens first. */
export function useLibrarySearch(deps: LibrarySearchDeps) {
  const rows = computed(() => libraryRows(deps.projects(), deps.sealed()))
  const query = ref('')
  const searching = computed(() => query.value.trim() !== '')
  const named = (name: string) => name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())
  const foundMotifs = computed(() => (searching.value ? deps.shelf().filter((motif) => named(motif.name)) : undefined))
  const openWeave = computed(() => {
    const open = deps.projects().find((project) => project.id === deps.activeProjectId())
    return open && heldWeave(open, openLayerOf(open))
  })
  return { rows, query, searching, named, foundMotifs, openWeave }
}
