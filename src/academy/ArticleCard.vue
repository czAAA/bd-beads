<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../components/ui/AppIcon.vue'
import { fillBlanks } from '../domain/fillBlanks'
import { pagesBase } from '../i18n/addressLocale'
import { techniqueName } from '../i18n/techniqueName'
import { useI18n } from '../i18n/useI18n'
import BeadPiece from './BeadPiece.vue'
import { academyUrl } from './academyRoute'
import { articleIcon, type ShownArticle } from './articles'

// An Article's card on the Academy's index (ticket 1394; Academy card, Article card): its picture, its title, and a
// meta line of chips and its read time. A press opens the Article.
const props = defineProps<{ shown: ShownArticle }>()
const { t, locale } = useI18n()

const category = computed(() => props.shown.article.category)
const icon = computed(() => articleIcon(props.shown.article))
/** The chips: the Stage and the Technique (or All) for a From pattern to piece Article, the area for an app one. */
const chips = computed(() => {
  const { academy } = t.value
  const kind = category.value
  if (kind.kind === 'app') return [{ text: academy.areas[kind.area], technique: false }]
  return [
    { text: academy.stages[kind.stage], technique: false },
    { text: kind.technique === 'all' ? academy.allTechniques : techniqueName(t.value, kind.technique), technique: true },
  ]
})
</script>

<template>
  <a class="article-card" :href="academyUrl(pagesBase(), shown.slug)" :lang="shown.fallback ? 'en' : undefined" data-testid="academy-card">
    <span class="article-card__picture">
      <AppIcon v-if="icon" :name="icon" :size="40" />
      <BeadPiece v-else-if="category.kind === 'pattern-to-piece'" :technique="category.technique" />
    </span>
    <span class="article-card__title">{{ shown.article.title }}</span>
    <span class="article-card__meta" :lang="shown.fallback ? locale : undefined">
      <span v-for="chip in chips" :key="chip.text" class="article-card__chip" :class="{ 'article-card__chip--technique': chip.technique }">{{ chip.text }}</span>
      <span>{{ fillBlanks(t.academy.minRead, { count: shown.article.readTime }) }}</span>
    </span>
  </a>
</template>

<style scoped>
/* The Academy card's Article card: `elevated`, a 1px `line-strong` edge, `radius-lg`, 8px in; hover lifts it 2px with
 * `elevation-float`, as the library's rows do, and never changes a colour. */
.article-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  padding: var(--space-8);
  color: var(--ink);
  text-decoration: none;
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  transition:
    transform var(--duration-fast) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out);
}

@media (hover: hover) {
  .article-card:hover {
    transform: translateY(var(--library-row-lift));
    box-shadow: var(--elevation-float);
  }
}

@media (prefers-reduced-motion: reduce) {
  .article-card {
    transition: none;
  }
}

.article-card:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.article-card__picture {
  display: grid;
  place-items: center;
  height: var(--academy-card-picture);
  color: var(--muted);
  background: var(--board);
  border-radius: var(--radius-sm);
}

/* Wraps, never cut. */
.article-card__title {
  font: var(--type-control);
  overflow-wrap: anywhere;
}

.article-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-6);
  color: var(--muted);
  font: var(--type-meta-small);
}

.article-card__chip {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  min-height: var(--academy-chip-height);
  padding: 0 var(--space-8);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
}

.article-card__chip--technique {
  color: var(--accent-2);
}
</style>
