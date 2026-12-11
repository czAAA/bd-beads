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
import { colorLabel, type LabelledColor } from '../../i18n/colorLabel'
import { formatList } from '../../i18n/listFormat'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { groupThousands } from '../../domain/formatNumber'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import BeadSwatchChip from '../palette/BeadSwatchChip.vue'
import ColorLabel from '../palette/ColorLabel.vue'
import { PICK_CLOSE } from '../shell/pickContext'
import ColorPopoverBody from '../tools/ColorPopoverBody.vue'

// One bead color Convert image's found colors become (FoundColorRow card; ticket 0863 joins the colors that become one):
// picture colors → what they became, the beads, Change and Empty, each on every joined color. Change opens the Tool pill's
// colour popover body in the row, Keep exact in its head; a pick applies and leaves it open; Close or Escape returns to Change.
const props = defineProps<{
  row: BeadColorRow
  open: boolean
}>()

const emit = defineEmits<{ 'toggle-remap': [] }>()

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const actions = { change: controlAction('remap-color'), empty: controlAction('empty-color') }
const rowEl = ref<HTMLElement>()
const changeButton = ref<InstanceType<typeof IconButton>>()

/** The two lines a color reads as (FoundColorRow card): its label (code and name, or hex; ticket 0760) over where it is from.
 * A Bead color has no second line: its code says it is a bead, and the line under Colors says the beads are real (ticket 0966). */
function linesOf(target: TargetColor): { color: LabelledColor; source?: string } {
  const color = { hex: target.hex, ...(target.colorId ? { id: target.colorId } : {}), ...(target.code ? { code: target.code } : {}), ...(target.family ? { family: target.family } : {}), ...(target.finish ? { finish: target.finish } : {}) }
  if (target.code) return { color }
  if (target.colorId && !isAddedColorId(target.colorId)) return { color }
  return { color, source: t.value.palette.customColorLabel }
}

const state = computed(() => props.row.choice?.kind)
const lines = computed<{ color?: LabelledColor; source?: string }>(() => {
  const result = props.row.result
  if (!result) return { source: words.value.noBead }
  const own = linesOf(result)
  if (state.value === 'exact') return { ...own, source: [words.value.keptExact, own.source].filter(Boolean).join(' · ') }
  if (state.value === 'remap') return { ...own, source: [words.value.remapped, own.source].filter(Boolean).join(' · ') }
  return own
})

const nameText = computed(() => (lines.value.color ? colorLabel(t.value, lines.value.color, wizard.catalog.value).text : words.value.empty))

/** A Bead color made from its family and Finish says so (ticket 0905); an Exact or empty swatch is no bead of a catalog. */
const approximate = computed(() => (props.row.result?.code ? props.row.result.approximate === true : undefined))

const rowName = computed(() =>
  fillBlanks(
    pluralForm(locale.value, props.row.count, words.value.rowName),
    { hex: formatList(locale.value, props.row.pictureHexes), name: nameText.value + (approximate.value ? t.value.palette.beadColors.approximateSuffix : '') },
    { count: groupThousands(props.row.count, locale.value) },
  ),
)

/** The picture's color, or a joined row's colors as equal bands across the one swatch (FoundColorRow card, ticket 0863). */
const pictureSwatch = computed(() => {
  const hexes = props.row.pictureHexes
  if (hexes.length === 1) return { backgroundColor: hexes[0] }
  const band = 100 / hexes.length
  const stops = hexes.map((hex, index) => `${hex} ${index * band}% ${(index + 1) * band}%`)
  return { backgroundImage: `linear-gradient(to right, ${stops.join(', ')})` }
})

const remapOn = computed(() => state.value === 'remap' || state.value === 'exact')

/** Change pressed while on puts the row back to its match; off, it opens the picker in the row. */
function onRemap() {
  if (remapOn.value && !props.open) wizard.setChoice(props.row.pictureHexes, undefined)
  else emit('toggle-remap')
}

function choose(target: TargetColor) {
  wizard.setChoice(props.row.pictureHexes, { kind: 'remap', target })
}

/** A swatch of the new Palette picked: the found color remapped (or merged with another that uses it). */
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

/** The found color's hex, which the picker marks as the Custom color's when no Palette swatch holds it. */
const customColor = computed(() => props.row.result?.hex)

// Pointing at the row rims its color's beads on the stage (ticket 1356): a mouse or pen over it, a keyboard's focus in
// it, or a finger held on it, until it lifts. A press on a button is the button's own.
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

/** The Bead colors list, as the popover's own: picking a code remaps to it, and the code joins the grid. */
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

// The picker is a layer of its own, so Escape closes it first and returns to Change. It opens in the row, not over the
// page, so a press elsewhere goes through and leaves it open.
provide(PICK_CLOSE, () => {})
providePalette(wizard.remapPalette)
// The new Project has no Swatch letters to show yet: the open Project's are not this Palette's (ticket 1092).
providePaletteLetters(undefined)
provideBeadColors(beadColors)
useOverlayLayer({ isOpen: () => props.open, root: () => rowEl.value, close: () => void close(), keepsPress: () => true })
// The picker opens under the row, often under the pane's fold: the row and its picker scroll into view (ticket 0862).
useRevealWhenOpen(rowEl, () => props.open)
</script>

