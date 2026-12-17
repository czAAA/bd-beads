<script setup lang="ts">
import { computed } from 'vue'
import { matchRuns } from './academySearch'

// `text` with the words of a search marked where they are found (ticket 1395; Academy card, Search): `accent-strong`,
// underlined with the link underline tokens.
const props = defineProps<{ text: string; terms?: readonly string[] }>()

/** The text's parts in order, each marked or not. */
const parts = computed(() => {
  const out: { text: string; marked: boolean }[] = []
  let at = 0
  for (const [start, end] of matchRuns(props.text, props.terms ?? [])) {
    if (start > at) out.push({ text: props.text.slice(at, start), marked: false })
    out.push({ text: props.text.slice(start, end), marked: true })
    at = end
  }
  if (at < props.text.length || out.length === 0) out.push({ text: props.text.slice(at), marked: false })
  return out
})
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"><mark v-if="part.marked" class="matched-text">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
</template>

<style scoped>
.matched-text {
  color: var(--accent-strong);
  background: none;
  text-decoration: underline;
  text-decoration-thickness: var(--link-underline-thickness);
  text-underline-offset: var(--link-underline-offset);
}
</style>
