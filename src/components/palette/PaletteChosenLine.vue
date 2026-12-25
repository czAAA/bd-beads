<script setup lang="ts">
import { computed } from 'vue'
import { useColorLabels } from '../../composables/palette/useColorLabels'
import { fillBlanks } from '../../domain/fillBlanks'
import type { PaletteColor } from '../../domain/palette'
import { useI18n } from '../../i18n/useI18n'
import IconButton from '../ui/IconButton.vue'
import SwatchLetterField from './SwatchLetterField.vue'

/** Edit palette's line under the swatches: the chosen color, and what can be done to it (ticket 1480). Each icon only
 * asks: the action is its host's. An icon shows where its action is handed out. */
const props = defineProps<{
  color: PaletteColor
  letter?: string
  removable?: boolean
  replaceable?: boolean
}>()
const emit = defineEmits<{
  letter: [letter: string]
  remove: []
  replace: []
}>()

const { t } = useI18n()
const { labelOf, replaceLabelOf } = useColorLabels(() => [props.color])
const label = computed(() => labelOf(props.color).text)
/** A catalog color's label is its code then its name; any other color has the one word, its name or its hex. */
const code = computed(() => props.color.code ?? label.value)
const name = computed(() => (props.color.code ? label.value.slice(props.color.code.length).trim() : ''))
</script>

<template>
  <div class="palette-line" data-testid="palette-chosen-line">
    <span class="palette-line__swatch" :style="{ backgroundColor: color.hex }" aria-hidden="true" />
    <span class="palette-line__text">
      <span class="palette-line__code">{{ code }}</span>
      <span v-if="name" class="palette-line__name">{{ ` ${name}` }}</span>
    </span>
    <span class="palette-line__actions" role="group" :aria-label="label">
      <SwatchLetterField v-if="letter" :key="color.id" :letter="letter" :name="label" @change="emit('letter', $event)" />
      <IconButton
        v-if="removable"
        variant="plain"
        icon="close"
        :icon-size="16"
        :label="fillBlanks(t.palette.removeSwatch, { hex: color.hex })"
        tooltip
        data-testid="palette-chosen-remove"
        @click="emit('remove')"
      />
      <IconButton
        v-if="replaceable"
        variant="plain"
        icon="replace-color"
        :icon-size="16"
        :label="replaceLabelOf(color)"
        tooltip
        data-testid="palette-chosen-replace"
        @click="emit('replace')"
      />
    </span>
  </div>
</template>

<style scoped>
.palette-line {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  min-height: var(--touch-target);
  padding: var(--space-4) var(--space-4) var(--space-4) var(--space-10);
  background: var(--elevated);
  border-radius: var(--radius-md);
}

.palette-line__swatch {
  flex: none;
  width: var(--space-20);
  height: var(--space-20);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.palette-line__text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.palette-line__code {
  font: var(--type-control);
  color: var(--ink);
}

.palette-line__name {
  font: var(--type-small);
  color: var(--body);
}

/* Far enough apart that no touch hit area lies over another. */
.palette-line__actions {
  display: flex;
  flex: none;
  gap: calc(var(--touch-target) - var(--control-height-plain));
}

/* The plain button's hover fill does not show on `elevated`. */
@media (hover: hover) {
  .palette-line :deep(.icon-btn:hover:not([aria-disabled='true'])) {
    background: var(--press-fill);
  }
}
</style>
