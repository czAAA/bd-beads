<script setup lang="ts">
import IconButton from './IconButton.vue'

// A tap opens the help until the next tap anywhere.
defineProps<{
  label: string
  body: string
  wide?: boolean
}>()
</script>

<template>
  <IconButton variant="info" icon="info" :icon-size="16" :label="label" :tooltip="{ body, placement: 'top', opensOnClick: true, wide }" />
</template>
