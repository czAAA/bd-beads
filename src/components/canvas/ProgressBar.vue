<script setup lang="ts">
import { ref } from 'vue'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'

/** `plain`: for a page with no canvas box (an Academy article). */
defineProps<{ plain?: boolean }>()
const rootEl = ref<HTMLElement>()
// One Tab stop; ←/→ step along the bar's controls and stop at the ends (ADR 0075).
const roving = useRovingFocus(rootEl, { axis: () => 'horizontal', managesTabIndex: true })
</script>

<template>
  <div ref="rootEl" class="progress-bar no-page-pan" :class="{ 'progress-bar--plain': plain }" data-testid="progress-bar" @keydown="roving.onKeydown" @focusin="roving.onFocusin">
    <slot />
  </div>
</template>

<style scoped>
.progress-bar {
  container-type: inline-size;
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-12);
  box-sizing: border-box;
  /* --progress-height is the same rule for the Homepage's empty footer. Where the app shell runs the bar to the
     screen's bottom edge over a safe-area inset, it grows by the inset and keeps what it holds above it. */
  min-height: calc(var(--progress-height) + var(--bar-bottom-inset, 0px));
  padding: var(--bar-pad) var(--space-24) calc(var(--bar-pad) + var(--bar-bottom-inset, 0px));
  border: 1px solid color-mix(in srgb, var(--box-muted) 22%, transparent);
  border-bottom: 0;
  border-radius: 0 0 var(--canvas-box-radius) var(--canvas-box-radius);
}

.progress-bar--plain {
  border: 0;
  border-top: 1px solid var(--line);
  border-radius: 0;
}

/* The moves take a second row, so the bar wraps and is taller: --progress-height (controls.css), which things above
   follow. */
@media (max-width: 30rem) {
  .progress-bar {
    flex-wrap: wrap;
    align-content: center;
    gap: var(--space-4);
    padding-inline: var(--space-4);
  }
}
</style>
