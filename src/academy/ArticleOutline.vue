<script setup lang="ts">
import { useI18n } from '../i18n/useI18n'
import type { OutlineEntry } from './articlePage'

// On this page (ticket 1396; Academy card, An article): one row per heading of the Article, the one being read marked.
// A press goes to the heading and keeps it in the address (`#heading`), as any link to an id does.
defineProps<{ entries: OutlineEntry[]; read: number }>()
const { t } = useI18n()
</script>

<template>
  <nav class="article-outline" :aria-label="t.academy.onThisPage" data-testid="academy-outline">
    <p class="article-outline__label" aria-hidden="true">{{ t.academy.onThisPage }}</p>
    <ul class="article-outline__list">
      <li v-for="(entry, index) in entries" :key="entry.id">
        <a
          class="article-outline__row"
          :class="{ 'article-outline__row--read': index === read, 'article-outline__row--deep': entry.level === 3 }"
          :href="`#${entry.id}`"
          :aria-current="index === read ? 'location' : undefined"
          >{{ entry.title }}</a
        >
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.article-outline__label {
  margin: 0 0 var(--space-8);
  color: var(--muted);
  font: var(--type-label);
}

/* A 2px `line` rule on the rows' left; the heading being read has an `accent` one and its words in `accent-strong`. */
.article-outline__list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-left: 2px solid var(--line);
}

.article-outline__row {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  min-height: var(--touch-target);
  margin-left: -2px;
  padding: var(--space-4) var(--space-12);
  color: var(--muted);
  font: var(--type-control);
  text-decoration: none;
  border-left: 2px solid transparent;
  overflow-wrap: anywhere;
}

.article-outline__row--deep {
  padding-left: var(--space-24);
}

.article-outline__row--read {
  color: var(--accent-strong);
  border-left-color: var(--accent);
}

.article-outline__row:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (hover: hover) {
  .article-outline__row:hover {
    color: var(--ink);
  }

  .article-outline__row--read:hover {
    color: var(--accent-strong);
  }
}
</style>
