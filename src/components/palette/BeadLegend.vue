<script setup lang="ts">
import { ref } from 'vue'
import { useColorRows, type NeededColors } from '../../composables/palette/useColorRows'
import type { Project } from '../../domain/project'
import { beadFacts } from '../../i18n/beadFacts'
import { useI18n } from '../../i18n/useI18n'
import AppTooltip from '../ui/AppTooltip.vue'
import ReplaceButton from './ReplaceButton.vue'
import RowSwatches from './RowSwatches.vue'

// Beads needed on the expanded sheet (BeadsNeeded card, The expanded sheet's legend): every color in equal columns.
const props = defineProps<{
  project: Project
  needed: NeededColors
  /** Beside a long Frame: one column, two lines a cell. Else across the sheet, by the window's size. */
  column?: boolean
}>()

const { t, locale } = useI18n()
const rootEl = ref<HTMLElement>()
const { rows, open, pointing } = useColorRows(() => props.project, () => props.needed, rootEl)
</script>

<template>
  <ul ref="rootEl" class="bead-legend" :class="{ 'bead-legend--column': column }" data-testid="bead-legend">
    <li v-for="row in rows" :key="row.color.hex" class="bead-legend__item">
      <div class="bead-legend__cell" :class="{ 'bead-legend__cell--open': row.open }" role="group" :aria-label="row.label" :data-hex="row.color.hex" data-testid="quantity-row" v-on="pointing(row.color.hex)">
        <AppTooltip class="bead-legend__tip" :name="row.title" :body="beadFacts(locale, t, row.amount, row.bareWeight)" opens-on-click>
          <template #default="{ describedby }">
            <button class="ui-control bead-legend__button" type="button" :aria-describedby="describedby">
              <RowSwatches :hex="row.color.hex" :letter="row.letter" :became="row.became?.hex" :became-letter="row.becameLetter" />
              <span class="bead-legend__words">
                <span class="bead-legend__code" data-testid="color-used-name">{{ row.name }}</span>
                <span v-if="row.source" class="bead-legend__source">{{ row.source }}</span>
              </span>
              <span class="bead-legend__count" :data-testid="`quantity-count-${row.color.id}`">{{ row.count }}</span>
            </button>
          </template>
        </AppTooltip>
        <span class="bead-legend__replace">
          <ReplaceButton :label="row.replaceLabel" :open="row.open" @click="open($event, row.color.hex)" />
        </span>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.bead-legend {
  display: grid;
  grid-template-columns: repeat(var(--legend-columns, 8), minmax(0, 1fr));
  column-gap: var(--legend-gap, var(--space-24));
  margin: 0;
  padding: 0;
  list-style: none;
}

/* So an open cell can tell how narrow it is. */
.bead-legend__item {
  container: legend-cell / inline-size;
  border-top: 1px solid var(--line-soft);
}

.bead-legend__cell {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: var(--space-8);
  height: var(--panel-row-touch);
}

/* The fill reaches past the words, into the gap between the columns. */
.bead-legend__cell::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0 calc(-1 * var(--space-6));
  border-radius: var(--radius-md);
}

@media (hover: hover) {
  .bead-legend__cell:hover::before {
    background: color-mix(in srgb, var(--ink) 10%, transparent);
  }
}

/* The converter's open-row fill is the paper's own color here, so the open cell takes the hover's. */
.bead-legend__cell--open::before {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

:root[data-theme='contrast'] .bead-legend__cell--open::before {
  border: 2px solid var(--line);
}

.bead-legend__tip {
  display: flex;
  flex: 1;
  align-self: stretch;
  min-width: 0;
}

.bead-legend__button {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
  padding: 0;
  color: var(--ink);
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.bead-legend__button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.bead-legend__words {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.bead-legend__code,
.bead-legend__source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bead-legend__code {
  font: var(--type-control);
}

.bead-legend__source {
  display: none;
  font: var(--type-meta-small);
  color: var(--muted);
}

.bead-legend__count {
  flex: none;
  margin-left: auto;
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}

.bead-legend__replace {
  display: flex;
  flex: none;
  margin-right: calc(-1 * var(--space-6));
}

/* With a mouse Replace waits for the pointer or the focus. */
@media (hover: hover) and (pointer: fine) {
  .bead-legend__cell:not(:hover, :focus-within, .bead-legend__cell--open) .bead-legend__replace {
    opacity: 0;
  }
}

@media (pointer: coarse) {
  .bead-legend__cell {
    height: var(--touch-target);
  }

  .bead-legend__button {
    align-self: stretch;
  }
}

.bead-legend--column {
  --legend-columns: 1;
}

.bead-legend--column .bead-legend__cell {
  height: var(--legend-row-two-line);
}

.bead-legend--column .bead-legend__source {
  display: block;
}

@media (max-width: 1400px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-gap: var(--space-16);
  }
}

@media (max-width: 1200px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-columns: 4;
    --legend-gap: var(--space-24);
  }
}

/* A tall window has room under the Frame for the name: four across, two lines. */
@media (min-width: 960px) and (max-width: 1400px) and (min-height: 900px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-columns: 4;
    --legend-gap: var(--space-20);
  }

  .bead-legend:not(.bead-legend--column) .bead-legend__cell {
    height: var(--legend-row-two-line);
  }

  .bead-legend:not(.bead-legend--column) .bead-legend__source {
    display: block;
  }
}

@media (max-width: 959.98px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-gap: var(--space-20);
  }
}

@media (max-width: 959.98px) and (max-height: 899.98px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-gap: var(--space-24);
  }
}

@media (max-width: 599.98px) {
  .bead-legend:not(.bead-legend--column) {
    --legend-columns: 2;
    --legend-gap: var(--space-24);
  }
}

/* In a narrow cell a mouse's Replace takes no room of its own: it stands over the count, so a hex stays whole. */
@media (hover: hover) and (pointer: fine) {
  @container legend-cell (width < 12rem) {
    .bead-legend__button {
      gap: var(--space-4);
    }

    .bead-legend__count {
      min-width: calc(var(--control-height-plain) - var(--space-6));
      text-align: right;
    }

    .bead-legend__replace {
      position: absolute;
      right: calc(-1 * var(--space-6));
      margin-right: 0;
    }

    .bead-legend__cell:is(:hover, :focus-within) .bead-legend__count {
      visibility: hidden;
    }

    /* Pressed it stays, so old to new ends before it. */
    .bead-legend__cell--open .bead-legend__button {
      padding-right: calc(var(--control-height-plain) - var(--space-6));
    }
  }
}

/* Old to new takes the count's place in a narrow cell; the count stays in the cell's name and Tooltip. */
@container legend-cell (width < 14rem) {
  .bead-legend__cell--open {
    --found-swatch: var(--margin-legend-disc);
  }

  .bead-legend__cell--open .bead-legend__count {
    display: none;
  }

  .bead-legend__cell--open,
  .bead-legend__cell--open .bead-legend__button {
    gap: var(--space-2);
  }

  .bead-legend__cell--open :deep(.row-swatches__arrow) {
    margin-inline: calc(-1 * var(--space-2));
  }

  /* With the smaller swatches, so a hex stays whole beside the two of them. */
  .bead-legend__cell--open .bead-legend__code {
    font: var(--type-meta-small);
  }
}
</style>
