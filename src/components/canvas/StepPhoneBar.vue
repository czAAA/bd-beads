<script setup lang="ts">
import { computed } from 'vue'
import IconButton from '../ui/IconButton.vue'

// The phone's bar of steps (tickets 0827, 1410; Homepage card): the step's name, a segment per step and the counter over
// ↑, the slot (the Homepage's way in) and ↓, as Back and Next. The Homepage's sections and an Academy article's
// headings both fill it.
const props = defineProps<{
  /** The step shown, from 0. */
  step: number
  /** In order; each one's `label` names it. */
  steps: readonly { id: string; label: string }[]
  /** The bar's accessible name, and the track's. */
  label: string
  backLabel: string
  nextLabel: string
  /** Why ↑ is off on the first step, and ↓ on the last. */
  firstBody: string
  lastBody: string
}>()
const emit = defineEmits<{ go: [step: number] }>()

const last = computed(() => props.steps.length - 1)
const current = computed(() => props.steps[props.step]?.label ?? '')
</script>

<template>
  <nav class="phone-bar" :aria-label="label" data-testid="phone-bar">
    <div class="phone-bar__where">
      <p class="phone-bar__name" data-testid="phone-bar-name">{{ current }}</p>
      <span
        class="phone-bar__segments"
        role="progressbar"
        :aria-label="label"
        aria-valuemin="1"
        :aria-valuemax="steps.length"
        :aria-valuenow="step + 1"
        :aria-valuetext="`${step + 1}/${steps.length} · ${current}`"
        data-testid="phone-bar-track"
      >
        <span
          v-for="(entry, index) in steps"
          :key="entry.id"
          class="phone-bar__segment"
          :class="{ 'phone-bar__segment--reached': index <= step }"
          data-testid="phone-bar-segment"
        />
      </span>
      <p class="phone-bar__counter" aria-hidden="true" data-testid="phone-bar-counter">{{ step + 1 }}/{{ steps.length }}</p>
    </div>
    <div class="phone-bar__moves">
      <IconButton
        variant="box"
        icon="arrow-up"
        :icon-size="22"
        :label="backLabel"
        tooltip
        :disabled="step === 0"
        :disabled-body="firstBody"
        data-testid="phone-bar-back"
        @click="emit('go', step - 1)"
      />
      <slot />
      <IconButton
        variant="box"
        icon="arrow-down"
        :icon-size="22"
        :label="nextLabel"
        tooltip
        :disabled="step === last"
        :disabled-body="lastBody"
        data-testid="phone-bar-next"
        @click="emit('go', step + 1)"
      />
    </div>
  </nav>
</template>

<style scoped>
/* At the box's foot: `box`, a hairline on top, two rows 10px apart, clear of the screen's bottom inset. */
.phone-bar {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-10);
  padding: var(--space-10) var(--space-12) calc(var(--space-12) + env(safe-area-inset-bottom, 0px));
  background: var(--box);
  border-top: 1px solid var(--line);
  container-type: inline-size;
}

.phone-bar__where {
  display: flex;
  align-items: center;
  gap: var(--space-10);
  min-width: 0;
}

.phone-bar__name {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font: var(--type-label);
  color: var(--ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.phone-bar__segments {
  display: flex;
  flex: 1 1 auto;
  gap: var(--space-4);
  min-width: var(--space-32);
}

.phone-bar__segment {
  flex: 1 1 0;
  height: var(--phone-bar-segment);
  background: var(--track);
  border-radius: var(--radius-full);
}

.phone-bar__segment--reached {
  background: var(--accent);
}

.phone-bar__counter {
  flex: none;
  margin: 0;
  font: var(--type-meta-small);
  color: var(--muted);
}

/* ↑, the way in and ↓, all 48px tall; the way in takes what the two squares leave. */
.phone-bar__moves {
  display: grid;
  grid-template-columns: var(--phone-bar-button) minmax(0, 1fr) var(--phone-bar-button);
  gap: var(--space-8);
}

/* With the browser's text so large that the bar is under 14rem wide (a phone at 200%, ticket 0941), the way in takes
 * the whole first row and ↑ and ↓ share the second. */
@container (max-width: 14rem) {
  .phone-bar__moves {
    grid-template-columns: 1fr 1fr;
  }

  /* The slot's content comes from the page using the bar, so it carries that page's scope, not this bar's. */
  .phone-bar__moves > :deep(:not(.icon-btn-wrap)) {
    grid-column: 1 / -1;
    grid-row: 1;
  }

  .phone-bar__moves :deep(.icon-btn) {
    width: 100%;
  }
}

.phone-bar__moves :deep(.icon-btn) {
  width: var(--phone-bar-button);
  height: var(--phone-bar-button);
}

/* At an end the square is only an outline, its arrow faint. */
.phone-bar__moves :deep(.icon-btn[aria-disabled='true']) {
  color: var(--faint);
  background: none;
  border-color: var(--line);
}

.phone-bar__moves > :deep(.app-button),
.phone-bar__moves > :deep(.app-button-wrap) {
  min-width: 0;
}

/* A long language's way in takes two lines rather than run out of the button. */
.phone-bar__moves :deep(.app-button) {
  width: 100%;
  height: var(--phone-bar-button);
  font: var(--type-title);
  line-height: var(--space-20);
  text-align: center;
  white-space: normal;
  text-wrap: balance;
}
</style>
