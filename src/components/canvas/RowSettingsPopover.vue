<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useShellScope } from '../../composables/ui/shellScope'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppSwitch from '../ui/AppSwitch.vue'

// The Row progress settings list (MarginSheet card, tickets 0973, 1251, 1292): Show row marks, Row highlight's Switch
// named by its words, and Reset progress. Escape or a press outside closes it and nothing changes.
const props = defineProps<{
  /** The button it hangs from: its own press toggles the list. */
  anchor: HTMLElement | undefined
  /** Whether a row is done, so there is progress to reset. */
  canReset: boolean
  /** Whether the Canvas draws the Row progress marks. */
  rowHighlight: boolean
  /** The prefix of its test ids. */
  testid: string
}>()
const emit = defineEmits<{
  close: []
  'toggle-row-highlight': []
  /** Reset progress, which asks first (ticket 455). */
  reset: []
}>()

const { t } = useI18n()
/** Out of the bar, into the shell's popover layer, so the bar's one Tab stop (ADR 0075) doesn't take its buttons in; it
 * stays where it is with no shell round it (a component test). */
const teleportTo = useShellScope().teleportTo
const inShell = document.querySelector(teleportTo) !== null
const rootEl = ref<HTMLElement>()
const anchorEl = ref<HTMLElement>()
const anchored = useAnchoredPosition(anchorEl, rootEl, () => 'start', () => 'above')

function close() {
  emit('close')
  props.anchor?.focus({ preventScroll: true })
}

useOverlayLayer({
  isOpen: () => true,
  root: () => rootEl.value,
  close,
  onOutsidePress: () => emit('close'),
  isOpener: (target) => props.anchor?.contains(target) ?? false,
})

onMounted(async () => {
  anchorEl.value = props.anchor
  await nextTick()
  anchored.follow()
  rootEl.value?.querySelector<HTMLElement>('[role="switch"]')?.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport :to="teleportTo" :disabled="!inShell">
  <div
    ref="rootEl"
    class="row-settings anchored-popup"
    popover="manual"
    :style="anchored.style.value"
    role="dialog"
    :aria-label="t.rowProgress.settingsButton"
    :data-testid="`${testid}-settings-list`"
  >
    <label class="row-settings__marks">
      <span>{{ t.rowProgress.showRowMarks }}</span>
      <AppSwitch
        :model-value="rowHighlight"
        :label="t.rowProgress.showRowMarks"
        :data-testid="`${testid}-row-marks`"
        @update:model-value="emit('toggle-row-highlight')"
      />
    </label>
    <span class="row-settings__rule" aria-hidden="true" />
    <!-- Reset progress asks first, so it only closes the list; it is off until a row is done. -->
    <AppButton
      variant="text"
      class="row-settings__reset"
      icon="reset"
      :label="t.rowProgress.resetButton"
      :disabled="!canReset"
      :disabled-body="t.tooltips.noProgressToReset"
      :data-testid="`${testid}-reset`"
      @click="emit('reset'), close()"
    >
      {{ t.rowProgress.resetButton }}
    </AppButton>
  </div>
  </Teleport>
</template>

<style scoped>
/* The shared popover look: the overlay fill and line, elevation 3; a menu's 4px padding round its items. */
.row-settings {
  position: fixed;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: var(--menu-width);
  padding: var(--space-4);
  pointer-events: auto;
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

.row-settings__reset {
  justify-content: flex-start;
  height: var(--menu-item-height);
  padding: 0 var(--space-10);
  color: var(--ink);
}

.row-settings__rule {
  height: 1px;
  margin: var(--space-4) var(--space-6);
  background: var(--overlay-line);
}

/* Show row marks: its name, then the Switch at the far end, the whole line a press target. */
.row-settings__marks {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-12);
  min-height: var(--menu-item-height);
  padding: 0 var(--space-10);
  font: var(--type-control);
  color: var(--ink);
  white-space: nowrap;
  cursor: pointer;
}
</style>
