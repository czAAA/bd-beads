<script setup lang="ts">
import AppIcon from '../components/ui/AppIcon.vue'
import type { IconName } from '../components/ui/icons'

// A row's action comes from its `action-<id>` slot.
defineProps<{
  rows: readonly { id: string; icon: IconName; name: string; text: string }[]
  /** The list is `<testid>`'s, each row `<rowTestid>-<id>`. */
  testid: string
  rowTestid: string
}>()
</script>

<template>
  <ul class="grouped-list" :data-testid="testid">
    <li v-for="row in rows" :key="row.id" class="grouped-list__row" :data-testid="`${rowTestid}-${row.id}`">
      <span class="grouped-list__tile"><AppIcon :name="row.icon" :size="18" /></span>
      <span class="grouped-list__words">
        <span class="grouped-list__name">{{ row.name }}</span>
        <!-- The stop keeps a screen reader from running the name into its line. -->
        <span class="grouped-list__stop">. </span>
        <span class="grouped-list__line">{{ row.text }}</span>
      </span>
      <span v-if="$slots[`action-${row.id}`]" class="grouped-list__action"><slot :name="`action-${row.id}`" /></span>
    </li>
  </ul>
</template>

<style scoped>
.grouped-list {
  flex: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
  list-style: none;
  background: var(--panel);
  border: 1px solid var(--panel-rule);
  border-radius: var(--radius-lg);
}

.grouped-list__row {
  display: grid;
  grid-template-columns: var(--grouped-tile) minmax(0, 1fr);
  column-gap: var(--space-12);
  align-items: center;
  padding: var(--space-12) var(--space-14);
}

.grouped-list__row + .grouped-list__row {
  border-top: 1px solid var(--panel-rule);
}

.grouped-list__tile {
  display: grid;
  place-items: center;
  width: var(--grouped-tile);
  height: var(--grouped-tile);
  color: var(--accent-strong);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border-radius: var(--radius-md);
}

.grouped-list__words {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.grouped-list__name {
  font: var(--type-grouped-name);
  color: var(--ink);
}

.grouped-list__stop {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.grouped-list__line {
  font: var(--type-body);
  color: var(--body);
}

/* On narrow phones under the whole row, so a long one ("Открытый исходный код") keeps to it. */
.grouped-list__action {
  display: flex;
  grid-column: 2;
  margin-top: var(--space-6);
}

@container homepage (max-width: 356px) {
  .grouped-list__action {
    grid-column: 1 / -1;
    margin-inline: calc(-1 * var(--space-2));
  }
}
</style>
