<script setup lang="ts">
import { computed, ref } from 'vue'
import { loadCatalogWhen, useBeadColorsList } from '../../composables/palette/useBeadColors'
import { useBeadsNeeded } from '../../composables/palette/useBeadsNeeded'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { frameIdOf, frameOf, soloFrame } from '../../domain/layerRecord'
import { backBeadsAt, pieceFaceOf, wholePieceOf } from '../../domain/pieceFaces'
import type { Project } from '../../domain/project'
import { groupThousands } from '../../domain/formatNumber'
import { faceInfoWords } from '../../i18n/pieceFaceWords'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import PanelSection from '../shell/PanelSection.vue'
import type { ColorCatalog } from '../../domain/colorCatalog'
import type { LabelledColor } from '../../i18n/colorLabel'
import BeadChip from './BeadChip.vue'
import BeadLegend from './BeadLegend.vue'
import ReplaceColorTable from './ReplaceColorTable.vue'
import { fillBlanks } from '../../domain/fillBlanks'

const props = defineProps<{
  project?: Project
  /** When the place already holds it (Convert image's Review); else the app shell's Bead colors. */
  catalog?: ColorCatalog
  /** Closed every time it opens, kept nowhere. */
  closedFirst?: boolean
  /** Folded until it is opened, then kept per device. */
  folded?: boolean
  /** On the expanded sheet: never folded, the Bead left to the sheet's facts. Left out in the ··· popover. */
  place?: 'rail' | 'band' | 'phone'
  /** Each color a row with Replace, for a Frame of the open Project; else a chip. */
  replaces?: boolean
}>()

const { t, locale } = useI18n()

const legend = computed(() => props.place === 'rail' || props.place === 'band')
/** The expanded sheet's legend and the phone's sheet list every color. */
const every = computed(() => !!props.place)
const SUMMARY_ROWS = 5

const replaceColor = useReplaceColor()
const frame = computed(() => {
  const held = props.project && frameOf(props.project)
  return held && frameIdOf(held)
})
/** While the Replace color menu it opened is open, the section stays as it was, the counts and their order too. */
const counted = computed(() => {
  const open = frame.value && replacingFrom(replaceColor, { frame: frame.value })
  return open ? soloFrame(open.before, frame.value!) : props.project
})

const { palette, quantities, weightInfo, beadName, weightOf, count: totalCount, total } = useBeadsNeeded(() => counted.value)

const colorOf = (colorId: string | null, hex: string): LabelledColor => palette.value.byId(colorId) ?? { hex }

// A coded color is named from the Bead's Color catalog, so the catalog loads once a row has a code.
const beadColors = useBeadColorsList()
loadCatalogWhen(beadColors, () => quantities.value.some((quantity) => !!colorOf(quantity.colorId, quantity.hex).code))

const hasPaletteColors = computed(() => quantities.value.some((quantity) => !colorOf(quantity.colorId, quantity.hex).code))

const info = computed(() => {
  const words = t.value.quantities
  if (!hasPaletteColors.value) return weightInfo.value ? { label: words.weightInfoLabel, body: weightInfo.value } : undefined
  return { label: words.infoLabel, body: [weightInfo.value, words.paletteInfo].filter(Boolean).join(' ') }
})

/** A Star's back is beaded as the face's mirror, so the counts are the whole star. */
const countsBack = computed(() => {
  const frame = props.project && frameOf(props.project)
  return !!frame && backBeadsAt(frame) !== undefined
})

/** On a Kaleidocycle the counts are one face; the line under them gives the whole piece's, every face beaded like
 * this one, then its triangles and the beads that join them. */
const piece = computed(() => {
  const frame = props.project && frameOf(props.project)
  const face = pieceFaceOf(frame?.shape)
  const whole = frame && wholePieceOf(frame, totalCount.value)
  if (!face || !whole) return undefined
  const words = t.value.quantities
  const grouped = (beads: number) => groupThousands(beads, locale.value)
  const lines = [{ id: 'triangles' as const, count: whole.triangles, size: undefined }, ...whole.joins].map(({ id, count, size }) => ({
    id,
    label: size ? `${words.pieceLines[id]} · ${size}` : words.pieceLines[id],
    count: grouped(count),
  }))
  return { line: fillBlanks(words.pieceTotal, { faces: face.faces, count: grouped(whole.beads), small: grouped(whole.small) }), info: faceInfoWords(t.value, face), lines }
})

const expanded = ref(false)
const shown = computed(() => (every.value || expanded.value ? quantities.value : quantities.value.slice(0, SUMMARY_ROWS)))
const needed = computed(() => (props.replaces && frame.value ? { frame: frame.value, colors: shown.value.map(({ hex, count }) => ({ hex, count, weight: weightOf(count) })) } : undefined))
</script>

