<script setup lang="ts">
import type { FrameId } from '../../domain/grid'
import { computed, ref, watch } from 'vue'
import { rowProgressPosition, rowProgressStarted, arrowWayOf } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import { rowProgressCount } from '../../i18n/rowProgressWords'
import { controlAction } from '../../composables/shell/controlRegistry'
import type { RowPress } from '../../composables/project/useRowOps'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import ProgressTrack from './ProgressTrack.vue'

const props = withDefaults(defineProps<{
  project: Project
  frame: FrameId
  rowHighlight?: boolean
  /** `woven` is the Homepage cuff's: no reset or marks icons, and the keys stay the page's. */
  form?: 'strip' | 'woven'
  /** What a strip too narrow for the whole of it gives up: 1 the track, 2 Back a row's words too, 3 Row done's. */
  drop?: 0 | 1 | 2 | 3
  testid: string
  /** The last press of Row done or Back a row, wherever it was made: Row done flares the spark. */
  rowPress?: RowPress
  /** "5/30" in place of "Row 5 of 30": the first the strip gives up. */
  shortCount?: boolean
  /** 44px controls, Back a row as its arrow, and upright the track as a groove along the strip's top edge. */
  phone?: 'upright' | 'sideways'
}>(), { rowHighlight: true, form: 'strip', drop: 0, shortCount: false, phone: undefined })

const emit = defineEmits<{
  'move-row': [delta: number]
  'reset-progress': []
  'toggle-row-highlight': []
}>()

const { t } = useI18n()

const actions = {
  notDone: keyedHere(controlAction('row-not-done')),
  done: keyedHere(controlAction('row-done')),
  reset: controlAction('reset-progress'),
  marks: controlAction('row-highlight'),
}

/** On the Homepage's cuff Enter and Shift+Enter stay the page's, so its moves show no key. */
function keyedHere<Action extends { chords: readonly unknown[] }>(action: Action): Action {
  return props.form === 'woven' ? { ...action, chords: [] } : action
}

const position = computed(() => rowProgressPosition(props.project, props.frame))

const finishedShare = computed(() => (position.value.total > 0 ? position.value.current / position.value.total : 0))

/** Row done flares the spark wherever it was pressed; Back a row moves it with none. */
const flares = ref(0)
watch(
  () => props.rowPress,
  (press) => {
    if (press?.done) flares.value += 1
  },
)

/** The counter then says Pattern done, so it can't be read as the last row or as never started. */
const allDone = computed(() => position.value.total > 0 && position.value.current >= position.value.total)

/** "Row 7 of 10"; on peyote "Rows 1&2 of 28", then "Row 9 of 28"; a Custom
 * frame's "Round 3 of 9". A narrow strip shows "7/10". */
const count = computed(() => rowProgressCount(t.value.rowProgress, props.project, props.frame))

/** Drawn for top to bottom, turned to the way the rows run on screen, the Table turn's quarters too. */
const arrowTurn = computed(() => arrowWayOf(props.project, props.frame))
const canReset = computed(() => rowProgressStarted(props.project, props.frame))

type Item = 'back' | 'counter' | 'start' | 'track' | 'reset' | 'marks' | 'divider' | 'done'
const ITEMS: readonly Item[] = ['back', 'divider', 'counter', 'start', 'track', 'reset', 'marks', 'divider', 'done']
const woven = computed(() => props.form === 'woven')
const items = computed(() => {
  const gone: Partial<Record<Item, boolean>> = {
    track: props.drop >= 1 && props.phone !== 'upright',
    reset: woven.value,
    marks: woven.value,
    start: woven.value,
  }
  // The margin's strip stands on the sheet with no rules; the cuff keeps them.
  const left = ITEMS.filter((item) => !gone[item] && (woven.value || item !== 'divider'))
  return left.filter((item, index) => item !== 'divider' || left[index + 1] !== 'divider')
})
const arrowBack = computed(() => !!props.phone || props.drop >= 2)
const arrowDone = computed(() => props.drop >= 3)
</script>

