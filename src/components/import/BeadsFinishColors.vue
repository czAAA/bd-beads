<script setup lang="ts">
import { computed } from 'vue'
import { colorCatalogIds } from '../../domain/beads'
import { measuredColorSource, type ColorCatalog, type Finish } from '../../domain/colorCatalog'
import { catalogSize, catalogTargets, type ColorSource } from '../../domain/convertColors'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { MIN_IMAGE_COLORS } from '../../domain/imageConversion'
import { catalogName } from '../../domain/palette'
import { beadPaletteNote } from '../../i18n/measuredColorWords'
import { plural, pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import BeadColorFilters from '../palette/BeadColorFilters.vue'
import AppMenuItem from '../ui/AppMenuItem.vue'
import AppNote from '../ui/AppNote.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import AppStepper from '../ui/form/AppStepper.vue'

// Beads from, Finish and Colors (ConvertImage card, step 5; ticket 1356): the one choice of what the beads are made
// from, a label at the left of each and its control at the right. Convert image's Colors step and the reference image's
// Convert to beads popover both show it.
const props = defineProps<{
  source: ColorSource
  /** The Color catalogs read so far, by id. */
  catalogs: ReadonlyMap<string, ColorCatalog>
  /** The Bead's size: a catalog's codes are taken in it (ticket 1339). */
  beadSize: string
  finishOptions: readonly { finish: Finish; on: boolean; count: number }[]
  /** The codes the source has in the ticked Finishes. */
  codesLeft: number
  /** Whether those codes are fewer than the colors asked. */
  finishesShort: boolean
  colors: number
  /** The most the Colors stepper goes to: every color the picture has, at most 256. */
  colorsMax: number
  /** The picture has more colors than that. */
  colorsCapped?: boolean
  /** The colors the beads came to, left-out ones counted and not; none while they are being found. */
  found?: { all: number; used: number }
  catalogFailed?: boolean
}>()

const emit = defineEmits<{
  source: [source: ColorSource]
  'toggle-finish': [finish: Finish]
  'all-finishes': []
  colors: [count: number]
}>()

const { t, locale } = useI18n()
const words = computed(() => t.value.convertImage.wizard)
const listWords = computed(() => t.value.palette.beadColors)
const count = (n: number) => groupThousands(n, locale.value)

/** Picture's own, then each Color catalog the app has, in the size its codes are taken in, with how many it has. */
const catalogOptions = computed(() =>
  colorCatalogIds().map((id) => {
    const catalog = props.catalogs.get(id)
    const size = catalog && catalogSize(catalog, props.beadSize)
    return { value: id, label: size ? `${catalogName(id)} ${size}` : catalogName(id), size, codes: catalog && catalogTargets(catalog, props.beadSize).length }
  }),
)
const chosen = computed(() => catalogOptions.value.find((option) => option.value === props.source))
const sourceValue = computed(() => chosen.value?.label ?? words.value.exactShort)
/** What the choice does, with where a catalog's colors were read from (tickets 0886, 1068). */
const sourceNote = computed(() => {
  if (!chosen.value) return words.value.exactNote
  const catalog = props.catalogs.get(props.source)
  return `${fillBlanks(beadPaletteNote(t.value, measuredColorSource(catalog)), { catalog: catalogName(props.source), size: chosen.value.size ?? props.beadSize })} ${words.value.finish.note}`
})
const codesLine = computed(() =>
  chosen.value?.size ? fillBlanks(pluralForm(locale.value, props.codesLeft, words.value.codesInSize), { size: chosen.value.size, count: count(props.codesLeft) }) : undefined,
)

/** All, or the ticked Finishes' names (ticket 1356). */
const finishValue = computed(() => {
  const ticked = props.finishOptions.filter((option) => option.on)
  if (ticked.length === props.finishOptions.length) return words.value.finish.all
  return ticked.map((option) => listWords.value.finishes[option.finish]).join(words.value.finish.separator)
})
const finishLines = computed(() => props.finishOptions.map((option) => ({ ...option, name: listWords.value.finishes[option.finish] })))
const narrowed = computed(() => props.finishOptions.some((option) => !option.on))

const colorsModel = computed({ get: () => props.colors, set: (next: number) => emit('colors', next) })
const fewer = computed(() => (props.found && props.found.all < props.colors ? props.found : undefined))
const readout = computed(() => fewer.value && fillBlanks(words.value.fewerFound.short, { asked: count(props.colors), found: count(fewer.value.all) }))
const readoutHeard = computed(() => fewer.value && fillBlanks(words.value.fewerFound.asked, { asked: count(props.colors), found: count(fewer.value.all) }))
/** Why fewer colors come out than asked: too few codes in the ticked Finishes (ticket 0901), else the picture has no
 * more to give in the catalog (ticket 0928); none under Picture's own, whose colors are the picture's. */
const reason = computed(() => {
  if (!props.found) return undefined
  const colors = plural(locale.value, props.found.used, words.value.colorsCount)
  if (props.finishesShort) return fillBlanks(words.value.finish.colorsShort, { colors, codes: plural(locale.value, props.codesLeft, words.value.finish.codesLeft) })
  if (!chosen.value || !fewer.value) return undefined
  return fillBlanks(words.value.fewerFound.allGiven, { colors, bead: chosen.value.label })
})
/** Under Picture's own a color is not a bead to buy, so the Info says what it is instead (tickets 0863, 0894). */
const colorsInfo = computed(() => {
  const exact = !chosen.value
  const hint = exact
    ? props.colorsCapped ? words.value.colorsHintExactCapped : words.value.colorsHintExact
    : props.colorsCapped ? words.value.colorsHintCapped : words.value.colorsHint
  return fillBlanks(hint, { n: count(props.colorsMax) })
})
</script>

<template>
  <div class="bead-choice" data-testid="bead-choice">
    <div class="bead-choice__row">
      <span class="bead-choice__label">
        {{ words.matchTo }}
        <InfoTooltipButton :label="words.whereColorsFrom" :body="sourceNote" data-testid="bead-choice-source-info" />
      </span>
      <span class="bead-choice__control bead-choice__source">
        <MenuButton :label="sourceValue" align="end" :aria-label="`${words.matchTo}: ${sourceValue}`" data-wrap-ok data-testid="bead-choice-source">
          <AppMenuItem :chosen="!chosen" class="bead-choice__item" data-wrap-ok data-value="exact" data-testid="bead-choice-source-option" @select="emit('source', 'exact')">
            {{ words.exact }}
          </AppMenuItem>
          <AppMenuItem
            v-for="option in catalogOptions"
            :key="option.value"
            :chosen="option.value === source"
            class="bead-choice__item"
            data-wrap-ok
            :data-value="option.value"
            data-testid="bead-choice-source-option"
            @select="emit('source', option.value)"
          >
            <span>{{ option.label }}</span>
            <span v-if="option.codes !== undefined" class="bead-choice__count">{{ count(option.codes) }}</span>
          </AppMenuItem>
        </MenuButton>
      </span>
    </div>
    <span v-if="codesLine" class="bead-choice__line" data-testid="bead-choice-codes">{{ codesLine }}</span>
    <AppNote v-if="source !== 'exact' && catalogFailed" role="alert" data-testid="bead-choice-failed">{{ listWords.failed }}</AppNote>

    <div class="bead-choice__row">
      <span class="bead-choice__label">{{ listWords.finishFilter }}</span>
      <span class="bead-choice__control bead-choice__finish">
        <MenuButton
          :label="listWords.finishFilter"
          popover
          align="end"
          :aria-label="`${listWords.finishFilter}: ${finishValue}`"
          data-testid="bead-choice-finish"
        >
          <template #label><span class="bead-choice__value">{{ finishValue }}</span></template>
          <div class="bead-choice__list" data-testid="bead-choice-finish-list">
            <span v-if="source === 'exact'" class="bead-choice__note" data-testid="bead-choice-finish-note">{{ words.finish.offExact }}</span>
            <BeadColorFilters
              class="bead-choice__filters"
              :families="[]"
              :finishes="finishLines"
              :any-on="narrowed"
              :open="true"
              @toggle-finish="emit('toggle-finish', $event)"
              @clear="emit('all-finishes')"
            />
          </div>
        </MenuButton>
      </span>
    </div>

    <div class="bead-choice__row">
      <span class="bead-choice__label">
        {{ words.colorsLabel }}
        <InfoTooltipButton :label="fillBlanks(words.whatDoes, { name: words.colorsLabel })" :body="colorsInfo" data-testid="bead-choice-colors-info" />
      </span>
      <span class="bead-choice__colors">
        <AppStepper
          v-model="colorsModel"
          :min="MIN_IMAGE_COLORS"
          :max="colorsMax"
          :decrease-label="words.fewerColors"
          :value-label="words.colorsLabel"
          :increase-label="words.moreColors"
          decrease-testid="bead-choice-fewer"
          increase-testid="bead-choice-more"
          value-testid="bead-choice-colors"
        />
        <span v-if="readout" class="bead-choice__readout" data-testid="bead-choice-readout">
          <span aria-hidden="true">{{ readout }}</span>
          <span class="bead-choice__heard">{{ readoutHeard }}</span>
        </span>
      </span>
    </div>
    <span v-if="reason" class="bead-choice__line" role="status" data-testid="bead-choice-reason">{{ reason }}</span>
  </div>
</template>

<style scoped>
.bead-choice {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.bead-choice__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  min-height: var(--control-height);
}

.bead-choice__label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
  font: var(--type-control);
  color: var(--ink);
}

