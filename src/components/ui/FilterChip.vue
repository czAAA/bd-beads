<script setup lang="ts">
// A filter chip (ticket 1333; FilterChip card): a pill that narrows a list to what it names, pressed while it does. The
// library's Technique filter, the Activity map's years and its picked day; the caller groups them and sets the press.
defineProps<{
  pressed: boolean
}>()
</script>

<template>
  <button type="button" class="ui-control filter-chip" :aria-pressed="pressed"><slot /></button>
</template>

<style scoped>
/* `meta` in `ink`, padding 2 10, a 1px `line-strong` edge, `radius-full`; pressed `accent-strong` on `elevated`, `accent` edge. */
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
