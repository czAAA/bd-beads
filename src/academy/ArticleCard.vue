<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../components/ui/AppIcon.vue'
import type { Stage } from '../domain/academyArticle'
import { pagesBase } from '../i18n/addressLocale'
import ArticleMeta from './ArticleMeta.vue'
import ArticleStatus from './ArticleStatus.vue'
import BeadPiece from './BeadPiece.vue'
import MatchedText from './MatchedText.vue'
import { useResolvedTheme } from '../theme/useResolvedTheme'
import { academyUrl } from './academyRoute'
import { articleIcon, type ShownArticle } from './articles'
import { pictureUrl } from './articlePage'
import { cardPicture } from './cardPictures'
import { DRAWINGS } from './drawings'

// The Article's address keeps the Stage chosen on the path, so its Academy pill leads back to it.
const props = defineProps<{ shown: ShownArticle; stage?: Stage; terms?: readonly string[] }>()

const category = computed(() => props.shown.article.category)
const icon = computed(() => articleIcon(props.shown.article))
const picture = computed(() => cardPicture(props.shown))
const theme = useResolvedTheme()
</script>

<template>
  <a class="article-card" :href="academyUrl(pagesBase(), shown.slug, stage)" :lang="shown.fallback ? 'en' : undefined" data-testid="academy-card">
    <!-- A Drawing is light in every theme. -->
    <span class="article-card__picture" :class="{ 'light-sheet': picture && 'drawing' in picture }">
      <img v-if="picture && 'file' in picture" :src="pictureUrl(picture.file, theme)" alt="" />
      <component :is="DRAWINGS[picture.drawing]" v-else-if="picture" unnumbered class="article-card__drawing" :style="{ zoom: picture.zoom }" />
      <AppIcon v-else-if="icon" :name="icon" :size="40" />
      <BeadPiece v-else-if="category.kind === 'pattern-to-piece'" :technique="category.technique" />
    </span>
    <ArticleStatus class="article-card__status" :slug="shown.slug" />
    <span class="article-card__title"><MatchedText :text="shown.article.title" :terms="terms" /></span>
    <ArticleMeta class="article-card__meta" :shown="shown" :terms="terms" />
  </a>
</template>

<style scoped>
.article-card {
  position: relative;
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
  position: relative;
  display: grid;
  place-items: center;
  height: var(--academy-card-picture);
  overflow: hidden;
  color: var(--muted);
  background: var(--board);
  border-radius: var(--radius-sm);
}

.article-card__picture img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: left;
}

/* Out of the flow, so a wide one never widens its card; what doesn't fit is cut at the picture's edges. */
.article-card__drawing {
  --page-ground: var(--board); /* What shows through a bead's hole and beside the thread. */

  position: absolute;
  top: 50%;
  left: 50%;
  max-width: none;
  translate: -50% -50%;
}

/* On the picture's corner, but not in it: what the picture cuts off is never the tag. */
.article-card__status {
  position: absolute;
  top: calc(var(--space-8) + var(--space-6));
  right: calc(var(--space-8) + var(--space-6));
}

/* Wraps, never cut. */
.article-card__title {
  font: var(--type-control);
  overflow-wrap: anywhere;
}
</style>
