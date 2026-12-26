<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref } from 'vue'
import { provideBeadColors, type BeadColors } from '../../composables/palette/useBeadColors'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { controlAction } from '../../composables/shell/controlRegistry'
import { providePalette, providePaletteLetters } from '../../composables/tools/usePalette'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useRevealWhenOpen } from '../../composables/ui/useRevealWhenOpen'
import type { BeadColorRow, TargetColor } from '../../domain/convertColors'
import { fillBlanks } from '../../domain/fillBlanks'
import { TOOLTIP_HOLD_MS } from '../../domain/hold'
import { isAddedColorId } from '../../domain/palette'
import { colorLabel, nameAlone, type LabelledColor } from '../../i18n/colorLabel'
import { formatList } from '../../i18n/listFormat'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { groupThousands } from '../../domain/formatNumber'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import BeadSwatchChip from '../palette/BeadSwatchChip.vue'
import BeadsTableRow from '../palette/BeadsTableRow.vue'
import type { BeadsTableForm } from '../palette/beadsTableTypes'
import { PICK_CLOSE } from '../shell/pickContext'
import ColorPopoverBody from '../tools/ColorPopoverBody.vue'

// Change and Empty act on every joined color. A pick applies and leaves the picker open; Close or Escape returns to
// Change.
const props = defineProps<{
  row: BeadColorRow
  form: BeadsTableForm
  grams?: string
  open: boolean
}>()

const emit = defineEmits<{ 'toggle-remap': [] }>()

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const actions = { change: controlAction('remap-color'), empty: controlAction('empty-color') }
const rowRef = ref<InstanceType<typeof BeadsTableRow>>()
const rowEl = computed(() => rowRef.value?.$el as HTMLElement | undefined)
const changeButton = ref<InstanceType<typeof IconButton>>()

const state = computed(() => props.row.choice?.kind)
const color = computed<LabelledColor | undefined>(() => {
  const target = props.row.result
  if (!target) return undefined
  const { hex, colorId, code, family, finish } = target
  return { hex, ...(colorId ? { id: colorId } : {}), ...(code ? { code } : {}), ...(family ? { family } : {}), ...(finish ? { finish } : {}) }
})
const name = computed(() => (color.value ? nameAlone(t.value, color.value, wizard.catalog.value) : words.value.empty))
const note = computed(() => {
  if (!color.value) return words.value.noBead
  if (state.value === 'exact') return words.value.keptExact
  return state.value === 'remap' ? words.value.remapped : undefined
})

const nameText = computed(() => (color.value ? colorLabel(t.value, color.value, wizard.catalog.value).text : words.value.empty))

/** An Exact or empty swatch is no bead of a catalog. */
const approximate = computed(() => (props.row.result?.code ? props.row.result.approximate === true : undefined))

const rowName = computed(() =>
  fillBlanks(
    pluralForm(locale.value, props.row.count, words.value.rowName),
    { hex: formatList(locale.value, props.row.pictureHexes), name: nameText.value + (approximate.value ? t.value.palette.beadColors.approximateSuffix : '') },
    { count: groupThousands(props.row.count, locale.value) },
  ),
)

/** A joined row's colors are equal bands across the one swatch. */
const pictureSwatch = computed(() => {
  const hexes = props.row.pictureHexes
  if (hexes.length === 1) return { backgroundColor: hexes[0] }
  const band = 100 / hexes.length
  const stops = hexes.map((hex, index) => `${hex} ${index * band}% ${(index + 1) * band}%`)
  return { backgroundImage: `linear-gradient(to right, ${stops.join(', ')})` }
})

const remapOn = computed(() => state.value === 'remap' || state.value === 'exact')

/** Change pressed while on puts the row back to its match. */
function onRemap() {
  if (remapOn.value && !props.open) wizard.setChoice(props.row.pictureHexes, undefined)
  else emit('toggle-remap')
}

function choose(target: TargetColor) {
  wizard.setChoice(props.row.pictureHexes, { kind: 'remap', target })
}

function pickSwatch(colorId: string) {
  const swatch = wizard.remapPalette.value.byId(colorId)
  if (!swatch) return
  choose({ hex: swatch.hex, ...(swatch.code ? { code: swatch.code } : {}), ...(!isAddedColorId(swatch.id) ? { colorId: swatch.id } : {}) })
}

function keepExact() {
  wizard.setChoice(props.row.pictureHexes, state.value === 'exact' ? undefined : { kind: 'exact' })
}

const selectedColorId = computed(() => {
  const hex = props.row.result?.hex
  return hex ? wizard.remapPalette.value.byHex(hex)?.id : undefined
})

/** The picker marks it as the Custom color's when no Palette swatch holds it. */
const customColor = computed(() => props.row.result?.hex)

// Pointing at the row rims its color's beads on the stage: a mouse or pen over it, a keyboard's focus in it, or a
// finger held on it, until it lifts. A press on a button is the button's own.
const point = (on: boolean) => wizard.highlight(on ? props.row.pictureHexes[0] : undefined)
let holding: ReturnType<typeof setTimeout> | undefined
function onEnter(event: PointerEvent) {
  if (event.pointerType !== 'touch') point(true)
}
function onDown(event: PointerEvent) {
  if (event.pointerType !== 'touch' || (event.target as Element).closest('button')) return
  holding = setTimeout(() => point(true), TOOLTIP_HOLD_MS)
}
function onRelease() {
  clearTimeout(holding)
  point(false)
}
function onFocus(event: FocusEvent) {
  if ((event.target as Element).matches(':focus-visible')) point(true)
}
function onBlur(event: FocusEvent) {
  if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) point(false)
}
onBeforeUnmount(onRelease)
const pointing = {
  pointerenter: onEnter,
  pointerleave: onRelease,
  pointerdown: onDown,
  pointerup: (event: PointerEvent) => event.pointerType === 'touch' && onRelease(),
  pointercancel: onRelease,
  focusin: onFocus,
  focusout: onBlur,
}

