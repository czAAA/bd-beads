<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import ConvertGridDemoBox from './ConvertGridDemoBox.vue'

// Grid's Step info demo (ConvertImage card, Step info, 3C; ticket 1388): it plays once each time the dialog opens and
// Play again plays it from the start. Under reduced motion nothing plays: its two stills stand side by side.
const { t } = useI18n()
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
const words = computed(() => t.value.convertImage.wizard.stepInfo)
/** Each Play again is a new box, so the demo runs again from its first frame. */
const run = ref(0)
</script>

<template>
  <div v-if="reduced" class="grid-demo-stills">
    <ConvertGridDemoBox look="loupe" />
    <ConvertGridDemoBox look="whole" />
  </div>
  <div v-else class="grid-demo-play">
    <ConvertGridDemoBox :key="run" look="play" />
    <AppButton variant="secondary" size="sm" class="grid-demo-play__again" data-testid="convert-grid-demo-again" @click="run++">{{ words.playAgain }}</AppButton>
  </div>
</template>

<style scoped>
.grid-demo-stills {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-8);
}

.grid-demo-play {
  position: relative;
}

.grid-demo-play__again {
  position: absolute;
  top: var(--space-8);
  right: var(--space-8);
}
</style>
