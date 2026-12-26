<script setup lang="ts">
import { computed, ref } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import { COFFEE_URL } from '../data/coffeeLink'
import { fillBlanks } from '../domain/fillBlanks'
import { useI18n } from '../i18n/useI18n'
import CoffeeChart from './CoffeeChart.vue'
import { CHART_COLUMNS, CHART_ROWS, PROMISE_BEADS } from './coffeeChart'
import { coffeePromises } from './coffeeCopy'

// The coffee screen off a phone: a printed pattern of a cup, its legend the promises. The slot is the last row.
const { t } = useI18n()
const title = computed(() => fillBlanks(t.value.homepage.coffee.chart, { columns: String(CHART_COLUMNS), rows: String(CHART_ROWS) }))
const legend = computed(() =>
  coffeePromises(t.value).map((promise) => ({ ...promise, ...PROMISE_BEADS[promise.id] })),
)

/** The letter of the row pointed at. It goes by the pointer that came: a finger changes nothing. */
const pointed = ref<string>()
function point(event: PointerEvent, letter: string) {
  if (event.pointerType !== 'touch') pointed.value = letter
}
</script>

<template>
  <div class="coffee-sheet" data-testid="homepage-coffee-sheet">
    <span v-for="corner in ['tl', 'tr', 'bl', 'br']" :key="corner" class="coffee-sheet__crop" :class="`coffee-sheet__crop--${corner}`" aria-hidden="true" />
    <p class="coffee-sheet__title" aria-hidden="true">{{ title }}</p>
    <CoffeeChart class="coffee-sheet__chart" :pointed="pointed" />
    <div class="coffee-sheet__side">
      <h2 class="coffee-sheet__heading">{{ t.homepage.coffee.title }}</h2>
      <p class="coffee-sheet__text">{{ t.homepage.coffee.text }}</p>
      <AppButton variant="primary" size="lg" :href="COFFEE_URL || undefined" data-testid="homepage-coffee-button">{{ t.homepage.coffee.button }}</AppButton>
      <ul class="coffee-sheet__legend" data-testid="homepage-coffee-promises">
        <li
          v-for="promise in legend"
          :key="promise.id"
          class="coffee-sheet__promise"
          :class="{ 'coffee-sheet__promise--pointed': pointed === promise.letter }"
          :data-testid="`homepage-coffee-promise-${promise.id}`"
          @pointerenter="point($event, promise.letter)"
          @pointerleave="pointed = undefined"
        >
          <span class="coffee-sheet__swatch" :style="{ background: `var(${promise.color})` }" aria-hidden="true" />
          <AppIcon class="coffee-sheet__icon" :name="promise.icon" :size="18" />
          <span class="coffee-sheet__name">{{ promise.name }}</span>
          <!-- The stop keeps a screen reader from running the name into its line. -->
          <span class="coffee-sheet__said">. {{ promise.text }}</span>
        </li>
      </ul>
    </div>
    <div class="coffee-sheet__foot">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.coffee-sheet {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  box-sizing: border-box;
  width: 100%;
  /* Room for the crop marks, above and under. */
  margin-block: var(--space-10);
  background: var(--canvas);
  border: 1px solid var(--line-strong);
}

.coffee-sheet__crop {
  position: absolute;
  width: 0.875rem;
  height: 0.875rem;
  border: 0 solid var(--field-line);
}

/* The sheet's own 1px edge is inside its border box: 1px more stands each mark space-10 outside it. */
.coffee-sheet__crop--tl {
  top: calc(-1 * var(--space-10) - 1px);
  left: calc(-1 * var(--space-10) - 1px);
  border-width: 1px 0 0 1px;
}

.coffee-sheet__crop--tr {
  top: calc(-1 * var(--space-10) - 1px);
  right: calc(-1 * var(--space-10) - 1px);
  border-width: 1px 1px 0 0;
}

.coffee-sheet__crop--bl {
  bottom: calc(-1 * var(--space-10) - 1px);
  left: calc(-1 * var(--space-10) - 1px);
  border-width: 0 0 1px 1px;
}

.coffee-sheet__crop--br {
  right: calc(-1 * var(--space-10) - 1px);
  bottom: calc(-1 * var(--space-10) - 1px);
  border-width: 0 1px 1px 0;
}

.coffee-sheet__title {
  grid-column: 1 / -1;
  margin: 0;
  padding: var(--space-10) var(--space-24);
  font: var(--type-meta);
  color: var(--muted);
  border-bottom: 1px solid var(--line-strong);
}

.coffee-sheet__chart {
  margin: var(--space-12) var(--space-24) var(--space-24) var(--space-12);
}

.coffee-sheet__side {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  padding: var(--space-24) var(--space-32) var(--space-20);
  border-inline-start: 1px solid var(--line-strong);
}

.coffee-sheet__heading {
  margin: 0;
  font: var(--type-serif-heading);
  font-size: 2.5rem;
  line-height: 1.05;
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
  text-wrap: balance;
}

.coffee-sheet__text {
  max-width: 32rem;
  margin: var(--space-14) 0 var(--space-20);
  font: var(--type-body);
  color: var(--body);
  text-wrap: pretty;
}

.coffee-sheet__legend {
  align-self: stretch;
  margin: auto 0 0;
  padding: var(--space-20) 0 0;
  list-style: none;
}

.coffee-sheet__promise {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: var(--space-10);
  min-width: 0;
  min-height: 1.875rem;
  border-top: 1px solid var(--line);
}

/* The fill stands out past the row's ends, so the swatch keeps its place with room beside it. */
.coffee-sheet__promise::before {
  content: '';
  position: absolute;
  inset: 0 calc(-1 * var(--space-10));
  z-index: -1;
  border-radius: var(--radius-sm);
  transition: background-color var(--duration-base) var(--ease-standard);
}

.coffee-sheet__promise--pointed::before {
  background: var(--hover-fill);
}

.coffee-sheet__swatch {
  flex: none;
  width: 0.9375rem;
  height: 0.9375rem;
  border-radius: var(--coffee-bead-radius);
}

.coffee-sheet__icon {
  flex: none;
  width: 1rem;
  height: 1rem;
  color: var(--muted);
  transition: color var(--duration-base) var(--ease-standard);
}

.coffee-sheet__promise--pointed .coffee-sheet__icon {
  color: var(--ink);
}

.coffee-sheet__name {
  min-width: 0;
  font: var(--type-promise);
  color: var(--ink);
}

.coffee-sheet__said {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.coffee-sheet__foot {
  grid-column: 1 / -1;
  min-width: 0;
  border-top: 1px solid var(--line-strong);
}

@media (prefers-reduced-motion: reduce) {
  .coffee-sheet__promise::before,
  .coffee-sheet__icon {
    transition: none;
  }
}

/* The section's own room at its sides is narrower here than the crop marks stand out. */
@container homepage (max-width: 743px) {
  .coffee-sheet {
    width: auto;
    margin-inline: var(--space-4);
  }
}

@container homepage (max-width: 1099px) {
  .coffee-sheet {
    grid-template-columns: minmax(0, 1fr);
  }

  .coffee-sheet__chart {
    justify-self: center;
    max-width: calc(100% - 2 * var(--space-24));
    margin-inline: 0;
  }

  .coffee-sheet__side {
    border-inline-start: 0;
    border-top: 1px solid var(--line-strong);
  }

  .coffee-sheet__legend {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-32);
    margin: 0;
  }
}

/* Half of a narrower sheet is under the longest word of a promise's name. */
@container homepage (max-width: 639px) {
  .coffee-sheet__legend {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
