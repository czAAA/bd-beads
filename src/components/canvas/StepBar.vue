<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useElementSize } from '../../composables/ui/useElementSize'
import ProgressMoves from './ProgressMoves.vue'
import ProgressBar from './ProgressBar.vue'
import ProgressTrack from './ProgressTrack.vue'

// Knows only the list of steps given.
const props = defineProps<{
  /** From 0. */
  step: number
  /** The page's scroll, in steps (1.4 is four tenths from the second to the third): the fill and the spark follow it
   * between the dots. The step itself when not given. */
  position?: number
  /** Down for a page whose steps turn vertically (the Homepage), across for one whose steps run along the bar. */
  arrows?: 'down' | 'across'
  /** In order; a `disabled` one cannot be jumped to yet. */
  steps: readonly { id: string; label: string; disabled?: boolean; testid?: string }[]
  trackLabel: string
  goTo: (label: string) => string
  backLabel: string
  nextLabel: string
  /** Why Back is off on the first step, and Next on the last when the page has no `finish`. */
  firstBody: string
  lastBody?: string
  /** What Next on the last step does, when the page ends in an act (Create Project). */
  finish?: { label: string; disabled?: boolean; disabledBody?: string; testid: string }
  /** Why Next is off while the next step is not open yet. */
  nextDisabledBody?: string
  /** Secondary on a page whose one primary button is another (the Homepage). */
  nextVariant?: 'primary' | 'secondary'
  /** For a page with no canvas box (the Academy's article). */
  plain?: boolean
  /** Prefix of the test ids: `<testid>-bar`, `-counter`, `-track`, `-step`, `-back`, `-next`. */
  testid: string
}>()
const emit = defineEmits<{ go: [step: number]; finish: [] }>()

const icons = computed(() => (props.arrows === 'across' ? { back: 'arrow-left', next: 'arrow-right' } as const : { back: 'arrow-up', next: 'arrow-down' } as const))

const last = computed(() => props.steps.length - 1)
/** From 0 to 1; the fill reaches the shown step's dot, so it starts empty. */
const at = (index: number) => (last.value > 0 ? index / last.value : 1)
const current = computed(() => props.steps[props.step]?.label ?? '')
/** In steps: how near a dot the scroll counts as on it. */
const ON_DOT = 0.04
const shown = computed(() => Math.min(last.value, Math.max(0, props.position ?? props.step)))
const share = computed(() => at(shown.value))
/** On a dot the current ring is the spark's place. */
const onDot = computed(() => Math.abs(shown.value - Math.round(shown.value)) < ON_DOT)
const nextStep = computed(() => props.steps[props.step + 1])
const finishing = computed(() => !!props.finish && props.step === last.value)
const forward = computed(() => {
  const finish = props.finish
  if (finishing.value && finish) return { label: finish.label, disabled: finish.disabled, disabledBody: finish.disabledBody, testid: finish.testid }
  return {
    label: props.nextLabel,
    variant: props.nextVariant,
    trailingIcon: icons.value.next,
    disabled: props.step === last.value || !!nextStep.value?.disabled,
    disabledBody: nextStep.value?.disabled ? props.nextDisabledBody : props.lastBody,
    testid: `${props.testid}-next`,
  }
})

function onForward() {
  if (finishing.value) emit('finish')
  else emit('go', props.step + 1)
}

const flares = ref(0)
/** Swapped on each step forward so the next one restarts the flare. */
const ringFlare = ref<'' | 'is-flaring' | 'is-flaring-alt'>('')

watch(
  () => props.step,
  (now, before) => {
    if (now <= before) return
    flares.value += 1
    ringFlare.value = ringFlare.value === 'is-flaring' ? 'is-flaring-alt' : 'is-flaring'
  },
)

function stepClass(index: number) {
  return {
    'step-dot--first': index === 0,
    'step-dot--last': index > 0 && index === last.value,
    'step-dot--passed': index < props.step,
    'step-dot--current': index === props.step,
    'step-dot--disabled': props.steps[index]?.disabled,
    'is-lit': index === props.step && props.step > 0,
    [ringFlare.value]: index === props.step && ringFlare.value !== '',
  }
}

function go(index: number) {
  if (!props.steps[index]?.disabled) emit('go', index)
}

const dotsEl = ref<HTMLElement>()
const dotsSize = useElementSize(dotsEl)
/** In px (`--space-6`): closer, two names read as one. */
const NAMES_APART = 6
/** The names don't fit side by side: only the current step's shows. */
const tight = ref(false)

/** Judged by the names as laid out, hidden ones too: they keep their room, so showing fewer never changes the
 * answer. */
function measureNames() {
  const names = [...(dotsEl.value?.querySelectorAll('.step-dot > span') ?? [])].map((name) => name.getBoundingClientRect())
  // Not laid out (a test's DOM, a bar not shown): nothing to judge by.
  if (names.some((name) => name.width === 0)) return
  tight.value = names.some((name, index) => index > 0 && name.left - names[index - 1]!.right < NAMES_APART)
}

watch([dotsSize.width, () => props.steps.map((entry) => entry.label).join('\n'), () => props.step], measureNames, { flush: 'post' })
onMounted(() => {
  measureNames()
  void document.fonts?.ready.then(measureNames)
})
</script>

