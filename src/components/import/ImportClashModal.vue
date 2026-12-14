<script setup lang="ts">
import { computed, ref } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { defaultChoice, isNewer, type ClashChoice, type ClashSide, type ImportClash } from '../../domain/importClash'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppModal from '../ui/AppModal.vue'

// "Already in your library" (ticket 1308, ADR 0105; ConfirmDialogs card): one row per imported Project whose id the library
// holds, both sides side by side, and Replace, Keep current or Save as copy for each. One row: a press answers, the safe
// default (Replace only where the file's is newer) has focus. Several: the choices start on it and Import answers. Escape keeps all.
const props = defineProps<{ clashes: readonly ImportClash[] }>()
const emit = defineEmits<{ answer: [choices: ClashChoice[]]; cancel: [] }>()

const { t, locale } = useI18n()
const choices = ref<ClashChoice[]>(props.clashes.map(defaultChoice))
const single = computed(() => props.clashes.length === 1)
const countFormat = computed(() => new Intl.NumberFormat(locale.value))
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }))

const options = computed<{ id: ClashChoice; label: string }[]>(() => [
  { id: 'replace', label: t.value.importClash.replace },
  { id: 'keep', label: t.value.importClash.keep },
  { id: 'copy', label: t.value.importClash.copy },
])

function sidesOf({ mine, theirs }: ImportClash) {
  const { mine: mineTitle, file } = t.value.importClash
  return [
    { key: 'mine', title: mineTitle, shown: mine, newer: isNewer(mine, theirs) },
    { key: 'file', title: file, shown: theirs, newer: isNewer(theirs, mine) },
  ]
}

function lines(side: ClashSide): string[] {
  const { updated, beads } = t.value.importClash
  return [fillBlanks(updated, { date: dateFormat.value.format(new Date(side.updatedAt)) }), fillBlanks(beads, { count: countFormat.value.format(side.beads) })]
}

function choose(index: number, choice: ClashChoice) {
  choices.value[index] = choice
  if (single.value) emit('answer', choices.value)
}

const replaceNewer = () => (choices.value = props.clashes.map(defaultChoice))
const setAll = (choice: ClashChoice) => (choices.value = props.clashes.map(() => choice))
</script>

<template>
  <AppModal :title="t.importClash.title" size="panel" backdrop="swallow" data-testid="import-clash-modal" @cancel="emit('cancel')">
    <div v-if="!single" class="import-clash__all" role="group" :aria-label="t.importClash.applyAll" data-testid="import-clash-all">
      <span class="import-clash__all-label">{{ t.importClash.applyAll }}</span>
      <AppButton v-for="option in options" :key="option.id" variant="in-box" size="sm" :data-testid="`import-clash-all-${option.id}`" @click="setAll(option.id)">
        {{ option.label }}
      </AppButton>
      <AppButton variant="in-box" size="sm" data-testid="import-clash-all-newer" @click="replaceNewer">{{ t.importClash.replaceNewer }}</AppButton>
    </div>
    <ul class="import-clash__list">
      <li v-for="(clash, index) in clashes" :key="clash.incoming.id" class="import-clash__row" data-testid="import-clash-row">
        <div class="import-clash__sides">
          <div v-for="side in sidesOf(clash)" :key="side.key" class="import-clash__side" :data-testid="`import-clash-${side.key}`">
            <span class="import-clash__where">{{ side.title }}</span>
            <strong class="import-clash__name">{{ side.shown.name }}</strong>
            <span v-for="line in lines(side.shown)" :key="line" class="import-clash__line">{{ line }}</span>
            <span v-if="side.newer" class="import-clash__newer">{{ t.importClash.newer }}</span>
          </div>
        </div>
        <div class="import-clash__choices" role="group" :aria-label="clash.mine.name">
          <AppButton
            v-for="option in options"
            :key="option.id"
            variant="in-box"
            size="sm"
            :selected="single ? undefined : choices[index] === option.id"
            :data-autofocus="index === 0 && choices[index] === option.id ? '' : undefined"
            :data-testid="`import-clash-${option.id}`"
            @click="choose(index, option.id)"
          >
            {{ option.label }}
          </AppButton>
        </div>
      </li>
    </ul>
    <template v-if="!single" #actions>
      <AppButton variant="primary" data-testid="import-clash-import" @click="emit('answer', choices)">{{ t.importClash.confirm }}</AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.import-clash__all {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}
.import-clash__all-label {
  font: var(--type-label);
  color: var(--body);
}
.import-clash__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  margin: 0;
  padding: 0;
  list-style: none;
}
.import-clash__row {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.import-clash__sides {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-6);
}
.import-clash__side {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  font: var(--type-body);
  color: var(--body);
}
.import-clash__where {
  font: var(--type-label);
  color: var(--muted);
}
.import-clash__name {
  overflow-wrap: anywhere;
}
.import-clash__newer {
  align-self: flex-start;
  font: var(--type-label);
  color: var(--accent-2);
}
.import-clash__choices {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}
</style>
