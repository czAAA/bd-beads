<script setup lang="ts">
import { computed, watch } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { usePalette, usePaletteLetters } from '../../composables/tools/usePalette'
import { useI18n } from '../../i18n/useI18n'
import BeadSwatchChip from '../palette/BeadSwatchChip.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import IconButton from '../ui/IconButton.vue'
import ToolColorControls from './ToolColorControls.vue'

const props = withDefaults(
  defineProps<{
    colorHex?: string
    colorName?: string
    /** True for a Bead color made from its family and Finish, false for one read from a photo, absent for no bead of
     * a catalog. */
    colorApproximate?: boolean
    selectedColorId?: string
    customColor?: string
    paletteLabel?: string
    editable?: boolean
    addAnother?: boolean
  }>(),
  { colorHex: undefined, colorName: undefined, colorApproximate: undefined, selectedColorId: undefined, customColor: undefined, paletteLabel: undefined, editable: true, addAnother: true },
)

const emit = defineEmits<{
  close: []
  'select-color': [colorId: string]
  'select-custom-color': [hex: string]
}>()

/** The host owns the mode, since its Escape ends it before it closes. */
const editing = defineModel<boolean>('editing', { default: false })

const { t } = useI18n()
const closeAction = controlAction('close')
const editAction = controlAction('edit-palette')
const doneAction = controlAction('done-editing-palette')
const lettersAction = controlAction('palette-letters')
const paletteLetters = usePaletteLetters()

// The pencil is there while Edit palette has something to change; the mode ends when nothing is left to.
const palette = usePalette()
const canEdit = computed(() => props.editable && (palette.value.colors.length > 0 || !!paletteLetters))
watch(canEdit, (can) => {
  if (!can) editing.value = false
})
</script>

<template>
  <div class="color-popover-body__head">
    <BeadSwatchChip v-if="colorApproximate !== undefined && colorHex" :hex="colorHex" :size="16" :approximate="colorApproximate" />
    <span v-else class="color-popover-body__chosen" :style="{ backgroundColor: colorHex ?? 'transparent' }" />
    <span class="color-popover-body__name" data-testid="color-popover-name">{{ colorName }}</span>
    <span v-if="colorHex" class="color-popover-body__hex">{{ colorHex }}</span>
    <IconButton
      v-if="canEdit"
      class="color-popover-body__edit"
      :class="{ 'color-popover-body__edit--done': editing }"
      variant="plain"
      :action="editing ? doneAction : editAction"
      :icon-size="16"
      :pressed="editing"
      data-testid="color-popover-edit"
      @click="editing = !editing"
    />
    <span v-if="$slots.head" class="color-popover-body__extra"><slot name="head" /></span>
    <IconButton class="color-popover-body__close" variant="plain" :action="closeAction" :label="t.toolPill.close" :icon-size="16" data-testid="color-popover-close" @click="emit('close')" />
  </div>

  <div class="color-popover-body__section">
    <span class="color-popover-body__label-row">
      <span class="color-popover-body__label">{{ paletteLabel ?? t.toolPill.palette }}</span>
      <span v-if="editable && paletteLetters" class="color-popover-body__letters">
        <span class="color-popover-body__label" aria-hidden="true">{{ t.frame.lettersLabel }}</span>
        <AppSwitch :model-value="paletteLetters.shown.value" :action="lettersAction" data-testid="palette-letters" @update:model-value="paletteLetters.setShown" />
      </span>
    </span>
    <ToolColorControls
      :selected-color-id="selectedColorId"
      :custom-color="customColor"
      :editing="editing"
      :add-another="addAnother"
      @select-color="(id) => emit('select-color', id)"
      @select-custom-color="(hex) => emit('select-custom-color', hex)"
    />
  </div>
</template>

<style scoped>
.color-popover-body__head {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
}

.color-popover-body__chosen {
  flex: none;
  width: var(--space-20);
  height: var(--space-20);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.color-popover-body__name {
  min-width: 0;
  overflow: hidden;
  font: var(--type-control);
  color: var(--ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.color-popover-body__hex {
  flex: none;
  font: var(--type-meta-small);
  color: var(--muted);
}

.color-popover-body__edit {
  flex: none;
  margin-left: auto;
}

/* The class is on the button inside IconButton, so it is reached through `:deep`. */
.color-popover-body__head :deep(.color-popover-body__edit--done) {
  color: var(--accent);
  background: var(--press-fill);
}

.color-popover-body__extra {
  flex: none;
  margin-left: auto;
}

.color-popover-body__edit + .color-popover-body__extra,
.color-popover-body__edit + .color-popover-body__close,
.color-popover-body__extra + .color-popover-body__close {
  margin-left: 0;
}

.color-popover-body__close {
  flex: none;
  margin-left: auto;
}

.color-popover-body__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.color-popover-body__label-row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.color-popover-body__label {
  font: var(--type-meta-small);
  color: var(--muted);
}

.color-popover-body__letters {
  display: inline-flex;
  gap: var(--space-6);
  align-items: center;
  margin-left: auto;
}
</style>