<template>
  <ProgressBar class="step-bar" :plain="plain" :data-testid="`${testid}-bar`">
    <p class="step-bar__counter" :data-testid="`${testid}-counter`">{{ step + 1 }}/{{ steps.length }}</p>
    <span ref="dotsEl" class="step-dots" :class="{ 'step-dots--tight': tight }">
      <ProgressTrack
        class="step-bar__track"
        :share="share"
        :flares="flares"
        :ringed="onDot"
        :following="position !== undefined"
        :label="trackLabel"
        :min="1"
        :max="steps.length"
        :now="step + 1"
        :aria-valuetext="`${step + 1}/${steps.length} · ${current}`"
        :testid="testid"
      >
        <slot name="track" />
      </ProgressTrack>
      <button
        v-for="(entry, index) in steps"
        :key="entry.id"
        type="button"
        class="step-dot"
        :class="stepClass(index)"
        :style="{ left: `${at(index) * 100}%` }"
        :aria-label="goTo(entry.label)"
        :aria-current="index === step ? 'step' : undefined"
        :aria-disabled="entry.disabled || undefined"
        :data-step="entry.id"
        :data-testid="entry.testid ?? `${testid}-step`"
        @click="go(index)"
      >
        <span>{{ entry.label }}</span>
      </button>
    </span>
    <ProgressMoves
      :back="{ label: backLabel, icon: icons.back, disabled: step === 0, disabledBody: firstBody, testid: `${testid}-back` }"
      :forward="forward"
      @back="emit('go', step - 1)"
      @forward="onForward"
    />
  </ProgressBar>
</template>

<style scoped>
.step-bar {
  min-height: calc(var(--step-bar-height) + var(--bar-bottom-inset, 0px));
  gap: var(--step-bar-gap);
}

.step-bar__counter {
  margin: 0 0 0 var(--space-2);
  font: var(--type-control);
  color: var(--ink);
  white-space: nowrap;
}

/* The first and last dots stand in from the ends, so no name runs past them. */
.step-dots {
  position: relative;
  flex: 1 1 auto;
  min-width: 8rem;
  height: 2.375rem;
  margin-inline: var(--step-names-inset);
}

.step-bar__track {
  position: absolute;
  top: var(--space-8);
  inset-inline: 0;
  min-width: 0;
}

.step-dot {
  --d: var(--step-dot);
  position: absolute;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  padding: 0;
  font: var(--type-meta-small);
  color: var(--muted);
  text-transform: lowercase;
  background: none;
  border: 0;
  transform: translateX(-50%);
  cursor: pointer;
}

.step-dot::before {
  content: '';
  box-sizing: border-box;
  width: var(--d);
  height: var(--d);
  background: var(--track);
  border: 2px solid var(--box);
  border-radius: var(--radius-full);
}

.step-dot::before,
.step-dot > span {
  margin-top: calc(var(--space-10) - var(--d) / 2);
}

.step-dot > span {
  white-space: nowrap;
}

.step-dot--passed {
  color: var(--body);
}

.step-dot--passed::before {
  background: var(--accent);
}

.step-dot--current {
  --d: var(--step-dot-current);
  font-weight: 500;
  color: var(--ink);
}

.step-dot--current::before {
  background: var(--box);
  border: var(--step-ring) solid var(--accent-strong);
  transition: box-shadow var(--duration-base) var(--ease-standard);
}

.step-dot--current.is-lit::before {
  box-shadow: 0 0 8px 3px var(--spark-glow);
}

.step-dot--current.is-flaring::before {
  animation: step-dot-flare var(--spark-flare-duration) var(--ease-out) both;
}

.step-dot--current.is-flaring-alt::before {
  animation: step-dot-flare-alt var(--spark-flare-duration) var(--ease-out) both;
}

.step-dot--disabled {
  color: var(--faint);
  cursor: default;
}

/* A step answers across `touch-target`, its dot and name where they were. Where the names are hidden (below), a
   hidden name takes no room, so no step's hit area lies over the next one's. */
@media (pointer: coarse) {
  .step-dot {
    min-width: var(--touch-target);
    min-height: var(--touch-target);
  }

  .step-dots--tight .step-dot:not(.step-dot--current) > span {
    position: absolute;
    top: calc(2 * var(--space-10)); /* Where it stood in the column: the dot's centre 10 down, the name 10 under it. */
    left: 50%;
    margin: 0;
    transform: translateX(-50%);
  }
}

/* The others keep their dots, and each shows its name as a tooltip above its dot, never over the current one's name,
   while pointed at or focused. */
.step-dots--tight .step-dot:not(.step-dot--current) > span {
  visibility: hidden;
}

.step-dots--tight .step-dot:is(:hover, :focus-visible) {
  z-index: 1;
}

.step-dots--tight .step-dot:is(:hover, :focus-visible) > span {
  position: absolute;
  top: auto;
  bottom: calc(100% + var(--space-4));
  left: 50%;
  margin: 0;
  padding: var(--space-4) var(--space-8);
  visibility: visible;
  color: var(--ink);
  pointer-events: none;
  background: var(--tooltip-fill);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
  transform: translateX(-50%);
}

.step-dot:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: var(--radius-xs);
}

@keyframes step-dot-flare {
  30% {
    transform: scale(var(--spark-flare));
  }
}

@keyframes step-dot-flare-alt {
  30% {
    transform: scale(var(--spark-flare));
  }
}

@media (max-width: 30rem) {
  .step-bar {
    gap: var(--space-4);
  }

  .step-dots {
    height: 3.25rem;
    margin-inline: var(--space-6);
  }

  /* No room for the inset here: the first name starts at the track's start and the last ends at its end. */
  .step-dot--first {
    align-items: flex-start;
    text-align: left;
    transform: none;
  }

  .step-dot--last {
    align-items: flex-end;
    text-align: right;
    transform: translateX(-100%);
  }

  .step-dot {
    font: var(--type-meta-tiny);
  }

  .step-dot > span {
    width: max-content;
    max-width: var(--step-name-max);
    white-space: normal;
  }
}

@media (prefers-reduced-motion: reduce) {
  .step-dot--current::before {
    animation: none !important;
    transition: none;
  }
}
</style>
