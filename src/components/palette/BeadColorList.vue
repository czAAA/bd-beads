<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { BeadColors } from '../../composables/palette/useBeadColors'
import { SHOWN, useBeadColorFinder } from '../../composables/palette/useBeadColorFinder'
import { pointingAt } from '../../composables/ui/pointingAt'
import { fillBlanks } from '../../domain/fillBlanks'
import { colorCatalogOf } from '../../domain/beads'
import { codeInCatalog } from '../../i18n/colorLabel'
import { groupThousands } from '../../domain/formatNumber'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import AppNote from '../ui/AppNote.vue'
import BeadColorFilters from './BeadColorFilters.vue'
import BeadColorFindRow from './BeadColorFindRow.vue'
import BeadSwatchChip from './BeadSwatchChip.vue'

const props = defineProps<{
  colors: BeadColors
  /** The narrow form at any width, its rows side by side (the Replace color menu's strip). */
  low?: boolean
}>()
const emit = defineEmits<{ added: [hex: string] }>()

const { t, locale } = useI18n()
const words = computed(() => t.value.palette.beadColors)
// The converter's Change picker opens on its Finishes; a change here is this list's alone.
const { query, familyName, matches, shown, families, finishes, filtersOnCount, filtersOn, filtersOpen, emptyText, toggleFamily, toggleFinish, clearFilters } = useBeadColorFinder({ swatches: props.colors.swatches, bead: props.colors.bead, catalog: props.colors.catalog, startFinishes: props.colors.finishes?.value })

onMounted(() => void props.colors.load())

/** A press focuses it too. A color Report starts from its code. */
const highlighted = ref<{ code: string; hex: string }>()
/** A search or filter that hid the swatch leaves no code to start from. */
const highlightedShown = computed(() => (shown.value.some((entry) => entry.code === highlighted.value?.code) ? highlighted.value : undefined))

/** Starts with the words the row shows (WCAG 2.5.3). */
function rowName(entry: (typeof shown.value)[number]): string {
  const name = fillBlanks(words.value.rowName, { code: entry.code, family: familyName(entry.family), finish: words.value.finishes[entry.finish] }) + (entry.approximate ? words.value.approximateSuffix : '')
  return entry.discontinued ? fillBlanks(words.value.rowNote, { name, note: words.value.discontinued }) : name
}

type Row = (typeof shown.value)[number]
/** `free` joins the Palette on a press (one held under another code too, added a shade apart); `held` is in it under
 * this very code and a press takes it out; `kept` is in it but stays, in a host with no removal. */
type RowState = 'free' | 'held' | 'kept'

function stateOf(entry: Row): RowState {
  if (!entry.heldAs) return 'free'
  return props.colors.remove ? 'held' : 'kept'
}

const ROW_LABEL = { free: 'add', held: 'remove', kept: 'heldLabel' } as const
const ROW_MARK = { held: 'inPalette', kept: 'inPalette' } as const
const catalogId = computed(() => colorCatalogOf(props.colors.bead.value?.id) ?? '')

const rows = computed(() =>
  shown.value.map((entry) => {
    const state = stateOf(entry)
    const chooses = !!props.colors.choose
    return {
      entry,
      state,
      label: chooses && state === 'free' ? rowName(entry) : fillBlanks(words.value[ROW_LABEL[state]], { name: rowName(entry) }),
      mark: state === 'free' ? undefined : words.value[ROW_MARK[state]],
      pressable: chooses || state !== 'kept',
    }
  }),
)

const leave = () => props.colors.preview?.()
const pointed = (entry: Row) => (props.colors.preview ? pointingAt(() => props.colors.preview?.(entry.hex, entry.code), leave) : {})
// A row that goes from under the pointer sends no leave.
watch(shown, leave)
onBeforeUnmount(leave)

function press(entry: Row, state: RowState) {
  if (props.colors.choose) props.colors.choose(entry.hex, entry.code)
  else if (state === 'held' && entry.heldAs) props.colors.remove?.(entry.heldAs)
  else if (state === 'free' && props.colors.add(entry.hex, entry.code) === 'added') emit('added', entry.hex)
}
</script>

