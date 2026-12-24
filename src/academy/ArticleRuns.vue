<script setup lang="ts">
import AppIcon from '../components/ui/AppIcon.vue'
import type { ArticleText } from '../domain/academyArticle'
import { isIconName } from '../components/ui/icons'
import { pagesBase } from '../i18n/addressLocale'
import { useI18n } from '../i18n/useI18n'
import { articleHref } from './articles'

// From the file's words as text, never as HTML. A link to another Article is written `/academy/<slug>/` in every
// language and gets the reader's language folder here.
defineProps<{ runs: ArticleText[] }>()
const { locale } = useI18n()
</script>

<template>
  <template v-for="(run, index) in runs" :key="index">
    <strong v-if="run.kind === 'strong'">{{ run.text }}</strong>
    <em v-else-if="run.kind === 'em'">{{ run.text }}</em>
    <a v-else-if="run.kind === 'link'" :href="articleHref(run.href, locale, pagesBase())">{{ run.text }}</a>
    <span v-else-if="run.kind === 'icon' && isIconName(run.name)" class="academy-run-icon"><AppIcon :name="run.name" :size="16" style="width: 1em; height: 1em" /></span>
    <template v-else-if="run.kind === 'text'">{{ run.text }}</template>
  </template>
</template>

<style scoped>
/* On a chip, as the button it stands for; the space after it in the file is the gap. The icon is 1em, over its own rem
 * size, and the chip is no taller than the line. */
.academy-run-icon {
  display: inline-grid;
  place-items: center;
  width: 1.625em;
  height: 1.625em;
  color: var(--ink);
  vertical-align: middle;
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
}
</style>
