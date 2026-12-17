<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, type Component } from 'vue'
import type { ConvertStepInfo } from '../../composables/import/useConvertStepInfo'
import { provideConvertImageWizard, type ConvertImageWizard } from '../../composables/import/useConvertImageWizard'
import type { ConvertStep } from '../../composables/import/useConvertSteps'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { convertLayoutFor } from '../../domain/convertLayout'
import { imageLimitsText } from '../../i18n/imageLimits'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import ConvertBackgroundStep from './ConvertBackgroundStep.vue'
import ConvertColorByColorStep from './ConvertColorByColorStep.vue'
import ConvertColorsStep from './ConvertColorsStep.vue'
import ConvertCropStep from './ConvertCropStep.vue'
import ConvertGridStep from './ConvertGridStep.vue'
import ConvertImagePreview from './ConvertImagePreview.vue'
import ConvertPictureStep from './ConvertPictureStep.vue'
import ConvertStepFooter from './ConvertStepFooter.vue'
import ConvertStepInfoDialog from './ConvertStepInfoDialog.vue'
import ConvertStepPanel from './ConvertStepPanel.vue'

// Convert image as an App page (tickets 0756, 1353; ADR 0086; ConvertImage card D1): six steps, the picture or the beads
// at the left, the current step's panel at the right, the step footer under both (a phone's panel: a folding sheet under
// the picture). Escape asks to leave. A step's Step info (ticket 1388) opens over it, drawn here, asked through the registry.
const props = defineProps<{
  wizard: ConvertImageWizard
  stepInfo: ConvertStepInfo
  readClipboardImage: () => Promise<File | undefined>
}>()

const emit = defineEmits<{ close: []; create: [] }>()

const { t, locale } = useI18n()
const words = computed(() => t.value.convertImage.wizard)
const { wizard } = props
provideConvertImageWizard(wizard)

const rootEl = ref<HTMLElement>()
// The layout follows the page's own size on every resize and turn (DS-4); with no size yet it is the Desktop's.
const { width: pageWidth, height: pageHeight } = useElementSize(rootEl, { box: 'border-box' })
const layout = computed(() => convertLayoutFor(pageWidth.value, pageHeight.value))
/** Each step's settings. */
const PANELS: Record<ConvertStep, Component> = {
  picture: ConvertPictureStep,
  crop: ConvertCropStep,
  grid: ConvertGridStep,
  background: ConvertBackgroundStep,
  colors: ConvertColorsStep,
  colorByColor: ConvertColorByColorStep,
}

// The page is the top layer while it shows, so Escape asks to leave; a press elsewhere (the strip's Menu) goes through.
useOverlayLayer({ isOpen: () => true, root: () => rootEl.value, close: () => emit('close'), outside: 'through', onOutsidePress: () => undefined })

onMounted(() => rootEl.value?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true }))

const panel = ref<InstanceType<typeof ConvertStepPanel>>()
/** Grid's Step info, opened by itself, hands focus to the panel's first control once it has gone (Modal card). */
async function closeStepInfo(dontShowAgain: boolean) {
  const auto = props.stepInfo.asked.value?.auto
  props.stepInfo.close(dontShowAgain)
  if (!auto) return
  await nextTick()
  panel.value?.focusFirstControl()
}

// --- Ways in: Paste (the button and Ctrl/Cmd+V) and a drop ---------------------------------------------------------

async function pasteFromClipboard() {
  const file = await props.readClipboardImage()
  if (file) await wizard.setFile(file)
}

/** The first picture a clipboard or drop hands over, if any. */
function pictureIn(transfer: DataTransfer | null | undefined): File | undefined {
  // A Project file dropped on the page is Import file's (ticket 1313), not a picture.
  const files = [...(transfer?.files ?? [])].filter((file) => !/\.openbeads$/i.test(file.name))
  return files.find((file) => file.type.startsWith('image/') || file.type === '') ?? files[0]
}

