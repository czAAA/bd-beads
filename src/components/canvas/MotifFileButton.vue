<script setup lang="ts">
import { computed } from 'vue'
import AppButton from '../ui/AppButton.vue'
import { useI18n } from '../../i18n/useI18n'

/** `disabled` waits for beads. */
const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ 'save-motif-file': [] }>()

const { t } = useI18n()
const body = computed(() => (props.disabled ? t.value.frame.exportMotifFileEmpty : t.value.frame.exportMotifFileBody))
</script>

<template>
  <AppButton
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
