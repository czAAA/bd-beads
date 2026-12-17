<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from '../../../domain/clamp'
import InfoTooltipButton from '../InfoTooltipButton.vue'

// A slider that picks one whole number over a range and writes the value above it (ValueSlider card, ticket 0747):
// QualitySlider's track and thumb on a native range, so touch drag, arrows, Home and End work, moving through every
// whole number rather than between stops.
const props = defineProps<{
  /** The accessible name and the head line. */
  label: string
  modelValue: number
  min: number
  max: number
  /** The head's value. */
  value: string
  /** What a screen reader hears for the value. */
  valuetext: string
  /** The ends under the track. */
  minLabel: string
  maxLabel: string
  /** The info button beside the label (ticket 0817): its accessible name ("What Tolerance does") and Tooltip, for help
   * read once rather than a line kept under the slider. */
  info?: { label: string; body: string }
  testid?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const span = computed(() => Math.max(1, props.max - props.min))
/** Where the value stands along the track, from 0 to 1. */
const at = computed(() => clamp((props.modelValue - props.min) / span.value, 0, 1))

function set(next: number) {
  const kept = Math.round(clamp(next, props.min, props.max))
  if (kept !== props.modelValue) emit('update:modelValue', kept)
}

/** Page Up and Page Down move a tenth of the range, at least 1 (ValueSlider card). */
function onKeydown(event: KeyboardEvent) {
  const page = Math.max(1, Math.round(span.value / 10))
  if (event.key === 'PageUp') set(props.modelValue + page)
  else if (event.key === 'PageDown') set(props.modelValue - page)
  else return
  event.preventDefault()
}
</script>

<template>
  <div class="vs" :style="{ '--vs-at': at }" :data-testid="testid">
    <p class="vs-head-line">
      <span class="vs-label">
        {{ label }}
        <InfoTooltipButton v-if="info" :label="info.label" :body="info.body" :data-testid="testid && `${testid}-info`" />
      </span>
      <span class="vs-value" :data-testid="testid && `${testid}-value`"><b>{{ value }}</b></span>
    </p>
    <input
      class="vs-range"
      type="range"
      :min="min"
      :max="max"
      step="1"
      :value="modelValue"
      :aria-label="label"
      :aria-valuetext="valuetext"
      :data-testid="testid && `${testid}-range`"
      @input="set(Number(($event.target as HTMLInputElement).value))"
      @keydown="onKeydown"
    />
    <div class="vs-ends" aria-hidden="true">
      <span>{{ minLabel }}</span>
      <span class="vs-max">{{ maxLabel }}</span>
    </div>
  </div>
</template>

<style scoped>
  .vs { display: flex; flex-direction: column; gap: var(--space-4); color: var(--body); }
  .vs-head-line { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-8); min-width: 0; margin: 0; }
  .vs-label { display: inline-flex; align-items: center; gap: var(--space-4); font: var(--type-control); font-weight: 500; color: var(--ink); }
  .vs-value { font: var(--type-meta); color: var(--ink); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .vs-value b { font-weight: 500; }
  .vs-range { -webkit-appearance: none; appearance: none; display: block; box-sizing: border-box; width: 100%; height: var(--touch-target); margin: 0; background: transparent; cursor: pointer; --vs-line: calc(var(--slider-thumb) / 2 + (100% - var(--slider-thumb)) * var(--vs-at)); }
  .vs-range::-webkit-slider-runnable-track { height: var(--slider-track); border-radius: var(--radius-full); background: linear-gradient(var(--accent), var(--accent)) 0 / var(--vs-line) 100% no-repeat, var(--track); }
  .vs-range::-moz-range-track { height: var(--slider-track); border-radius: var(--radius-full); background: var(--track); }
  .vs-range::-moz-range-progress { height: var(--slider-track); border-radius: var(--radius-full); background: var(--accent); }
  .vs-range::-webkit-slider-thumb { -webkit-appearance: none; box-sizing: border-box; width: var(--slider-thumb); height: var(--slider-thumb); margin-top: calc((var(--slider-track) - var(--slider-thumb)) / 2); border-radius: var(--radius-full); background: var(--ink); border: 2px solid var(--canvas); transition: transform var(--duration-fast, 120ms) var(--ease-standard, ease); }
  .vs-range::-moz-range-thumb { box-sizing: border-box; width: var(--slider-thumb); height: var(--slider-thumb); border-radius: var(--radius-full); background: var(--ink); border: 2px solid var(--canvas); }
  .vs-range:hover::-webkit-slider-thumb { background: var(--accent-strong); }
  .vs-range:hover::-moz-range-thumb { background: var(--accent-strong); }
  .vs-range:active::-webkit-slider-thumb { background: var(--accent-strong); transform: scale(var(--slider-thumb-scale)); }
  .vs-range:active::-moz-range-thumb { background: var(--accent-strong); transform: scale(var(--slider-thumb-scale)); }
  .vs-range:focus-visible { outline: none; }
  .vs-range:focus-visible::-webkit-slider-thumb { outline: var(--focus-width) solid var(--focus-ring); outline-offset: 2px; }
  .vs-range:focus-visible::-moz-range-thumb { outline: var(--focus-width) solid var(--focus-ring); outline-offset: 2px; }
  .vs-ends { display: flex; justify-content: space-between; min-height: var(--space-16); margin-top: calc(-1 * var(--space-8)); font: var(--type-meta-small); color: var(--muted); white-space: nowrap; }
  .vs-max { color: var(--ink); }
  [data-theme="contrast"] .vs-range::-webkit-slider-runnable-track { box-shadow: inset 0 0 0 1px var(--panel-line); }
</style>
