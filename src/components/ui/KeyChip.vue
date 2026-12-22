<script setup lang="ts">
import { useKeyHints } from '../../composables/ui/useKeyHints'

/** `always` is for the help that lists keys. `drawn` draws the key, not as text: on a named control it is a hint, no
 * part of the name. */
withDefaults(defineProps<{ always?: boolean; drawn?: string }>(), { always: false, drawn: undefined })

const { shown } = useKeyHints()
</script>

<template>
  <kbd v-if="always || shown" :data-key="drawn"><slot v-if="drawn === undefined" /></kbd>
</template>

<style scoped>
kbd[data-key]::before {
  content: attr(data-key);
  /* The same key with no text for assistive technology, where the alternative-text form is known. */
  content: attr(data-key) / '';
}
</style>