<template>
  <PanelSection id="frame:beads" :label="t.quantities.heading" :summary="total || undefined" keep-summary :closed-first="closedFirst" :folded="folded" :always-open="!!place" class="bead-quantities__section" :class="{ 'bead-quantities__section--sheet': place, 'bead-quantities__section--legend': legend, 'bead-quantities__section--column': place === 'rail' }" data-testid="bead-quantities">
    <template v-if="quantities.length > 0 && info" #info>
      <InfoTooltipButton :label="info.label" :body="info.body" data-testid="quantities-info" />
    </template>
    <template v-if="quantities.length > 0" #summary><span data-testid="quantity-total">{{ total }}</span></template>
    <template v-if="$slots.end" #end><slot name="end" /></template>
    <div class="bead-quantities">
      <p v-if="beadName && !place" class="bead-quantities__bead" data-testid="quantities-bead">{{ beadName }}</p>
      <p v-if="!project" class="bead-quantities__empty" data-testid="quantities-no-project">
        {{ t.quantities.noProjectMessage }}
      </p>
      <p v-else-if="!frameOf(project)" class="bead-quantities__empty" data-testid="quantities-needs-frame">
        {{ t.frame.countNeedsFrame }}
      </p>
      <p v-else-if="quantities.length === 0" class="bead-quantities__empty" data-testid="quantities-empty">
        {{ t.quantities.noColorsMessage }}
      </p>

      <BeadLegend v-else-if="needed && legend" :project="project" :needed="needed" :column="place === 'rail'" />
      <ReplaceColorTable v-else-if="needed" :project="project" :needed="needed" />
      <ul v-else class="bead-quantities__chips">
        <li v-for="quantity in shown" :key="quantity.hex" class="bead-quantities__chip">
          <BeadChip
            :color="colorOf(quantity.colorId, quantity.hex)"
            :count="quantity.count"
            :letter="project.paletteLetters?.[quantity.hex]"
            :weight="weightOf(quantity.count)"
            :catalog="catalog ?? beadColors?.catalog.value"
            :color-key="quantity.colorId ?? quantity.hex"
          />
        </li>
      </ul>
      <button v-if="!every && quantities.length > SUMMARY_ROWS" class="ui-control bead-quantities__more" :class="{ 'bead-quantities__more--folded': !expanded }" type="button" :aria-expanded="expanded" data-testid="quantities-toggle" @click="expanded = !expanded">
        <span>{{ expanded ? t.quantities.showFewer : fillBlanks(t.quantities.showAll, { count: quantities.length }) }}</span>
        <AppIcon name="chevron-down" :size="14" class="bead-quantities__chevron" :class="{ 'bead-quantities__chevron--up': expanded }" />
      </button>
      <p v-if="hasPaletteColors" class="bead-quantities__note" data-testid="quantities-palette">{{ t.quantities.paletteNote }}</p>
      <p v-if="piece && quantities.length > 0" class="bead-quantities__piece" data-testid="quantities-piece">
        <span>{{ piece.line }}</span>
        <InfoTooltipButton :label="t.starters.faceInfoLabel" :body="piece.info" data-testid="quantities-piece-info" />
      </p>
      <ul v-if="piece && quantities.length > 0" class="bead-quantities__piece-lines">
        <li v-for="line in piece.lines" :key="line.id" class="bead-quantities__piece-line" data-testid="quantities-piece-line">
          <span>{{ line.label }}</span>
          <span class="bead-quantities__piece-count">{{ line.count }}</span>
        </li>
      </ul>
      <p v-if="countsBack && quantities.length > 0" class="bead-quantities__piece" data-testid="quantities-front-back">{{ t.quantities.frontBackNote }}</p>
    </div>
  </PanelSection>
</template>

<style scoped>
.bead-quantities {
  padding: var(--space-4) var(--space-10);
}

.bead-quantities__bead,
.bead-quantities__note {
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

.bead-quantities__bead {
  margin-bottom: var(--space-4);
}

.bead-quantities__piece {
  display: flex;
  gap: var(--space-4);
  align-items: center;
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

.bead-quantities__piece-lines {
  margin: var(--space-4) 0 0;
  padding: 0;
  list-style: none;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

.bead-quantities__piece-line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-8);
}

.bead-quantities__piece-count {
  font-variant-numeric: tabular-nums;
}

.bead-quantities__empty {
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

.bead-quantities__chips {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.bead-quantities__chip {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.bead-quantities__section--sheet .bead-quantities,
.bead-quantities__section--sheet :deep(.panel-section__heading) {
  padding-inline: var(--space-6);
}

.bead-quantities__section--sheet :deep(.panel-section__heading) {
  flex-wrap: wrap;
  font: var(--type-small);
  text-transform: none;
}

.bead-quantities__section--legend :deep(.panel-section__label) {
  font: var(--type-control);
  color: var(--ink);
}

/* The total, then its Info button. */
.bead-quantities__section--legend :deep(.panel-section__summary) {
  order: 1;
}

.bead-quantities__section--legend :deep(.panel-section__info),
.bead-quantities__section--legend :deep(.panel-section__end) {
  order: 2;
}

/* Over two lines beside a long Frame: the name with its Info button, then the total and Letters. */
.bead-quantities__section--column :deep(.panel-section__heading) {
  row-gap: 0;
}

.bead-quantities__section--column :deep(.panel-section__info) {
  order: 0;
}

.bead-quantities__section--column :deep(.panel-section__heading)::after {
  content: '';
  order: 0;
  flex-basis: 100%;
}

.bead-quantities__more {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-height: var(--panel-item-height);
  padding: 0;
  font: var(--type-control);
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.bead-quantities__more--folded {
  color: var(--accent-2);
}

.bead-quantities__more:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.bead-quantities__chevron--up {
  transform: rotate(180deg);
}
</style>
