<script setup lang="ts">
// The three beads of the Loading card, swelling in turn in `accent`: alone in a wait, or beside the words of a busy
// button or row (`compact`). With reduced motion they stand still.
defineProps<{ compact?: boolean }>()
</script>

<template>
  <span class="loading-beads" :class="{ 'loading-beads--compact': compact }" aria-hidden="true" data-testid="loading-beads">
    <i class="loading__bead" /><i class="loading__bead" /><i class="loading__bead" />
  </span>
</template>

<style scoped>
.loading-beads {
  display: inline-flex;
  flex: none;
  gap: var(--space-8);
}

.loading-beads--compact {
  gap: var(--space-4);
}

.loading__bead {
  width: var(--swatch-dot);
  height: var(--swatch-dot);
  background: var(--accent);
  border-radius: var(--radius-full);
  animation: loading-swell 1.2s infinite ease-in-out;
}

.loading-beads--compact .loading__bead {
  width: var(--space-8);
  height: var(--space-8);
}

.loading__bead:nth-child(2) {
  animation-delay: 0.15s;
}

.loading__bead:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes loading-swell {
  0%,
  80%,
  100% {
    opacity: 0.45;
    transform: scale(0.55);
  }

  40% {
    opacity: 1;
    transform: scale(1);
  }
}

/* Reduced motion: the beads stand still. */
@media (prefers-reduced-motion: reduce) {
  .loading__bead {
    opacity: 0.8;
    animation: none;
  }
}
</style>
