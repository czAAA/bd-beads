<script setup lang="ts">
import { computed } from 'vue'
import { stepInfoOf } from '../../composables/import/convertStepInfo'
import type { StepInfoAsked } from '../../composables/import/useConvertStepInfo'
import { useHelpDevice } from '../../composables/ui/useKeyHints'
import { useI18n } from '../../i18n/useI18n'
import InfoDialog from '../ui/InfoDialog.vue'
import ConvertGridDemo from './ConvertGridDemo.vue'

// A converter step's Step info (ConvertImage card, Step info; ticket 1388): the Info dialog with the step's overview and
// its sections' texts. Grid's, off the Canvas, opens on its demo; opened by itself it offers "Don't show again".
const props = defineProps<{ asked: StepInfoAsked }>()
const emit = defineEmits<{ close: [dontShowAgain: boolean] }>()

const { t } = useI18n()
const help = useHelpDevice()
const words = computed(() => t.value.convertImage.wizard)
const info = computed(() =>
  stepInfoOf(words.value, props.asked.step, { onCanvas: props.asked.onCanvas, touch: help.device.value === 'touch', pasteKey: help.modKey('V') }),
)
</script>

<template>
  <InfoDialog
    :title="info.title"
    :overview="info.overview"
    :entries="info.entries"
    :dont-show-again="asked.auto ? words.stepInfo.dontShowAgain : undefined"
    data-testid="convert-step-info-dialog"
    @close="emit('close', $event)"
  >
    <template v-if="asked.step === 'grid' && !asked.onCanvas" #demo>
      <ConvertGridDemo />
    </template>
  </InfoDialog>
</template>
