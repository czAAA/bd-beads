<script setup lang="ts">
import { computed, ref } from 'vue'
import { useShellScope } from '../../composables/ui/shellScope'
import { useChipPopover } from '../../composables/canvas/useChipPopover'
import { beadChoices, beadLabel, type Bead } from '../../domain/beads'
import { useI18n } from '../../i18n/useI18n'
import BeadSection from '../project/BeadSection.vue'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'

const teleportTo = useShellScope().teleportTo

// A pick only asks: the shell confirms Replace Bead.
const props = defineProps<{ bead: Bead; below?: boolean }>()
const emit = defineEmits<{ pick: [beadId: string] }>()

const { t } = useI18n()
const choices = computed(() => beadChoices(props.bead))
/** Change, and the Bead whole, however short the label is cut. */
const changeName = computed(() => `${t.value.form.beadPicker.change}: ${beadLabel(props.bead)}`)

const rootEl = ref<HTMLElement>()
const popupEl = ref<HTMLElement>()
const { open, style, close, toggle } = useChipPopover(rootEl, popupEl, () => (props.below ? 'below' : 'above'))

/** A pick closes the pickers and asks: the confirmation takes the focus from here. */
function pick(beadId: string): void {
  close(false)
  emit('pick', beadId)
}

</script>

<template>
  <span ref="rootEl" class="margin-bead" role="group" :aria-label="t.panels.project.bead" data-testid="margin-bead">
    <AppButton
      variant="text"
      class="margin-chip"
      :label="changeName"
      :aria-label="changeName"
      :tooltip="changeName"
      :expanded="open"
      aria-haspopup="dialog"
      data-testid="margin-bead-change"
      @click="toggle"
    >
      <span class="margin-chip__text" data-testid="margin-bead-name">{{ beadLabel(bead) }}</span>
      <AppIcon name="pencil" :size="12" />
    </AppButton>
    <!-- In the app shell: inside the sheet's scale, Safari keeps a top-layer popup where it first showed. -->
    <Teleport v-if="open" :to="teleportTo">
      <div ref="popupEl" class="margin-bead__popover anchored-popup" popover="manual" :style="style" role="dialog" :aria-label="t.replaceBead.selectLabel" data-testid="margin-bead-popover">
        <span class="margin-bead__heading">{{ beadLabel(bead) }}</span>
        <BeadSection :bead="bead" :candidates="choices.candidates" :outdated="choices.outdated" @pick="pick" />
        <p class="margin-bead__hint">{{ t.form.beadPicker.hint }}</p>
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.margin-bead,
.margin-bead :deep(.app-button-wrap) {
  display: flex;
  min-width: 0;
}

.margin-bead__popover {
  position: fixed;
  z-index: var(--z-popover);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  width: var(--margin-bead-popover);
  padding: var(--space-12);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

:root[data-theme='contrast'] .margin-bead__popover {
  border-width: var(--border-emphasis);
  box-shadow: none;
}

.margin-bead__heading {
  font: var(--type-label);
  color: var(--muted);
  text-transform: lowercase;
}

/* The section's own inset is the panel's. */
.margin-bead__popover :deep(.bead-section) {
  padding: 0;
}

.margin-bead__hint {
  margin: 0;
  font: var(--type-small);
  color: var(--body);
}
</style>