<template>
  <div class="bead-color-list" :class="{ 'bead-color-list--low': low }" role="group" :aria-label="words.label" data-testid="bead-colors">
    <AppNote v-if="colors.state.value === 'loading'" role="status">{{ words.loading }}</AppNote>
    <AppNote v-else-if="colors.state.value === 'failed'" role="alert" data-testid="bead-colors-failed">{{ words.failed }}</AppNote>
    <div v-else class="bead-color-list__layout">
      <BeadColorFindRow v-model:query="query" v-model:open="filtersOpen" class="bead-color-list__search" :filters-on-count="filtersOnCount" />
      <BeadColorFilters
        class="bead-color-list__filters"
        :class="{ 'bead-color-list__filters--open': filtersOpen }"
        :families="families"
        :finishes="finishes"
        :any-on="filtersOn"
        :open="filtersOpen"
        @toggle-family="toggleFamily"
        @toggle-finish="toggleFinish"
        @clear="clearFilters"
      />
      <div class="bead-color-list__results">
        <p class="bead-color-list__count" data-testid="bead-colors-count">
          <span>{{ fillBlanks(words.codeCount, { count: groupThousands(matches.length, locale) }) }}</span>
          <span v-if="matches.length > SHOWN">{{ fillBlanks(words.firstShown, { count: SHOWN }) }}</span>
        </p>
        <ul class="bead-color-list__rows">
          <li v-for="{ entry, state, label, mark, pressable } in rows" :key="entry.code" class="bead-color-list__item">
            <button
              type="button"
              class="bead-color-list__row"
              :class="{ 'bead-color-list__row--held': !!entry.heldAs, 'bead-color-list__row--stays': !pressable }"
              :aria-disabled="pressable ? undefined : 'true'"
              :aria-label="label"
              data-testid="bead-color"
              :data-code="entry.code"
              :data-held="entry.heldAs ? state : undefined"
              @click="press(entry, state)"
              @focus="highlighted = { code: entry.code, hex: entry.hex }"
              v-on="pointed(entry)"
            >
              <BeadSwatchChip class="bead-color-list__chip" :hex="entry.hex" :approximate="entry.approximate" :tip="false" />
              <span class="bead-color-list__text">
                <span class="bead-color-list__code">{{ codeInCatalog(t, catalogId, entry.code) }}</span>
                {{ ' ' }}
                <span class="bead-color-list__meta">
                  {{ familyName(entry.family) }} · {{ words.finishes[entry.finish] }}
                  <span v-if="entry.discontinued" class="bead-color-list__note"> · {{ words.discontinued }}</span>
                </span>
              </span>
              {{ ' ' }}
              <span v-if="mark" class="bead-color-list__taken">
                <AppIcon v-if="entry.heldAs" name="check" :size="14" />
                {{ mark }}
              </span>
            </button>
          </li>
        </ul>
        <div v-if="matches.length === 0" class="bead-color-list__empty">
          <AppNote data-testid="bead-colors-empty">{{ emptyText }}</AppNote>
          <AppButton v-if="filtersOn" variant="in-box" size="sm" data-testid="bead-colors-clear-filters" @click="clearFilters">{{ words.clearFilters }}</AppButton>
        </div>
      </div>
    </div>
    <AppButton
      v-if="colors.report"
      variant="link"
      icon="message"
      class="bead-color-list__report"
      data-testid="bead-colors-report"
      @click="colors.report(highlightedShown)"
    >
      {{ words.reportColor }}
    </AppButton>
  </div>
</template>

<style scoped>
/* Lays itself out by its own width. The same 480px is in BeadColorFilters.vue; a container query can't take a token. */
.bead-color-list {
  container: bead-list / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  margin-top: var(--space-12);
}

.bead-color-list__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-8);
}

.bead-color-list__layout > .bead-color-list__filters {
  display: none;
}

.bead-color-list__layout > .bead-color-list__filters--open {
  display: flex;
}

.bead-color-list__results {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
}

.bead-color-list__count {
  display: flex;
  justify-content: space-between;
  gap: var(--space-8);
  margin: 0;
  font: var(--type-meta-small);
  color: var(--muted);
}

.bead-color-list__rows {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-height: var(--bead-list-height);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

@container bead-list (min-width: 480px) {
  .bead-color-list__layout {
    grid-template-columns: var(--bead-filter-column) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    column-gap: var(--space-14);
  }

  .bead-color-list__search {
    grid-column: 2;
    grid-row: 1;
  }

  .bead-color-list__layout > .bead-color-list__filters {
    display: flex;
    grid-column: 1;
    grid-row: 1 / span 2;
    align-self: start;
  }

  .bead-color-list__results {
    grid-column: 2;
    grid-row: 2;
  }

  .bead-color-list__search :deep(.bead-color-find__toggle) {
    display: none;
  }

  .bead-color-list__rows {
    max-height: var(--bead-list-height-wide);
  }

  .bead-color-list__report {
    align-self: flex-end;
  }
}

/* No container, so the wide form never comes. Four a row, fewer where one would be too narrow for a code's name. */
.bead-color-list--low {
  container: none;
  margin-top: 0;
}

.bead-color-list--low .bead-color-list__rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(max(var(--replace-row-min), (100% - 3 * var(--space-8)) / 4), 1fr));
  gap: var(--space-2) var(--space-8);
  max-height: var(--replace-list-height);
  /* A row's own padding, so its swatch stands under the search field's edge and a phone's name keeps its line. */
  margin-inline: calc(var(--space-6) * -1);
}

.bead-color-list__item {
  display: flex;
  gap: var(--space-4);
  align-items: center;
}

.bead-color-list__row {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  align-items: center;
  gap: var(--space-10);
  box-sizing: border-box;
  padding: var(--space-4) var(--space-6);
  font: var(--type-control);
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.bead-color-list__row:hover {
  background: var(--surface);
}

.bead-color-list__row:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.bead-color-list__row--held,
.bead-color-list__row--held:hover {
  background: var(--press-fill);
}

.bead-color-list__row--held .bead-color-list__taken {
  color: var(--ink);
}

.bead-color-list__row--stays {
  cursor: default;
}

.bead-color-list__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.bead-color-list__meta {
  font: var(--type-meta);
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* The mark moves to the next line whole instead of breaking inside. */
.bead-color-list__note {
  display: inline-block;
}

.bead-color-list__taken {
  display: inline-flex;
  flex: none;
  gap: var(--space-4);
  align-items: center;
  font: var(--type-meta);
}

.bead-color-list__report {
  align-self: flex-start;
  color: var(--accent-strong);
  margin-top: var(--space-4);
}

.bead-color-list__empty {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  align-items: flex-start;
}
</style>
