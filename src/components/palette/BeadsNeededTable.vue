<script setup lang="ts">
import { computed, ref } from 'vue'
import { useColorRows, type NeededColors } from '../../composables/palette/useColorRows'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import BeadsTable from './BeadsTable.vue'
import BeadsTableRow from './BeadsTableRow.vue'
import ReplaceButton from './ReplaceButton.vue'
import RowSwatches from './RowSwatches.vue'

// Every color in the Project; or, given `needed`, those of one Frame.
const props = defineProps<{
  project: Project
  needed?: NeededColors
  /** Behind the Total's Info button; the Project's own where none is given. */
  info?: { label: string; body: string }
}>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
const { rows, total, open, pointing } = useColorRows(() => props.project, () => props.needed, rootEl)
const info = computed(() => props.info ?? (total.value.weight && !props.needed ? { label: t.value.quantities.weightInfoLabel, body: t.value.colorsUsed.weightInfo } : undefined))
</script>

<template>
  <div ref="rootEl">
    <BeadsTable :rows="rows" :row-key="(row) => row.color.hex" :codes="rows.some((row) => !!row.code)" :grams="rows.some((row) => !!row.grams)" :actions="1" :total="{ ...total, info }">
      <template #row="{ row, form }">
        <BeadsTableRow :form="form" :name="row.name" :hex="row.hex" :code="row.code" :count="row.count" :grams="row.grams" :label="row.label" :open="row.open" :pointing="pointing(row.color.hex)" :data-hex="row.color.hex" data-testid="beads-row">
          <template #swatches>
            <RowSwatches :hex="row.color.hex" :letter="row.letter" :became="row.became?.hex" :became-letter="row.becameLetter" />
          </template>
          <template #actions>
            <ReplaceButton :label="row.replaceLabel" :open="row.open" @click="open($event, row.color.hex)" />
          </template>
        </BeadsTableRow>
      </template>
    </BeadsTable>
  </div>
</template>
