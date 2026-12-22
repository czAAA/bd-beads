<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import EditableLine from '../project/EditableLine.vue'
import AppButton from '../ui/AppButton.vue'
import CutText from '../ui/CutText.vue'
import MotifFileButton from './MotifFileButton.vue'
import PanelSection from '../shell/PanelSection.vue'
import PanelItem from '../shell/PanelItem.vue'
import PanelSwitchRow from '../shell/PanelSwitchRow.vue'
import QualitySlider from '../ui/QualitySlider.vue'
import LoadingState from '../ui/LoadingState.vue'
import { usePanelSection } from '../../composables/shell/usePanelSection'
import { useExportQuality } from '../../composables/export/useExportQuality'
import { usePrintChoices } from '../../composables/export/usePrintChoices'
import type { Project } from '../../domain/project'
import { EXPORT_QUALITIES, PNG_DPI_BY_QUALITY, parseExportQuality, shownMegabytes } from '../../domain/exportQuality'
import { decimalSign } from '../../domain/formatNumber'
import type { SizeEstimate } from '../../rendering/exportEstimate'
import { pdfPageDpi, pngDpiFor } from '../../rendering/exportDpi'
import { loadPrintCode, type PrintCode } from '../../rendering/loadPrintCode'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { fillBlanks } from '../../domain/fillBlanks'
import { frameOf, projectNameOf, firstFrameId } from '../../domain/layerRecord'
import type { ExportChoice } from '../../composables/shell/openPanel'
import { namedChoices, pdfFileName } from '../../composables/export/pdfFileName'
import { MAX_EXPORT_FILE_NAME, typedFileStem } from '../../domain/projectFile'
import { MAX_MAKER_NAME } from '../../domain/makerName'
import BetaChip from '../ui/BetaChip.vue'
import { customFrameInBeta } from '../../domain/betaFeatures'
import { frameShapeOf } from '../../domain/frameShape'
import { controlAction } from '../../composables/shell/controlRegistry'

const props = defineProps<{
  project: Project
  /** PNG and PDF wait while one is being drawn, so a second press doesn't start a second one. */
  exporting?: ExportChoice
  /** Marked as the panel's entry, so it takes the focus. */
  opensOn?: ExportChoice
  /** Unfolded in the expanded sheet's rail: plain rows, the file's name read only. */
  rail?: boolean
  /** `strip` the Export panel's, with the Project file beside PNG, PDF and Motif; `frame` a Frame's or a
   * Selection's, those three alone; `settings` the Project panel's, Name on exports and the settings. */
  scope?: 'strip' | 'frame' | 'settings'
}>()

const emit = defineEmits<{
  'export-png': [typedName?: string]
  'export-pdf': [typedName?: string]
  'save-motif-file': []
  'export-project-file': []
  'save-maker-name': [name: string]
}>()

