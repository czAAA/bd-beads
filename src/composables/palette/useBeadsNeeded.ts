import { computed, type ComputedRef } from 'vue'
import { beadLabel, type Bead } from '../../domain/beads'
import { computeColorQuantities, estimatedGrams, formatGrams, type ColorQuantity } from '../../domain/beadQuantities'
import { groupThousands } from '../../domain/formatNumber'
import { createPalette, defaultPaletteIds, projectPalette, type Palette } from '../../domain/palette'
import { frameById, firstFrameId, soloFrame } from '../../domain/layerRecord'
import type { FrameRef } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { resolveProjectBead } from '../../domain/projectBead'
import { useI18n } from '../../i18n/useI18n'
import { weightInfoWords } from '../../i18n/weightWords'

/** One count for the section, the Frame panel's title line and the Frame button's Tooltip, read from a view of the
 * named Frame alone. `total` is empty with no Frame. */
export function useBeadsNeeded(whole: () => Project | undefined, frame: () => FrameRef = () => firstFrameId(whole())): {
  palette: ComputedRef<Palette>
  quantities: ComputedRef<ColorQuantity[]>
  weightInfo: ComputedRef<string | undefined>
  beadName: ComputedRef<string | undefined>
  weightOf: (count: number) => string | undefined
  count: ComputedRef<number>
  total: ComputedRef<string>
} {
  const { t, locale } = useI18n()
  const project = () => {
    const shown = whole()
    return shown && soloFrame(shown, frame())
  }
  // Read from the Project itself, not through the library's reactive wrapper: every edit replaces a Project whole, so
  // its identity is enough to depend on, and reading tens of thousands of beads through a proxy is slow.
  const palette = computed(() => {
    const shown = project()
    return shown ? projectPalette(shown) : createPalette(defaultPaletteIds())
  })
  const quantities = computed(() => {
    const shown = project()
    return shown ? computeColorQuantities(shown, palette.value, frame()) : []
  })
  const bead = computed<Bead | undefined>(() => {
    const shown = project()
    return shown ? resolveProjectBead(shown) : undefined
  })
  const weightInfo = computed(() => weightInfoWords(t.value, locale.value, bead.value))
  const beadName = computed(() => {
    const shown = project()
    return shown && frameById(shown, frame()) && bead.value ? beadLabel(bead.value) : undefined
  })
  function weightOf(count: number): string | undefined {
    const grams = estimatedGrams(count, bead.value)
    return grams === undefined ? undefined : formatGrams(grams, t.value.quantities.gramsUnit, locale.value)
  }
  const count = computed(() => quantities.value.reduce((sum, quantity) => sum + quantity.count, 0))
  const total = computed(() => {
    if (quantities.value.length === 0) return ''
    const grams = weightOf(count.value)
    return `${groupThousands(count.value, locale.value)}${grams ? ` · ≈ ${grams}` : ''}`
  })
  return { palette, quantities, weightInfo, beadName, weightOf, count, total }
}
