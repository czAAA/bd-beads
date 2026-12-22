import { computed, ref, toRaw, watch } from 'vue'
import { crowded } from '../../domain/storageNudge'
import { deletedBytes, type DeletedItem } from '../../domain/recentlyDeleted'
import type { Project } from '../../domain/project'
import type { SealedProject } from '../../domain/sealedProject'
import { motifBytes, type Motif } from '../../domain/shelf'
import { storedJsonOf } from '../../services/libraryFormats'
import type { PersistentStorage } from '../../services/persistentStorage'

/** Deps are lazy. */
export interface LibrarySizeDeps {
  projects: () => readonly Project[]
  sealed: () => readonly SealedProject[]
  shelf: () => readonly Motif[]
  deleted: () => readonly DeletedItem[]
  persistentStorage: PersistentStorage
  /** Pressure by itself. */
  saveFailed: () => boolean
  /** The browser is asked only while the library page shows, and again when the library changes. */
  active: () => boolean
}

/** In bytes as stored on the device. Short of room: usage over about 80% of the quota, or a failed save. Computed
 * only while the page reads them. */
export function useLibrarySize(deps: LibrarySizeDeps) {
  const projectBytes = computed(
    () =>
      new Map([
        ...deps.projects().map((project) => [project.id, storedJsonOf(toRaw(project)).length] as const),
        ...deps.sealed().map((project) => [project.id, project.stored.length] as const),
      ]),
  )
  const motifs = computed(() => new Map(deps.shelf().map((motif) => [motif.id, motifBytes(motif)] as const)))
  const deletedTotal = computed(() => deps.deleted().reduce((sum, item) => sum + deletedBytes(item), 0))
  const total = computed(() => [...projectBytes.value.values(), ...motifs.value.values()].reduce((sum, bytes) => sum + bytes, deletedTotal.value))

  const persisted = ref<boolean>()
  const short = ref(false)
  watch(
    () => (deps.active() ? total.value : undefined),
    async (size) => {
      if (size === undefined) return
      const [kept, estimate] = await Promise.all([deps.persistentStorage.persisted(), deps.persistentStorage.estimate()])
      persisted.value = kept === true
      short.value = crowded(estimate)
    },
    { immediate: true },
  )

  return {
    /** By id, a sealed one's too. */
    projectBytes,
    motifBytes: motifs,
    /** Projects + Shelf + Recently deleted. */
    total,
    deletedBytes: deletedTotal,
    /** Whether the browser keeps the library, false where it can't say; undefined until the first read. */
    persisted,
    pressed: computed(() => short.value || deps.saveFailed()),
  }
}
