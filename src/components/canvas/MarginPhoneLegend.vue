<script setup lang="ts">
import { computed, ref } from 'vue'
import { useColorRows } from '../../composables/palette/useColorRows'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { useBeadsNeeded } from '../../composables/palette/useBeadsNeeded'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import type { FrameId } from '../../domain/grid'
import { soloFrame } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import RowSwatches from '../palette/RowSwatches.vue'

// Beads needed on a phone's expanded sheet (BeadsNeeded card, The expanded sheet's legend): one line of swatches and
// counts, most needed first, that scrolls along.
const props = defineProps<{ project: Project; frame: FrameId }>()
const emit = defineEmits<{ open: [from: HTMLElement] }>()

const { t } = useI18n()
const replaceColor = useReplaceColor()
/** While the Replace color strip is open, the counts and their order stay as they were. */
const counted = computed(() => soloFrame(replacingFrom(replaceColor, { frame: props.frame })?.before ?? props.project, props.frame))
const { quantities } = useBeadsNeeded(() => counted.value, () => props.frame)

const rootEl = ref<HTMLElement>()
const { rows } = useColorRows(
  () => props.project,
  () => ({ frame: props.frame, colors: quantities.value }),
  rootEl,
)

/** One Tab stop, ←/→ along the colors (ADR 0075). */
const roving = useRovingFocus(rootEl, { axis: () => 'horizontal', managesTabIndex: true })
</script>

<template>
  <div ref="rootEl" class="margin-phone-legend" role="group" :aria-label="t.quantities.heading" data-testid="margin-phone-legend" @keydown="roving.onKeydown" @focusin="roving.onFocusin">
    <button
      v-for="row in rows"
      :key="row.color.hex"
      class="ui-control margin-phone-legend__color"
      type="button"
      :aria-label="row.label"
      aria-haspopup="dialog"
      :data-hex="row.color.hex"
      data-testid="margin-phone-legend-color"
      @click="emit('open', $event.currentTarget as HTMLElement)"
    >
      <RowSwatches :hex="row.color.hex" :letter="row.letter" />
      <span class="margin-phone-legend__count">{{ row.count }}</span>
    </button>
  </div>
</template>

<style scoped>
/* Its height is kept with no color yet, so painting the first bead moves nothing. */
.margin-phone-legend {
  display: flex;
  gap: var(--space-16);
  box-sizing: border-box;
  height: var(--touch-target);
  min-width: 0;
  overflow: auto hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  touch-action: pan-x;
}

.margin-phone-legend__color {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--space-6);
  min-width: var(--touch-target);
  height: var(--touch-target);
  padding: 0;
  color: var(--ink);
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.margin-phone-legend__color:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: calc(-1 * var(--focus-width));
}

.margin-phone-legend__count {
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}
</style>
