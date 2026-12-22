<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useI18n } from '../../i18n/useI18n'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import MarginColorChoices from './MarginColorChoices.vue'
import type { FrameActions } from './frameActions'

// Picking applies at once and leaves it open.
const props = defineProps<{
  /** The button's own press toggles the popover. */
  anchor: HTMLElement | undefined
  /** The margin's Auto follows this Project's Canvas's Background. */
  project: Project
  /** Its Background is the second row. */
  frame: FrameId
  actions: FrameActions
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
const anchorEl = ref<HTMLElement>()
const anchored = useAnchoredPosition(anchorEl, rootEl, () => 'end')

useOverlayLayer({
  isOpen: () => true,
  root: () => rootEl.value,
  close: () => {
    emit('close')
    props.anchor?.focus({ preventScroll: true })
  },
  onOutsidePress: () => emit('close'),
  isOpener: (target) => props.anchor?.contains(target) ?? false,
})

onMounted(async () => {
  anchorEl.value = props.anchor
  await nextTick()
  anchored.follow()
  rootEl.value?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus({ preventScroll: true })
})
</script>

<template>
  <div ref="rootEl" class="margin-color-popover anchored-popup" popover="manual" :style="anchored.style.value" role="dialog" :aria-label="t.frame.margin.colorLabel" data-testid="margin-color-popover">
    <MarginColorChoices :project="project" :frame="frame" :actions="actions" />
  </div>
</template>

<style scoped>
.margin-color-popover {
  --swatch-gap: var(--overlay-fill);
  position: fixed;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  box-sizing: border-box;
  padding: var(--space-12);
  pointer-events: auto;
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}
</style>
