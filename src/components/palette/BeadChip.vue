<script setup lang="ts">
import { computed } from 'vue'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { groupThousands } from '../../domain/formatNumber'
import { colorLabel, type LabelledColor } from '../../i18n/colorLabel'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import AppTooltip from '../ui/AppTooltip.vue'
import { markOn } from '../ui/swatchMark'

// One color of Beads needed as a chip (BeadsNeeded card, Chips instead of names; ticket 1278): a swatch with its Swatch
// letter, the catalog code (the color's name with none) and the count. The name and the weight are its Tooltip, on
// hover and on a press.
const props = defineProps<{
  color: LabelledColor
  count: number
  /** The color's Swatch letter; "?" for a color with none, as the Word chart does. */
  letter?: string
  /** The weight, "0.5 g"; none for a Bead of unknown weight. */
  weight?: string
  /** The Bead's Color catalog, once loaded: it supplies the name of a color that knows only its code. */
  catalog?: ColorCatalog
  /** Which color it is, for tests: its Palette id, else its hex. */
  colorKey: string
}>()

const { t, locale } = useI18n()
const mark = computed(() => props.letter ?? '?')
const label = computed(() => colorLabel(t.value, props.color, props.catalog))
const name = computed(() => `${mark.value} · ${label.value.text}`)
/** A Palette color with no code is named in words, set in the text face; a code and a Custom color's hex are not. */
const named = computed(() => !props.color.code && !!label.value.hex)
const facts = computed(() => {
  const beads = plural(locale.value, props.count, t.value.quantities.beads)
  return props.weight ? `${beads} · ≈ ${props.weight}` : beads
})
</script>

<template>
  <AppTooltip class="bead-chip" :name="name" :body="facts" opens-on-click>
    <template #default="{ describedby }">
      <button class="ui-control bead-chip__button" type="button" :aria-describedby="describedby" data-testid="quantity-row">
        <span class="bead-chip__swatch" :class="`bead-chip__swatch--${markOn(color.hex)}`" :style="{ backgroundColor: color.hex }">{{ mark }}</span>
        <span class="bead-chip__code" :class="{ 'bead-chip__code--named': named }" data-testid="color-label">{{ color.code ?? label.text }}</span>
        <span class="bead-chip__count" :data-testid="`quantity-count-${colorKey}`">{{ groupThousands(count, locale) }}</span>
      </button>
    </template>
  </AppTooltip>
</template>

<style scoped>
.bead-chip {
  display: flex;
  min-width: 0;
}

.bead-chip__button {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-6);
  box-sizing: border-box;
  min-width: 0;
  min-height: var(--touch-target);
  padding: 0 var(--space-8);
  color: var(--ink);
  background: none;
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-md);
  cursor: pointer;
}

@media (hover: hover) {
  .bead-chip__button:hover {
    background: var(--hover-fill);
  }
}

.bead-chip__button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.bead-chip__swatch {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--bead-chip-disc);
  height: var(--bead-chip-disc);
  font: var(--bead-chip-letter);
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.bead-chip__swatch--dark {
  color: var(--swatch-mark-dark);
}

.bead-chip__swatch--light {
  color: var(--swatch-mark-light);
}

.bead-chip__code {
  min-width: 0;
  overflow: hidden;
  font: var(--type-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bead-chip__code--named {
  font-family: var(--font-sans);
}

.bead-chip__count {
  flex: none;
  margin-left: auto;
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}
</style>