<template>
  <div class="row-progress" :class="[`row-progress--${form}`, phone && 'row-progress--phone', { 'row-progress--short': shortCount }]" :data-testid="`${testid}-strip`">
  <template v-for="(item, index) in items" :key="`${item}-${index}`">
    <!-- Back a row stays to the last: its words go before it does, leaving its arrow. -->
    <IconButton
      v-if="item === 'back' && arrowBack"
      variant="secondary"
      :action="actions.notDone"
      :label="t.rowProgress.previousButton"
      icon="arrow-up"
      class="row-progress__back"
      :class="`row-progress__arrow--${arrowTurn}`"
      :disabled="position.current === 0"
      :data-testid="`${testid}-previous`"
      @click="emit('move-row', -1)"
    />
    <AppButton
      v-else-if="item === 'back'"
      variant="secondary"
      size="sm"
      class="row-progress__back"
      :class="`row-progress__arrow--${arrowTurn}`"
      :action="actions.notDone"
      :label="t.rowProgress.previousButton"
      icon="arrow-up"
      :disabled="position.current === 0"
      :data-testid="`${testid}-previous`"
      @click="emit('move-row', -1)"
    >
      {{ t.rowProgress.previousButton }}
    </AppButton>
    <p
      v-else-if="item === 'counter'"
      class="row-progress__count"
      :data-testid="`${testid}-compact-position`"
    >
      <AppIcon v-if="allDone" name="check" />
      <span v-if="allDone" class="row-progress__done-words">{{ t.rowProgress.patternDone }}</span>
      <template v-else>
        <span class="row-progress__count-step">{{ count.step }}</span><span class="row-progress__count-short">{{ count.short }}</span>
      </template>
    </p>
    <!-- The needle's words, beside the counter so its own stay as they are (ticket 1512). -->
    <span
      v-else-if="item === 'start'"
      class="row-progress__start"
      :data-testid="`${testid}-start`"
    >{{ count.start }}</span>
    <ProgressTrack
      v-else-if="item === 'track'"
      class="row-progress__track row-progress__track--margin"
      :class="phone === 'upright' ? 'row-progress__track--edge' : 'row-progress__track--strip'"
      :share="finishedShare"
      :flares="flares"
      compact
      glints
      :label="t.rowProgress.finishedLabel"
      :min="0"
      :max="position.total"
      :now="position.current"
      :testid="testid"
    />
    <IconButton
      v-else-if="item === 'reset'"
      variant="plain"
      :action="actions.reset"
      class="row-progress__reset"
      :disabled="!canReset"
      :disabled-body="t.tooltips.noProgressToReset"
      :data-testid="`${testid}-strip-reset`"
      @click="emit('reset-progress')"
    />
    <IconButton
      v-else-if="item === 'marks'"
      variant="plain"
      :action="actions.marks"
      :label="rowHighlight ? t.rowProgress.hideRowMarks : t.rowProgress.showRowMarks"
      class="row-progress__marks"
      :selected="!rowHighlight"
      :data-testid="`${testid}-strip-marks`"
      @click="emit('toggle-row-highlight')"
    />
    <span v-else-if="item === 'divider'" class="row-progress__divider" aria-hidden="true" />
    <AppButton
      v-else-if="item === 'done'"
      variant="primary"
      size="sm"
      class="row-progress__done"
      :class="[`row-progress__arrow--${arrowTurn}`, { 'row-progress__done--icon': arrowDone }]"
      :action="actions.done"
      :label="t.rowProgress.nextButton"
      trailing-icon="arrow-down"
      :disabled="position.current >= position.total"
      :disabled-body="t.rowProgress.everyRowDone"
      :aria-label="arrowDone ? t.rowProgress.nextButton : undefined"
      :data-testid="`${testid}-next`"
      @click="emit('move-row', 1)"
    >
      <span class="row-progress__words">{{ t.rowProgress.nextButton }}</span>
    </AppButton>
  </template>
  </div>
</template>

<style scoped>
.row-progress {
  display: flex;
  flex: 1;
  align-items: center;
  box-sizing: border-box;
  gap: var(--space-8);
  min-width: 0;
  height: var(--margin-strip);
}

.row-progress--woven {
  gap: var(--space-4);
  padding-inline: var(--space-2);
  background: var(--margin-title);
  border: 1px solid var(--margin-line);
  border-radius: var(--radius-sm);
}

