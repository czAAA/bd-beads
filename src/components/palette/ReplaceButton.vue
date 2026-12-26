<script setup lang="ts">
import IconButton from '../ui/IconButton.vue'

defineProps<{
  label: string
  open: boolean
}>()

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <IconButton
    variant="plain"
    icon="replace-color"
    :label="label"
    tooltip
    :aria-expanded="open"
    :class="{ 'replace-button--on': open }"
    data-testid="color-used-replace"
    @click="emit('click', $event)"
  />
</template>

<style scoped>
:deep(.replace-button--on) {
  color: var(--canvas);
  background: var(--ink);
}

/* On the ink fill the ring is the surface color, inside the edge. */
:deep(.replace-button--on:focus-visible) {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}
</style>
