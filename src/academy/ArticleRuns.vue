<script setup lang="ts">
import AppIcon from '../components/ui/AppIcon.vue'
import type { ArticleText } from '../domain/academyArticle'
import { isIconName } from '../components/ui/icons'
import { pagesBase } from '../i18n/addressLocale'
import { useI18n } from '../i18n/useI18n'
import { articleHref } from './articles'

// A run of an Article's text (ticket 1392): plain, bold, italic or a link, each from the file's words as text, never
// as HTML. A link to another Article is written `/academy/<slug>/` in every language and gets the reader's language
// folder here (ticket 1416); `:icon[name]` draws the app's icon at the size of the text, hidden from screen readers.
defineProps<{ runs: ArticleText[] }>()
const { locale } = useI18n()
</script>

<template>
  <template v-for="(run, index) in runs" :key="index">
    <strong v-if="run.kind === 'strong'">{{ run.text }}</strong>
    <em v-else-if="run.kind === 'em'">{{ run.text }}</em>
    <a v-else-if="run.kind === 'link'" :href="articleHref(run.href, locale, pagesBase())">{{ run.text }}</a>
    <AppIcon v-else-if="run.kind === 'icon' && isIconName(run.name)" class="academy-run-icon" :name="run.name" :size="16" style="width: 1em; height: 1em" />
    <template v-else-if="run.kind === 'text'">{{ run.text }}</template>
  </template>
</template>

<style scoped>
/* Sized to the text (1em, over the icon's own rem size) and sitting on its baseline; the space after it in the file is the gap. */
.academy-run-icon {
  vertical-align: -0.125em;
}
</style>
