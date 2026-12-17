<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useConvertFileInput } from '../../composables/import/useConvertFileInput'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppMessage from '../ui/AppMessage.vue'
import InfoDialogButton from '../ui/InfoDialogButton.vue'
import ConvertResultLine from './ConvertResultLine.vue'

// The stepped converter's panel (ConvertImage card D1, ticket 1353): the step's head pinned, its settings (the slot)
// scrolling, the result pinned at the foot. On a phone in portrait it is the folding sheet, its head a bar. The Step info
// button follows the title (ticket 1388): `info` asks for the step's Step info.
const props = defineProps<{ sheet: boolean }>()
const emit = defineEmits<{ info: [] }>()

const { t } = useI18n()
const wizard = useConvertImageWizardState()
// A picture dropped or pasted on any step can be refused; with none yet the drop zone says so.
const { error } = useConvertFileInput(wizard)
const words = computed(() => t.value.convertImage.wizard.steps)
const title = computed(() => `${wizard.stepIndex.value + 1} · ${words.value.names[wizard.step.value]}`)

// Every step's sheet starts open.
const folded = ref(false)
watch(wizard.step, () => (folded.value = false))
const hidden = computed(() => props.sheet && folded.value)

const settingsEl = ref<HTMLElement>()
defineExpose({
  /** Focus to the step's first control, past the Info buttons, whose Tooltip focus would open: where Grid's Step info,
   * opened by itself, hands it back (ticket 1388). */
  focusFirstControl: () => settingsEl.value?.querySelector<HTMLElement>('button:not(.icon-btn--info)')?.focus({ preventScroll: true }),
})
</script>

<template>
  <div class="convert-panel" :class="{ 'convert-panel--sheet': sheet, 'convert-panel--folded': hidden }" data-testid="convert-panel">
    <!-- The sheet's bar: the fold button across it, the Step info button over it right after the title. -->
    <div v-if="sheet" class="convert-panel__bar-row">
      <h2 class="convert-panel__bar-title">
        <button type="button" class="ui-control convert-panel__bar" :aria-expanded="!folded" data-testid="convert-sheet-fold" @click="folded = !folded">
          <span data-testid="convert-panel-title">{{ title }}</span>
          <AppIcon name="chevron-down" :size="18" class="convert-panel__chevron" />
        </button>
      </h2>
      <span class="convert-panel__info"><InfoDialogButton :label="t.convertImage.wizard.stepInfo.button" data-testid="convert-step-info-button" @click="emit('info')" /></span>
    </div>
    <div v-else class="convert-panel__head">
      <div class="convert-panel__title-line">
        <h2 class="convert-panel__title" data-testid="convert-panel-title">{{ title }}</h2>
        <span class="convert-panel__info"><InfoDialogButton :label="t.convertImage.wizard.stepInfo.button" data-testid="convert-step-info-button" @click="emit('info')" /></span>
      </div>
      <p class="convert-panel__line" data-testid="convert-panel-line">{{ words.lines[wizard.step.value] }}</p>
    </div>
    <AppMessage v-if="error && wizard.hasPicture.value" tone="danger" placement="notice" :closable="false" class="convert-panel__error" data-testid="convert-image-error">{{ error }}</AppMessage>
    <div v-show="!hidden" ref="settingsEl" class="convert-panel__scroll" data-testid="convert-panel-settings">
      <slot />
    </div>
    <ConvertResultLine v-show="!hidden" />
  </div>
</template>

<style scoped>
.convert-panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 0;
  background: var(--canvas);
  border-left: 1px solid var(--panel-rule);
}

.convert-panel__head {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-16) var(--space-20) var(--space-12);
  border-bottom: 1px solid var(--line-soft);
}

.convert-panel__title,
.convert-panel__bar-title {
  margin: 0;
  font: var(--type-title);
  color: var(--ink);
}

/* The Step info button on the title's line, right after it; it adds no height to the head. */
.convert-panel__title-line {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.convert-panel__title-line .convert-panel__info {
  display: inline-flex;
  align-items: center;
  height: 0;
}

.convert-panel__line {
  margin: 0;
  font: var(--type-meta);
  color: var(--muted);
}

.convert-panel__error {
  flex: none;
  margin: var(--space-12) var(--space-20) 0;
}

.convert-panel__scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

/* A step's sections (the slot's), parted by rules inset 20. */
.convert-panel__scroll :deep(.convert-step__section) {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-8);
  padding: var(--space-16) var(--space-20);
}

.convert-panel__scroll :deep(.convert-step__section + .convert-step__section) {
  background: linear-gradient(var(--line-soft), var(--line-soft)) top / calc(100% - 2 * var(--space-20)) 1px no-repeat;
}

.convert-panel__scroll :deep(.convert-step__label) {
  font: var(--type-label);
  color: var(--muted);
}

/* The phone's sheet (3C): as tall as its settings, at most its share of the room above the step footer. */
.convert-panel--sheet {
  flex: none;
  max-height: var(--convert-sheet-max);
  border-top: 1px solid var(--panel-rule);
  border-left: 0;
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

/* The bar's three columns: the title, the Step info button, then the room to the chevron. The fold button spans them
 * all (a subgrid, so its title and chevron keep their columns) and the Step info button lies over it in the second. */
.convert-panel__bar-row {
  display: grid;
  flex: none;
  grid-template-columns: auto auto 1fr;
  align-items: center;
}

.convert-panel__bar-title,
.convert-panel__bar {
  display: grid;
  grid-column: 1 / -1;
  grid-row: 1;
  grid-template-columns: subgrid;
  align-items: center;
}

.convert-panel__info {
  display: inline-flex;
  grid-column: 2;
  grid-row: 1;
  z-index: 1;
  margin-inline-start: var(--space-2);
}

.convert-panel__chevron {
  grid-column: 3;
  justify-self: end;
}

.convert-panel__bar {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--field-height-phone);
  padding: 0 var(--space-20);
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

.convert-panel__chevron {
  color: var(--muted);
}

.convert-panel--folded .convert-panel__chevron {
  transform: rotate(180deg);
}
</style>
