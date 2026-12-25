<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useColorLabels } from '../../composables/palette/useColorLabels'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { pointingAt } from '../../composables/ui/pointingAt'
import { formatGrams } from '../../domain/beadQuantities'
import { gramsTogether, weighedColors, type ColorCount } from '../../domain/colorBeads'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import type { FrameId } from '../../domain/grid'
import { isAddedColorId, projectPalette, type PaletteColor } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import { markOn } from '../ui/swatchMark'

type NeededColor = ColorCount & { weight?: string }

// Colors used, every color in the Project; or, given `needed`, the rows of one Frame's Beads needed.
const props = defineProps<{
  project: Project
  needed?: { frame: FrameId; colors: readonly NeededColor[] }
  /** Along the expanded sheet's bottom: the rail's rows side by side, with no heading. */
  band?: boolean
}>()

const { t, locale } = useI18n()
const flow = useReplaceColor()
const rootEl = ref<HTMLElement>()
const scope = computed(() => (props.needed ? { frame: props.needed.frame } : ('project' as const)))
const replacing = computed(() => replacingFrom(flow, scope.value))

/** While the strip is open the rows keep their order and count, whatever the beads become. */
const listed = computed(() => replacing.value?.before ?? props.project)
const palette = computed(() => projectPalette(listed.value))
const weighed = computed(() => (props.needed ? [] : weighedColors(listed.value)))
const weightOf = (grams: number | undefined) => (grams === undefined ? undefined : formatGrams(grams, t.value.quantities.gramsUnit, locale.value))
const counted = computed<readonly NeededColor[]>(
  () => props.needed?.colors ?? weighed.value.map(({ hex, count, grams }) => ({ hex, count, weight: weightOf(grams) })),
)
const colors = computed(() =>
  counted.value.map(({ hex, count, weight }: NeededColor) => ({ count, weight, color: palette.value.byHex(hex) ?? { id: hex, hex } })),
)
const { labelOf, replaceLabelOf } = useColorLabels(() => [...colors.value.map(({ color }) => color), ...(replacing.value?.worn ? [replacing.value.worn] : [])])

function linesOf(color: PaletteColor): { name: string; source?: string } {
  const { text } = labelOf(color)
  if (color.code) return { name: color.code, source: text.slice(color.code.length).trim() }
  return { name: text, source: isAddedColorId(color.id) ? t.value.palette.customColorLabel : undefined }
}

const rows = computed(() =>
  colors.value.map(({ color, count, weight }) => {
    const open = replacing.value?.color?.hex === color.hex
    const became = open && replacing.value?.worn?.id !== color.id ? replacing.value?.worn : undefined
    const from = linesOf(color).name
    const lines = linesOf(became ?? color)
    const blanks: Record<string, string> = became ? { hex: from, name: lines.name } : { name: from }
    return {
      color,
      open,
      became,
      ...lines,
      weight: weight && `≈ ${weight}`,
      count: groupThousands(count, locale.value),
      letter: listed.value.paletteLetters?.[color.hex],
      becameLetter: became && replacing.value?.letters[became.hex],
      label: fillBlanks(pluralForm(locale.value, count, became ? t.value.convertImage.wizard.rowName : t.value.colorsUsed.rowName), blanks, { count: groupThousands(count, locale.value) }),
    }
  }),
)

/** A Frame's total stands in its section's header instead. */
const total = computed(() => {
  if (props.needed) return undefined
  const count = weighed.value.reduce((sum, color) => sum + color.count, 0)
  return { count: groupThousands(count, locale.value), weight: weightOf(gramsTogether(weighed.value.map(({ grams }) => grams))) }
})

/** Safari gives a clicked button no focus, and the strip gives focus back to what had it. */
function open(event: MouseEvent, hex: string) {
  ;(event.target as Element).closest('button')?.focus()
  flow?.open(hex, props.needed ? 'beads-needed' : 'colors-used', scope.value)
}

const leave = () => flow?.trace()
onBeforeUnmount(leave)

// Closed, the row that opened the strip may be gone with its color: focus goes to the row of what the beads became.
watch(replacing, (now, was) => {
  if (now || !was) return
  void nextTick(() => {
    if (document.activeElement !== document.body) return
    rootEl.value?.querySelector<HTMLElement>(`[data-hex="${was.worn?.hex}"] button`)?.focus({ preventScroll: true })
  })
})
</script>

