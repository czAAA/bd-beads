<script setup lang="ts">
import { computed, reactive, ref, toRef } from 'vue'
import { findBead } from '../../domain/beads'
import { NO_FRAME } from '../../domain/layerRecord'
import { isDiamond } from '../../domain/frameLayout'
import { followsWeave, frameShapeOf, techniquesOf, type FrameSettingName } from '../../domain/frameShape'
import type { Project } from '../../domain/project'
import { pieceFaceOf, wholePieceOf } from '../../domain/pieceFaces'
import { MAX_PROJECT_NAME } from '../../domain/projectName'
import { formatMm, formatSizeMm } from '../../domain/projectSize'
import {
  BAND_CLASP_MM,
  designSizes,
  starterBeadCount,
  starterMeasure,
  STARTER_BEAD_ID,
  starterSizeRanges,
  sizesIn,
  sizesWith,
  usRingSize,
  type Starter,
  type StarterChoice,
  type StarterProjectChoice,
  type StarterSize,
  type StarterSizeName,
} from '../../domain/starters'
import { plural } from '../../i18n/plural'
import { faceInfoWords, faceOfPieceWords } from '../../i18n/pieceFaceWords'
import { starterCountWords, starterName } from '../../i18n/starterWords'
import { useI18n } from '../../i18n/useI18n'
import { widthNote } from '../../i18n/widthNote'
import { useStarterColors } from '../../composables/project/useStarterColors'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { weaveSettings, type Technique, type TechniqueSettings, type Weave } from '../../domain/weave'
import AppNote from '../ui/AppNote.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import AppStepper from '../ui/form/AppStepper.vue'
import FieldCounter from '../ui/form/FieldCounter.vue'
import FormField from '../ui/form/FormField.vue'
import TextField from '../ui/form/TextField.vue'
import PanelSection from '../shell/PanelSection.vue'
import LayerSettings from './LayerSettings.vue'
import { layerSummary } from './layerSettingsOf'
import StarterPicture from './StarterPicture.vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { customFrameInBeta, customFrameName } from '../../domain/betaFeatures'
import BetaChip from '../ui/BetaChip.vue'

// A Starter's setup (tickets 0596, 0597, 0671, 0952, 1336; StarterGallery card, Setup): the live picture, one stepper per
// size, the Estimated size, then Name (New Project only) and the Frame's Layer settings folded under Beads and technique.
// The design is drawn at whatever size is set, so there is nothing to turn on or off.
const props = defineProps<{ starter: Starter; project?: Project }>()
const emit = defineEmits<{ submit: [choice: StarterProjectChoice] }>()

const { t, locale } = useI18n()

const name = ref('')
/** The Frame's Layer settings (ADR 0079, ticket 0671), pre-filled from the Starter: its Weave and Bead. A New Project
 * takes the device's start Background, as the New Project form does (ticket 0881); the setup has no control for it. */
const technique = ref<Technique>(props.starter.weave.technique)
const settings = ref<TechniqueSettings>({ ...props.starter.weave.techniqueSettings })
const beadId = ref(STARTER_BEAD_ID)
const deviceBackground = useCanvasBackground().start
/** The chosen Technique with its settings at their values, each within its range. */
const weave = computed<Weave>(() => {
  const techniqueSettings = weaveSettings({ technique: technique.value, techniqueSettings: settings.value })
  return { technique: technique.value, ...(Object.keys(techniqueSettings).length > 0 ? { techniqueSettings } : {}) }
})
const sizes = reactive(designSizes(props.starter))

const optionName = computed(() => starterName(t.value, props.starter))
const colors = useStarterColors(toRef(props, 'starter'), beadId)
const choice = computed<StarterChoice>(() => ({ sizes: { ...sizes }, weave: weave.value, ...(colors.value ? { colors: colors.value } : {}) }))

/** A size set from its stepper, within its range, the others kept with it as the Starter keeps them (a Fringe earring's
 * Top rows and Width, ticket 1336). */
function setSize(size: StarterSize, value: number) {
  if (!Number.isFinite(value)) return
  Object.assign(sizes, sizesWith(props.starter, sizes, size.id, value, weave.value))
  widthKept.value = undefined
}

/** The Width a Weave change moved (a peyote top keeps a middle column, ticket 0814; `widthNote`), said in a note until a size
 * changes again; none while it kept its own. */
const widthKept = ref<number>()

/** The Frame's Technique or a setting of it chosen (ticket 0814): a Custom frame's sizes kept to what its layout takes
 * in it and a Width that has to change said why. */
function setWeave(chosen: Technique, values: TechniqueSettings) {
  technique.value = chosen
  settings.value = values
  const was = sizes.topWidth
  Object.assign(sizes, sizesIn(props.starter, sizes, weave.value))
  widthKept.value = was !== undefined && sizes.topWidth !== was ? sizes.topWidth : undefined
}

/** A size's words: a setting of the Starter's Frame shape its words from the Frame panel, a Ring's or Band's its own; its hint
 * beside it. */
