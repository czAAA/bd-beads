<script setup lang="ts">
import type { ShownArticle } from './articles'
import { useI18n } from '../i18n/useI18n'
import ArticleRuns from './ArticleRuns.vue'

// An Article's page (ticket 1392): its title, its lead and its body as the markdown says, the line saying it is in
// English where its language has no file yet. The look is the Academy card's, built by 1396; a picture, a drawing
// and a demo show as a plain placeholder naming them until 1396 and 1397 draw them, seen only where the Academy is.
defineProps<{ shown: ShownArticle }>()
const { t, locale } = useI18n()
</script>

<template>
  <article class="academy-article" :lang="shown.fallback ? 'en' : undefined" data-testid="academy-article">
    <p v-if="shown.fallback" class="academy-article__untranslated" :lang="locale" data-testid="academy-untranslated">{{ t.academy.notTranslated }}</p>
    <h1 class="academy-article__title">{{ shown.article.title }}</h1>
    <p class="academy-article__lead">{{ shown.article.lead }}</p>
    <template v-for="(block, index) in shown.article.blocks" :key="index">
      <h2 v-if="block.kind === 'heading' && block.level === 2"><ArticleRuns :runs="block.text" /></h2>
      <h3 v-else-if="block.kind === 'heading'"><ArticleRuns :runs="block.text" /></h3>
      <p v-else-if="block.kind === 'paragraph'"><ArticleRuns :runs="block.text" /></p>
      <component :is="block.ordered ? 'ol' : 'ul'" v-else-if="block.kind === 'list'">
        <li v-for="(item, at) in block.items" :key="at"><ArticleRuns :runs="item" /></li>
      </component>
      <!-- shortcut: names the block in English, untranslated, where the Academy is on; 1396 and 1397 draw them instead. -->
      <p v-else class="academy-article__placeholder" lang="en" data-testid="academy-placeholder">
        {{ block.kind }}: {{ block.kind === 'picture' ? `${block.file}, ${block.caption}` : block.name }}
      </p>
    </template>
  </article>
</template>

<style scoped>
.academy-article {
  font: var(--type-body);
}

.academy-article__untranslated {
  margin: 0 0 var(--space-16);
  color: var(--muted);
  font: var(--type-small);
}

.academy-article__title {
  margin: 0;
  font: var(--type-serif-heading);
  letter-spacing: var(--tracking-serif-heading);
}

.academy-article__lead {
  margin: var(--space-8) 0 var(--space-24);
  color: var(--muted);
}

.academy-article h2,
.academy-article h3 {
  margin: var(--space-24) 0 var(--space-8);
  font: var(--type-title);
}

.academy-article :is(p, ul, ol) {
  margin: 0 0 var(--space-12);
}

.academy-article :is(ul, ol) {
  padding-left: var(--space-20);
}

.academy-article :deep(a) {
  color: inherit;
}

.academy-article__placeholder {
  padding: var(--space-12);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-sm);
  color: var(--muted);
}
</style>
