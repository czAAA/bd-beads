<script setup lang="ts">
import { computed } from 'vue'
import { useBeadsNeeded } from '../../composables/palette/useBeadsNeeded'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { frameIdOf, frameOf, soloFrame } from '../../domain/layerRecord'
import { backBeadsAt, pieceFaceOf, wholePieceOf } from '../../domain/pieceFaces'
import type { Project } from '../../domain/project'
import { groupThousands } from '../../domain/formatNumber'
import { faceInfoWords } from '../../i18n/pieceFaceWords'
import { useI18n } from '../../i18n/useI18n'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import PanelSection from '../shell/PanelSection.vue'
import BeadsNeededTable from './BeadsNeededTable.vue'
import { fillBlanks } from '../../domain/fillBlanks'

const props = defineProps<{
  project?: Project
  /** Folded until it is opened, then kept per device. */
  folded?: boolean
  /** On the expanded sheet or the phone's: the Bead is left to the sheet's facts. Always open, unless `foldable`. */
  sheet?: boolean
  /** On the expanded sheet: its heading folds it, folded on a first visit. */
  foldable?: boolean
}>()

const { t, locale } = useI18n()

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

const hasPaletteColors = computed(() => quantities.value.some((quantity) => !palette.value.byId(quantity.colorId)?.code))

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

const needed = computed(
  () => frame.value && { frame: frame.value, colors: quantities.value.map(({ hex, count }) => ({ hex, count, weight: weightOf(count) })), weight: weightOf(totalCount.value) },
)
</script>

<template>
  <PanelSection :id="foldable ? 'sheet:beads' : 'frame:beads'" :label="t.quantities.heading" :summary="total || undefined" :folded="folded || foldable" :always-open="sheet && !foldable" :class="{ 'bead-quantities__section--sheet': sheet }" data-testid="bead-quantities">
    <template v-if="quantities.length > 0" #summary><span data-testid="quantity-total">{{ total }}</span></template>
    <template v-if="$slots.end" #end><slot name="end" /></template>
    <div class="bead-quantities">
      <p v-if="beadName && !sheet" class="bead-quantities__bead" data-testid="quantities-bead">{{ beadName }}</p>
      <p v-if="!project" class="bead-quantities__empty" data-testid="quantities-no-project">
        {{ t.quantities.noProjectMessage }}
      </p>
      <p v-else-if="!frameOf(project)" class="bead-quantities__empty" data-testid="quantities-needs-frame">
        {{ t.frame.countNeedsFrame }}
      </p>
      <p v-else-if="quantities.length === 0" class="bead-quantities__empty" data-testid="quantities-empty">
        {{ t.quantities.noColorsMessage }}
      </p>
      <BeadsNeededTable v-else-if="needed" :project="project" :needed="needed" :info="info" />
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

.bead-quantities__section--sheet .bead-quantities,
.bead-quantities__section--sheet :deep(:is(.panel-section__heading--fixed, .panel-section__row)) {
  padding-inline: var(--space-6);
}

/* Folding or not, the heading is the one row. */
.bead-quantities__section--sheet :deep(:is(.panel-section__heading--fixed, .panel-section__row)) {
  flex-wrap: wrap;
  font: var(--type-small);
  text-transform: none;
}

.bead-quantities__section--sheet :deep(.panel-section__label) {
  font: var(--type-control);
  color: var(--ink);
}
</style>