function sizeWords(size: StarterSize): { label: string; less: string; more: string; hint: string } {
  const custom = frameShapeOf(props.starter)?.settings.some((setting) => setting.id === size.id) ?? false
  const words = custom ? t.value.frame.sizeSettings[size.labelKey as FrameSettingName] : t.value.starters.setupSizes[size.labelKey as 'width' | 'ringSize' | 'wrist']
  const { fringeLengthMiddle, fringeStepLower, fringeStepSlanted, ...sizeHints } = t.value.starters.sizeHints
  // Under a diamond's notch an outer strand may be the longest, and each hangs lower than its neighbour, not longer (ticket 1433).
  // A Slanted fringe grows from one side to the other, not toward its middle (ticket 1432).
  const hints: Partial<Record<StarterSizeName, string>> = isDiamond(props.starter.topShape)
    ? { ...sizeHints, fringeLength: fringeLengthMiddle, fringeStep: fringeStepLower }
    : props.starter.fringeStyle === 'slanted' ? { ...sizeHints, fringeStep: fringeStepSlanted } : sizeHints
  const us = fillBlanks(t.value.starters.sizeHints.ringSizeUs, { size: usRingSize(sizes.ringSize ?? size.default) })
  const hint = size === props.starter.sizes[0] && custom ? t.value.starters.hints[props.starter.shape!] : size.id === 'ringSize' ? us : hints[size.id]
  return { label: words.label, less: words.less, more: words.more, hint: hint ?? '' }
}

/** A size's stepper range now, with the others as they are. */
function rangeOf(size: StarterSize): { min: number; max: number } {
  return starterSizeRanges(props.starter, sizes, weave.value)[size.id]!
}

const bead = computed(() => findBead(beadId.value))

/** The piece a Kaleidocycle's Frame is one face of (ticket 0876): its estimate gives the face's beads and the piece's,
 * the whole piece's as Beads needed counts it, its joins' 15/0s apart (ticket 0877). */
const face = computed(() => pieceFaceOf(props.starter.shape))
const faceInfo = computed(() => face.value && faceInfoWords(t.value, face.value))

/** The Estimated size and the lines under it (StarterGallery card, Setup 3): a Shape's or earring's width × height, a
 * Ring's inside and width, a Band's width × length; the bead count, a pair's, and a Ring's or Band's rows. */
const estimate = computed(() => {
  if (!bead.value) return { value: '', lines: [] as string[] }
  const words = t.value.starters
  const units = { mm: t.value.form.unitMm, cm: t.value.form.unitCm }
  const measure = starterMeasure(props.starter, choice.value, bead.value)
  const count = starterCountWords(t.value, locale.value, props.starter, choice.value, bead.value)
  if (measure.shape === 'ring') {
    const value = fillBlanks(words.ringEstimate, { inside: formatMm(measure.insideMm, locale.value), width: formatMm(measure.widthMm, locale.value) })
    return { value, lines: [count, plural(locale.value, measure.rows, words.rowsRound)] }
  }
  if (measure.shape === 'band') {
    const clasp = `${formatMm(BAND_CLASP_MM / 10, locale.value)} ${t.value.form.unitCm}`
    const value = formatSizeMm({ widthMm: measure.widthMm, heightMm: measure.lengthMm }, units, locale.value)
    return { value, lines: [count, plural(locale.value, measure.rows, words.bandRows), fillBlanks(words.claspLeft, { clasp })] }
  }
  const value = formatSizeMm(measure, units, locale.value)
  const whole = face.value && wholePieceOf({ shape: props.starter.shape, settings: choice.value.sizes }, starterBeadCount(props.starter, choice.value, bead.value))
  if (face.value && whole) {
    const small = fillBlanks(words.smallForPiece, { count: groupThousands(whole.small, locale.value) })
    return { value, lines: [faceOfPieceWords(t.value, face.value), count, plural(locale.value, whole.beads, words.forPiece), small] }
  }
  if (!props.starter.pair) return { value, lines: [count] }
  return { value, lines: [count, plural(locale.value, 2 * starterBeadCount(props.starter, choice.value, bead.value), words.forPair)] }
})

/** The folded Beads and technique row's values (ticket 0952): the Name typed, the Technique and the Bead. */
const beadsSummary = computed(() => [name.value.trim(), layerSummary(t.value, { technique: technique.value, bead: bead.value })].filter(Boolean).join(' · '))

const pictureName = computed(() => fillBlanks(t.value.starters.pictureWithDesign, { option: optionName.value }))

function onSubmit() {
  emit('submit', { ...choice.value, name: name.value.trim() || optionName.value, beadId: beadId.value, ...(props.project ? {} : { background: deviceBackground.value }) })
}
</script>

