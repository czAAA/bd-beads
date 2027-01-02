<script setup lang="ts">
import { computed, ref, type ComputedRef } from 'vue'
import { useFittingForm } from '../../composables/canvas/useFittingForm'
import { useFrameSettings } from '../../composables/canvas/useFrameSettings'
import { beadLabel } from '../../domain/beads'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { techniqueName } from '../../i18n/techniqueName'
import { weaveSettingWords } from '../../i18n/settingWords'
import { useI18n } from '../../i18n/useI18n'
import { MARGIN_PX } from '../../rendering/marginSizes'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizePart from './MarginSizePart.vue'
import { frameEstimate, frameSizeWords } from './frameEstimate'
import { LINE_FORMS, type LineForm } from './marginForms'
import { rowWidth } from './rowFit'
import type { FrameActions } from './frameActions'

// The Frame's facts as one sentence, each part opening its chip's editor under it (MarginSheet card, The top line), on
// the expanded sheet and on the Canvas's. Expanded, the name and maker are cut first, then the Bead, and a line too
// narrow even so scrolls along; on the Canvas's sheet whole parts leave.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  /** The size is plain text: Edit Frame changes it. */
  touch: boolean
  /** On the Canvas's sheet: what the line fits into, in the sheet's drafting px. */
  room?: number
}>()

const { t, locale } = useI18n()
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)
const size = computed(() => frameSizeWords(t.value, locale.value, props.project, props.frame))
const estimate = computed(() => frameEstimate(t.value, locale.value, props.project, props.frame))

const onSheet = computed(() => props.room !== undefined)
const { weave, settings } = useFrameSettings(() => props.project, () => props.frame)
const rowEl = ref<HTMLElement>()
const fitting: ComputedRef<LineForm | undefined> = useFittingForm<LineForm>({
  forms: () => LINE_FORMS,
  room: () => props.room ?? Infinity,
  // Whole while the maker stands beside it, then counted at its least, so it is cut before the Bead leaves.
  measure: (): number => (onSheet.value ? rowWidth(rowEl.value, '.margin-top-facts__name', (text, chrome) => (shows.value.maker ? text.scrollWidth : Math.min(text.scrollWidth, MARGIN_PX.nameLeast - chrome))) : 0),
  observed: () => [rowEl.value],
  // The words themselves, not the language: a language's words arrive after it is chosen.
  labels: () =>
    JSON.stringify([
      frameById(props.project, props.frame)?.name || t.value.frame.nameEmpty,
      t.value.print.byMaker,
      props.project.makerName || t.value.saveBox.yourName,
      techniqueName(t.value, weave.value.technique),
      settings.value.map(({ setting, value }) => [weaveSettingWords(t.value, setting).short, value]),
      size.value,
      estimate.value,
      bead.value && beadLabel(bead.value),
      props.touch,
    ]),
})
const form = computed<LineForm>(() => (onSheet.value ? (fitting.value ?? 'alone') : 'all'))
const shows = computed((): Record<'estimate' | 'maker' | 'bead' | 'size' | 'name', boolean> => {
  const before = (gone: LineForm) => LINE_FORMS.indexOf(form.value) < LINE_FORMS.indexOf(gone)
  return { estimate: before('noEstimate') && !!estimate.value, maker: before('noMaker'), bead: before('noBead') && !!bead.value, size: before('noSize'), name: before('alone') }
})
</script>

<template>
  <div
    ref="rowEl"
    class="margin-top-facts"
    :class="onSheet ? ['margin-top-facts--sheet', { 'margin-top-facts--alone': form === 'alone', 'margin-top-facts--beadless': !shows.bead }] : 'margin-top-facts--expanded'"
    :data-form="onSheet ? form : undefined"
    data-testid="margin-top-facts"
    data-wrap-ok
  >
    <MarginFrameIdentity v-if="shows.name" class="margin-top-facts__name" :class="{ 'margin-top-facts__name--last': !shows.maker }" :project="project" :frame="frame" :actions="actions" :only="['name']" below />
    <MarginFrameIdentity v-if="shows.maker" class="margin-top-facts__maker" :project="project" :frame="frame" :actions="actions" :only="['maker']" below />
    <MarginFrameIdentity class="margin-top-facts__technique" :project="project" :frame="frame" :actions="actions" :only="['technique']" below />
    <template v-if="shows.size">
      <span class="margin-top-facts__dot" aria-hidden="true">·</span>
      <span v-if="touch" class="margin-top-facts__plain" data-testid="margin-size">{{ size }}</span>
      <MarginSizePart v-else :project="project" :frame="frame" :actions="actions" />
      <span v-if="shows.estimate" class="margin-top-facts__plain margin-top-facts__estimate" data-testid="margin-estimate">{{ estimate }}</span>
    </template>
    <template v-if="shows.bead && bead">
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
  min-width: var(--margin-name-least);
}