<template>
  <li ref="rowEl" class="found-color" :class="{ 'found-color--open': open }" data-testid="found-color" :data-picture-hex="row.pictureHexes.join(' ')">
    <div
      class="found-color__row"
      role="group"
      :aria-label="rowName"
      @pointerenter="onEnter"
      @pointerleave="onRelease"
      @pointerdown="onDown"
      @pointerup="$event.pointerType === 'touch' && onRelease()"
      @pointercancel="onRelease"
      @focusin="onFocus"
      @focusout="onBlur"
    >
      <span class="found-color__from" aria-hidden="true">
        <span class="found-color__swatch" :style="pictureSwatch" data-testid="found-color-picture" />
        <AppIcon class="found-color__arrow" name="arrow-down" :size="12" />
      </span>
      <span class="found-color__becomes">
        <span v-if="!row.result" class="found-color__swatch found-color__swatch--empty" aria-hidden="true" />
        <BeadSwatchChip v-else :hex="row.result.hex" :approximate="approximate" />
        <span class="found-color__lines">
          <ColorLabel v-if="lines.color" class="found-color__name" :color="lines.color" :catalog="wizard.catalog.value" data-testid="found-color-name" />
          <span v-else class="found-color__name" data-testid="found-color-name">{{ words.empty }}</span>
          <span v-if="lines.source" class="found-color__source" data-testid="found-color-source">{{ lines.source }}</span>
        </span>
      </span>
      <span class="found-color__count">{{ groupThousands(row.count, locale) }}</span>
      <span class="found-color__action">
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
      </span>
      <span class="found-color__action">
        <IconButton
          variant="plain"
          :action="actions.empty"
          :pressed="state === 'empty'"
          :class="{ 'found-color__action--on': state === 'empty' }"
          data-testid="found-color-empty"
          @click="wizard.toggleEmpty(row.pictureHexes)"
        />
      </span>
    </div>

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
  </li>
</template>

<style scoped>
.found-color {
  /* Revealed clear of the table's heading row, pinned at the top of the list as it scrolls. */
  scroll-margin-top: var(--space-32);
  list-style: none;
  border-top: 1px solid var(--line-soft);
}

.found-color--open {
  background: var(--surface);
  border-radius: var(--radius-md);
}

:root[data-theme='dark'] .found-color--open {
  background: var(--elevated);
}

:root[data-theme='contrast'] .found-color--open {
  border: 2px solid var(--line);
}

/* The columns are the heading row's too (FoundColorsHeader): from picture, becomes, beads, Change, Empty. */
.found-color__row {
  display: grid;
  grid-template-columns: var(--found-columns);
  column-gap: var(--space-8);
  align-items: center;
  min-height: var(--panel-row-two-line);
  padding: 0 var(--space-4) 0 var(--space-6);
}

/* A finger held on a row shows its color on the stage, so it selects no text and opens no callout. */
@media (pointer: coarse) {
  .found-color__row {
    min-height: var(--panel-row-two-line-touch);
    -webkit-touch-callout: none;
    user-select: none;
  }
}

.found-color__action {
  display: flex;
  justify-content: center;
}

.found-color__from,
.found-color__becomes {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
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

/* A table under 360px wide (FoundColorRow card, ticket 0782): the narrow columns, so a hex stays whole on one line. The
 * arrow is left to the heading's "From picture → Becomes". */
@container found-colors (width < 360px) {
  .found-color__row {
    grid-template-columns: var(--found-columns-narrow);
    column-gap: var(--space-4);
  }

  .found-color__arrow {
    display: none;
  }
}

/* On touch a row is `panel-row-two-line-touch` tall. In a table 328 to 360 px wide (a phone's sheet) the narrow columns
 * keep the arrow; a narrower table keeps a hex whole instead. */
@media (pointer: coarse) {
  .found-color__row {
    min-height: var(--panel-row-two-line-touch);
  }
}

@container found-colors (width >= 328px) and (width < 360px) {
  .found-color__row {
    grid-template-columns: var(--found-columns-sheet);
  }

  .found-color__from {
    gap: var(--space-4);
  }

  .found-color__arrow {
    display: block;
  }
}

.found-color__lines {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.found-color__name,
.found-color__source {
  overflow-wrap: anywhere;
}

.found-color__name {
  font: var(--type-control);
  color: var(--ink);
}

.found-color__source {
  font: var(--type-meta-small);
  color: var(--muted);
}

.found-color__count {
  font: var(--type-meta);
  color: var(--ink);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.found-color__row :deep(.found-color__action--on) {
  color: var(--canvas);
  background: var(--ink);
}

/* Lit with ink: the ring is the surface color, inside the edge (KeyboardFocus card, ticket 0857). */
.found-color__row :deep(.found-color__action--on:focus-visible) {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}

.found-color__picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  padding: var(--space-4) var(--space-10) var(--space-12);
}

/* In a narrow Colors list (a phone's column) the head wraps rather than cutting the name: Keep exact goes under it. */
.found-color__picker :deep(.color-popover-body__head) {
  flex-wrap: wrap;
}

.found-color__picker :deep(.color-popover-body__name) {
  flex: 1 1 auto;
  min-width: min-content;
}
</style>
