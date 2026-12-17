<script setup lang="ts">
import AppIcon from './AppIcon.vue'

/** A tick a person sets for a choice read later, not acted on at once (Checkbox card, ticket 1388; first use: the Info
 * dialog's "Don't show again"). A setting that acts at once is an AppSwitch. A native checkbox lies under the drawn box,
 * so the label, Space and screen readers work as they always do; the whole row is its target. */
defineProps<{ label: string }>()
const ticked = defineModel<boolean>({ required: true })
</script>

<template>
  <!-- Its words wrap under themselves where the row is narrow (Checkbox card): a phone's footer in Russian. -->
  <label class="app-checkbox" data-wrap-ok>
    <input v-model="ticked" type="checkbox" class="app-checkbox__input" />
    <span class="app-checkbox__box" aria-hidden="true"><AppIcon name="check" :size="14" class="app-checkbox__check" /></span>
    <span class="app-checkbox__label">{{ label }}</span>
  </label>
</template>

<style scoped>
.app-checkbox {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--space-24);
  font: var(--type-control);
  color: var(--ink);
  cursor: pointer;
  user-select: none;
}

@media (pointer: coarse) {
  .app-checkbox {
    min-height: var(--touch-target);
  }
}

/* The native box, unseen over the drawn one: it takes the focus, the press and the reading. */
.app-checkbox__input {
  position: absolute;
  width: var(--checkbox-size);
  height: var(--checkbox-size);
  margin: 0;
  opacity: 0;
  cursor: inherit;
}

.app-checkbox__box {
  display: grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: var(--checkbox-size);
  height: var(--checkbox-size);
  color: var(--on-accent);
  border: var(--checkbox-line) solid var(--line-strong);
  border-radius: var(--radius-xs);
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    border-color var(--duration-fast) var(--ease-standard);
}

.app-checkbox__check {
  opacity: 0;
  transition: opacity var(--duration-fast) var(--ease-standard);
}

.app-checkbox__input:checked + .app-checkbox__box {
  background: var(--accent);
  border-color: var(--accent);
}

.app-checkbox__input:checked + .app-checkbox__box .app-checkbox__check {
  opacity: 1;
}

@media (hover: hover) {
  .app-checkbox:hover .app-checkbox__input:not(:checked) + .app-checkbox__box {
    background: var(--hover-fill);
  }
}

/* The ring stands just outside the box, clear of its fill, ticked or not. */
.app-checkbox__input:focus-visible + .app-checkbox__box {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--space-2);
}

/* Its words wrap under themselves, never under the box. */
.app-checkbox__label {
  min-width: 0;
}

:root[data-theme='contrast'] .app-checkbox__box {
  border-width: var(--border-emphasis);
}

@media (forced-colors: active) {
  .app-checkbox__box {
    border-color: ButtonText;
  }

  .app-checkbox__input:checked + .app-checkbox__box {
    color: HighlightText;
    background: Highlight;
    border-color: Highlight;
  }
}
</style>