<template>
  <div ref="rootEl" class="replace-table" :class="{ 'replace-table--band': band }" data-testid="colors-used-table">
    <div v-if="!band" class="replace-table__columns replace-table__heading" aria-hidden="true">
      <span>{{ t.colorsUsed.colorColumn }}</span>
      <span class="replace-table__number">{{ t.convertImage.wizard.beadsColumn }}</span>
      <span class="replace-table__action replace-table__word">{{ t.replaceColor.replace }}</span>
    </div>
    <ul class="replace-table__rows">
      <li v-for="row in rows" :key="row.color.hex" class="replace-table__item" :class="{ 'replace-table__item--open': row.open }">
        <div class="replace-table__columns replace-table__row" role="group" :aria-label="row.label" :data-hex="row.color.hex" :data-testid="needed ? 'quantity-row' : 'color-used'" v-on="pointingAt(() => flow?.trace(row.color.hex, scope), leave)">
          <span class="replace-table__color">
            <span class="replace-table__swatch" :class="`replace-table__swatch--${markOn(row.color.hex)}`" :style="{ backgroundColor: row.color.hex }" aria-hidden="true">{{ row.letter }}</span>
            <template v-if="row.became">
              <AppIcon class="replace-table__arrow" name="arrow-down" :size="12" />
              <span class="replace-table__swatch" :class="`replace-table__swatch--${markOn(row.became.hex)}`" :style="{ backgroundColor: row.became.hex }" aria-hidden="true" data-testid="color-used-became">{{ row.becameLetter }}</span>
            </template>
            <span class="replace-table__lines">
              <span class="replace-table__name" data-testid="color-used-name">{{ row.name }}</span>
              <span v-if="row.source || row.weight" class="replace-table__source">
                <span v-if="row.source">{{ row.source }}</span>
                <span v-if="row.source && row.weight" class="replace-table__dot"> · </span>
                <span v-if="row.weight" class="replace-table__weight" data-testid="color-used-weight">{{ row.weight }}</span>
              </span>
            </span>
          </span>
          <span class="replace-table__number replace-table__count" :data-testid="needed ? `quantity-count-${row.color.id}` : 'color-used-count'">{{ row.count }}</span>
          <span class="replace-table__action">
            <IconButton
              variant="plain"
              icon="replace-color"
              :label="replaceLabelOf(row.color)"
              tooltip
              :aria-expanded="row.open"
              :class="{ 'replace-table__button--on': row.open }"
              data-testid="color-used-replace"
              @click="open($event, row.color.hex)"
            />
          </span>
        </div>
      </li>
    </ul>
    <div v-if="total" class="replace-table__columns replace-table__row replace-table__total" data-testid="colors-used-total">
      <span class="replace-table__color">
        <span class="replace-table__name">{{ t.quantities.totalLabel }}</span>
        <template v-if="total.weight">
          <span class="replace-table__source" data-testid="colors-used-weight">≈ {{ total.weight }}</span>
          <InfoTooltipButton :label="t.quantities.weightInfoLabel" :body="t.colorsUsed.weightInfo" data-testid="colors-used-info" />
        </template>
      </span>
      <span class="replace-table__number replace-table__count" data-testid="colors-used-count">{{ total.count }}</span>
    </div>
  </div>
</template>

<style scoped>
.replace-table {
  container: replace-table / inline-size;
}

.replace-table__columns {
  display: grid;
  grid-template-columns: var(--replace-columns);
  column-gap: var(--space-8);
  align-items: center;
  padding: 0 var(--space-4) 0 var(--space-6);
}

.replace-table__heading {
  padding-block: var(--space-4);
  font: var(--type-meta-small);
  color: var(--muted);
  border-bottom: 1px solid var(--line-soft);
}

.replace-table__heading .replace-table__number {
  justify-self: end;
}

.replace-table__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.replace-table__item + .replace-table__item {
  border-top: 1px solid var(--line-soft);
}

.replace-table__item--open {
  background: var(--surface);
  border-radius: var(--radius-md);
}

:root[data-theme='dark'] .replace-table__item--open {
  background: var(--elevated);
}

:root[data-theme='contrast'] .replace-table__item--open {
  border: 2px solid var(--line);
}

.replace-table__row {
  min-height: var(--panel-row-two-line);
}

@media (pointer: coarse) {
  .replace-table__row {
    min-height: var(--panel-row-two-line-touch);
  }
}

.replace-table__color {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
}

.replace-table__swatch {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--found-swatch);
  height: var(--found-swatch);
  font: var(--bead-chip-letter);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.replace-table__swatch--dark {
  color: var(--swatch-mark-dark);
}

.replace-table__swatch--light {
  color: var(--swatch-mark-light);
}

.replace-table__arrow {
  flex: none;
  color: var(--muted);
  transform: rotate(-90deg);
}

.replace-table__lines {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.replace-table__name,
.replace-table__source {
  overflow-wrap: anywhere;
}

.replace-table__name {
  font: var(--type-control);
}

.replace-table__source {
  font: var(--type-meta-small);
  color: var(--muted);
}

.replace-table__total {
  border-top: 1px solid var(--line-soft);
}

.replace-table__number {
  text-align: right;
}

.replace-table__count {
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}

.replace-table__action {
  display: flex;
  justify-content: center;
}

.replace-table__row :deep(.replace-table__button--on) {
  color: var(--canvas);
  background: var(--ink);
}

/* On the ink fill the ring is the surface color, inside the edge. */
.replace-table__row :deep(.replace-table__button--on:focus-visible) {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}

.replace-table__weight {
  white-space: nowrap;
}

/* Each row is as wide as the rail's, so it is laid out as one there. */
.replace-table--band .replace-table__rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--replace-band-row-min)), 1fr));
  column-gap: var(--space-12);
}

.replace-table--band .replace-table__item {
  border-top: 1px solid var(--line-soft);
}

.replace-table--band .replace-table__columns {
  grid-template-columns: var(--replace-columns-narrow);
}

.replace-table--band .replace-table__dot {
  display: none;
}

.replace-table--band .replace-table__weight {
  display: block;
}

.replace-table--band .replace-table__arrow {
  margin-inline: calc(-1 * var(--space-4));
}

@container replace-table (width < 360px) {
  .replace-table__columns {
    grid-template-columns: var(--replace-columns-narrow);
  }

  .replace-table__dot {
    display: none;
  }

  .replace-table__weight {
    display: block;
  }

  /* So a hex stays whole beside the two swatches. */
  .replace-table__arrow {
    margin-inline: calc(-1 * var(--space-4));
  }

  .replace-table__word {
    display: none;
  }
}
</style>