// Ctrl/Cmd+V anywhere on the page: a picture on the clipboard is taken; text pastes into a field as usual.
function onPaste(event: ClipboardEvent) {
  const file = pictureIn(event.clipboardData)
  if (!file) return
  event.preventDefault()
  void wizard.setFile(file)
}
onMounted(() => document.addEventListener('paste', onPaste))
onBeforeUnmount(() => document.removeEventListener('paste', onPaste))

const dropping = ref(false)
// Its own look is for a picture; any other file dragged over is Import file's veil (ticket 1313).
const carriesFiles = (event: DragEvent) =>
  [...(event.dataTransfer?.types ?? [])].includes('Files') && (!event.dataTransfer?.items?.length || [...event.dataTransfer.items].some((item) => item.type.startsWith('image/')))
function onDragOver(event: DragEvent) {
  if (!carriesFiles(event)) return
  event.preventDefault()
  dropping.value = true
}
function onDragLeave(event: DragEvent) {
  if (!(event.relatedTarget instanceof Node && (event.currentTarget as Node).contains(event.relatedTarget))) dropping.value = false
}
function onDrop(event: DragEvent) {
  dropping.value = false
  const file = pictureIn(event.dataTransfer)
  if (!file) return
  event.preventDefault()
  void wizard.setFile(file)
}
const dropLimits = computed(() => imageLimitsText(locale.value, words.value.dropLimits))

</script>

<template>
  <div
    ref="rootEl"
    class="convert-page"
    :data-layout="layout"
    :data-reducing="wizard.reducing.value || undefined"
    role="region"
    :aria-label="words.title"
    data-testid="convert-image-wizard"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div class="convert-page__main">
      <div class="convert-page__preview">
        <ConvertImagePreview :layout="layout" @paste="pasteFromClipboard" />
      </div>
      <ConvertStepPanel ref="panel" class="convert-page__panel" :sheet="layout === 'phone'" @info="stepInfo.open()">
        <component :is="PANELS[wizard.step.value]" @paste="pasteFromClipboard" />
      </ConvertStepPanel>
    </div>
    <ConvertStepFooter :phone="layout === 'phone'" @convert="emit('create')" />
    <ConvertStepInfoDialog v-if="stepInfo.asked.value" :asked="stepInfo.asked.value" @close="closeStepInfo" />

    <div v-if="dropping" class="convert-page__dropping" data-testid="convert-dropping">
      <AppIcon name="image" :size="34" />
      <span class="convert-page__dropping-title">{{ words.dropToUse }}</span>
      <span class="convert-page__dropping-limits">{{ dropLimits }}</span>
    </div>
  </div>
</template>

<style scoped>
/* The picture and the panel, the step footer across under both. It fills the canvas box between the strip and the
 * bottom of the window. */
.convert-page {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--box);
}

.convert-page__main {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.convert-page__preview {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.convert-page__panel {
  flex: none;
  width: var(--convert-column-width);
}

@media (max-width: 74.99rem) {
  .convert-page__panel {
    width: var(--convert-column-width-narrow);
  }
}

/* A picture dragged over the page: the drop look over all of it. */
.convert-page__dropping {
  position: absolute;
  inset: var(--space-12);
  z-index: var(--convert-layer-dropping);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-8);
  color: var(--accent-strong);
  pointer-events: none;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  border: 2px dashed var(--accent-strong);
  border-radius: var(--radius-lg);
}

.convert-page__dropping-title {
  font: var(--type-control);
}

.convert-page__dropping-limits {
  font: var(--type-meta);
  color: var(--muted);
}

/* A phone in portrait: the sheet under the picture. */
.convert-page[data-layout='phone'] .convert-page__main {
  flex-direction: column;
}

.convert-page[data-layout='phone'] .convert-page__panel {
  width: auto;
}

.convert-page[data-layout='side'] {
  padding-inline-start: env(safe-area-inset-left);
}
</style>
