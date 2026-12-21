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
import ArticleRuns from './ArticleRuns.vue'
import ArticleStepBar from './ArticleStepBar.vue'
import { headingBeingRead, neighbours, outlineOf, readingPosition, stepsOf } from './articlePage'
import type { ShownArticle } from './articles'
import { demoKind, demosOf } from './demos'
import { DRAWINGS } from './drawings'

// An Article's page (tickets 1392, 1410; Academy card, An article): the Academy pill, the head and body as the
// markdown says, Try it in the editor, the tiles to the Articles before and after, and the bar of its main headings
// along the bottom. A live demo (ticket 1397) and what it draws with load only where an Article has one.
const props = defineProps<{
  shown: ShownArticle
  /** Every Article in the language, for the tiles to the one before and after. */
  articles: ShownArticle[]
  /** The editor's address, which Try it in the editor opens in this tab. */
  editor: string
  /** The Stage chosen on the index, which the pill and the tiles keep in their addresses. */
  stage?: Stage
}>()
const emit = defineEmits<{
  /** Open editor from here, or Try it in the editor on an Article with a demo: the editor on a copy of its Project. */
  openDemoCopy: [project: Project]
}>()
const { t, locale } = useI18n()
const ArticleDemo = defineAsyncComponent(() => import('./ArticleDemo.vue'))

/** The Article's first demo, whose Project Try it in the editor opens; none where it has no demo. */
const firstDemo = computed(() => demosOf(props.shown.article).find((name) => demoKind(props.shown.slug, name) !== 'run'))
/** Try it in the editor on an Article with a demo: the editor on a copy of its Project, as its Open editor from here. */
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
/** Each block with the address of its heading, if it is one. */
const blocks = computed(() => {
  let heading = 0
  return props.shown.article.blocks.map((block) => ({ block, id: block.kind === 'heading' ? outline.value[heading++]!.id : undefined }))
})
const around = computed(() => neighbours(props.articles, props.shown.slug))
/** An Article's address, keeping the chosen Stage. */
const addressOf = (slug?: string) => academyUrl(pagesBase(), slug, props.stage)
/** A picture's address: under the build's base, never in a language's folder. */
const pictureUrl = (file: string) => `${import.meta.env.BASE_URL}academy/pictures/${file}`

/** How far down the window a heading has reached once it is being read (px): the strip, `--space-16` and a line. */
const READ_LINE = 140
/** How close to the page's end counts as its end (px), for a browser's fractional scroll. */
const BOTTOM_SLACK = 2
/** The main headings, the Article's steps; an Article with fewer than two has no bar. */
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
/** A press on a dot, Back or Next: to the heading, kept in the address as a link to its id is. */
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
        <ArticleMeta :shown="shown" />
        <h1 class="academy-article__title">{{ shown.article.title }}</h1>
        <p class="academy-article__lead">{{ shown.article.lead }}</p>
        <template v-for="({ block, id }, index) in blocks" :key="index">
          <h2 v-if="block.kind === 'heading' && block.level === 2" :id="id"><ArticleRuns :runs="block.text" /></h2>
          <h3 v-else-if="block.kind === 'heading'" :id="id"><ArticleRuns :runs="block.text" /></h3>
          <p v-else-if="block.kind === 'paragraph'"><ArticleRuns :runs="block.text" /></p>
          <component :is="block.ordered ? 'ol' : 'ul'" v-else-if="block.kind === 'list'">
            <li v-for="(item, at) in block.items" :key="at"><ArticleRuns :runs="item" /></li>
          </component>
          <figure v-else-if="block.kind === 'picture'" class="academy-article__figure" data-testid="academy-picture">
            <!-- The caption carries the meaning, so the picture needs no words of its own. -->
            <span class="academy-article__board"><img :src="pictureUrl(block.file)" alt="" loading="lazy" /></span>
            <figcaption>{{ block.caption }}</figcaption>
          </figure>
          <div v-else-if="block.kind === 'drawing'" class="academy-article__drawing" data-testid="academy-drawing">
            <component :is="DRAWINGS[block.name]" />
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
/* The Academy card's An article: the pill top left, then the article (at most 680px, paragraphs at most 64ch); the bar of
 * its headings is fixed to the window's bottom, and the page leaves its height under the article's last words. */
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

.academy-article__article :is(p, ul, ol) {
  max-width: var(--academy-prose-width);
  margin: 0 0 var(--space-12);
}

.academy-article__article :is(ul, ol) {
  padding-left: var(--space-20);
}

.academy-article__article :is(p, li, h2, h3) :deep(a) {
  color: inherit;
}

/* A picture sits on `board`, `radius-sm`, 12px in, its caption under it in `type-meta`, `muted`. */
.academy-article__figure {
  margin: var(--space-16) 0;
}

.academy-article__board {
  display: block;
  padding: var(--space-12);
  background: var(--board);
  border-radius: var(--radius-sm);
}

.academy-article__board img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 0 auto;
}

.academy-article__figure figcaption {
  margin-top: var(--space-8);
  color: var(--muted);
  font: var(--type-meta);
}

.academy-article__drawing {
  display: flex;
  /* Wider than a phone's screen (its numbers sit on the beads): it scrolls sideways instead of poking out. */
  justify-content: safe center;
  overflow-x: auto;
  padding: var(--space-16);
}

.academy-article__end {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-24);
  margin-top: var(--space-32);
}

/* Back and Next side by side: two tiles on `elevated`, at least 64px; Next on the right, aligned right. */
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
