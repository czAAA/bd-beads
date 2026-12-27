<script setup lang="ts">
import { computed } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import IconButton from '../ui/IconButton.vue'
import type { NeedleAnchor } from './needleAnchor'

// Over the needle the canvas draws at the current row: a press shows the thread going through the row, and the button
// then stands in the needle's place to take it away. One button, so the focus stays on it.
const props = defineProps<{
  anchor: NeedleAnchor
  threaded: boolean
  /** Something else wins the press there: the Selection's or the Frame's own handles. */
  yields?: boolean
}>()

const emit = defineEmits<{ press: []; reveal: [] }>()

const actions = { show: controlAction('show-thread'), clear: controlAction('clear-thread') }

const placeStyle = computed(() => {
  const { x, y, length, degrees, scale } = props.anchor
  return { left: `${x}px`, top: `${y}px`, '--needle-length': `${length}px`, '--needle-turn': `${degrees}deg`, '--needle-scale': scale }
})

/** Tab reaches it wherever the view is, so the view goes to it. */
function onFocus(): void {
  if (!props.anchor.seen) emit('reveal')
}
</script>

<template>
  <div class="row-needle" :class="{ 'row-needle--threaded': threaded, 'row-needle--unseen': !anchor.seen, 'row-needle--yields': yields }" :style="placeStyle">
    <IconButton
      variant="plain"
      shape="round"
      class="row-needle__button"
      :action="threaded ? actions.clear : actions.show"
      data-testid="row-needle"
      @click="emit('press')"
      @focus="onFocus"
    />
  </div>
</template>

<style scoped>
.row-needle {
  position: absolute;
  display: flex;
  transform: translate(-50%, -50%);
}

.row-needle :deep(.row-needle__button) {
  pointer-events: auto;
}

/* As long as the needle, turned with it, so a mouse still reaches the beads beside it; a finger has its 44px. */
.row-needle:not(.row-needle--threaded) :deep(.row-needle__button) {
  width: max(var(--needle-length), var(--space-24));
  height: var(--space-24);
  transform: rotate(var(--needle-turn));
}

/* Smaller with a small sheet, as the needle is, down to 20px, and never larger. */
.row-needle--threaded :deep(.row-needle__button) {
  width: clamp(var(--space-20), var(--control-height-small) * var(--needle-scale), var(--control-height-small));
  height: clamp(var(--space-20), var(--control-height-small) * var(--needle-scale), var(--control-height-small));
  background: var(--surface);
  border-color: var(--line-strong);
  border-radius: var(--radius-full);
}

.row-needle :deep(.row-needle__button > svg) {
  width: 54%;
  height: 54%;
}

@media (hover: hover) {
  /* A ring and no fill, which would cover the needle drawn under it. */
  .row-needle:not(.row-needle--threaded) :deep(.row-needle__button:hover) {
    background: none;
    border-color: var(--muted);
    border-radius: var(--radius-full);
  }

  .row-needle--threaded :deep(.row-needle__button:hover) {
    background: var(--elevated);
    border-color: var(--ink);
  }
}

/* Still there for Tab. */
.row-needle--unseen {
  opacity: 0;
}

.row-needle--unseen :deep(.row-needle__button),
.row-needle--yields :deep(.row-needle__button) {
  pointer-events: none;
}
</style>