const exportProjectFile = controlAction('save-project-file')
const QUALITY_WORDS = { low: 'qualityLow', medium: 'qualityMedium', high: 'qualityHigh' } as const
const QUALITY_CAPTIONS = { low: 'qualityLowCaption', medium: 'qualityMediumCaption', high: 'qualityHighCaption' } as const
const { t, locale } = useI18n()
const frame = computed(() => frameOf(props.project))
/** PNG and PDF of a Custom frame still in beta carry the Beta chip. */
const customFrame = computed(() => !!frame.value && !!frameShapeOf(frame.value) && customFrameInBeta(frame.value.shape))
const quality = useExportQuality()
const { cover, blackAndWhite, emptyGrid, largeBeads, rowByRow, choices } = usePrintChoices()
/** Asked for as the rows first show, not with the page. */
const printCode = shallowRef<PrintCode>()
loadPrintCode().then(
  (code) => (printCode.value = code),
  // Not arrived (offline before the offline copy had it): the rows show their formats without an estimate.
  () => undefined,
)
/** Read once for the buttons; none until the print code is here. */
const wordsNow = computed(() => printCode.value?.printText(props.project, t.value, locale.value, new Date(), choices.value, firstFrameId(props.project)))
const exportFactsNow = computed(() => wordsNow.value && printCode.value?.exportFacts(props.project, wordsNow.value, firstFrameId(props.project)))
/** Offered only where it makes the chart's beads bigger; hidden, it keeps its remembered state. */
const largeBeadsShown = computed(() => !!exportFactsNow.value?.largeBeadsActs)
/** "≈ 1.4 MB" (up to 0.1 MB, whole MB from 10 MB) or "< 0.1 MB". */
function sizeText(bytes: number): string {
  const megabytes = shownMegabytes(bytes)
  if (megabytes === undefined) return t.value.frame.qualitySizeUnder
  const figure = (megabytes < 10 ? megabytes.toFixed(1) : String(megabytes)).replace('.', decimalSign(locale.value))
  return fillBlanks(t.value.frame.qualitySizeAbout, { size: fillBlanks(t.value.frame.qualitySizeMb, { n: figure }) })
}
/** "PNG ≈ 1.4 MB · 2 files", or the extension with no Frame. */
function exportValue(format: 'PNG' | 'PDF', estimate: SizeEstimate | undefined): string {
  if (!estimate) return `.${format.toLowerCase()}`
  const count = plural(locale.value, estimate.count, format === 'PNG' ? t.value.frame.exportFiles : t.value.frame.exportPages)
  return fillBlanks(t.value.frame.exportSizeValue, { format, size: sizeText(estimate.bytes), count })
}
const spoken = (name: string, value: string) => `${name}, ${value}`
const pngValue = computed(() => exportValue('PNG', exportFactsNow.value && printCode.value?.estimatePng(exportFactsNow.value, pngDpiFor(quality.value))))
const pdfValue = computed(() => exportValue('PDF', exportFactsNow.value && printCode.value?.estimatePdf(exportFactsNow.value, pdfPageDpi())))
const qualityStops = computed(() => {
  return EXPORT_QUALITIES.map((id) => {
    const word = t.value.frame[QUALITY_WORDS[id]]
    const detail = t.value.frame[QUALITY_CAPTIONS[id]]
    return { id, word, detail, spoken: `${word}, ${detail}` }
  })
})
/** Set when the device cannot allocate a page as large as High asks, else nothing. */
const highPngDpi = computed(() => {
  const dpi = pngDpiFor('high')
  return dpi < PNG_DPI_BY_QUALITY.high ? dpi : undefined
})
/** The dpi each stop draws the picture at on this device. */
const qualityHint = computed(() => ({
  label: t.value.frame.qualityHintLabel,
  body: fillBlanks(t.value.frame.qualityHint, { low: pngDpiFor('low'), medium: pngDpiFor('medium'), high: pngDpiFor('high') }),
}))
/** The stem the PDF and the PNG are saved under, with no switch's word added. It lives while the rows are shown, so
 * closing the panel forgets it. */
const typedName = ref<string>()
/** Without an extension, changing at once with each switch. */
const exportStem = computed(() => typedName.value ?? pdfFileName(props.project, namedChoices(choices.value, wordsNow.value), t.value).replace(/\.pdf$/, ''))
const fileLine = computed(() => ({
  label: t.value.frame.savesAs,
  value: exportStem.value,
  editLabel: t.value.frame.fileNameEdit,
  editTooltip: t.value.frame.fileNameTooltip,
  maxlength: MAX_EXPORT_FILE_NAME,
  normalize: (raw: string) => typedFileStem(raw) ?? '',
  fileName: true,
  testid: 'export-file-name',
}))
/** The same name the margin's pencil edits. */
const makerLine = computed(() => ({
  label: t.value.frame.nameOnExports,
  value: props.project.makerName ?? '',
  editLabel: t.value.panels.project.changeMaker,
  emptyText: t.value.saveBox.yourName,
  placeholder: t.value.saveBox.yourName,
  maxlength: MAX_MAKER_NAME,
  normalize: (raw: string) => raw.trim(),
  fileName: true,
  testid: 'export-maker-name',
}))
/** Empty brings the made name back. */
function onRename(name: string) {
  typedName.value = name || undefined
}
/** Kept on this device: the rail's row and the panel's section are one. */
const settings = usePanelSection(() => 'export:settings', () => true)
const makerOpen = ref(false)
/** Motif waits for a bead drawn in the Frame. */
const motifEmpty = computed(() => Object.keys(frame.value?.beads ?? {}).length === 0)
const files = computed(() => !props.rail && props.scope !== 'settings')
const exportBusy = computed(() => !!props.exporting)
const exportingText = computed(() => fillBlanks(props.exporting === 'pdf' ? t.value.saveBox.makingPdf : t.value.saveBox.makingPng, { name: projectNameOf(props.project) }))
</script>

