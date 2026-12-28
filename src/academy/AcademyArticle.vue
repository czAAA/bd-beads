<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import type { Stage } from '../domain/academyArticle'
import type { Project } from '../domain/project'
import { pagesBase } from '../i18n/addressLocale'
import { useI18n } from '../i18n/useI18n'
import { academyUrl } from './academyRoute'
import ArticleMeta from './ArticleMeta.vue'
import ArticlePicture from './ArticlePicture.vue'
import ArticleRuns from './ArticleRuns.vue'
import ArticleStatus from './ArticleStatus.vue'
import ArticleStepBar from './ArticleStepBar.vue'
import EnlargeablePicture from './EnlargeablePicture.vue'
import { headingBeingRead, neighbours, outlineOf, readingPosition, stepsOf } from './articlePage'
import type { ShownArticle } from './articles'
import { demoKind, demosOf } from './demos'
import { DRAWINGS } from './drawings'

const props = defineProps<{
  shown: ShownArticle
  /** For the tiles to the one before and after. */
  articles: ShownArticle[]
  editor: string
  /** The pill and the tiles keep it in their addresses. */
  stage?: Stage
}>()
const emit = defineEmits<{
  openDemoCopy: [project: Project]
}>()
const { t, locale } = useI18n()
// A live demo and what it draws with load only where an Article has one.
const ArticleDemo = defineAsyncComponent(() => import('./ArticleDemo.vue'))

/** None where it has no demo. */
const firstDemo = computed(() => demosOf(props.shown.article).find((name) => demoKind(props.shown.slug, name) !== 'run'))
async function tryDemo(name: string): Promise<void> {
  let project: Project
  try {
    project = await (await import('./demoProject')).demoProject(props.shown.slug, name)
  } catch {
    // Its Project not read (no network): the editor all the same, as on an Article with no demo.
    location.assign(props.editor)
    return
  }
  emit('openDemoCopy', project)
}

const outline = computed(() => outlineOf(props.shown.article))
const blocks = computed(() => {
  let heading = 0
  let section = props.shown.article.title
  return props.shown.article.blocks.map((block) => {
    if (block.kind !== 'heading') return { block, section }
    const { id, title } = outline.value[heading++]!
    section = title
    return { block, id, section }
  })
})
const around = computed(() => neighbours(props.articles, props.shown.slug))
const addressOf = (slug?: string) => academyUrl(pagesBase(), slug, props.stage)