.margin-top-facts > .margin-top-facts__maker {
  margin-right: var(--space-12);
}

.margin-top-facts > .margin-top-facts__bead {
  flex: 0 1 auto;
  min-width: var(--margin-name-least);
}

.margin-top-facts__name :deep(.margin-identity__name) {
  max-width: 100%;
}

.margin-top-facts__maker :deep(.margin-identity__part) {
  width: 100%;
}

/* Room under the words, which their own clip would cut the underline from. */
.margin-top-facts :deep(.margin-chip__text) {
  margin-bottom: calc(-1 * var(--space-4));
  padding-bottom: var(--space-4);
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
  .margin-top-facts--expanded :deep(button.ui-control.margin-chip) {
    justify-content: flex-start;
    min-width: var(--touch-target);
    height: var(--touch-target);
  }

  /* The comma keeps to the Technique, in a box wider than its word. */
  .margin-top-facts--expanded .margin-top-facts__technique:has(.margin-setting) :deep(button.ui-control.panel-picker__button) {
    justify-content: flex-end;
  }
}

/* On a row of their own they are as tall as on the Canvas's sheet, the hit areas reaching past them; the padding keeps
   those inside the scrolling box, and the margins take it back. */
@media (max-width: 959.98px) and (pointer: coarse) {
  .margin-top-facts--expanded {
    margin-block: calc(-1 * var(--space-4)) calc(-1 * var(--space-8));
    padding-bottom: calc((var(--touch-target) - var(--margin-tool-compact)) / 2);
  }

  .margin-top-facts--expanded :deep(button.ui-control.margin-chip) {
    height: var(--margin-tool-compact);
  }
}

@media (max-width: 1200px) {
  .margin-top-facts--expanded .margin-top-facts__estimate {
    display: none;
  }
}

.margin-top-facts--sheet {
  padding: 0;
  overflow: visible;
  touch-action: none;
}

.margin-top-facts--sheet :deep(button.ui-control.margin-chip) {
  height: var(--margin-tool-compact);
}

/* Cut only as far as the line was fitted to; every other part is whole or gone. */
.margin-top-facts--sheet > .margin-top-facts__name {
  flex-shrink: 1;
}

.margin-top-facts--sheet > .margin-top-facts__name--last {
  margin-right: var(--space-6);
}

.margin-top-facts--sheet > :is(.margin-top-facts__maker, .margin-top-facts__bead) {
  flex: none;
}

/* The pencil ends the sentence's last button that always stays. */
.margin-top-facts--beadless .margin-top-facts__technique > :last-child :deep(button.margin-chip > svg) {
  display: block;
}

/* Too narrow even so, under five beads wide in a long language: it scrolls along, with room for the focus ring. */
.margin-top-facts--alone {
  box-sizing: content-box;
  margin: calc(-1 * var(--space-4));
  padding: var(--space-4);
  overflow: auto hidden;
  touch-action: pan-x;
}

/* Half way to the tools' row above, and clear of the part on each side. */
@media (pointer: coarse) {
  .margin-top-facts--sheet :deep(button.ui-control.margin-chip)::before {
    /* Out from inside the chip's own 1px border. */
    inset: calc(-0.5 * var(--space-2) - 1px) calc(-0.5 * var(--space-6)) calc((var(--margin-tool-compact) - var(--touch-target)) / 2);
    width: auto;
    height: auto;
    transform: none;
  }
}

@media (max-width: 959.98px) and (pointer: coarse) {
  .margin-top-facts--expanded :deep(button.ui-control.margin-chip)::before {
    inset: calc(-0.5 * var(--space-2) - 1px) calc(-0.5 * var(--space-6)) calc((var(--margin-tool-compact) - var(--touch-target)) / 2);
    width: auto;
    height: auto;
    transform: none;
  }
}
</style>
