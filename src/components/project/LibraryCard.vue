<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import type { IconName } from '../ui/icons'

// A button; a label for the file input in its slot when given `htmlFor`.
defineProps<{
  icon: IconName
  name: string
  detail: string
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
