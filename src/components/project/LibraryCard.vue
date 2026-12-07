<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import type { IconName } from '../ui/icons'

// One of an empty library's three cards (ticket 1314, 1333; ProjectsLibrary card): the accent dot with its icon, the
// action's name and a line under it. A button; a label for the file input in its slot when given `htmlFor` (Import file).
defineProps<{
  icon: IconName
  name: string
  detail: string
  /** The file input this card is the label of, which sits in its slot. */
  htmlFor?: string
}>()
</script>

<template>
  <component :is="htmlFor ? 'label' : 'button'" :type="htmlFor ? undefined : 'button'" :for="htmlFor" :class="['library-card', { 'ui-control': !htmlFor }]" data-wrap-ok>
    <slot />
    <span class="library-card__icon" aria-hidden="true"><AppIcon :name="icon" :size="20" /></span>
    <span class="library-card__name">{{ name }}</span>
    <span class="library-card__detail">{{ detail }}</span>
  </component>
</template>

<style scoped>
/* `elevated`, 1px `line-strong`, `radius-lg`, padding 16, filling its cell of the cards' grid. */
.library-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-8);
  box-sizing: border-box;
  height: 100%;
  padding: var(--space-16);
  color: var(--ink);
  text-align: left;
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  cursor: pointer;
}

/* A label shows its hidden input's keyboard focus as a button shows its own. */
.library-card:has(:focus-visible) {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.library-card__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--library-dot-size);
  height: var(--library-dot-size);
  color: var(--on-accent);
  background: var(--accent);
  border-radius: var(--radius-full);
}

.library-card__name {
  font: var(--type-control);
}

.library-card__detail {
  font: var(--type-small);
  color: var(--muted);
}

@media (hover: hover) {
  .library-card:hover {
    border-color: var(--muted);
  }
}
</style>
