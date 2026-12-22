<script setup lang="ts">
import { computed } from 'vue'

const SHOWN_WITHIN = 10

/** Past the limit it is a longer name that came in with a file. */
const props = defineProps<{ length: number; max: number }>()
const shown = computed(() => props.length >= props.max - SHOWN_WITHIN)
</script>

<template>
  <span v-if="shown" class="field-counter" :class="{ 'field-counter--over': length > max }" data-testid="field-counter">{{ length }}/{{ max }}</span>
</template>

<style scoped>
.field-counter {
  font: var(--type-meta);
  color: var(--muted);
}

.field-counter--over {
  color: var(--danger);
}
</style>
