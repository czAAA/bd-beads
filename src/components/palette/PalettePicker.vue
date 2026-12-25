<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useBeadColorsList } from '../../composables/palette/useBeadColors'
import { useColorLabels } from '../../composables/palette/useColorLabels'
import { useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useMoveColor, useMoveSection, usePalette, usePaletteLetters, useRecentColors, useRemoveAddedColor, useRemoveSection } from '../../composables/tools/usePalette'
import { useSwatchDrag } from '../../composables/tools/useSwatchDrag'
import { CUSTOM_COLORS, PALETTE_SHORTCUTS, RECENT_SHORTCUTS, catalogName, isAddedColorId, type PaletteColor } from '../../domain/palette'
import { useI18n } from '../../i18n/useI18n'
import AppNote from '../ui/AppNote.vue'
import AppSwatch from '../ui/AppSwatch.vue'
import IconButton from '../ui/IconButton.vue'
import PickColorButton from './PickColorButton.vue'
import PaletteChosenLine from './PaletteChosenLine.vue'
import { useClosePopoverOnPick } from '../shell/pickContext'
import { fillBlanks } from '../../domain/fillBlanks'

const props = defineProps<{
  selectedColorId?: string
  editing?: boolean
  wide?: boolean
  pickTile?: boolean
  /** The Convert image picker's rows have no room for the sections' label lines. */
  noLabels?: boolean
}>()
const emit = defineEmits<{
  select: [colorId: string]
}>()
const { t } = useI18n()
const palette = usePalette()
const recents = useRecentColors()
/** A color that is one of the pill's recent chips stays in its slot, so the grid never shifts as colors are used. */
const colors = computed(() => palette.value.colors)
/** Each swatch with its slot across all the sections, which Shift+4…0 count. */
const sections = computed(() => {
  let slot = 0
  return palette.value.sections.map((section) => ({
    id: section.id,
    name: section.id === CUSTOM_COLORS ? t.value.palette.customColors : catalogName(section.id),
    colors: section.colors.map((color) => ({ color, slot: slot++ })),
  }))
})
const sectionOfSlot = (slot: number | undefined) => (slot === undefined ? undefined : colors.value[slot] && (colors.value[slot]!.catalog ?? CUSTOM_COLORS))
const isRecent = (color: PaletteColor) => recents.value.includes(color.hex)
const closePanel = useClosePopoverOnPick()

// A swatch picked from the Bead's Color catalog is named from it, so the catalog loads once one is held.
const beadColors = useBeadColorsList()
const { labelOf, codeNameOf } = useColorLabels(() => colors.value)
function approximateOf(color: PaletteColor): boolean | undefined {
  if (!color.code) return undefined
  return beadColors?.swatches.value.find((swatch) => swatch.code === color.code)?.approximate
}

const gridEl = ref<HTMLElement>()
const roving = useRovingFocus(gridEl, { selector: '.palette-picker__swatch' })
const removeAdded = useRemoveAddedColor()
const removeSection = useRemoveSection()
const moveSection = useMoveSection()

const replaceColor = useReplaceColor()
/** Edit palette's chosen color, what its line acts on: on entering the paint color, else the first swatch. */
const chosenId = ref<string>()
watch(
  () => props.editing,
  (editing) => (chosenId.value = editing ? props.selectedColorId : undefined),
  { immediate: true },
)
const chosen = computed(() => (props.editing ? (colors.value.find((color) => color.id === chosenId.value) ?? colors.value[0]) : undefined))
// A removed one gives way to the first, and an Undo does not choose it again.
watch(chosen, (color) => (chosenId.value = color?.id))
/** The swatch that wears the ring: in Edit palette the chosen one, else the paint color. */
const ringedId = computed(() => (props.editing ? chosen.value?.id : props.selectedColorId))

const paletteLetters = usePaletteLetters()
const letterOf = (color: PaletteColor) => paletteLetters?.letters.value[color.hex]
const lettersShown = computed(() => !!paletteLetters?.shown.value)
/** What the last letter typed did to another color: it had the letter, and got this color's in trade. */
const swapNote = ref<string>()
watch(() => props.editing, () => (swapNote.value = undefined))
// Any later change of the letters (an Undo, another letter) takes the note away.
watch(() => paletteLetters?.letters.value, () => (swapNote.value = undefined), { flush: 'sync' })

function changeLetter(color: PaletteColor, letter: string) {
  const swap = paletteLetters?.setLetter(color.hex, letter)
  const other = swap && colors.value.find((held) => held.hex === swap.hex)
  if (!swap || !other) return
  swapNote.value = fillBlanks(t.value.palette.letterSwapped, { name: labelOf(color).text, letter, other: labelOf(other).text, otherLetter: swap.letter })
}

function isStop(colorId: string, index: number): boolean {
  const ringed = colors.value.some((color) => color.id === ringedId.value)
  return ringed ? colorId === ringedId.value : index === 0
}

function remove(colorId: string) {
  removeAdded?.(colorId)
}

