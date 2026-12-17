<script setup lang="ts">
import IconButton from './IconButton.vue'

// The Info tooltip button (Button card, tickets 0651, 1388): the Info button beside a label, its Tooltip the help a line
// under the label would carry, named for what it explains ("What Letters does"). A tap opens the help above it until the
// next tap anywhere (ticket 0844). `wide`: a converter section's help, also its Step info entry, at the wider measure.
defineProps<{
  label: string
  body: string
  wide?: boolean
}>()
</script>

<template>
  <IconButton variant="info" icon="info" :icon-size="16" :label="label" :tooltip="{ body, placement: 'top', opensOnClick: true, wide }" />
</template>
