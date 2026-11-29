<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import LoadingBeads from './LoadingBeads.vue'
import { loadingDelayMs } from '../../composables/ui/loadingDelay'

/** A wait (ticket 158): nothing for the first `loading-delay` (300ms) so fast work never flashes, then beads or a
 * progress track. */
defineProps<{ text: string; share?: number; compact?: boolean; /** A quieter second line under the text (the file being read, ticket 0896). */ detail?: string }>()

const shown = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  timer = setTimeout(() => (shown.value = true), loadingDelayMs())
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div v-if="shown" class="loading" :class="{ 'loading--compact': compact }" role="status" data-testid="loading">
    <LoadingBeads v-if="share === undefined" :compact="compact" />
    <span v-else class="loading__track" aria-hidden="true">
      <i class="loading__fill" :style="{ width: `${Math.round(share * 100)}%` }" />
    </span>
    <span class="loading__text">{{ text }}</span>
    <span v-if="detail" class="loading__detail" data-user-text>{{ detail }}</span>
  </div>
</template>

<style scoped>
.loading__detail {
  margin-top: calc(-1 * var(--space-8));
  font: var(--type-meta);
  color: var(--muted);
  overflow-wrap: anywhere;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-12);
  padding: var(--space-24);
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--body);
  text-align: center;
}

.loading--compact {
  flex-direction: row;
  gap: var(--space-8);
  padding: 0;
  text-align: left;
}

.loading__track {
  display: block;
  width: calc(var(--tooltip-wide) - var(--space-24));
  height: var(--track-height);
  overflow: hidden;
  background: var(--track);
  border-radius: var(--radius-full);
}

.loading__fill {
  display: block;
  height: 100%;
  background: var(--track-fill);
}
</style>
