import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useConvertImageWizardState } from './useConvertImageWizard'
import { estimatedGrams, formatGrams } from '../../domain/beadQuantities'
import { seenBeadMm } from '../../domain/convertGrid'
import { formatMm } from '../../domain/projectSize'
import { blankParts, fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'

/** How long a result rests before a screen reader hears it, so not every step of a slider's move is said. */
const ANNOUNCE_AFTER_MS = 600

/** The panel's pinned result line (ConvertImage card D1, ticket 1353): the picture's file and size before the beads, the
 * grid and its size on step 3, the grid and its colors from step 4, with the beads needed on the last step, and what a screen reader hears of it. */
export function useConvertResultLine() {
  const { t, locale } = useI18n()
  const wizard = useConvertImageWizardState()
  const words = computed(() => t.value.convertImage.wizard)
  /** A picture is read and none is being read. */
  const ready = computed(() => wizard.hasPicture.value && !wizard.reading.value)

  const parts = computed(() => {
    if (!ready.value) return undefined
    // Step 3 says the grid and its size: beads × the Bead as laid, a stagger's half bead not added (ticket 1354).
    if (wizard.step.value === 'grid') {
      const { columns: w, rows: h } = wizard.dimensions.value
      const mm = seenBeadMm({ bead: wizard.bead.value, technique: wizard.technique.value, techniqueSettings: wizard.techniqueSettings.value, turned: wizard.turned.value })
      return blankParts(words.value.grid.result, { w, h, a: formatMm((w * mm.width) / 10, locale.value), b: formatMm((h * mm.height) / 10, locale.value) })
    }
    if (!wizard.showsBeads.value) {
      const size = wizard.pictureSize.value!
      return blankParts(words.value.steps.fileLine, { file: wizard.fileName.value, width: size.width, height: size.height })
    }
    const { columns, rows } = wizard.dimensions.value
    const colors = plural(locale.value, wizard.usedColorCount.value, words.value.colorsCount)
    return blankParts(words.value.steps.beadsLine, { grid: `${columns}×${rows}`, colors })
  })

  /** The beads the Project will hold and, where the Bead has a weight, about how much they weigh (BeadsNeeded card). */
  const beadsNeeded = computed(() => {
    if (!ready.value || wizard.step.value !== 'colorByColor') return undefined
    const count = groupThousands(wizard.beadCount.value, locale.value)
    const grams = estimatedGrams(wizard.beadCount.value, wizard.bead.value)
    if (grams === undefined) return fillBlanks(words.value.resultBeadsNeededCount, { count })
    return fillBlanks(words.value.resultBeadsNeeded, { count, grams: formatGrams(grams, t.value.quantities.gramsUnit, locale.value) })
  })

  const heard = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  const said = computed(() => [parts.value?.map((part) => part.text).join(''), beadsNeeded.value].filter(Boolean).join('. '))
  watch(
    said,
    (next) => {
      clearTimeout(timer)
      timer = setTimeout(() => (heard.value = next), ANNOUNCE_AFTER_MS)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => clearTimeout(timer))

  return { parts, beadsNeeded, heard }
}
