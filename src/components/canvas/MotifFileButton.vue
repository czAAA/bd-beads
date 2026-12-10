<script setup lang="ts">
import { computed } from 'vue'
import PanelItem from '../shell/PanelItem.vue'
import AppButton from '../ui/AppButton.vue'
import { useI18n } from '../../i18n/useI18n'

// Motif (ExportPanel card): the export rows' button that saves the chosen Frame (or the Selection) as a Motif file
// (ticket 1309). The whole Project's file is the Project panel's Export Project file, not an export row.
/** A row of the expanded sheet's rail (ticket 1260) in place of the button; `disabled` waits for beads. */
const props = defineProps<{ row?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ 'save-motif-file': [] }>()

const { t } = useI18n()
/** What the button says it gives: the Motif file, or why there is none yet. */
const body = computed(() => (props.disabled ? t.value.frame.exportMotifFileEmpty : t.value.frame.exportMotifFileBody))
</script>

<template>
  <PanelItem v-if="row" icon="shelf" :disabled="disabled" :name="t.projects.saveMotifFile" :body="t.frame.exportMotifFileBody" :disabled-body="t.frame.exportMotifFileEmpty" data-testid="export-motif-file" @select="emit('save-motif-file')">
    {{ t.frame.exportMotif }}
  </PanelItem>
  <AppButton
    v-else
    variant="accent-2"
    icon="shelf"
    :label="t.projects.saveMotifFile"
    :disabled="disabled"
    :tooltip="{ body }"
    :aria-label="`${t.projects.saveMotifFile}, ${body}`"
    data-testid="export-motif-file"
    @click="emit('save-motif-file')"
  >
    {{ t.frame.exportMotif }}
  </AppButton>
</template>
