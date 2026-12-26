<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useChipPopover } from '../../composables/canvas/useChipPopover'
import { useShellScope } from '../../composables/ui/shellScope'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import FrameSizeSection from './FrameSizeSection.vue'
import { frameSizeWords } from './frameEstimate'
import { closingBeforeQuestions, type FrameActions } from './frameActions'

// The size in the expanded sheet's top line, with a mouse: the size fields in a popover under it.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
}>()

const teleportTo = useShellScope().teleportTo
const { t, locale } = useI18n()
const size = computed(() => frameSizeWords(t.value, locale.value, props.project, props.frame))

const rootEl = ref<HTMLElement>()
const popupEl = ref<HTMLElement>()
const { open, style, close, toggle } = useChipPopover(rootEl, popupEl, () => 'below')
const popoverActions = closingBeforeQuestions(props.actions, () => close())
// Held steppers settle into their one Undo step as the fields go.
watch(open, (shown) => shown || props.actions.settleSettings())
onBeforeUnmount(() => open.value && props.actions.settleSettings())
</script>

<template>
  <span ref="rootEl" class="margin-size-part">
    <AppButton variant="text" class="margin-chip" :expanded="open" aria-haspopup="dialog" :aria-label="`${t.frame.sizeHeading}: ${size}`" data-testid="margin-size-edit" @click="toggle">
      <span data-testid="margin-size">{{ size }}</span>
    </AppButton>
    <Teleport v-if="open" :to="teleportTo">
      <div ref="popupEl" class="margin-size-part__popover anchored-popup" popover="manual" :style="style" role="dialog" :aria-label="t.frame.sizeHeading" data-testid="margin-size-popover">
        <FrameSizeSection :project="project" :frame="frame" :actions="popoverActions" />
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.margin-size-part {
  display: inline-flex;
}

.margin-size-part__popover {
  position: fixed;
  z-index: var(--z-popover);
  box-sizing: border-box;
  width: min(var(--frame-popover-width), 100vw - 2 * var(--frame-panel-gap));
  max-height: calc(100dvh - 2 * var(--touch-target) - var(--space-24));
  padding: var(--space-12);
  overflow-y: auto;
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

:root[data-theme='contrast'] .margin-size-part__popover {
  border-width: var(--border-emphasis);
  box-shadow: none;
}
</style>