<template>
  <div v-if="rail" class="export-section__rows" data-testid="export-files">
    <PanelItem :disabled="!frame || exportBusy" :name="t.frame.exportPicture" :body="pngValue" :disabled-body="pngValue" :aria-label="spoken(t.frame.exportPicture, pngValue)" data-testid="export-png" @select="emit('export-png')">
      PNG
      <BetaChip v-if="customFrame" feature="customFrameExports" name="PNG export" />
    </PanelItem>
    <PanelItem :disabled="!frame || exportBusy" :name="t.frame.exportChart" :body="pdfValue" :disabled-body="pdfValue" :aria-label="spoken(t.frame.exportChart, pdfValue)" data-testid="export-pdf" @select="emit('export-pdf')">
      PDF
      <BetaChip v-if="customFrame" feature="customFrameExports" name="PDF export" />
    </PanelItem>
    <MotifFileButton row :disabled="motifEmpty" @save-motif-file="emit('save-motif-file')" />
    <CutText class="export-section__name" :text="exportStem" data-testid="export-file-name" />
    <PanelItem :expanded="makerOpen" data-testid="export-maker-row" @select="makerOpen = !makerOpen">{{ t.frame.nameOnExports }}</PanelItem>
    <div v-if="makerOpen" class="export-section__file">
      <EditableLine v-bind="makerLine" bare @save="emit('save-maker-name', $event)" />
    </div>
    <PanelItem :expanded="settings.open.value" data-testid="export-settings-row" @select="settings.toggle()">{{ t.frame.exportSettings }}</PanelItem>
  </div>
  <div v-if="files" class="export-section__files" :class="{ 'export-section__files--four': scope === 'strip' }" data-testid="export-files">
    <AppButton
      variant="accent-2"
      icon="image"
      :label="t.frame.exportPicture"
      :tooltip="{ body: pngValue }"
      :aria-label="spoken(t.frame.exportPicture, pngValue)"
      :disabled="!frame || exportBusy"
      :data-panel-entry="opensOn === 'png' || undefined"
      data-testid="export-png"
      @click="emit('export-png', typedName)"
    >
      PNG
      <BetaChip v-if="customFrame" feature="customFrameExports" name="PNG export" />
    </AppButton>
    <AppButton
      variant="accent-2"
      icon="pdf"
      :label="t.frame.exportChart"
      :tooltip="{ body: pdfValue }"
      :aria-label="spoken(t.frame.exportChart, pdfValue)"
      :disabled="!frame || exportBusy"
      :data-panel-entry="opensOn === 'pdf' || undefined"
      data-testid="export-pdf"
      @click="emit('export-pdf', typedName)"
    >
      PDF
      <BetaChip v-if="customFrame" feature="customFrameExports" name="PDF export" />
    </AppButton>
    <MotifFileButton :disabled="motifEmpty" @save-motif-file="emit('save-motif-file')" />
    <AppButton
      v-if="scope === 'strip'"
      variant="primary"
      :icon="exportProjectFile.icon"
      :label="exportProjectFile.name(t)"
      :tooltip="{ body: t.frame.exportProjectBody }"
      :aria-label="`${exportProjectFile.name(t)}, ${t.frame.exportProjectBody}`"
      data-testid="export-project-file"
      @click="emit('export-project-file')"
    >
      {{ t.frame.exportFile }}
    </AppButton>
  </div>
  <template v-if="!rail">
    <div v-if="files" class="export-section__file">
      <EditableLine v-bind="fileLine" @save="onRename" />
    </div>
    <div class="export-section__file">
      <EditableLine v-bind="makerLine" @save="emit('save-maker-name', $event)" />
    </div>
  </template>
  <!-- Folded until opened, then kept on this device; in the rail its row folds it. -->
  <component :is="rail ? 'div' : PanelSection" v-if="!rail || settings.open.value" v-bind="rail ? { class: 'export-section__settings' } : { id: 'export:settings', folded: true, label: t.frame.exportSettings }">
    <div class="export-section__quality">
      <QualitySlider
        :label="t.frame.exportQuality"
        :stops="qualityStops"
        :hint="qualityHint"
        :model-value="quality"
        :disabled="exportBusy"
        @update:model-value="quality = parseExportQuality($event) ?? quality"
      />
      <p v-if="highPngDpi" class="export-section__line" data-testid="quality-pdf-capped">{{ fillBlanks(t.frame.qualityPdfCapped, { n: highPngDpi }) }}</p>
    </div>
    <PanelSwitchRow v-model="cover" :label="t.frame.coverPageLabel" :info-label="t.frame.coverPageInfoLabel" :body="t.frame.coverPageLine" testid="export-cover-page" />
    <PanelSwitchRow v-model="blackAndWhite" :label="t.frame.blackAndWhiteLabel" :info-label="t.frame.blackAndWhiteInfoLabel" :body="t.frame.blackAndWhiteLine" testid="export-black-and-white" />
    <PanelSwitchRow v-model="emptyGrid" :label="t.frame.emptyGridLabel" :info-label="t.frame.emptyGridInfoLabel" :body="t.frame.emptyGridLine" testid="export-empty-grid" />
    <PanelSwitchRow v-if="largeBeadsShown" v-model="largeBeads" :label="t.frame.largeBeadsLabel" :info-label="t.frame.largeBeadsInfoLabel" :body="t.frame.largeBeadsLine" testid="export-large-beads" />
    <PanelSwitchRow v-model="rowByRow" :label="t.frame.rowByRowLabel" :info-label="t.frame.rowByRowInfoLabel" :body="t.frame.rowByRowLine" testid="export-row-by-row" />
  </component>
  <slot />
  <LoadingState v-if="exporting" class="export-section__loading" compact :text="exportingText" />
