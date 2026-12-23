<script setup lang="ts">
import { provide, ref, watch } from 'vue'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { usePillPopoverPlacement } from '../../composables/tools/usePillPopoverPlacement'
import type { PillPosition } from '../../domain/toolPill'
import { useI18n } from '../../i18n/useI18n'
import { PICK_CLOSE } from '../shell/pickContext'
import ColorPopoverBody from './ColorPopoverBody.vue'

const props = defineProps<{
  tile: HTMLElement | undefined
  pill: HTMLElement | undefined
  position: PillPosition
  colorHex?: string
  colorName?: string
  selectedColorId?: string
  customColor?: string
  focusSwatch?: boolean
}>()

const emit = defineEmits<{
  close: []
  'select-color': [colorId: string]
  'select-custom-color': [hex: string]
}>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
const editing = ref(false)

/** Focus that was inside goes back to the tile rather than dropping to the page with the popover. */
function close() {
  if (rootEl.value?.contains(document.activeElement)) props.tile?.focus()
  emit('close')
}

provide(PICK_CLOSE, close)
useOverlayLayer({
  isOpen: () => true,
  root: () => rootEl.value,
  close: () => (editing.value ? (editing.value = false) : close()),
  isOpener: (target) => props.tile?.contains(target) ?? false,
})

const style = usePillPopoverPlacement(rootEl, () => ({ tile: props.tile, pill: props.pill, position: props.position }))

// Focused once the popover is placed: until then it is hidden, and a hidden swatch cannot take focus.
if (props.focusSwatch) {
  const stop = watch(
    () => style.value.visibility,
    (hidden) => {
      if (hidden) return
      stop()
      rootEl.value?.querySelector<HTMLElement>('.palette-picker [tabindex="0"]')?.focus()
    },
    { flush: 'post' },
  )
}
</script>

<template>
  <div ref="rootEl" class="color-popover" :style="style" role="dialog" :aria-label="t.toolPill.popover" data-beside-anchor data-testid="color-popover">
    <ColorPopoverBody
      v-model:editing="editing"
      :color-hex="colorHex"
      :color-name="colorName"
      :selected-color-id="selectedColorId"
      :custom-color="customColor"
      @close="close"
      @select-color="(id) => emit('select-color', id)"
      @select-custom-color="(hex) => emit('select-custom-color', hex)"
    />
  </div>
</template>

<style scoped>
.color-popover {
  position: fixed;
  /* In the app shell, not the canvas box, so nothing there clips it or is drawn over it. */
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  box-sizing: border-box;
  width: min(var(--palette-popover-width), calc(100vw - 2 * var(--float-edge)));
  /* What opens inside it (the Custom color picker) scrolls when there is no room. */
  max-height: calc(100dvh - 2 * var(--float-edge));
  padding: var(--space-12) var(--space-14) var(--space-14);
  overflow-y: auto;
  /* A drag past the ends of its scroll must not carry on into the page. */
  overscroll-behavior: none;
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-xl);
  box-shadow: var(--elevation-3);
  animation: color-popover-in var(--duration-slow) var(--ease-out);
}

@keyframes color-popover-in {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}
</style>
