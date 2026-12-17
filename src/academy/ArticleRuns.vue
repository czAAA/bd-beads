<script setup lang="ts">
import type { ArticleText } from '../domain/academyArticle'

// A run of an Article's text (ticket 1392): plain, bold, italic or a link, each from the file's words as text, never
// as HTML.
defineProps<{ runs: ArticleText[] }>()
</script>

<template>
  <template v-for="(run, index) in runs" :key="index">
    <strong v-if="run.kind === 'strong'">{{ run.text }}</strong>
    <em v-else-if="run.kind === 'em'">{{ run.text }}</em>
    <a v-else-if="run.kind === 'link'" :href="run.href">{{ run.text }}</a>
    <template v-else>{{ run.text }}</template>
  </template>
</template>
