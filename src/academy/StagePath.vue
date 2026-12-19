<script setup lang="ts">
import type { Stage } from '../domain/academyArticle'
import { fillBlanks } from '../domain/fillBlanks'
import { plural } from '../i18n/plural'
import { useI18n } from '../i18n/useI18n'
import HandDrawnDelica from './HandDrawnDelica.vue'
import { DELICA_BOX, THREAD_TAIL, wobblyLine } from './handDrawn'
import type { StageArticles } from './academyIndex'

// From pattern to piece's stage path (ticket 1394; Academy card, The index): four stages in one row of equal columns,
// each a button with its hand-drawn Delica, its name and its count, the beads strung on one hand-drawn thread. A press
// chooses the stage, a press on the chosen one chooses none again.
defineProps<{
  stages: StageArticles[]
  /** The stage chosen, if any. */
  chosen?: Stage
}>()
const emit = defineEmits<{ choose: [stage: Stage | undefined] }>()
const { t, locale } = useI18n()

/** Each stage's bead: its marker color, and its fixed seed and tilt, so the page draws the same beads each time and
 * no two alike (HandDrawn card, No two the same). */
const BEADS: Record<Stage, { color: 'accent' | 'accent-2' | 'ink' | 'muted'; seed: number; tilt: number }> = {
  1: { color: 'accent', seed: 11, tilt: -2 },
  2: { color: 'accent-2', seed: 23, tilt: 1.5 },
  3: { color: 'ink', seed: 37, tilt: -1 },
  4: { color: 'muted', seed: 53, tilt: 2.5 },
}

/** The thread's drawing: the row's width as 1000 units across (it stretches with the row; its stroke doesn't), its
 * wobble in px down. It runs from a tail before the first bead to a tail past the last (`.stage-path__thread`). */
const [THREAD_LENGTH, THREAD_HEIGHT, THREAD_STEP] = [1000, 12, 50]
const THREAD = wobblyLine(
  Array.from({ length: THREAD_LENGTH / THREAD_STEP + 1 }, (_, at) => ({ x: at * THREAD_STEP, y: THREAD_HEIGHT / 2 })),
  71,
  1.5,
)

/** Where the thread sits: through the beads' holes at their mid-height, its tails `THREAD_TAIL` past the first and the
 * last bead's ends, each bead centred in its column. */
const THREAD_PLACE = {
  '--thread-mid': `${DELICA_BOX.height / 2}px`,
  '--thread-reach': `${DELICA_BOX.width / 2 - DELICA_BOX.inset + THREAD_TAIL}px`,
}

const count = (articles: number) => plural(locale.value, articles, t.value.academy.articleCount)
</script>

<template>
  <div class="stage-path" data-testid="academy-stage-path">
    <svg
      class="stage-path__thread"
      :style="THREAD_PLACE"
      :viewBox="`0 0 ${THREAD_LENGTH} ${THREAD_HEIGHT}`"
      :height="THREAD_HEIGHT"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path :d="THREAD" vector-effect="non-scaling-stroke" />
    </svg>
    <button
      v-for="{ stage, articles } in stages"
      :key="stage"
      type="button"
      class="stage-path__stage"
      :aria-pressed="stage === chosen"
      :aria-label="fillBlanks(t.academy.stageLabel, { stage: `${stage} ${t.academy.stages[stage]}`, count: count(articles.length) })"
      :data-testid="`academy-stage-${stage}`"
      @click="emit('choose', stage === chosen ? undefined : stage)"
    >
      <HandDrawnDelica class="stage-path__bead" v-bind="BEADS[stage]" />
      <span class="stage-path__name">{{ stage }} {{ t.academy.stages[stage] }}</span>
      <span class="stage-path__count">{{ count(articles.length) }}</span>
    </button>
  </div>
</template>

<style scoped>
.stage-path {
  position: relative;
  isolation: isolate; /* The thread and beads layer here, never over the sticky strip. */
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-12);
}

/* One thread from the first bead's hole to the last's, with a loose tail past each, behind the beads and over the
 * stages' hover fill: each bead's centre is an eighth of the row in from its side, plus the gaps' share. */
.stage-path__thread {
  --thread-inset: calc((100% - 3 * var(--space-12)) / 8 - var(--thread-reach));

  position: absolute;
  z-index: 1;
  top: calc(var(--space-12) + var(--thread-mid));
  left: var(--thread-inset);
  width: calc(100% - 2 * var(--thread-inset)); /* An svg is a replaced element: left and right alone never stretch it. */
  transform: translateY(-50%);
  overflow: visible;
  pointer-events: none;
  fill: none;
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-thread);
  stroke-linecap: round;
}

.stage-path__stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  min-height: var(--touch-target);
  padding: var(--space-12) var(--space-8);
  color: var(--ink);
  background: none;
  border: 0;
  border-radius: var(--radius-lg);
  cursor: pointer;
}

@media (hover: hover) {
  .stage-path__stage:hover {
    background: var(--hover-fill);
  }
}

/* The chosen stage keeps the hover fill and a 1px `line-strong` edge, so it reads as pressed without the pointer on it. */
.stage-path__stage[aria-pressed='true'] {
  background: var(--hover-fill);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}

.stage-path__stage:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* Over the thread, which passes behind it. */
.stage-path__bead {
  position: relative;
  z-index: 2;
}

.stage-path__name {
  font: var(--type-control);
  text-align: center;
}

.stage-path__count {
  color: var(--muted);
  font: var(--type-meta);
}
</style>
