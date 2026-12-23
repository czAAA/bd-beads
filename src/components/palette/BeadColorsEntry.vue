<script setup lang="ts">
import { computed } from 'vue'
import type { Bead } from '../../domain/beads'
import { beadLabel } from '../../domain/beads'
import type { MeasuredColorSource } from '../../domain/colorCatalog'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadColorsNote } from '../../i18n/measuredColorWords'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'

// The button is the same size open or closed, so a second press in the same place closes the list.
const props = defineProps<{
  bead: Bead | undefined
  open: boolean
  testid: string
  measuredFrom?: MeasuredColorSource
  removable?: boolean
  /** In the colour popover, which grows upward. */
  opensAbove?: boolean
}>()
defineEmits<{ toggle: [] }>()

const { t } = useI18n()
const words = computed(() => t.value.palette.beadColors)
const name = computed(() => fillBlanks(words.value.open, { bead: props.bead ? beadLabel(props.bead) : '' }))
const chevron = computed(() => {
  const towardList = props.opensAbove ? 'chevron-up' : 'chevron-down'
  const awayFromList = props.opensAbove ? 'chevron-down' : 'chevron-up'
  return props.open ? awayFromList : towardList
})
const note = computed(() => [beadColorsNote(t.value, props.measuredFrom), ...(props.removable ? [words.value.removeNote] : [])].join(' '))
</script>

<template>
  <div class="bead-colors-entry">
    <AppButton class="bead-colors-entry__button" variant="in-box" size="sm" :trailing-icon="chevron" :aria-expanded="open" :data-testid="testid" @click="$emit('toggle')">
      {{ name }}
    </AppButton>
    <InfoTooltipButton v-if="open" :label="words.info" :body="note" data-testid="bead-colors-info" />
  </div>
</template>

<style scoped>
/* Where the row has no room for the Info button beside this one, that goes under it. */
.bead-colors-entry {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-self: flex-start;
  gap: var(--space-4);
  max-width: 100%;
}

.bead-colors-entry__button {
  flex: none;
}
</style>
