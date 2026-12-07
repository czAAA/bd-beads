import { ref, watch } from 'vue'
import type { LinkedFileStore } from '../../services/linkedFileStore'

/** The Linked file's name of each Project in `ids` (ticket 1315), read from the device while `active`: the library page's
 * rows' badge. A Project with none, or a browser that can't link, has no entry. */
export function useLinkedFileNames(store: Pick<LinkedFileStore, 'get'> | undefined, ids: () => readonly string[], active: () => boolean) {
  const names = ref<ReadonlyMap<string, string>>(new Map())
  watch(
    () => (active() && store ? ids().join('\n') : undefined),
    async (key) => {
      if (key === undefined) return
      const found = await Promise.all(ids().map(async (id) => [id, (await store!.get(id))?.name] as const))
      if (key === ids().join('\n')) names.value = new Map(found.filter((entry): entry is readonly [string, string] => entry[1] !== undefined))
    },
    { immediate: true },
  )
  return names
}
