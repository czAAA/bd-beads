<script setup lang="ts">
import IconButton from './IconButton.vue'

// For help too long for a Tooltip. The parent opens the dialog on `click`.
defineProps<{ label: string }>()
</script>

<template>
  <IconButton variant="info" icon="info" :icon-size="16" :label="label" tooltip aria-haspopup="dialog" />
</template>
