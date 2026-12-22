<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import StepBar from '../components/canvas/StepBar.vue'
import StepPhoneBar from '../components/canvas/StepPhoneBar.vue'
import { useElementSize } from '../composables/ui/useElementSize'
import { useMediaQuery } from '../composables/ui/useMediaQuery'
import { fillBlanks } from '../domain/fillBlanks'
import { useI18n } from '../i18n/useI18n'
import type { OutlineEntry } from './articlePage'

// It says its height, for the page to leave room under its last words.
const props = defineProps<{
  steps: readonly OutlineEntry[]
  /** From 0. */
  step: number
  /** A fraction, among the headings. */
  position: number
}>()
const emit = defineEmits<{ go: [step: number]; size: [height: number] }>()
const { t } = useI18n()

/** As the bar's own CSS has it (30rem); the dots don't fit a phone. */
const phone = useMediaQuery('(max-width: 30rem)')
const rootEl = ref<HTMLElement>()
const size = useElementSize(rootEl, { box: 'border-box' })
watch(size.height, (height) => emit('size', height), { immediate: true })
const named = computed(() => props.steps.map((entry) => ({ id: entry.id, label: entry.title })))
const labels = computed(() => t.value.homepage.sections)
</script>

<template>
  <div ref="rootEl" class="article-step-bar" data-testid="academy-step-fixed">
    <StepPhoneBar
      v-if="phone"
      :step="step"
      :steps="named"
      :label="labels.label"
      :back-label="labels.back"
      :next-label="labels.next"
      :first-body="labels.firstBody"
      :last-body="labels.lastBody"
      @go="emit('go', $event)"
    />
    <StepBar
      v-else
      plain
      role="navigation"
      :aria-label="labels.label"
      :step="step"
      :position="position"
      :steps="named"
      :track-label="labels.label"
      :go-to="(heading) => fillBlanks(labels.goTo, { section: heading })"
      :back-label="labels.back"
      :next-label="labels.next"
      :first-body="labels.firstBody"
      :last-body="labels.lastBody"
      testid="academy-step"
      @go="emit('go', $event)"
    />
  </div>
</template>

<style scoped>
/* Above the iPad's home indicator. */
.article-step-bar {
  --bar-bottom-inset: env(safe-area-inset-bottom, 0px);

  position: fixed;
  inset: auto 0 0;
  z-index: var(--z-chrome);
  background: var(--box);
}
</style>