// A swatch never changes section. The slots own Shift+4…0 in order, so the swatch landing in the first slot is Shift+4.
const moveColor = useMoveColor()
const drag = useSwatchDrag(
  (from, to) => moveColor?.(from, to),
  (x, y) => {
    const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-color-id]')?.dataset.colorId
    const slot = colors.value.findIndex((color) => color.id === id)
    return slot < 0 || sectionOfSlot(slot) !== sectionOfSlot(drag.draggingFrom.value) ? undefined : slot
  },
)

const sectionDrag = useSwatchDrag(
  (from, to) => moveSection?.(sections.value[from]!.id, to - from),
  (x, y) => {
    const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-section-id]')?.dataset.sectionId
    const index = sections.value.findIndex((section) => section.id === id)
    return index < 0 ? undefined : index
  },
)

async function nudgeSection(index: number, by: number) {
  if (!moveSection || !sections.value[index + by]) return
  const id = sections.value[index]!.id
  moveSection(id, by)
  await nextTick()
  gridEl.value?.querySelector<HTMLElement>(`[data-section-id="${id}"] .palette-picker__handle`)?.focus()
}

function onHandleKeydown(event: KeyboardEvent, index: number) {
  if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
  event.preventDefault()
  event.stopPropagation()
  void nudgeSection(index, event.key === 'ArrowUp' ? -1 : 1)
}

async function nudge(slot: number, by: number) {
  if (!moveColor || !colors.value[slot + by] || sectionOfSlot(slot + by) !== sectionOfSlot(slot)) return
  const colorId = colors.value[slot]!.id
  moveColor(slot, slot + by)
  await nextTick()
  gridEl.value?.querySelector<HTMLElement>(`[data-color-id="${colorId}"]`)?.focus()
}

/** Choosing a swatch ends the visit to the colour popover, so it closes. */
function pick(color: PaletteColor) {
  if (drag.consumeDrag()) return
  if (props.editing) {
    chosenId.value = color.id
    return
  }
  emit('select', color.id)
  closePanel()
}

function replaceChosen(color: PaletteColor) {
  closePanel()
  replaceColor?.open(color.hex, 'edit-palette')
}

/** In Edit palette it ends with the letter, Letters on or off. */
function swatchLabel(color: PaletteColor, slot: number): string {
  const suffix = approximateOf(color) ? t.value.palette.beadColors.approximateSuffix : ''
  const name = isAddedColorId(color.id) ? labelOf(color).text + suffix : `${t.value.palette.colorLabel} ${slot + 1}, ${labelOf(color).text}${suffix}`
  const letter = lettersShown.value || props.editing ? letterOf(color) : undefined
  return letter ? fillBlanks(t.value.palette.swatchLetter, { name, letter }) : name
}

function onSwatchKeydown(event: KeyboardEvent, colorId: string, position: number) {
  if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault()
    event.stopPropagation()
    void nudge(position, event.key === 'ArrowLeft' ? -1 : 1)
    return
  }
  if (!removeAdded || (event.key !== 'Delete' && event.key !== 'Backspace')) return
  event.preventDefault()
  event.stopPropagation()
  remove(colorId)
}
</script>

