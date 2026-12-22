<script setup lang="ts">
import { letterInk } from '../../rendering/beadLook'

defineProps<{
  hex: string
  /** "?" for a color with none, as the Word chart does. */
  letter?: string
}>()
</script>

<template>
  <span class="letter-disc" :style="{ background: hex, color: letterInk(hex) }">{{ letter ?? '?' }}</span>
</template>

<style scoped>
.letter-disc {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--margin-legend-disc);
  height: var(--margin-legend-disc);
  font: var(--margin-legend-letter);
  border-radius: var(--radius-full);
  box-shadow: 0 0 0 1px var(--swatch-edge);
}
</style>
