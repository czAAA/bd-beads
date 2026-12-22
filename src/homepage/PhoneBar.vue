<script setup lang="ts">
import { computed } from 'vue'
import StepPhoneBar from '../components/canvas/StepPhoneBar.vue'
import { useI18n } from '../i18n/useI18n'
import { stepName, type HomepageSection } from './sections'

// The page gives the way in, so it is the strip's own action.
const props = defineProps<{
  /** From 0. */
  section: number
  /** The shown one's step name, or its heading, names it. */
  sections: readonly Pick<HomepageSection, 'id' | 'heading' | 'step'>[]
}>()
const emit = defineEmits<{ go: [section: number] }>()
const { t } = useI18n()

const steps = computed(() => props.sections.map((entry) => ({ id: entry.id, label: stepName(entry) })))
</script>

<template>
  <StepPhoneBar
    :step="section"
    :steps="steps"
    :label="t.homepage.sections.label"
    :back-label="t.homepage.sections.back"
    :next-label="t.homepage.sections.next"
    :first-body="t.homepage.sections.firstBody"
    :last-body="t.homepage.sections.lastBody"
    @go="emit('go', $event)"
  >
    <slot />
  </StepPhoneBar>
</template>
