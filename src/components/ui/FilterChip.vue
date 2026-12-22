<script setup lang="ts">
// The caller groups the chips and sets the press.
defineProps<{
  pressed: boolean
}>()
</script>

<template>
  <button type="button" class="ui-control filter-chip" :aria-pressed="pressed"><slot /></button>
</template>

<style scoped>
.filter-chip {
  box-sizing: border-box;
  padding: var(--space-2) var(--space-10);
  font: var(--type-meta);
  color: var(--ink);
  background: none;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
  cursor: pointer;
}

.filter-chip[aria-pressed='true'] {
  color: var(--accent-strong);
  background: var(--elevated);
  border-color: var(--accent);
}

@media (hover: hover) {
  .filter-chip[aria-pressed='false']:hover {
    background: var(--hover-fill);
  }
}
</style>
