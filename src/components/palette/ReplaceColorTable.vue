<script setup lang="ts">
import { computed, ref } from 'vue'
import { useColorRows, type NeededColors } from '../../composables/palette/useColorRows'
import { gramsTogether } from '../../domain/colorBeads'
import { groupThousands } from '../../domain/formatNumber'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import ReplaceButton from './ReplaceButton.vue'
import RowSwatches from './RowSwatches.vue'

// Colors used, every color in the Project; or, given `needed`, the rows of one Frame's Beads needed.
const props = defineProps<{
  project: Project
  needed?: NeededColors
}>()

const { t, locale } = useI18n()
const rootEl = ref<HTMLElement>()
const { rows, weighed, weightOf, open, pointing } = useColorRows(() => props.project, () => props.needed, rootEl)

/** A Frame's total stands in its section's header instead. */
const total = computed(() => {
  if (props.needed) return undefined
  const count = weighed.value.reduce((sum, color) => sum + color.count, 0)
  return { count: groupThousands(count, locale.value), weight: weightOf(gramsTogether(weighed.value.map(({ grams }) => grams))) }
})
</script>

<template>
  <div ref="rootEl" class="replace-table" data-testid="colors-used-table">
    <div class="replace-table__columns replace-table__heading" aria-hidden="true">
      <span>{{ t.colorsUsed.colorColumn }}</span>
      <span class="replace-table__number">{{ t.convertImage.wizard.beadsColumn }}</span>
      <span class="replace-table__action replace-table__word">{{ t.replaceColor.replace }}</span>
    </div>
    <ul class="replace-table__rows">
      <li v-for="row in rows" :key="row.color.hex" class="replace-table__item" :class="{ 'replace-table__item--open': row.open }">
        <div class="replace-table__columns replace-table__row" role="group" :aria-label="row.label" :data-hex="row.color.hex" :data-testid="needed ? 'quantity-row' : 'color-used'" v-on="pointing(row.color.hex)">
          <span class="replace-table__color">
            <RowSwatches :hex="row.color.hex" :letter="row.letter" :became="row.became?.hex" :became-letter="row.becameLetter" />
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
            <ReplaceButton :label="row.replaceLabel" :open="row.open" @click="open($event, row.color.hex)" />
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

.replace-table__weight {
  white-space: nowrap;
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
  .replace-table__color :deep(.row-swatches__arrow) {
    margin-inline: calc(-1 * var(--space-4));
  }

  .replace-table__word {
    display: none;
  }
}
</style>
