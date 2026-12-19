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
import { academyIndex, stageCounts } from './academyIndex'
import { findArticles, searchTerms } from './academySearch'
import type { ShownArticle } from './articles'

// The Academy's index (tickets 1394, 1395, 1409; Academy card, The index and Search): the hero row with its search
// field, the sticky band holding the stage path (the one filter), then every Article: From pattern to piece by Stage,
// then The app by area. The chosen Stage and a search both narrow what shows; the path stays during a search.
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
const index = computed(() => academyIndex(results.value, props.chosen))
const counts = computed(() => stageCounts(results.value))
const count = (articles: number) => plural(locale.value, articles, t.value.academy.articleCount)
const total = (groups: { articles: unknown[] }[]) => groups.reduce((sum, { articles }) => sum + articles.length, 0)
const patternCount = computed(() => total(index.value.stages))
const appCount = computed(() => total(index.value.areas))
const shownCount = computed(() => patternCount.value + appCount.value)
const announcement = computed(() => (searching.value ? count(shownCount.value) : ''))

/** Ends the search and puts the person back in the field. */
function clear() {
  query.value = ''
  field.value?.focus({ asked: true })
}
</script>

<template>
  <div class="academy-index" data-testid="academy-index">
    <header class="academy-index__hero">
      <div class="academy-index__intro">
        <h1 class="academy-index__title">{{ t.academy.title }}</h1>
        <p class="academy-index__line">{{ t.academy.line }}</p>
      </div>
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

    <div class="academy-index__band" data-testid="academy-band">
      <StagePath :counts="counts" :chosen="chosen" @choose="emit('choose', $event)" />
    </div>

    <div class="academy-index__content">
      <p v-if="shownCount === 0 && searching" class="academy-index__empty" data-testid="academy-empty">
        <span>{{ fillBlanks(t.academy.noMatch, { query: query.trim() }) }}</span>
        <AppButton variant="link" data-testid="academy-empty-clear" @click="clear">{{ t.academy.clearSearch }}</AppButton>
      </p>

      <section v-if="patternCount > 0" class="academy-index__section" aria-labelledby="academy-pattern-to-piece">
        <h2 class="academy-index__head">
          <span id="academy-pattern-to-piece" class="academy-index__name">{{ t.academy.patternToPiece }}</span>
          <span class="academy-index__rule" aria-hidden="true" />
          <span class="academy-index__count">{{ count(patternCount) }}</span>
        </h2>
        <section v-for="{ stage, articles } in index.stages" :key="stage" class="academy-index__group" :aria-labelledby="`academy-stage-group-${stage}`">
          <h3 class="academy-index__group-head">
            <span :id="`academy-stage-group-${stage}`" class="academy-index__group-name">{{ t.academy.stages[stage] }}</span>
            <span class="academy-index__rule" aria-hidden="true" />
            <span class="academy-index__group-count">{{ count(articles.length) }}</span>
          </h3>
          <ul class="academy-index__grid" :data-testid="`academy-stage-group-${stage}`">
            <li v-for="shown in articles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" :terms="terms" /></li>
          </ul>
        </section>
      </section>

      <section v-if="appCount > 0" class="academy-index__section" aria-labelledby="academy-the-app">
        <h2 class="academy-index__head">
          <span id="academy-the-app" class="academy-index__name">{{ t.academy.theApp }}</span>
          <span class="academy-index__rule" aria-hidden="true" />
          <span class="academy-index__count">{{ count(appCount) }}</span>
        </h2>
        <section v-for="{ area, articles } in index.areas" :key="area" class="academy-index__group" :aria-labelledby="`academy-area-name-${area}`">
          <h3 class="academy-index__group-head">
            <span :id="`academy-area-name-${area}`" class="academy-index__group-name">{{ t.academy.areas[area] }}</span>
            <span class="academy-index__rule" aria-hidden="true" />
            <span class="academy-index__group-count">{{ count(articles.length) }}</span>
          </h3>
          <ul class="academy-index__grid" :data-testid="`academy-area-${area}`">
            <li v-for="shown in articles" :key="shown.slug"><ArticleCard :shown="shown" :stage="chosen" :terms="terms" /></li>
          </ul>
        </section>
      </section>
    </div>
  </div>
</template>

<style scoped>
.academy-index {
  container: academy-index / inline-size;
  display: flex;
  flex-direction: column;
}

/* The filter band: `page-ground` with a 1px `line` edge below, 4px in top and bottom, stuck under the strip so a Stage
 * can be changed from anywhere on the page; above the cards. */
.academy-index__band {
  position: sticky;
  top: var(--strip-height);
  z-index: 1;
  padding: var(--space-4) 0;
  background: var(--page-ground);
  border-bottom: 1px solid var(--line);
}

/* Content starts 32px under the band. */
.academy-index__content {
  display: flex;
  flex-direction: column;
  gap: var(--space-32);
  margin-top: var(--space-32);
}

/* The hero: one row, left-aligned. The title and its line on the left, the search field on the right, 32px away; where
 * the page is narrow the row stays and the field narrows (Academy card, Sizes). */
.academy-index__hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-32);
  margin-bottom: var(--space-16);
}

.academy-index__intro {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  min-width: 0;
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

  position: relative;
  flex: 1 1 var(--academy-search-width);
  min-width: 9rem;
  max-width: var(--academy-search-width);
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

/* A group's head, one step under the section's: its name, a 1px `line` rule, its count; the grid 8px under it. */
.academy-index__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.academy-index__section {
  gap: var(--space-24);
}

.academy-index__group-head {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  margin: 0;
}

.academy-index__group-name {
  color: var(--ink);
  font: var(--type-control);
}

.academy-index__group-count {
  color: var(--muted);
  font: var(--type-meta-small);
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

/* Narrow: the hero row and the band stay as they are, scaled down: smaller gaps, a smaller title, the field narrower,
 * the beads drawn smaller (Academy card, Sizes). */
@container academy-index (width < 700px) {
  .academy-index__hero {
    gap: var(--space-16);
  }

  .academy-index__title {
    font-size: 2rem;
    line-height: 2.5rem;
  }

  .academy-index__band :deep(.stage-path) {
    --bead-scale: 0.75;
    --stage-gap: var(--space-4);
    --stage-pad: var(--space-8);
  }
}

@container academy-index (width < 420px) {
  .academy-index__line {
    font: var(--type-meta);
  }

  .academy-index__hero {
    gap: var(--space-12);
  }

  .academy-index__title {
    font-size: 1.5rem;
    line-height: 2rem;
  }

  .academy-index__search {
    min-width: 6rem;
  }

  .academy-index__band :deep(.stage-path) {
    --bead-scale: 0.6;
    --stage-pad: var(--space-4);
  }

  .academy-index__band :deep(.stage-path__name) {
    font: var(--type-meta);
  }
}
</style>
