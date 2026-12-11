import { shallowRef } from 'vue'
import { colorCatalogIds } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'

/** The Color catalogs read so far, by id: Beads from's list names each in its size with its count of codes (ticket 1356). */
export function useColorCatalogs(load: (id: string) => Promise<ColorCatalog>) {
  const catalogs = shallowRef<ReadonlyMap<string, ColorCatalog>>(new Map())

  async function read(id: string): Promise<void> {
    if (catalogs.value.has(id)) return
    try {
      const loaded = await load(id)
      catalogs.value = new Map(catalogs.value).set(id, loaded)
    } catch {
      // Its row then shows its name alone, and the Bead's default colors stand in for it.
    }
  }

  return { catalogs, read, readAll: () => void Promise.all(colorCatalogIds().map(read)) }
}