.bead-choice__control {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  margin-left: auto;
}

/* A long catalog name wraps in its button, never cut. */
.bead-choice__control :deep(.menu-button > .app-button) {
  height: auto;
  min-height: var(--control-height);
  max-width: 100%;
  padding: var(--space-6) var(--space-8) var(--space-6) var(--space-10);
  text-align: right;
  white-space: normal;
  overflow-wrap: anywhere;
}

/* The ticked Finishes' names are cut with an ellipsis when long: the list under the button has them all. */
.bead-choice__value {
  display: block;
  max-width: var(--convert-finish-value-width);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The list is as wide as its names, never wider than the screen, where a long one wraps. */
.bead-choice__source :deep(.menu-button__list) {
  width: max-content;
  max-width: min(var(--convert-source-list-width), calc(100vw - 2 * var(--space-8)));
}

.bead-choice :deep(.bead-choice__item) {
  height: auto;
  min-height: var(--menu-item-height);
  white-space: normal;
}

.bead-choice :deep(.bead-choice__item .app-menu-item__label) {
  display: flex;
  flex: 1 1 auto;
  gap: var(--space-12);
  align-items: baseline;
  justify-content: space-between;
}

.bead-choice__count {
  font: var(--type-meta-small);
  color: var(--muted);
}

.bead-choice__finish :deep(.menu-button__list--popover) {
  width: var(--convert-finish-list-width);
  padding: var(--space-8) var(--space-6);
  border-radius: var(--radius-lg);
}

.bead-choice__list {
  display: flex;
  flex-direction: column;
}

.bead-choice__note {
  margin-bottom: var(--space-4);
  padding: var(--space-6) var(--space-6) var(--space-8);
  font: var(--type-meta-small);
  color: var(--muted);
  border-bottom: 1px solid var(--line-soft);
}

.bead-choice__filters {
  padding: 0;
  background: transparent;
}

/* "12 → 7" goes under the stepper where the row leaves it no room beside it. */
.bead-choice__colors {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-4) var(--space-8);
  min-width: 0;
}

.bead-choice__readout,
.bead-choice__line {
  font: var(--type-meta-small);
  color: var(--muted);
}

.bead-choice__heard {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