const beadColors: BeadColors = {
  available: computed(() => wizard.hasCatalog.value),
  state: wizard.catalogState,
  swatches: wizard.remapSwatches,
  bead: wizard.bead,
  catalog: computed(() => wizard.catalog.value),
  finishes: wizard.finishesApplied,
  load: async () => {},
  add: (hex: string, code?: string) => {
    const swatch = wizard.remapSwatches.value.find((entry) => entry.code === code)
    choose({ hex, ...(code ? { code } : {}), ...(swatch ? { family: swatch.family, finish: swatch.finish, ...(swatch.approximate ? { approximate: true as const } : {}) } : {}) })
    return 'added'
  },
}

async function close() {
  if (!props.open) return
  emit('toggle-remap')
  await nextTick()
  ;(changeButton.value?.$el as HTMLElement | undefined)?.querySelector('button')?.focus()
}

// A layer of its own, so Escape closes the picker first. It opens in the row, not over the page, so a press elsewhere
// goes through and leaves it open.
provide(PICK_CLOSE, () => {})
providePalette(wizard.remapPalette)
// The new Project has no Swatch letters to show yet: the open Project's are not this Palette's.
providePaletteLetters(undefined)
provideBeadColors(beadColors)
useOverlayLayer({ isOpen: () => props.open, root: () => rowEl.value, close: () => void close(), keepsPress: () => true })
// The picker opens under the row, often under the pane's fold.
useRevealWhenOpen(rowEl, () => props.open)
</script>

<template>
  <BeadsTableRow
    ref="rowRef"
    class="found-color"
    :form="form"
    :name="name"
    :hex="color?.hex"
    :code="color?.code"
    :note="note"
    :count="groupThousands(row.count, locale)"
    :grams="grams"
    :label="rowName"
    :open="open"
    :pointing="pointing"
    data-testid="found-color"
    :data-picture-hex="row.pictureHexes.join(' ')"
  >
    <template #swatches>
      <span class="found-color__swatch" :style="pictureSwatch" aria-hidden="true" data-testid="found-color-picture" />
      <AppIcon class="found-color__arrow" name="arrow-down" :size="12" />
      <span v-if="!row.result" class="found-color__swatch found-color__swatch--empty" aria-hidden="true" />
      <BeadSwatchChip v-else :hex="row.result.hex" :approximate="approximate" />
    </template>
    <template #actions>
      <IconButton
        ref="changeButton"
        variant="plain"
        :action="actions.change"
        :pressed="remapOn"
        :aria-expanded="open"
        :class="{ 'found-color__action--on': remapOn || open }"
        data-testid="found-color-remap"
        @click="onRemap"
      />
      <IconButton
        variant="plain"
        :action="actions.empty"
        :pressed="state === 'empty'"
        :class="{ 'found-color__action--on': state === 'empty' }"
        data-testid="found-color-empty"
        @click="wizard.toggleEmpty(row.pictureHexes)"
      />
    </template>

    <div v-if="open" class="found-color__picker" data-testid="found-color-picker">
      <ColorPopoverBody
        :color-hex="row.result?.hex"
        :color-approximate="approximate"
        :color-name="nameText"
        :selected-color-id="selectedColorId"
        :custom-color="customColor"
        :palette-label="words.newPalette"
        :editable="false"
        :add-another="false"
        @close="close"
        @select-color="pickSwatch"
        @select-custom-color="(hex) => choose({ hex })"
      >
        <template #head>
          <AppButton variant="in-box" size="sm" :selected="state === 'exact'" :aria-pressed="state === 'exact'" data-testid="found-color-keep-exact" @click="keepExact">
            {{ words.keepExact }}
          </AppButton>
        </template>
      </ColorPopoverBody>
    </div>
  </BeadsTableRow>
</template>

<style scoped>
.found-color {
  --bead-swatch: var(--found-swatch);
  /* Clear of the table's heading and its Total, which stay in view as the rows scroll. */
  scroll-margin-block: var(--space-32) var(--space-40);
}

/* Folded, the heading's arrow says it, and a hex stays whole. */
.found-color.beads-row--folded .found-color__arrow {
  display: none;
}

/* A finger held on a row shows its color on the stage, so it selects no text and opens no callout. */
@media (pointer: coarse) {
  .found-color {
    -webkit-touch-callout: none;
    user-select: none;
  }
}

.found-color__swatch {
  flex: none;
  box-sizing: border-box;
  width: var(--found-swatch);
  height: var(--found-swatch);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.found-color__swatch--empty {
  background: var(--bead-empty);
  border: 1px dashed var(--field-line);
  box-shadow: none;
}

.found-color__arrow {
  flex: none;
  color: var(--muted);
  transform: rotate(-90deg);
}

.found-color :deep(.found-color__action--on) {
  color: var(--canvas);
  background: var(--ink);
}

/* The button is lit with ink, so the ring is the surface color, inside the edge. */
.found-color :deep(.found-color__action--on:focus-visible) {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}

.found-color__picker {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  padding: var(--space-4) var(--space-10) var(--space-12);
}

/* In a narrow Colors list the head wraps rather than cutting the name. */
.found-color__picker :deep(.color-popover-body__head) {
  flex-wrap: wrap;
}

.found-color__picker :deep(.color-popover-body__name) {
  flex: 1 1 auto;
  min-width: min-content;
}
</style>
