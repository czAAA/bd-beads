<script setup lang="ts">
import IconButton from './IconButton.vue'

// The Info dialog button (Button card, ticket 1388): the Info button's trigger, the same before a press as the Info
// tooltip button, that opens an Info dialog (Modal card) for help too long for a Tooltip: the converter's Step info
// button. Its Tooltip is its name. The parent opens the dialog on `click`.
defineProps<{ label: string }>()
</script>

<template>
  <IconButton variant="info" icon="info" :icon-size="16" :label="label" tooltip aria-haspopup="dialog" />
</template>
