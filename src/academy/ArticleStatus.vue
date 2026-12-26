<script setup lang="ts">
import { computed } from 'vue'
import { onPreviewHost } from '../services/previewFeatures'
import { articleReady } from './articles'

// For the owner, to see what is left to review before a release: never on openbeads.com, so English only.
const props = defineProps<{ slug: string }>()
const status = computed(() => (articleReady(props.slug) ? 'ready' : 'draft'))
const shown = onPreviewHost()
</script>

<template>
  <span v-if="shown" class="article-status" :class="`article-status--${status}`" lang="en" data-testid="academy-status">{{ status }}</span>
</template>

<style scoped>
/* Filled, as it sits on a card's picture. */
.article-status {
  box-sizing: border-box;
  width: fit-content;
  padding: var(--space-2) var(--space-8);
  color: var(--ink);
  font: var(--type-meta-small);
  text-transform: capitalize;
  white-space: nowrap;
  border: 1px solid;
  border-radius: var(--radius-full);
}

.article-status--draft {
  background: color-mix(in srgb, var(--warning) var(--kind-label-tint), var(--elevated));
  border-color: var(--warning);
}

.article-status--ready {
  color: var(--accent-2);
  background: var(--accent-2-soft);
  border-color: var(--accent-2);
}
</style>
