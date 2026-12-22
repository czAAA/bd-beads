import { shallowRef } from 'vue'
import { colorCatalogIds } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'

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
