<script setup lang="ts">
import { computed } from 'vue'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizePart from './MarginSizePart.vue'
import { frameEstimate, frameSizeWords } from './frameEstimate'
import type { FrameActions } from './frameActions'

// The expanded sheet's facts as one sentence, each part opening its chip's editor under it (MarginSheet card, The top
// line). The name and maker are cut first, then the Bead; a line too narrow even so scrolls along.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  /** The size is plain text: Edit Frame changes it. */
  touch: boolean
}>()

const { t, locale } = useI18n()
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)
const size = computed(() => frameSizeWords(t.value, locale.value, props.project, props.frame))
const estimate = computed(() => frameEstimate(t.value, locale.value, props.project, props.frame))
</script>

<template>
  <div class="margin-top-facts" data-testid="margin-top-facts" data-wrap-ok>
    <MarginFrameIdentity class="margin-top-facts__name" :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['name']" below />
    <MarginFrameIdentity class="margin-top-facts__maker" :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['maker']" below />
    <MarginFrameIdentity class="margin-top-facts__technique" :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['technique']" below />
    <span class="margin-top-facts__dot" aria-hidden="true">·</span>
    <span v-if="touch" class="margin-top-facts__plain" data-testid="margin-size">{{ size }}</span>
    <MarginSizePart v-else :project="project" :frame="frame" :actions="actions" />
    <span v-if="estimate" class="margin-top-facts__plain margin-top-facts__estimate" data-testid="margin-estimate">{{ estimate }}</span>
    <template v-if="bead">
      <span class="margin-top-facts__dot" aria-hidden="true">·</span>
      <MarginBeadCell class="margin-top-facts__bead" :bead="bead" below @pick="actions.replaceBead" />
    </template>
  </div>
</template>

<style scoped>
.margin-top-facts {
  display: flex;
  align-items: center;
  gap: var(--space-6);
  min-width: 0;
  /* Room for the focus ring, which the scrolling box would clip. */
  padding: var(--space-4);
  overflow: auto hidden;
  white-space: nowrap;
  scrollbar-width: none;
  touch-action: pan-x;
}

.margin-top-facts > * {
  flex: none;
}

/* The name and maker give way long before the Bead does. */
.margin-top-facts > .margin-top-facts__name,
.margin-top-facts > .margin-top-facts__maker {
  flex: 0 1000 auto;
  min-width: 3.5rem;
}

.margin-top-facts > .margin-top-facts__maker {
  margin-right: var(--space-12);
}

.margin-top-facts > .margin-top-facts__bead {
  flex: 0 1 auto;
  min-width: 3.5rem;
}

.margin-top-facts__name :deep(.margin-identity__name) {
  max-width: 100%;
}

.margin-top-facts__maker :deep(.margin-identity__part) {
  width: 100%;
}

.margin-top-facts :deep(.editable-line__words > :not(.margin-chip__text)) {
  flex: none;
}

/* "Peyote, 1-drop" */
.margin-top-facts__technique {
  gap: var(--space-6);
}

.margin-top-facts__technique :deep(.margin-setting) {
  margin-left: calc(-1 * var(--space-6));
}

.margin-top-facts__technique :deep(.margin-setting)::before {
  align-self: center;
  margin-right: var(--space-4);
  font: var(--type-small);
  color: var(--muted);
  content: ',';
}

.margin-top-facts__dot,
.margin-top-facts__plain {
  font: var(--type-small);
  color: var(--muted);
}

/* No chip fills: words, underlined where the pointer or the focus is. */
.margin-top-facts :deep(button.ui-control.margin-chip) {
  height: var(--control-height-plain);
  padding: 0;
  color: var(--muted);
  text-underline-offset: 0.25em;
  text-decoration-color: var(--field-line);
  background: none;
  border: 0;
  border-radius: var(--radius-xs);
}

:root[data-theme] .margin-top-facts :deep(button.ui-control.margin-chip) {
  border: 0;
}

.margin-top-facts :deep(button.ui-control.margin-chip:hover:not([aria-disabled='true'])),
.margin-top-facts :deep(button.ui-control.margin-chip:focus-visible),
.margin-top-facts :deep(button.ui-control.margin-chip[aria-expanded='true']) {
  color: var(--ink);
  text-decoration-line: underline;
  background: none;
}

.margin-top-facts__name :deep(button.ui-control.margin-chip) {
  font: var(--margin-roomy-name);
  color: var(--ink);
}

/* One pencil, after the Bead. */
.margin-top-facts :deep(.margin-identity button.margin-chip > svg) {
  display: none;
}

/* Boxes as large as their hit areas, so no two overlap. */
@media (pointer: coarse) {
  .margin-top-facts :deep(button.ui-control.margin-chip) {
    justify-content: flex-start;
    min-width: var(--touch-target);
    height: var(--touch-target);
  }

  /* The comma keeps to the Technique, in a box wider than its word. */
  .margin-top-facts__technique:has(.margin-setting) :deep(button.ui-control.panel-picker__button) {
    justify-content: flex-end;
  }
}

@media (max-width: 1200px) {
  .margin-top-facts__estimate {
    display: none;
  }
}
</style>