/** How far down the window a heading has reached once it is being read (px): the strip, `--space-16` and a line. */
const READ_LINE = 140
/** px, for a browser's fractional scroll. */
const BOTTOM_SLACK = 2
/** An Article with fewer than two has no bar. */
const steps = computed(() => stepsOf(outline.value))
const barred = computed(() => steps.value.length >= 2)
const step = ref(0)
const position = ref(0)
const barHeight = ref(0)
function followReading() {
  const tops = steps.value.map(({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity)
  const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - BOTTOM_SLACK
  const last = tops.length - 1
  step.value = atEnd && tops.length ? last : Math.max(0, headingBeingRead(tops, READ_LINE))
  position.value = atEnd && tops.length ? last : readingPosition(tops, READ_LINE)
}
/** Kept in the address, as a link to the heading's id is. */
function goTo(index: number) {
  const id = steps.value[index]?.id
  if (!id) return
  history.replaceState(null, '', `#${id}`)
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
}
onMounted(() => {
  // The page draws after the address is read, so the browser found no heading to go to.
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
  followReading()
  window.addEventListener('scroll', followReading, { passive: true })
  window.addEventListener('resize', followReading)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', followReading)
  window.removeEventListener('resize', followReading)
})
</script>

<template>
  <div class="academy-article" :style="barred ? { paddingBottom: `${barHeight}px` } : undefined" data-testid="academy-article-page">
    <a class="academy-article__back" :href="addressOf()" data-testid="academy-back-to-index">
      <AppIcon name="chevron-left" :size="20" />{{ t.academy.title }}
    </a>
    <div class="academy-article__columns">
      <article class="academy-article__article" :lang="shown.fallback ? 'en' : undefined" data-testid="academy-article">
        <p v-if="shown.fallback" class="academy-article__untranslated" :lang="locale" data-testid="academy-untranslated">{{ t.academy.notTranslated }}</p>
        <ArticleStatus class="academy-article__status" :slug="shown.slug" />
        <ArticleMeta :shown="shown" />
        <h1 class="academy-article__title">{{ shown.article.title }}</h1>
        <p class="academy-article__lead">{{ shown.article.lead }}</p>
        <template v-for="({ block, id, section }, index) in blocks" :key="index">
          <h2 v-if="block.kind === 'heading' && block.level === 2" :id="id"><ArticleRuns :runs="block.text" /></h2>
          <h3 v-else-if="block.kind === 'heading'" :id="id"><ArticleRuns :runs="block.text" /></h3>
          <p v-else-if="block.kind === 'paragraph'"><ArticleRuns :runs="block.text" /></p>
          <component :is="block.ordered ? 'ol' : 'ul'" v-else-if="block.kind === 'list'" :start="block.start">
            <li v-for="(item, at) in block.items" :key="at"><ArticleRuns :runs="item" /></li>
          </component>
          <ArticlePicture v-else-if="block.kind === 'picture'" :file="block.file" :caption="block.caption" :marks="block.marks" :section="section" />
          <div v-else-if="block.kind === 'drawing'" class="academy-article__drawing" data-testid="academy-drawing">
            <EnlargeablePicture :title="section" drawing>
              <component :is="DRAWINGS[block.name]" />
            </EnlargeablePicture>
          </div>
          <ArticleDemo v-else :slug="shown.slug" :name="block.name" :still="block.still" @open="emit('openDemoCopy', $event)" />
        </template>
        <div class="academy-article__end">
          <AppButton v-if="firstDemo" variant="primary" data-testid="academy-try-editor" @click="tryDemo(firstDemo)">{{ t.academy.tryInEditor }}</AppButton>
          <AppButton v-else variant="primary" :href="editor" target="_self" data-testid="academy-try-editor">{{ t.academy.tryInEditor }}</AppButton>
          <nav class="academy-article__tiles">
            <a v-if="around.back" class="academy-article__tile" :href="addressOf(around.back.slug)" :lang="around.back.fallback ? 'en' : undefined" data-testid="academy-tile-back">
              <span class="academy-article__tile-word" :lang="locale">{{ t.academy.back }}</span>
              <span class="academy-article__tile-title">{{ around.back.article.title }}</span>
            </a>
            <a v-if="around.next" class="academy-article__tile academy-article__tile--next" :href="addressOf(around.next.slug)" :lang="around.next.fallback ? 'en' : undefined" data-testid="academy-tile-next">
              <span class="academy-article__tile-word" :lang="locale">{{ t.academy.next }}</span>
              <span class="academy-article__tile-title">{{ around.next.article.title }}</span>
            </a>
          </nav>
        </div>
      </article>
    </div>
    <ArticleStepBar v-if="barred" :steps="steps" :step="step" :position="position" @go="goTo" @size="barHeight = $event" />
  </div>
</template>

<style scoped>
/* The page leaves the fixed bar's height under the article's last words. */
.academy-article {
  --scroll-below-strip: calc(var(--strip-height) + var(--space-16));

  container: academy-article / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-24);
  font: var(--type-body);
}

.academy-article__back {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: var(--space-4);
  box-sizing: border-box;
  min-height: var(--touch-target);
  padding: 0 var(--space-16) 0 var(--space-8);
  color: var(--ink);
  font: var(--type-control);
  text-decoration: none;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
}

.academy-article__back:focus-visible,
.academy-article__tile:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.academy-article__columns {
  display: grid;
  grid-template-columns: minmax(0, var(--academy-article-width));
  justify-content: center;
}

.academy-article__untranslated {
  margin: 0 0 var(--space-16);
  color: var(--muted);
  font: var(--type-small);
}

.academy-article__status {
  display: block;
  margin-bottom: var(--space-8);
}

.academy-article__title {
  margin: var(--space-12) 0 0;
  font: var(--type-serif-heading);
  letter-spacing: var(--tracking-serif-heading);
}

.academy-article__lead {
  margin: var(--space-8) 0 var(--space-24);
  color: var(--muted);
  max-width: var(--academy-prose-width);
}

.academy-article h2,
.academy-article h3 {
  margin: var(--space-24) 0 var(--space-8);
  font: var(--type-title);
  scroll-margin-top: var(--scroll-below-strip);
}

/* Over subheadings, a heading has to look like the one above them. The article's own only: a demo's panels have h3 too. */
.academy-article__article:has(> h3) > h2 {
  margin-top: var(--space-32);
  font: var(--type-control-2xl);
}

/* Its own only: a demo's editor inside has paragraphs too. */
.academy-article__article > :is(p, ul, ol) {
  max-width: var(--academy-prose-width);
  margin: 0 0 var(--space-12);
}

.academy-article__article > :is(ul, ol) {
  padding-left: var(--space-20);
}

.academy-article__article :is(p, li, h2, h3) :deep(a) {
  color: inherit;
}

.academy-article__drawing {
  /* Wider than a phone's screen (its numbers sit on the beads): it scrolls sideways instead of poking out. */
  display: flex;
  overflow-x: auto;
  margin: var(--space-12) 0;
  border-radius: var(--radius-lg); /* The light sheet's, where it is wider than the screen. */
}

.academy-article__end {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-24);
  margin-top: var(--space-32);
}

.academy-article__tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-12);
  width: 100%;
}

.academy-article__tile {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  box-sizing: border-box;
  min-height: var(--academy-tile-height);
  padding: var(--space-12);
  color: var(--ink);
  text-decoration: none;
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

.academy-article__tile--next {
  grid-column: 2;
  text-align: right;
}

.academy-article__tile-word {
  color: var(--muted);
  font: var(--type-meta-small);
}

.academy-article__tile-title {
  font: var(--type-control);
  overflow-wrap: anywhere;
}
</style>
