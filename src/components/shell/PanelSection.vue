<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { usePanelSection } from '../../composables/shell/usePanelSection'
import AppIcon from '../ui/AppIcon.vue'

// Stays folded on this device: `id` is the panel and the section ("menu:projects"), open on a first visit.
const props = defineProps<{
  label: string
  id: string
  summary?: string
  /** Shows the summary while the section is open too. */
  keepSummary?: boolean
  /** Closed every time it mounts and kept nowhere, instead of per device by `id`. */
  closedFirst?: boolean
  /** With `closedFirst`, open as it mounts. */
  startsOpen?: boolean
  /** Shown open whatever was folded, while a search shows what it found. */
  heldOpen?: boolean
  /** Folded until it is opened, then kept per device by `id`. */
  folded?: boolean
  /** A heading with no button or chevron over its rows. */
  alwaysOpen?: boolean
}>()
const labelId = useId()
const bodyId = useId()
const kept = usePanelSection(() => props.id, () => props.folded)
const local = ref(!!props.startsOpen)
const open = computed(() => props.alwaysOpen || props.heldOpen || (props.closedFirst ? local.value : kept.open.value))
/** Held open, a press changes nothing: it would flip the kept fold with nothing to see. */
const toggle = () => {
  if (props.heldOpen) return
  if (props.closedFirst) local.value = !local.value
  else kept.toggle()
}
const summaryShown = computed(() => !open.value || props.keepSummary)
</script>

<template>
  <section class="panel-section" role="group" :aria-labelledby="labelId">
    <h3 v-if="alwaysOpen" class="panel-section__heading panel-section__heading--fixed">
      <span :id="labelId" class="panel-section__label" :class="{ 'panel-section__label--short': $slots.info }">{{ label }}</span>
      <span v-if="$slots.info" class="panel-section__info"><slot name="info" /></span>
      <span v-if="keepSummary && (summary || $slots.summary)" class="panel-section__summary panel-section__summary--kept"><slot name="summary">{{ summary }}</slot></span>
      <span v-if="$slots.end" class="panel-section__end"><slot name="end" /></span>
    </h3>
    <h3 v-else-if="!$slots.info && !$slots.end" class="panel-section__heading">
      <button :id="labelId" class="ui-control panel-section__header" :class="{ 'panel-section__header--kept': keepSummary, 'panel-section__header--closed': !open }" type="button" :aria-expanded="open" :aria-controls="bodyId" @click="toggle">
        <span class="panel-section__label">{{ label }}</span>
        <span v-if="(summary || $slots.summary) && summaryShown" class="panel-section__summary" :class="{ 'panel-section__summary--kept': keepSummary }"><slot name="summary">{{ summary }}</slot></span>
        <AppIcon :name="open ? 'chevron-down' : 'chevron-left'" :size="14" class="panel-section__chevron" :class="{ 'panel-section__chevron--closed': !open }" />
      </button>
    </h3>
    <!-- The header button lies under the row, so the Info button and the end's controls can stand on it. -->
    <h3 v-else class="panel-section__heading panel-section__heading--info">
      <button :id="labelId" class="ui-control panel-section__header panel-section__header--under" type="button" :aria-label="summary && summaryShown ? `${label}, ${summary}` : label" :aria-expanded="open" :aria-controls="bodyId" @click="toggle" />
      <span class="panel-section__row" :class="{ 'panel-section__row--kept': keepSummary, 'panel-section__row--end': $slots.end, 'panel-section__header--closed': !open }">
        <span class="panel-section__label panel-section__label--short" aria-hidden="true">{{ label }}</span>
        <span v-if="$slots.info" class="panel-section__info"><slot name="info" /></span>
        <span class="panel-section__told">
          <span v-if="(summary || $slots.summary) && summaryShown" class="panel-section__summary" :class="{ 'panel-section__summary--kept': keepSummary, 'panel-section__summary--end': !$slots.end }" aria-hidden="true"><slot name="summary">{{ summary }}</slot></span>
          <AppIcon :name="open ? 'chevron-down' : 'chevron-left'" :size="14" class="panel-section__chevron" :class="{ 'panel-section__chevron--closed': !open, 'panel-section__chevron--end': !$slots.end && (!summaryShown || !summary) }" aria-hidden="true" />
        </span>
        <span v-if="$slots.end" class="panel-section__end panel-section__end--live"><slot name="end" /></span>
      </span>
    </h3>
    <div v-if="open" :id="bodyId">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.panel-section + .panel-section {
  margin-top: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--line-soft);
}

.panel-section__heading {
  margin: 0;
}

.panel-section__heading--fixed {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
  font: var(--type-label);
  color: var(--muted);
  text-transform: lowercase;
}

.panel-section__end {
  margin-left: auto;
}

.panel-section__row--end {
  flex-wrap: wrap;
}

.panel-section__told {
  display: contents;
}

/* The chevron never wraps to a line without the summary. */
.panel-section__row--end .panel-section__told {
  display: inline-flex;
  gap: var(--space-8);
  align-items: center;
  min-width: 0;
}

.panel-section__end--live {
  pointer-events: auto;
}

.panel-section__header--closed .panel-section__label,
.panel-section__header--closed .panel-section__chevron {
  color: var(--accent-2);
}

/* The header button fills the row under its content, which lets presses through but the Info button's. */
.panel-section__heading--info {
  position: relative;
}

.panel-section__header--under {
  position: absolute;
  inset: 0;
}

.panel-section__row {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
  font: var(--type-label);
  color: var(--muted);
  text-transform: lowercase;
  pointer-events: none;
}

/* Only as wide as its words, so the Info button stands right after it. */
.panel-section__heading--fixed .panel-section__label--short,
.panel-section__row .panel-section__label--short {
  flex: 0 1 auto;
}

.panel-section__info {
  display: inline-flex;
  margin-left: calc(-1 * var(--space-4));
  pointer-events: auto;
}

.panel-section__summary--end,
.panel-section__chevron--end {
  margin-left: auto;
}

.panel-section__summary--end + .panel-section__chevron {
  margin-left: 0;
}

.panel-section__header {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  width: 100%;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
  font: var(--type-label);
  color: var(--muted);
  text-align: left;
  text-transform: lowercase;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

@media (hover: hover) {
  .panel-section__header:hover {
    background: var(--hover-fill);
  }
}

.panel-section__header:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.panel-section__label {
  flex: 1 1 auto;
}

.panel-section__summary {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font: var(--type-meta);
  text-overflow: ellipsis;
  text-transform: none;
  white-space: nowrap;
}

/* Never shortened: with no room beside the label a kept summary takes a line of its own. */
.panel-section__header--kept,
.panel-section__row--kept {
  flex-wrap: wrap;
}

.panel-section__summary--kept {
  flex: none;
}

/* The design system draws one chevron-left; right is it turned. */
.panel-section__chevron--closed {
  transform: rotate(180deg);
}
</style>
