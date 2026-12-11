<script setup lang="ts">
import { computed } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { fillBlanks } from '../../domain/fillBlanks'
import { signedValue } from '../../domain/formatNumber'
import { LIGHTING_SLIDERS } from '../../domain/lightingSliders'
import { useI18n } from '../../i18n/useI18n'
import IconButton from '../ui/IconButton.vue'

// The Lighting row (ConvertImage card DS-3, ticket 0908), on the Colors step. Its name in `control` takes the room and
// wraps; beside it the sun button that opens the Lighting sliders, and under the row a line naming those off 0.
const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const lighting = wizard.lighting
const words = computed(() => t.value.convertImage.wizard.lighting)
/** Whether the sliders show under the row. */
const open = defineModel<boolean>('open', { required: true })

/** "brightness +10 · contrast +18": the moved sliders only; none at 0. */
const moved = computed(() =>
  LIGHTING_SLIDERS.filter((name) => lighting.sliders.value[name] !== 0)
    .map((name) =>
      fillBlanks(words.value.moved, { slider: words.value[name].toLocaleLowerCase(locale.value), value: signedValue(lighting.sliders.value[name]) }),
    )
    .join(' · '),
)
</script>

<template>
  <div class="convert-lighting" data-testid="convert-lighting">
    <div class="convert-lighting__row">
      <span class="convert-lighting__name">{{ words.title }}</span>
      <IconButton
        icon="sun"
        :icon-size="18"
        :label="words.more"
        :tooltip="true"
        :class="{ 'convert-lighting__more--open': open }"
        :aria-expanded="open"
        data-testid="convert-lighting-more"
        @click="open = !open"
      />
    </div>
    <p v-if="moved" class="convert-lighting__moved" data-testid="convert-lighting-moved">{{ moved }}</p>
  </div>
</template>

<style scoped>
/* 10 under the picture row: the section's 8 and 2 (DS-3). */
.convert-lighting {
  margin-top: var(--space-2);
}

.convert-lighting__row {
  display: flex;
  align-items: center;
  gap: var(--space-10);
  min-height: var(--control-height);
}

.convert-lighting__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  font: var(--type-control);
  color: var(--ink);
}

/* Touch (ticket 0962): the row is `touch-target` tall, so the sun's pad stays in it. */
@media (pointer: coarse) {
  .convert-lighting__row {
    min-height: var(--touch-target);
  }
}

/* 2 under the row, wrapping (DS-3). */
.convert-lighting__moved {
  margin: var(--space-2) 0 0;
  overflow-wrap: anywhere;
  font: var(--type-meta-small);
  color: var(--muted);
}

/* The sun while its sliders are open: ink fill, canvas icon. */
.convert-lighting :deep(.convert-lighting__more--open.icon-btn) {
  color: var(--canvas);
  background: var(--ink);
  border-color: var(--ink);
}
</style>