</template>

<style scoped>
.export-section__rows > * {
  --panel-item-indent: calc(var(--space-6) + var(--space-16) + var(--space-8));
}

.export-section__rows :deep(.panel-item) {
  padding-inline: var(--panel-item-indent) var(--space-6);
}

.export-section__rows .export-section__file {
  padding-inline: var(--panel-item-indent) var(--space-6);
}

.export-section__rows :deep(.export-section__name) {
  padding: var(--space-4) var(--space-6) var(--space-4) var(--panel-item-indent);
  font: var(--type-meta-small);
  color: var(--muted);
}

.export-section__settings {
  padding-inline-start: var(--space-16);
}

/* In a narrow rail a long word breaks inside its stop, and the chosen one's name goes under the label. */
.export-section__settings :deep(.qs-head) {
  flex-wrap: wrap;
}

.export-section__settings :deep(.qs-chosen) {
  margin-inline-start: auto;
}

.export-section__settings :deep(.qs-stop > *) {
  max-width: 100%;
  overflow-wrap: anywhere;
}

.export-section__settings .export-section__quality,
.export-section__settings :deep(.panel-switch-row) {
  padding-inline: var(--space-4) var(--space-6);
}

.export-section__files {
  display: grid;
  grid-template-columns: repeat(3, minmax(min-content, 1fr));
  gap: var(--space-8);
  padding: var(--space-4) var(--space-10);
  container-type: inline-size;
}

/* A word wider than its quarter (a phone's "Archivo") takes what it needs from the others. */
.export-section__files--four {
  grid-template-columns: repeat(4, minmax(min-content, 1fr));
}

.export-section__files :deep(.app-button) {
  gap: var(--space-4);
  justify-content: center;
  padding-inline: var(--space-4);
}

.export-section__files :deep(.app-button > .beta-chip) {
  margin-inline: 0;
}

/* A third of a narrow row has no room for the icon, the name and a Beta chip: the buttons that carry the chip drop
   their icon. */
@container (max-width: 400px) {
  .export-section__files :deep(.app-button:has(> .beta-chip) > .icon) {
    display: none;
  }
}

/* A phone's row: the padding gives way, so the longest words still fit inside the panel. */
@container (max-width: 340px) {
  .export-section__files :deep(.app-button) {
    padding-inline: var(--space-2);
  }
}

/* Narrower still (a phone's longest Beta word): the button and the chip squeeze further. */
@container (max-width: 300px) {
  .export-section__files :deep(.app-button:has(> .beta-chip)) {
    gap: var(--space-2);
    padding-inline: var(--space-2);
  }

  .export-section__files :deep(.app-button > .beta-chip .beta-chip__label) {
    padding-inline: var(--space-2);
  }
}

.export-section__files > *,
.export-section__files :deep(.app-button) {
  width: 100%;
}

.export-section__quality {
  padding: 0 var(--space-10);
}

.export-section__line {
  margin: 0;
  padding: var(--space-4) 0 0;
  font: var(--type-meta-small);
  color: var(--muted);
}

.export-section__file {
  padding: 0 var(--space-10);
}

.export-section__loading {
  margin: var(--space-4) var(--space-10);
}
</style>
