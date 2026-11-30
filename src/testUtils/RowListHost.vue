<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RowSettingsPopover from '../components/canvas/RowSettingsPopover.vue'

// The Row progress settings list open on its button, with no strip beside it, for the text fit cases (ticket 1223): the
// strip's own Tooltips would be closed by the press that opens the list.
const anchor = ref<HTMLElement>()
const open = ref(false)
onMounted(() => (open.value = true))
</script>

<template>
  <button ref="anchor" type="button" style="margin: 12px 8px 220px">Row 1 of 20</button>
  <RowSettingsPopover v-if="open && anchor" :anchor="anchor" :row-highlight="true" :can-reset="true" testid="list" />
</template>
