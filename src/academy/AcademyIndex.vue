<script setup lang="ts">
import { computed, ref } from 'vue'
import TextField from '../components/ui/form/TextField.vue'
import type { Stage } from '../domain/academyArticle'
import { plural } from '../i18n/plural'
import { useI18n } from '../i18n/useI18n'
import ArticleCard from './ArticleCard.vue'
import StagePath from './StagePath.vue'
import { academyIndex } from './academyIndex'
import type { ShownArticle } from './articles'

// The Academy's index (ticket 1394; Academy card, The index): the hero with its search field, From pattern to piece's
// stage path with the chosen stage's Articles under it, then The app's Articles by area.
const props = defineProps<{
  articles: ShownArticle[]
  /** The stage chosen on the path, if any. */
  chosen?: Stage
}>()
const emit = defineEmits<{ choose: [stage: Stage | undefined] }>()
const { t, locale } = useI18n()

const index = computed(() => academyIndex(props.articles))
const count = (articles: number) => plural(locale.value, articles, t.value.academy.articleCount)
const patternCount = computed(() => index.value.stages.reduce((sum, { articles }) => sum + articles.length, 0))
const appCount = computed(() => index.value.areas.reduce((sum, { articles }) => sum + articles.length, 0))
const chosenArticles = computed(() => index.value.stages.find(({ stage }) => stage === props.chosen)?.articles ?? [])
// shortcut: the field filters nothing until search is built (ticket 1395).
const query = ref('')
</script>

<template>
  <div class="academy-index" data-testid="academy-index">
    <header class="academy-index__hero">
      <h1 class="academy-index__title">{{ t.academy.title }}</h1>
      <p class="academy-index__line">{{ t.academy.line }}</p>
      <!-- TextField hands its attributes to its input, so the box's size is set on a wrapper. -->
      <div class="academy-index__search">
        <TextField v-model="query" type="search" :placeholder="t.academy.search" :aria-label="t.academy.search" data-testid="academy-search" />
      </div>
    </header>

    <section class="academy-index__section" aria-labelledby="academy-pattern-to-piece">
      <h2 class="academy-index__head">
        <span id="academy-pattern-to-piece" class="academy-index__name">{{ t.academy.patternToPiece }}</span>
        <span class="academy-index__rule" aria-hidden="true" />
        <span class="academy-index__count">{{ count(patternCount) }}</span>
      </h2>
      <StagePath :stages="index.stages" :chosen="chosen" @choose="emit('choose', $event)" />
      <ul v-if="chosenArticles.length" class="academy-index__grid" data-testid="academy-stage-articles">
        <li v-for="shown in chosenArticles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" /></li>
      </ul>
    </section>

    <section class="academy-index__section" aria-labelledby="academy-the-app">
      <h2 class="academy-index__head">
        <span id="academy-the-app" class="academy-index__name">{{ t.academy.theApp }}</span>
        <span class="academy-index__rule" aria-hidden="true" />
        <span class="academy-index__count">{{ count(appCount) }}</span>
      </h2>
      <section v-for="{ area, articles } in index.areas" :key="area" class="academy-index__area" :aria-labelledby="`academy-area-${area}`">
        <h3 :id="`academy-area-${area}`" class="academy-index__area-name">{{ t.academy.areas[area] }}</h3>
        <ul class="academy-index__grid" :data-testid="`academy-area-${area}`">
          <li v-for="shown in articles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" /></li>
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
  margin-top: var(--space-12);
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
