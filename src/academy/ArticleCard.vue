<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../components/ui/AppIcon.vue'
import type { Stage } from '../domain/academyArticle'
import { pagesBase } from '../i18n/addressLocale'
import ArticleMeta from './ArticleMeta.vue'
import BeadPiece from './BeadPiece.vue'
import MatchedText from './MatchedText.vue'
import { academyUrl } from './academyRoute'
import { articleIcon, type ShownArticle } from './articles'

// An Article's card on the Academy's index (ticket 1394; Academy card, Article card): its picture, its title, and a
// meta line of chips and its read time. A press opens the Article.
// The Article's address keeps the Stage chosen on the path, so its Academy pill leads back to it (ticket 1396).
const props = defineProps<{ shown: ShownArticle; stage?: Stage; terms?: readonly string[] }>()

const category = computed(() => props.shown.article.category)
const icon = computed(() => articleIcon(props.shown.article))
</script>

<template>
  <a class="article-card" :href="academyUrl(pagesBase(), shown.slug, stage)" :lang="shown.fallback ? 'en' : undefined" data-testid="academy-card">
    <span class="article-card__picture">
      <AppIcon v-if="icon" :name="icon" :size="40" />
      <BeadPiece v-else-if="category.kind === 'pattern-to-piece'" :technique="category.technique" />
    </span>
    <span class="article-card__title"><MatchedText :text="shown.article.title" :terms="terms" /></span>
    <ArticleMeta class="article-card__meta" :shown="shown" :terms="terms" />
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
</style>
