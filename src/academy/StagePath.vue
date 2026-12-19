<script setup lang="ts">
import { fillBlanks } from '../domain/fillBlanks'
import { plural } from '../i18n/plural'
import { useI18n } from '../i18n/useI18n'
import AppTooltip from '../components/ui/AppTooltip.vue'
import { STAGES, type Stage } from '../domain/academyArticle'
import HandDrawnDelica from './HandDrawnDelica.vue'
import { DELICA_BOX, THREAD_TAIL, wobblyLine } from './handDrawn'

// The index's stage path, its one filter (tickets 1394, 1409; Academy card, The index): four stages in one row of equal
// columns, each a button with its hand-drawn Delica and its name (no number, no count), the beads strung on one
// hand-drawn thread. A stage's count is its Tooltip. A press chooses the stage, a press on the chosen one chooses none.
defineProps<{
  /** How many Articles each Stage holds, which is its Tooltip. */
  counts: Record<Stage, number>
  /** The stage chosen, if any. */
  chosen?: Stage
}>()
const emit = defineEmits<{ choose: [stage: Stage | undefined] }>()
const { t, locale } = useI18n()

/** Each stage's bead: its marker color, and its fixed seed and tilt, so the page draws the same beads each time and
 * no two alike (HandDrawn card, No two the same). */
const BEADS: Record<Stage, { color: 'accent' | 'accent-2' | 'ink' | 'muted'; seed: number; tilt: number }> = {
  draw: { color: 'accent', seed: 11, tilt: -2 },
  export: { color: 'accent-2', seed: 23, tilt: 1.5 },
  weave: { color: 'ink', seed: 37, tilt: -1 },
  finish: { color: 'muted', seed: 53, tilt: 2.5 },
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
  '--bead-width': `${DELICA_BOX.width}px`,
  '--bead-height': `${DELICA_BOX.height}px`,
  '--thread-reach': `${DELICA_BOX.width / 2 - DELICA_BOX.inset + THREAD_TAIL}px`,
}

const count = (articles: number) => plural(locale.value, articles, t.value.academy.articleCount)
</script>

<template>
  <div class="stage-path" :style="THREAD_PLACE" data-testid="academy-stage-path">
    <svg
      class="stage-path__thread"
      :viewBox="`0 0 ${THREAD_LENGTH} ${THREAD_HEIGHT}`"
      :height="THREAD_HEIGHT"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path :d="THREAD" vector-effect="non-scaling-stroke" />
    </svg>
    <!-- The button's name already holds the count, so the Tooltip is not announced a second time. -->
    <AppTooltip v-for="stage in STAGES" :key="stage" :name="count(counts[stage])" :announce="false" class="stage-path__cell">
      <button
        type="button"
        class="stage-path__stage"
        :aria-pressed="stage === chosen"
        :aria-label="fillBlanks(t.academy.stageLabel, { stage: t.academy.stages[stage], count: count(counts[stage]) })"
        :data-testid="`academy-stage-${stage}`"
        @click="emit('choose', stage === chosen ? undefined : stage)"
      >
        <HandDrawnDelica class="stage-path__bead" v-bind="BEADS[stage]" />
        <span class="stage-path__name">{{ t.academy.stages[stage] }}</span>
      </button>
    </AppTooltip>
  </div>
</template>

<style scoped>
/* `--bead-scale` is 1 at the card's sizes and smaller where the page is narrow (the index sets it; Academy card, Sizes):
 * the beads, gaps and padding shrink and the pen's strokes keep their widths. */
.stage-path {
  --bead-scale: 1;
  --stage-gap: var(--space-12);
  --stage-pad: var(--space-12);

  position: relative;
  isolation: isolate; /* The thread and beads layer here, never over the sticky strip. */
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--stage-gap);
}

/* One thread from the first bead's hole to the last's, with a loose tail past each, behind the beads and over the
 * stages' hover fill: each bead's centre is an eighth of the row in from its side, plus the gaps' share. */
.stage-path__thread {
  --thread-inset: calc((100% - 3 * var(--stage-gap)) / 8 - var(--thread-reach));

  position: absolute;
  z-index: 1;
  top: calc(var(--stage-pad) + var(--bead-height) * var(--bead-scale) / 2);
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

.stage-path__cell {
  display: block;
}

.stage-path__stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  box-sizing: border-box;
  width: 100%;
  min-height: var(--touch-target);
  padding: var(--stage-pad) var(--space-8);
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

/* Over the thread, which passes behind it. A smaller bead is the same drawing scaled; the pen's strokes stay as wide. */
.stage-path__bead {
  position: relative;
  z-index: 2;
  width: calc(var(--bead-width) * var(--bead-scale));
  height: calc(var(--bead-height) * var(--bead-scale));
}

.stage-path__bead :deep(path) {
  vector-effect: non-scaling-stroke;
}

.stage-path__name {
  font: var(--type-control);
  text-align: center;
}
</style>
