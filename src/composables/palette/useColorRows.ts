import { computed, nextTick, onBeforeUnmount, watch, type Ref } from 'vue'
import { formatGrams } from '../../domain/beadQuantities'
import { gramsTogether, weighedColors, type ColorCount } from '../../domain/colorBeads'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import type { FrameId } from '../../domain/grid'
import { projectPalette } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { pointingAt } from '../ui/pointingAt'
import { useColorLabels } from './useColorLabels'
import { replacingFrom, useReplaceColor } from './useReplaceColorFlow'

export type NeededColor = ColorCount & { weight?: string }

export interface NeededColors {
  frame: FrameId
  colors: readonly NeededColor[]
  /** All of them together. */
  weight?: string
}

/** Colors listed with their counts and Replace: every color in the Project or, given `needed`, those of one Frame's
 * Beads needed. `rootEl` holds them, so focus can come back to one. */
export function useColorRows(project: () => Project, needed: () => NeededColors | undefined, rootEl: Ref<HTMLElement | undefined>) {
  const { t, locale } = useI18n()
  const flow = useReplaceColor()
  const scope = computed(() => {
    const frame = needed()?.frame
    return frame ? { frame } : ('project' as const)
  })
  const replacing = computed(() => replacingFrom(flow, scope.value))

  /** While the strip is open the rows keep their order and count, whatever the beads become. */
  const listed = computed(() => replacing.value?.before ?? project())
  const palette = computed(() => projectPalette(listed.value))
  const weighed = computed(() => (needed() ? [] : weighedColors(listed.value)))
  const weightOf = (grams: number | undefined) => (grams === undefined ? undefined : formatGrams(grams, t.value.quantities.gramsUnit, locale.value))
  const counted = computed<readonly NeededColor[]>(
    () => needed()?.colors ?? weighed.value.map(({ hex, count, grams }) => ({ hex, count, weight: weightOf(grams) })),
  )
  const colors = computed(() =>
    counted.value.map(({ hex, count, weight }: NeededColor) => ({ count, weight, color: palette.value.byHex(hex) ?? { id: hex, hex } })),
  )
  const { labelOf, nameOf, replaceLabelOf } = useColorLabels(() => [...colors.value.map(({ color }) => color), ...(replacing.value?.worn ? [replacing.value.worn] : [])])

  /** The weight is rounded once, from all the beads. */
  const total = computed(() => ({
    colors: counted.value.length,
    beads: counted.value.reduce((sum, { count }) => sum + count, 0),
    weight: needed() ? needed()!.weight : weightOf(gramsTogether(weighed.value.map(({ grams }) => grams))),
  }))

  const rows = computed(() =>
    colors.value.map(({ color, count, weight }) => {
      const open = replacing.value?.color?.hex === color.hex
      const became = open && replacing.value?.worn?.id !== color.id ? replacing.value?.worn : undefined
      const reads = became ?? color
      const blanks: Record<string, string> = became ? { hex: labelOf(color).text, name: labelOf(became).text } : { name: labelOf(color).text }
      const grouped = groupThousands(count, locale.value)
      return {
        color,
        open,
        became,
        /** As the color now reads. */
        hex: reads.hex,
        name: nameOf(reads),
        code: reads.code,
        grams: weight,
        count: grouped,
        letter: listed.value.paletteLetters?.[color.hex],
        becameLetter: became && replacing.value?.letters[became.hex],
        replaceLabel: replaceLabelOf(color),
        label: fillBlanks(pluralForm(locale.value, count, became ? t.value.convertImage.wizard.rowName : t.value.colorsUsed.rowName), blanks, { count: grouped }),
      }
    }),
  )

  /** Safari gives a clicked button no focus, and the strip gives focus back to what had it. */
  function open(event: MouseEvent, hex: string) {
    ;(event.target as Element).closest('button')?.focus()
    flow?.open(hex, needed() ? 'beads-needed' : 'colors-used', scope.value)
  }

  const leave = () => flow?.trace()
  onBeforeUnmount(leave)
  /** For `v-on` on a row: pointing at it traces its beads. */
  const pointing = (hex: string) => pointingAt(() => flow?.trace(hex, scope.value), leave)

  // Closed, the row that opened the strip may be gone with its color: focus goes to the row of what the beads became.
  watch(replacing, (now, was) => {
    if (now || !was) return
    void nextTick(() => {
      if (document.activeElement !== document.body) return
      rootEl.value?.querySelector<HTMLElement>(`[data-hex="${was.worn?.hex}"] [data-testid="color-used-replace"]`)?.focus({ preventScroll: true })
    })
  })

  return { rows, total, open, pointing }
}
