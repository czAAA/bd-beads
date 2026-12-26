<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import AppTooltip from '../ui/AppTooltip.vue'
import type { BeadsTableForm } from './beadsTableTypes'

const props = defineProps<{
  form: BeadsTableForm
  /** A color with no name is its hex. */
  name?: string
  hex?: string
  code?: string
  /** What the maker did to the color, under its name. */
  note?: string
  count: string
  grams?: string
  /** The whole row, to a screen reader. */
  label: string
  /** What a button of the row opened is still open. */
  open?: boolean
  /** What pointing at the row does, for `v-on`. */
  pointing?: Record<string, (event: never) => void>
}>()

const pointed = ref(false)
/** A row the table moves to another block is made again, and one taken from under the pointer gets no leave. */
onBeforeUnmount(() => {
  if (pointed.value) props.pointing?.pointerleave?.(new PointerEvent('pointerleave') as never)
})
</script>

<template>
  <li class="beads-row" :class="{ 'beads-row--open': open, 'beads-row--folded': form.folded }">
    <div class="beads-row__cells" role="group" :aria-label="label" v-on="pointing ?? {}" @pointerenter="pointed = true" @pointerleave="pointed = false">
      <span class="beads-row__color">
        <slot name="swatches" />
        <span class="beads-row__lines">
          <AppTooltip v-if="name && hex" class="beads-row__name" :name="hex.toUpperCase()" :announce="false">
            <span data-testid="beads-row-name">{{ name }}</span>
          </AppTooltip>
          <span v-else class="beads-row__name" :class="{ 'beads-row__name--hex': !name }" data-testid="beads-row-name">{{ name ?? hex?.toUpperCase() }}</span>
          <span v-if="form.folded && code" class="beads-row__code" data-testid="beads-row-code">{{ code }}</span>
          <span v-if="note" class="beads-row__note" data-testid="beads-row-note">{{ note }}</span>
        </span>
      </span>
      <span v-if="form.codes && !form.folded" class="beads-row__code" data-testid="beads-row-code">{{ code }}</span>
      <span class="beads-row__number">
        <span data-testid="beads-row-count">{{ count }}</span>
        <span v-if="form.folded && grams" class="beads-row__grams" data-testid="beads-row-grams">{{ grams }}</span>
      </span>
      <span v-if="form.grams && !form.folded" class="beads-row__number" data-testid="beads-row-grams">{{ grams }}</span>
      <slot name="actions" />
    </div>
    <slot />
  </li>
</template>

<style scoped>
.beads-row,
.beads-row__cells {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
}

.beads-row {
  border-top: 1px solid var(--beads-table-line, var(--line-soft));
}

.beads-row__cells {
  align-items: center;
  justify-items: center;
  box-sizing: border-box;
  min-height: var(--panel-row-touch);
  padding-block: var(--space-4);
}

.beads-row--folded .beads-row__cells {
  min-height: var(--panel-row-two-line);
}

@media (pointer: coarse) {
  .beads-row .beads-row__cells {
    min-height: var(--panel-row-two-line-touch);
  }
}

@media (hover: hover) {
  .beads-row__cells:hover {
    background: color-mix(in srgb, var(--ink) 6%, transparent);
  }
}

.beads-row--open {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

:root[data-theme='contrast'] .beads-row--open {
  outline: 2px solid var(--line);
  outline-offset: -2px;
}

.beads-row__color {
  display: flex;
  gap: var(--space-8);
  align-items: center;
  justify-self: stretch;
  min-width: 0;
}

/* The arrow between two swatches gives its room to the name, so a hex stays whole. */
.beads-row--folded .beads-row__color {
  --swatch-arrow-inset: calc(-1 * var(--space-4));
  gap: var(--space-6);
}

.beads-row__lines {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.beads-row__name,
.beads-row__note {
  min-width: 0;
  overflow-wrap: anywhere;
}

.beads-row__name {
  font: var(--type-body);
  hyphens: auto;
}

.beads-row__name--hex {
  font-family: var(--font-mono);
}

.beads-row--folded .beads-row__name--hex {
  font: var(--type-meta);
}

.beads-row__code,
.beads-row__note {
  color: var(--muted);
}

.beads-row__code {
  justify-self: start;
  font: var(--type-meta);
}

.beads-row__note,
.beads-row--folded .beads-row__code,
.beads-row__grams {
  font: var(--type-meta-small);
}

.beads-row__number {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-self: end;
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.beads-row__grams {
  color: var(--muted);
}
</style>
