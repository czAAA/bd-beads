import { computed, ref } from 'vue'
import { heldWeave, openLayerOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { libraryRows } from '../../domain/projectLibrary'
import type { SealedProject } from '../../domain/sealedProject'
import type { Motif } from '../../domain/shelf'

/** What a library's lists are made from. Deps are lazy. */
export interface LibrarySearchDeps {
  projects: () => readonly Project[]
  /** The Projects kept in their stored form (ticket 0716), listed among the rest by last save. */
  sealed: () => readonly SealedProject[]
  shelf: () => readonly Motif[]
  activeProjectId: () => string | undefined
}

/** The rows, the one search field and the Shelf's opening section that the library page (ticket 1314) and the Menu's
 * Projects library both draw from (ticket 1333): each sealed Project among the rest by last save, a name found by its
 * letters in any case, and the open layer's Weave, whose Technique's section the Shelf opens first. */
export function useLibrarySearch(deps: LibrarySearchDeps) {
  const rows = computed(() => libraryRows(deps.projects(), deps.sealed()))
  const query = ref('')
  const searching = computed(() => query.value.trim() !== '')
  const named = (name: string) => name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())
  /** The Motifs found while searching; undefined, all of them, otherwise. */
  const foundMotifs = computed(() => (searching.value ? deps.shelf().filter((motif) => named(motif.name)) : undefined))
  const openWeave = computed(() => {
    const open = deps.projects().find((project) => project.id === deps.activeProjectId())
    return open && heldWeave(open, openLayerOf(open))
  })
  return { rows, query, searching, named, foundMotifs, openWeave }
}
