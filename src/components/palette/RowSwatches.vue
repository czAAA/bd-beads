<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import { markOn } from '../ui/swatchMark'

// A listed color's swatch with its Swatch letter; once Replace color has another, From becomes.
defineProps<{
  hex: string
  letter?: string
  became?: string
  becameLetter?: string
}>()
</script>

<template>
  <span class="row-swatches__swatch" :class="`row-swatches__swatch--${markOn(hex)}`" :style="{ backgroundColor: hex }" aria-hidden="true">{{ letter }}</span>
  <template v-if="became">
    <AppIcon class="row-swatches__arrow" name="arrow-down" :size="12" />
    <span class="row-swatches__swatch" :class="`row-swatches__swatch--${markOn(became)}`" :style="{ backgroundColor: became }" aria-hidden="true" data-testid="color-used-became">{{ becameLetter }}</span>
  </template>
</template>

<style scoped>
.row-swatches__swatch {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--found-swatch);
  height: var(--found-swatch);
  font: var(--swatch-letter);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.row-swatches__swatch--dark {
  color: var(--swatch-mark-dark);
}

.row-swatches__swatch--light {
  color: var(--swatch-mark-light);
}

.row-swatches__arrow {
  flex: none;
  margin-inline: var(--swatch-arrow-inset, 0);
  color: var(--muted);
  transform: rotate(-90deg);
}
</style>