<template>
  <form id="starter-setup-form" class="starter-setup" novalidate data-testid="starter-setup" @submit.prevent="onSubmit">
    <div class="starter-setup__picture" role="img" :aria-label="pictureName" data-testid="starter-setup-picture">
      <StarterPicture :starter="starter" :choice="choice" :bead-id="bead?.id" :drawn-px="320" />
    </div>
    <p v-if="starter.shape" class="starter-setup__option" data-testid="starter-setup-option">
      {{ optionName }}<BetaChip v-if="customFrameInBeta(starter.shape)" feature="customFrames" :name="customFrameName(optionName)" />
    </p>

    <div v-for="size in starter.sizes" :key="size.id" class="starter-setup__size" :data-testid="`starter-size-${size.id}`">
      <span class="starter-setup__label" :data-testid="`starter-size-label-${size.id}`">
        <span>{{ sizeWords(size).label }}</span>
        <span class="starter-setup__hint">{{ sizeWords(size).hint }}</span>
      </span>
      <AppStepper
        :model-value="sizes[size.id] ?? size.default"
        :min="rangeOf(size).min"
        :max="rangeOf(size).max"
        :value-label="sizeWords(size).label"
        :decrease-label="sizeWords(size).less"
        :increase-label="sizeWords(size).more"
        :decrease-testid="`starter-size-decrease-${size.id}`"
        :increase-testid="`starter-size-increase-${size.id}`"
        :value-testid="`starter-size-value-${size.id}`"
        @update:model-value="setSize(size, $event)"
      />
    </div>

    <!-- Said by the Width it moved, so it shows with the Beads and technique row folded too. -->
    <AppNote v-if="widthKept !== undefined" data-testid="starter-width-note">{{ widthNote(t.frame, weave, widthKept) }}</AppNote>

    <div class="starter-setup__estimate" role="group" :aria-label="t.size.estimateLabel">
      <p class="starter-setup__estimate-row">
        <span>{{ t.size.estimateLabel }}</span>
        <strong data-testid="starter-estimate">{{ estimate.value }}</strong>
      </p>
      <p class="starter-setup__count" data-testid="starter-count">
        {{ estimate.lines.join(' · ') }}
        <InfoTooltipButton v-if="faceInfo" :label="t.starters.faceInfoLabel" :body="faceInfo" data-testid="starter-face-info" />
      </p>
    </div>

    <!-- Name and the Layer settings, the questions a stranger cannot answer yet, folded under one row that shows their
         values (ticket 0952). -->
    <PanelSection id="starter:beads" :label="t.starters.beadsAndTechnique" :summary="beadsSummary" folded class="starter-setup__fold" data-testid="starter-beads">
      <div class="starter-setup__beads">
        <FormField v-if="!project" :label="t.form.nameLabel" label-for="starter-name-input" :aside="t.form.optional">
          <TextField id="starter-name-input" v-model="name" data-testid="starter-name-input" type="text" :maxlength="MAX_PROJECT_NAME" :placeholder="optionName" />
          <template #after><FieldCounter :length="name.length" :max="MAX_PROJECT_NAME" /></template>
        </FormField>

        <LayerSettings
          :layer="NO_FRAME"
          :technique="technique"
          :technique-settings="settings"
          :techniques="techniquesOf(starter)"
          :without-technique-settings="!followsWeave(starter)"
          :bead="bead"
          testid="starter"
          @set-technique="setWeave($event, settings)"
          @set-setting="(id, value) => setWeave(technique, { ...settings, [id]: value })"
          @pick-bead="beadId = $event"
        />

      </div>
    </PanelSection>
  </form>
</template>

<style scoped>
.starter-setup {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

/* The large live picture (StarterGallery card, Setup 1). */
.starter-setup__option {
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.starter-setup__picture {
  box-sizing: border-box;
  height: var(--starter-picture-height);
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

/* The folded row's values are never shortened: with no room beside its label they take a line of their own and wrap,
 * as a kept summary does (PanelSection; ticket 0952). */
.starter-setup :deep(.starter-setup__fold .panel-section__header) {
  flex-wrap: wrap;
  padding-block: var(--space-4);
}

.starter-setup :deep(.starter-setup__fold .panel-section__summary) {
  white-space: normal;
}

/* Name and the Layer settings inside the folded row (ticket 0952), spaced as the setup is. */
.starter-setup__beads {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  padding-top: var(--space-8);
}

.starter-setup__size {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  align-items: flex-start;
}

.starter-setup__label {
  align-self: stretch;
  display: flex;
  gap: var(--space-8);
  justify-content: space-between;
  font: var(--type-control);
}

.starter-setup__hint {
  font: var(--type-meta);
  color: var(--muted);
}

.starter-setup__estimate {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-10) var(--space-12);
  background: var(--surface);
  border-radius: var(--radius-lg);
}

.starter-setup__estimate-row {
  display: flex;
  gap: var(--space-8);
  justify-content: space-between;
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.starter-setup__estimate-row strong {
  font-family: var(--font-mono);
  font-weight: inherit;
  font-variant-numeric: tabular-nums;
}

.starter-setup__count {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  justify-content: flex-end;
  margin: 0;
  font: var(--type-meta);
  color: var(--muted);
  text-align: right;
}
</style>
