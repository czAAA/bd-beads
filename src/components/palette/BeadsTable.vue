<script setup lang="ts" generic="Row">
import { computed, ref } from 'vue'
import { useElementSize } from '../../composables/ui/useElementSize'
import { beadsTableBlocks, beadsTableFolds, type BeadsTableColumns } from '../../domain/beadsTableForm'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import type { BeadsTableForm, BeadsTableTotal } from './beadsTableTypes'

// The PDF's table on screen (BeadsTable card).
const props = defineProps<{
  rows: readonly Row[]
  rowKey: (row: Row) => string
  /** A column no row has anything for is left out. */
  codes: boolean
  grams: boolean
  /** How many buttons each row ends in. */
  actions: number
  total: BeadsTableTotal
  /** Convert image's: the picture's color stands before the bead's. */
  fromPicture?: boolean
}>()

const { t, locale } = useI18n()
/** Of no height, as what its width decides changes the table's own. */
const gaugeEl = ref<HTMLElement>()
const { width } = useElementSize(gaugeEl)
const shown = computed<BeadsTableColumns>(() => ({ codes: props.codes, grams: props.grams, actions: props.actions, fromPicture: props.fromPicture }))
const blocks = computed(() => beadsTableBlocks(props.rows, width.value, shown.value))
const form = computed<BeadsTableForm>(() => ({ folded: beadsTableFolds(width.value, shown.value), codes: props.codes, grams: props.grams }))
const columns = computed(() => {
  const { folded, codes, grams } = form.value
  const facts = folded ? 1 : 1 + Number(codes) + Number(grams)
  return ['minmax(0, 1fr)', ...Array<string>(facts + props.actions).fill('max-content')].join(' ')
})
const sums = computed(() => {
  const { beads, weight } = props.total
  return [plural(locale.value, beads, t.value.print.beadsCount), ...(weight ? [`≈ ${weight}`] : [])].join(' · ')
})
</script>

<template>
  <div class="beads-table" :class="{ 'beads-table--folded': form.folded }" data-testid="beads-table">
    <div ref="gaugeEl" />
    <div class="beads-table__blocks" :style="{ '--beads-table-blocks': blocks.length }">
      <div v-for="(block, at) in blocks" :key="at" class="beads-table__block" :style="{ gridTemplateColumns: columns }">
        <!-- Decorative: each row names itself. -->
        <div class="beads-table__head" aria-hidden="true" data-testid="beads-table-head">
          <span v-if="fromPicture" class="beads-table__pair">
            <span>{{ t.convertImage.wizard.fromPicture }}</span>
            <AppIcon class="beads-table__arrow" name="arrow-down" :size="12" />
            <span>{{ t.convertImage.wizard.becomes }}</span>
          </span>
          <span v-else>{{ t.print.columnColor }}</span>
          <span v-if="codes && !form.folded">{{ t.print.columnCode }}</span>
          <span class="beads-table__number">{{ t.print.columnBeads }}</span>
          <span v-if="grams && !form.folded" class="beads-table__number">{{ t.print.columnGrams }}</span>
        </div>
        <ul class="beads-table__rows">
          <slot v-for="row in block" :key="rowKey(row)" name="row" :row="row" :form="form" />
        </ul>
      </div>
    </div>
    <div class="beads-table__total" data-testid="beads-table-total">
      <span class="beads-table__sum">{{ t.print.total }} · {{ plural(locale, total.colors, t.a11y.colorsCount) }}</span>
      <span class="beads-table__sums">
        <span data-testid="beads-table-sums">{{ sums }}</span>
        <InfoTooltipButton v-if="total.info" :label="total.info.label" :body="total.info.body" data-testid="beads-table-info" />
      </span>
    </div>
  </div>
</template>

<style scoped>
.beads-table {
  min-width: 0;
  color: var(--ink);
}

.beads-table__blocks {
  display: grid;
  grid-template-columns: repeat(var(--beads-table-blocks), minmax(0, 1fr));
  column-gap: var(--space-24);
  align-items: start;
}

.beads-table__block {
  display: grid;
  column-gap: var(--space-10);
}

.beads-table--folded .beads-table__block {
  column-gap: var(--space-6);
}

.beads-table__head,
.beads-table__rows {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
}

.beads-table__head,
.beads-table__total {
  position: sticky;
  z-index: var(--beads-table-layer);
  background: var(--beads-table-ground, var(--overlay-fill));
  border-top: 1px solid var(--ink);
  /* Over the edge of a swatch passing under. */
  box-shadow: -2px 0 var(--beads-table-ground, var(--overlay-fill));
}

.beads-table__head {
  top: var(--beads-table-top, 0);
  align-items: end;
  padding-block: var(--space-4);
  font: var(--type-meta-small);
  color: var(--muted);
  text-transform: lowercase;
}

.beads-table--folded .beads-table__head {
  font: var(--type-meta-tiny);
}

.beads-table__pair {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-4);
}

.beads-table__arrow {
  flex: none;
  transform: rotate(-90deg);
}

.beads-table__number {
  text-align: right;
}

.beads-table__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* `--beads-table-top` and `--beads-table-bottom` reach over the scrolling box's own padding, so no row shows past them. */
.beads-table__total {
  bottom: var(--beads-table-bottom, 0);
  /* And over the half pixel a scrolling box can end on. */
  box-shadow: -2px 0 var(--beads-table-ground, var(--overlay-fill)), 0 1px var(--beads-table-ground, var(--overlay-fill));
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--space-10);
  align-items: center;
  justify-content: space-between;
  min-height: var(--panel-row);
  padding-block: var(--space-4);
}

.beads-table__sum {
  font: var(--type-control);
  font-weight: 700;
}

.beads-table__sums {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  margin-left: auto;
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}

.beads-table--folded .beads-table__sums {
  font: var(--type-meta-small);
}
</style>
