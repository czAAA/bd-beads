<script setup lang="ts">
import { computed } from 'vue'
import { fillBlanks } from '../domain/fillBlanks'
import { techniqueName } from '../i18n/techniqueName'
import { useI18n } from '../i18n/useI18n'
import type { ShownArticle } from './articles'

// An Article's meta line (ticket 1394, 1396; Academy card, Article card): its chips and its read time, on a card and
// in the head of its page.
const props = defineProps<{ shown: ShownArticle }>()
const { t, locale } = useI18n()

/** The chips: the Stage and the Technique (or All) for a From pattern to piece Article, the area for an app one. */
const chips = computed(() => {
  const { academy } = t.value
  const kind = props.shown.article.category
  if (kind.kind === 'app') return [{ text: academy.areas[kind.area], technique: false }]
  return [
    { text: academy.stages[kind.stage], technique: false },
    { text: kind.technique === 'all' ? academy.allTechniques : techniqueName(t.value, kind.technique), technique: true },
  ]
})
</script>

<template>
  <span class="article-meta" :lang="shown.fallback ? locale : undefined">
    <span v-for="chip in chips" :key="chip.text" class="article-meta__chip" :class="{ 'article-meta__chip--technique': chip.technique }">{{ chip.text }}</span>
    <span>{{ fillBlanks(t.academy.minRead, { count: shown.article.readTime }) }}</span>
  </span>
</template>

<style scoped>
.article-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-6);
  color: var(--muted);
  font: var(--type-meta-small);
}

.article-meta__chip {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  min-height: var(--academy-chip-height);
  padding: 0 var(--space-8);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
}

.article-meta__chip--technique {
  color: var(--accent-2);
}
</style>
