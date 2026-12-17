<script setup lang="ts">
import { computed } from 'vue'
import { fillBlanks } from '../domain/fillBlanks'
import { useI18n } from '../i18n/useI18n'
import MatchedText from './MatchedText.vue'
import { articleChips } from './articleChips'
import type { ShownArticle } from './articles'

// An Article's meta line (ticket 1394, 1396; Academy card, Article card): its chips and its read time, on a card and
// in the head of its page.
/** `terms`: the search's words, marked where they are found. */
const props = defineProps<{ shown: ShownArticle; terms?: readonly string[] }>()
const { t, locale } = useI18n()

const chips = computed(() => articleChips(t.value, props.shown))
</script>

<template>
  <span class="article-meta" :lang="shown.fallback ? locale : undefined">
    <span v-for="chip in chips" :key="chip.text" class="article-meta__chip" :class="{ 'article-meta__chip--technique': chip.technique }"><MatchedText :text="chip.text" :terms="terms" /></span>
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