.row-progress__count {
  position: relative;
  flex: none;
  margin: 0;
  padding-inline: var(--space-4);
  font: var(--type-control);
  color: var(--ink);
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
  height: var(--margin-done-compact);
}

.row-progress__count-short {
  display: none;
}

/* Heard, never seen: the needle shows it. Clear, so the sheet's scale makes no visible box of it. */
.row-progress__start {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Short of room, Pattern done is its check alone, its words still read out. */
.row-progress--short .row-progress__done-words {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.row-progress--short .row-progress__count-step {
  display: none;
}

.row-progress--short .row-progress__count-short {
  display: inline;
}

.row-progress__track--margin {
  flex: none;
  width: var(--margin-track);
}

/* The track fills what is left, never under 64. */
.row-progress__track--strip {
  flex: 1 0 var(--margin-track);
  width: auto;
  margin-inline: var(--space-4);
}

/* The whole groove always shows, so what is left reads beside the done part. */
.row-progress__track--strip {
  --track-height: var(--margin-track-height);
}

.row-progress__track--strip :deep(.progress-track__groove) {
  box-sizing: border-box;
  background: var(--canvas-bg-1);
  border: 1px solid var(--switch-off);
}

/* Every button is a 44px box, its face drawn inside it. */
.row-progress--phone {
  position: relative;
  justify-content: space-between;
  gap: var(--space-2);
  height: var(--margin-phone-gutter);
}

.row-progress--phone .row-progress__count {
  padding-inline: var(--space-2);
}

.row-progress--phone :deep(.icon-btn) {
  width: var(--margin-phone-gutter);
  height: var(--margin-phone-gutter);
}

.row-progress--phone :deep(.row-progress__marks.icon-btn--selected) {
  background-clip: padding-box;
  border: var(--space-8) solid transparent;
  border-radius: var(--radius-full);
}

/* Its grey face is drawn inside the 44px box too, the edge as an inset line. */
.row-progress.row-progress--phone :deep(.icon-btn.icon-btn--secondary.row-progress__back) {
  background-clip: padding-box;
  border: var(--space-8) solid transparent;
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 1px var(--button-line);
}

.row-progress__track.row-progress__track--edge {
  width: auto;
  --track-height: var(--margin-phone-track);
  position: absolute;
  inset-inline: var(--space-12);
  top: calc(-1 * var(--space-2));
}

.row-progress__track--edge :deep(.progress-track__groove) {
  box-sizing: border-box;
  background: var(--canvas-bg-1);
  border: 1px solid var(--switch-off);
}

.row-progress :deep(.row-progress__done--icon) {
  padding-inline: var(--space-6);
}

.row-progress__done--icon .row-progress__words {
  display: none;
}

/* Under `:deep`, as a button inside its Tooltip's wrapper carries no scope id of this file. */
.row-progress :deep(.row-progress__arrow--right svg) {
  transform: rotate(-90deg);
}

.row-progress :deep(.row-progress__arrow--up svg) {
  transform: rotate(180deg);
}

.row-progress :deep(.row-progress__arrow--left svg) {
  transform: rotate(90deg);
}

.row-progress__divider {
  flex: none;
  width: 1px;
  height: var(--space-16);
  margin: 0 var(--space-2);
  background: var(--margin-line);
}

.row-progress :deep(.icon-btn) {
  width: var(--margin-tool-compact);
  height: var(--margin-tool-compact);
  border-radius: var(--margin-border-radius);
}

/* Not Back a row, which keeps its own `secondary` fill and hover. */
.row-progress :deep(.icon-btn:not(.row-progress__back):hover),
.row-progress :deep(.icon-btn[aria-expanded='true']) {
  color: var(--ink);
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

.row-progress :deep(.app-button) {
  height: var(--margin-done-compact);
  border-radius: var(--margin-border-radius);
}

/* Filled `accent`, so hidden row marks are easy to find; hover keeps it. */
.row-progress :deep(.icon-btn.icon-btn--selected),
.row-progress :deep(.icon-btn.icon-btn--selected:hover) {
  color: var(--on-accent);
  background: var(--accent);
  border-color: transparent;
}

/* On an `accent` fill the ring is the on-accent one. */
.row-progress :deep(.icon-btn.icon-btn--selected:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
  outline-offset: var(--focus-offset);
}
</style>