<template>
  <div
    ref="gridEl"
    class="palette-picker"
    :class="{ 'palette-picker--wide': wide, 'palette-picker--plain': noLabels }"
    role="group"
    :aria-label="t.palette.pickerLabel"
    data-testid="palette-picker"
    @keydown="roving.onKeydown"
  >
    <section
      v-for="(section, sectionIndex) in sections"
      :key="section.id"
      class="palette-picker__section"
      :class="{
        'palette-picker__section--dragging': sectionDrag.draggingFrom.value === sectionIndex,
        'palette-picker__section--before': sectionDrag.draggingFrom.value !== undefined && sectionDrag.hoverSlot.value === sectionIndex && sectionDrag.draggingFrom.value > sectionIndex,
        'palette-picker__section--after': sectionDrag.draggingFrom.value !== undefined && sectionDrag.hoverSlot.value === sectionIndex && sectionDrag.draggingFrom.value < sectionIndex,
      }"
      data-testid="palette-section"
      :data-section-id="section.id"
    >
      <div v-if="!noLabels" class="palette-picker__label-line">
        <button
          v-if="editing && moveSection"
          type="button"
          class="palette-picker__label palette-picker__handle"
          :aria-label="fillBlanks(t.palette.moveSection, { section: section.name })"
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          data-testid="palette-section-handle"
          @pointerdown="sectionDrag.onPointerDown($event, sectionIndex)"
          @keydown="onHandleKeydown($event, sectionIndex)"
        >
          {{ section.name }}
        </button>
        <span v-else class="palette-picker__label" data-testid="palette-section-name">{{ section.name }}</span>
        <IconButton
          v-if="editing && removeSection"
          class="palette-picker__remove-section"
          variant="plain"
          icon="delete"
          :icon-size="16"
          :label="fillBlanks(t.palette.removeSection, { section: section.name })"
          tooltip
          data-testid="palette-section-remove"
          @click="removeSection(section.id)"
        />
      </div>
      <div class="palette-picker__grid">
        <span v-for="{ color, slot } in section.colors" :key="color.id" class="palette-picker__cell">
          <AppSwatch
            :color="color.hex"
            :label="swatchLabel(color, slot)"
            :tooltip-name="color.code ? codeNameOf(color) : undefined"
            :selected="color.id === ringedId"
            :approximate="approximateOf(color)"
            :recent="isRecent(color)"
            :hotkey="PALETTE_SHORTCUTS[RECENT_SHORTCUTS + slot] ? `Shift+${PALETTE_SHORTCUTS[RECENT_SHORTCUTS + slot]!.keyLabel}` : undefined"
            :letter="lettersShown ? letterOf(color) : undefined"
            class="palette-picker__swatch"
            :class="{
              'palette-picker__swatch--dragging': drag.draggingFrom.value === slot,
              'palette-picker__swatch--target': drag.draggingFrom.value !== undefined && drag.hoverSlot.value === slot && drag.hoverSlot.value !== drag.draggingFrom.value,
            }"
            :aria-keyshortcuts="removeAdded ? 'Delete Backspace' : undefined"
            :tabindex="roving.tabIndexFor(isStop(color.id, slot))"
            data-testid="palette-swatch"
            :data-color-id="color.id"
            @select="pick(color)"
            @pointerdown="drag.onPointerDown($event, slot)"
            @keydown="onSwatchKeydown($event, color.id, slot)"
          />
        </span>
        <template v-if="sectionIndex === sections.length - 1">
          <PickColorButton v-if="pickTile" class="palette-picker__pick" :disabled="editing" />
          <slot />
        </template>
      </div>
    </section>
    <AppNote v-if="swapNote" class="palette-picker__note" role="status" data-testid="palette-letter-swapped">{{ swapNote }}</AppNote>
    <PaletteChosenLine
      v-if="chosen"
      class="palette-picker__line"
      :color="chosen"
      :letter="letterOf(chosen)"
      :removable="!!removeAdded"
      :replaceable="!!replaceColor"
      @letter="changeLetter(chosen, $event)"
      @remove="remove(chosen.id)"
      @replace="replaceChosen(chosen)"
    />
  </div>
</template>

<style scoped>
.palette-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
}

.palette-picker__section {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  border-radius: var(--radius-sm);
}

.palette-picker__section--dragging {
  box-shadow: var(--elevation-2);
  opacity: 0.8;
}

.palette-picker__section--before::before,
.palette-picker__section--after::after {
  position: absolute;
  right: 0;
  left: 0;
  height: var(--focus-width);
  content: '';
  background: var(--focus-ring);
}

.palette-picker__section--before::before {
  top: calc(var(--space-6) * -1 - var(--focus-width));
}

.palette-picker__section--after::after {
  bottom: calc(var(--space-6) * -1 - var(--focus-width));
}

.palette-picker__label-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-width: 0;
}

.palette-picker__label {
  min-width: 0;
  overflow: hidden;
  font: var(--type-meta-small);
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.palette-picker__handle {
  flex: 1 1 auto;
  padding: 0;
  text-align: left;
  background: none;
  border: 0;
  cursor: grab;
  touch-action: none;
}

.palette-picker__handle:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.palette-picker__remove-section {
  flex: none;
}

.palette-picker__grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: var(--space-6);
}

.palette-picker__cell {
  min-width: 0;
}

.palette-picker__note {
  grid-column: 1 / -1;
}

/* Stays in sight at the popover's bottom while a long Palette scrolls, `space-6` from what is around it. */
.palette-picker__line {
  position: sticky;
  bottom: 0;
  margin-top: calc(var(--space-6) - var(--space-12));
}

.palette-picker--plain {
  gap: var(--space-6);
}

.palette-picker--wide .palette-picker__grid {
  grid-template-columns: repeat(auto-fill, minmax(var(--palette-swatch-min), 1fr));
}

.palette-picker :deep(.palette-picker__swatch--dragging) {
  opacity: 0.5;
}

.palette-picker :deep(.palette-picker__swatch--target) {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* Not a slot: it isn't dragged and has no Shift+key. */
.palette-picker :deep(.palette-picker__pick),
.palette-picker :deep(.palette-picker__pick .icon-btn) {
  width: 100%;
  min-width: var(--swatch-min, 0);
  aspect-ratio: 1;
  height: auto;
}

/* A real 36px minimum swatch instead of controls.css's invisible 44px hit area, which would overlap at 6px apart. */
@media (pointer: coarse) {
  /* The 8-column grid would overflow a narrow column at a real 36px minimum, so columns give way to more rows. */
  .palette-picker__grid {
    grid-template-columns: repeat(auto-fill, minmax(var(--swatch-touch-min), 1fr));
    --swatch-min: var(--swatch-touch-min);
  }
}
</style>
