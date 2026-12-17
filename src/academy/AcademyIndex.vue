<script setup lang="ts">
import { computed, ref } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import IconButton from '../components/ui/IconButton.vue'
import TextField from '../components/ui/form/TextField.vue'
import type { Stage } from '../domain/academyArticle'
import { fillBlanks } from '../domain/fillBlanks'
import { plural } from '../i18n/plural'
import { useI18n } from '../i18n/useI18n'
import ArticleCard from './ArticleCard.vue'
import StagePath from './StagePath.vue'
import { academyIndex } from './academyIndex'
import { findArticles, searchTerms } from './academySearch'
import type { ShownArticle } from './articles'

// The Academy's index (tickets 1394, 1395; Academy card, The index and Search): the hero with its search field, From
// pattern to piece's stage path with the chosen stage's Articles under it, then The app's Articles by area. A search
// filters both categories at once and sets the path (and the stage it chose) aside until it ends.
const props = defineProps<{
  articles: ShownArticle[]
  /** The stage chosen on the path, if any. */
  chosen?: Stage
}>()
const emit = defineEmits<{ choose: [stage: Stage | undefined] }>()
const { t, locale } = useI18n()

const query = ref('')
const field = ref<InstanceType<typeof TextField>>()
const terms = computed(() => searchTerms(query.value))
const searching = computed(() => terms.value.length > 0)
const results = computed(() => findArticles(props.articles, terms.value, t.value))
const index = computed(() => academyIndex(results.value))
const count = (articles: number) => plural(locale.value, articles, t.value.academy.articleCount)
const patternCount = computed(() => index.value.stages.reduce((sum, { articles }) => sum + articles.length, 0))
const appCount = computed(() => index.value.areas.reduce((sum, { articles }) => sum + articles.length, 0))
const patternArticles = computed(() => index.value.stages.flatMap(({ articles }) => articles))
const chosenArticles = computed(() => index.value.stages.find(({ stage }) => stage === props.chosen)?.articles ?? [])
// A search shows a category only if it found something; with none, one line says so.
const showsPattern = computed(() => !searching.value || patternCount.value > 0)
const showsApp = computed(() => !searching.value || appCount.value > 0)
const announcement = computed(() => (searching.value ? count(results.value.length) : ''))

/** Ends the search and puts the person back in the field. */
function clear() {
  query.value = ''
  field.value?.focus({ asked: true })
}
</script>

<template>
  <div class="academy-index" data-testid="academy-index">
    <header class="academy-index__hero">
      <h1 class="academy-index__title">{{ t.academy.title }}</h1>
      <p class="academy-index__line">{{ t.academy.line }}</p>
      <!-- TextField hands its attributes to its input, so the box's size is set on a wrapper. -->
      <div class="academy-index__search">
        <TextField
          ref="field"
          v-model="query"
          type="search"
          :placeholder="t.academy.search"
          :aria-label="t.academy.search"
          data-testid="academy-search"
          @keydown.esc="clear"
        />
        <IconButton
          v-if="query"
          class="academy-index__clear"
          variant="plain"
          icon="close"
          :icon-size="16"
          :label="t.academy.clearSearch"
          data-testid="academy-search-clear"
          @click="clear"
        />
      </div>
      <p class="academy-index__announcer" role="status" aria-live="polite" data-testid="academy-search-announcer">{{ announcement }}</p>
    </header>

    <p v-if="searching && results.length === 0" class="academy-index__empty" data-testid="academy-empty">
      <span>{{ fillBlanks(t.academy.noMatch, { query: query.trim() }) }}</span>
      <AppButton variant="link" data-testid="academy-empty-clear" @click="clear">{{ t.academy.clearSearch }}</AppButton>
    </p>

    <section v-if="showsPattern" class="academy-index__section" aria-labelledby="academy-pattern-to-piece">
      <h2 class="academy-index__head">
        <span id="academy-pattern-to-piece" class="academy-index__name">{{ t.academy.patternToPiece }}</span>
        <span class="academy-index__rule" aria-hidden="true" />
        <span class="academy-index__count">{{ count(patternCount) }}</span>
      </h2>
      <ul v-if="searching" class="academy-index__grid" data-testid="academy-results">
        <li v-for="shown in patternArticles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" :terms="terms" /></li>
      </ul>
      <template v-else>
        <StagePath :stages="index.stages" :chosen="chosen" @choose="emit('choose', $event)" />
        <ul v-if="chosenArticles.length" class="academy-index__grid" data-testid="academy-stage-articles">
          <li v-for="shown in chosenArticles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" /></li>
        </ul>
      </template>
    </section>

    <section v-if="showsApp" class="academy-index__section" aria-labelledby="academy-the-app">
      <h2 class="academy-index__head">
        <span id="academy-the-app" class="academy-index__name">{{ t.academy.theApp }}</span>
        <span class="academy-index__rule" aria-hidden="true" />
        <span class="academy-index__count">{{ count(appCount) }}</span>
      </h2>
      <section v-for="{ area, articles } in index.areas" :key="area" class="academy-index__area" :aria-labelledby="`academy-area-${area}`">
        <h3 :id="`academy-area-${area}`" class="academy-index__area-name">{{ t.academy.areas[area] }}</h3>
        <ul class="academy-index__grid" :data-testid="`academy-area-${area}`">
          <li v-for="shown in articles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" :terms="terms" /></li>
        </ul>
      </section>
    </section>
  </div>
</template>

<style scoped>
.academy-index {
  container: academy-index / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-32);
}

/* The hero, centred: the title at the Welcome heading's size, the line in `muted`, the search field under them. */
.academy-index__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-12);
  text-align: center;
}

.academy-index__title {
  margin: 0;
  font: var(--type-serif-heading);
  font-size: var(--welcome-heading-size);
  line-height: 3rem; /* As the Welcome heading's: 44px on 48. */
  letter-spacing: var(--tracking-serif-heading);
}

.academy-index__line {
  margin: 0;
  color: var(--muted);
  font: var(--type-body);
}

.academy-index__search {
  --field-height: var(--academy-search-height);

  width: 100%;
  max-width: var(--academy-search-width);
  position: relative;
  margin-top: var(--space-12);
}

.academy-index__clear {
  position: absolute;
  top: 50%;
  right: var(--space-8);
  width: var(--space-32);
  height: var(--space-32);
  transform: translateY(-50%);
}

/* The browser's own clear mark gives way to the button's. */
.academy-index__search :deep(.text-field) {
  padding-right: calc(var(--space-8) + var(--space-32));
}

.academy-index__search :deep(input::-webkit-search-cancel-button) {
  appearance: none;
}

.academy-index__announcer {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Nothing found: one quiet line and the way back. */
.academy-index__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-8);
  margin: 0;
  color: var(--muted);
  font: var(--type-body);
  text-align: center;
}

.academy-index__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

/* A section's head: its name, a 1px `line` rule to the right edge, its count after it. */
.academy-index__head {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  margin: 0;
  font: var(--type-title);
}

.academy-index__rule {
  flex: 1;
  border-top: 1px solid var(--line);
}

.academy-index__count {
  color: var(--muted);
  font: var(--type-meta);
}

.academy-index__area {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.academy-index__area-name {
  margin: 0;
  color: var(--muted);
  font: var(--type-label);
}

/* Four columns 12px apart; three, then two, where the page is narrower (Academy card, Sizes). */
.academy-index__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-12);
  margin: 0;
  padding: 0;
  list-style: none;
}

.academy-index__grid > li {
  display: grid;
}

@container academy-index (width < 760px) {
  .academy-index__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@container academy-index (width < 560px) {
  .academy-index__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
