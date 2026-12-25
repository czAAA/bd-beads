<script setup lang="ts">
import { computed } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useConvertResultLine } from '../../composables/import/useConvertResultLine'
import { useI18n } from '../../i18n/useI18n'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'

const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const { parts, beadsNeeded, weightInfo, heard } = useConvertResultLine()
</script>

<template>
  <div class="convert-result" role="region" :aria-label="words.resultLabel" data-testid="convert-foot">
    <p v-if="parts" class="convert-result__line" aria-hidden="true" data-testid="convert-result">
      <template v-for="(part, at) in parts" :key="at">
        <b v-if="part.value">{{ part.text }}</b>
        <template v-else>{{ part.text }}</template>
      </template>
    </p>
    <p v-else class="convert-result__line convert-result__line--muted" data-testid="convert-result-none">
      {{ wizard.reading.value ? words.readingLine : words.steps.noPicture }}
    </p>
    <div v-if="beadsNeeded" class="convert-result__beads">
      <p class="convert-result__line convert-result__line--muted" aria-hidden="true" data-testid="convert-result-beads">{{ beadsNeeded }}</p>
      <InfoTooltipButton v-if="weightInfo" :label="t.quantities.weightInfoLabel" :body="weightInfo" data-testid="convert-result-weight-info" />
    </div>
    <p class="convert-result__heard" role="status" data-testid="convert-result-heard">{{ heard }}</p>
  </div>
</template>

<style scoped>
.convert-result {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-14) var(--space-20) var(--space-20);
  border-top: 1px solid var(--line-soft);
}

.convert-result__line {
  margin: 0;
  font: var(--type-meta);
  color: var(--body);
  overflow-wrap: anywhere;
}

.convert-result__line b {
  font-weight: 500;
  color: var(--ink);
}

.convert-result__line--muted {
  color: var(--muted);
}

.convert-result__beads {
  display: flex;
  gap: var(--space-4);
  align-items: center;
}

.convert-result__heard {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
