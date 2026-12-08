import { computed, shallowRef, watch, type Ref } from 'vue'
import { colorCatalogOf, findBead } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { beadColorTargets } from '../../domain/convertColors'
import { brandColors } from '../../domain/palette'
import type { Starter } from '../../domain/starters'
import { matchedColors, type StarterColors } from '../../domain/starterDesigns/starterColors'
import { loadColorCatalog } from '../../services/colorCatalogs'

/** The colors a Starter's design takes on a Bead (ticket 1336, ADR 0108): none (its own Delica codes) on Delica's catalog
 * or a Bead with no catalog; on another catalog each Delica color becomes that catalog's nearest, once it is loaded. */
export function useStarterColors(starter: Readonly<Ref<Starter>>, beadId: Readonly<Ref<string>>) {
  const loaded = shallowRef<ColorCatalog>()
  const bead = computed(() => findBead(beadId.value))
  const catalogId = computed(() => colorCatalogOf(beadId.value))
  const other = computed(() => (catalogId.value && catalogId.value !== 'miyuki-delica' ? catalogId.value : undefined))

  watch(
    other,
    (id) => {
      if (!id) return
      void loadColorCatalog(id).then(
        (catalog) => {
          if (other.value === id) loaded.value = catalog
        },
        () => undefined,
      )
    },
    { immediate: true },
  )

  return computed<StarterColors | undefined>(() => {
    const catalog = loaded.value
    if (!other.value || !catalog || catalog.id !== other.value || !bead.value) return undefined
    return matchedColors(starter.value.palette, beadColorTargets(catalog, bead.value.size, brandColors(bead.value.brand.id)), catalog.id)
  })
}
