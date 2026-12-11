<script setup lang="ts">
import { computed } from 'vue'
import { BEAD_CATALOG, beadAfterPick, formFactorName, uniqueBy, type Bead } from '../../domain/beads'
import { useI18n } from '../../i18n/useI18n'
import PanelPicker from '../shell/PanelPicker.vue'

// A layer's bead section, in Layer settings (LayerSettings card, tickets 554, 568, 0670, 0724): Brand, Type and Size
// as three pickers on one row that narrow each other. A pick only asks (`pick`): New Project sets its draft, a
// layer's panel confirms Replace Bead; until then the pickers keep showing the Bead they were given.
const props = defineProps<{
  /** The Bead shown, or nothing for one that is no longer offered. */
  bead: Bead | undefined
  /** What it could switch to: everything offered but its own, with the catalog's Bead of its id when its copy is out of date. */
  candidates: readonly Bead[]
  /** The Bead shown differs from the catalog's of its id (ticket 534): its size shows "(as saved)" beside the catalog's. */
  outdated?: boolean
  /** Each picker under its name, as the Frame popover draws them (ticket 1257). */
  labelled?: boolean
  /** Why the Bead is not this form's to change (the converter on the Canvas's own, ticket 1354). */
  lockedBody?: string
}>()
const emit = defineEmits<{ pick: [beadId: string] }>()

/** The size option standing for the Bead's own copy when it is out of date, as the catalog's Bead holds its id. */
const AS_SAVED = 'as-saved'

const { t } = useI18n()
const own = computed(() => props.bead)
/** The candidates and the Bead shown, in the catalog's order. */
const entries = computed(() => {
  const all = own.value && !props.candidates.some((bead) => bead.id === own.value!.id) ? [...props.candidates, own.value] : [...props.candidates]
  const rank = (bead: Bead) => BEAD_CATALOG.findIndex((listed) => listed.id === bead.id) >>> 0
  return all.sort((a, b) => rank(a) - rank(b))
})

const brands = computed(() => uniqueBy(entries.value, (bead) => bead.brand.id).map((bead) => ({ value: bead.brand.id, label: bead.brand.name })))
const types = computed(() =>
  uniqueBy(
    entries.value.filter((bead) => bead.brand.id === own.value?.brand.id),
    (bead) => bead.formFactor.id,
  ).map((bead) => ({ value: bead.formFactor.id, label: formFactorName(bead.formFactor) })),
)
const sizes = computed(() => {
  const listed = entries.value
    .filter((bead) => bead.brand.id === own.value?.brand.id && bead.formFactor.id === own.value?.formFactor.id)
    .map((bead) => ({ value: bead.id, label: bead.size }))
  if (!props.outdated || !own.value) return listed
  const at = Math.max(0, listed.findIndex((option) => option.value === own.value!.id))
  // The button has room for the size alone; the menu and the button's name say "(as saved)".
  const saved = { value: AS_SAVED, label: `${own.value.size} ${t.value.replaceBead.outdatedPostfix}`, shortLabel: own.value.size }
  return [...listed.slice(0, at), saved, ...listed.slice(at)]
})
/** The size picker stands on the own copy, which an out-of-date Bead shows as its own option. */
const sizeShown = computed(() => (props.outdated ? AS_SAVED : (own.value?.id ?? '')))

/** Asks for a Bead other than the one shown; the catalog's Bead of its own id counts as other when the copy is out of date. */
function ask(bead: Bead | undefined) {
  if (bead && (bead.id !== own.value?.id || props.outdated)) emit('pick', bead.id)
}

function pickBrand(brandId: string) {
  if (own.value) ask(beadAfterPick(entries.value, own.value, { brandId }))
}

function pickType(formFactorId: string) {
  if (own.value) ask(beadAfterPick(entries.value, own.value, { formFactorId }))
}

function pickSize(beadId: string) {
  if (beadId !== AS_SAVED) ask(entries.value.find((bead) => bead.id === beadId))
}
</script>

<template>
  <div class="bead-section" data-testid="bead-section">
    <div v-if="own" class="bead-section__pickers" role="group" :aria-label="t.panels.project.bead">
      <div class="bead-section__field">
        <span v-if="labelled" class="bead-section__label" aria-hidden="true">{{ t.panels.project.beadBrand }}</span>
        <PanelPicker bare :disabled="!!lockedBody" :disabled-body="lockedBody" :label="t.panels.project.beadBrand" :model-value="own.brand.id" :options="brands" data-testid="bead-brand" @update:model-value="pickBrand" />
      </div>
      <div class="bead-section__field">
        <span v-if="labelled" class="bead-section__label" aria-hidden="true">{{ t.panels.project.beadType }}</span>
        <PanelPicker bare :disabled="!!lockedBody" :disabled-body="lockedBody" :label="t.panels.project.beadType" :model-value="own.formFactor.id" :options="types" data-testid="bead-type" @update:model-value="pickType" />
      </div>
      <div class="bead-section__field">
        <span v-if="labelled" class="bead-section__label" aria-hidden="true">{{ t.panels.project.beadSize }}</span>
        <PanelPicker bare :disabled="!!lockedBody" :disabled-body="lockedBody" :label="t.panels.project.beadSize" :model-value="sizeShown" :options="sizes" data-testid="bead-size" @update:model-value="pickSize" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.bead-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  padding: var(--space-4) var(--space-10);
  container-type: inline-size;
}

.bead-section__pickers {
  display: flex;
  gap: var(--space-6);
}

/* A picker's own box lays nothing out unless it holds the picker's name over it. */
.bead-section__field {
  display: contents;
}

.bead-section__field:has(> .bead-section__label) {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.bead-section__field > :deep(.panel-picker) {
  flex: 1 1 0;
}

.bead-section__field:has(> .bead-section__label) > :deep(.panel-picker) {
  flex: none;
}

.bead-section__label {
  font: var(--type-small);
  color: var(--muted);
}

/* Under 14rem the three pickers stack, so each shows its whole value at a large browser text size (ticket 0941). */
@container (max-width: 14rem) {
  .bead-section__pickers {
    flex-direction: column;
  }
}
</style>
