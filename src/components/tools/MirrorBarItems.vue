<script setup lang="ts">
import { computed } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import {
  MAX_GRID_FOLD,
  MIN_FOLD,
  MIRROR_AXES,
  MIRROR_MODES,
  nearestFittingCount,
  withAxisToggled,
  withMirrorCount,
  withMirrorFold,
  withMirrorMode,
  type MirrorAxis,
  type MirrorFit,
  type MirrorMode,
  type MirrorSetting,
  type ShapeAxes,
} from '../../domain/mirror'
import { techniqueName } from '../../i18n/techniqueName'
import { useI18n } from '../../i18n/useI18n'
import AppTooltip from '../ui/AppTooltip.vue'
import IconButton from '../ui/IconButton.vue'
import type { IconName } from '../ui/icons'

// Every control carries `context-bar__control`, so the ContextBar's arrows walk them.
const props = defineProps<{
  setting: MirrorSetting
  /** Each direction's Axis counts and Radial's Folds; on a Canvas Area every one some size fits, the Area growing to
   * it. Without it every count and both Folds are offered. */
  fit?: MirrorFit
  /** A Custom frame's own Axes while the whole Frame is the Mirror: noted, with no chips. */
  shape?: ShapeAxes
  iconSize: 16 | 18
}>()

const emit = defineEmits<{
  'update:setting': [setting: MirrorSetting]
  close: []
}>()

const { t } = useI18n()

const AXIS_ICONS: Record<MirrorAxis, IconName> = { leftRight: 'axis-left-right', topBottom: 'axis-top-bottom', radial: 'axis-centre' }
const axisName = (axis: MirrorAxis) => t.value.mirror[axis]
const modeName = (mode: MirrorMode) => t.value.mirror[mode]

/** The Area is one bead across its direction, or peyote's or brick's half-bead shift has no exact image there. */
const offReason = (axis: MirrorAxis) => {
  const reason = props.fit?.off[axis]
  if (!reason) return undefined
  if (axis === 'radial') return t.value.mirror.shiftRadial
  if (reason === 'oneBead') return axis === 'leftRight' ? t.value.mirror.oneBeadWide : t.value.mirror.oneBeadTall
  return axis === 'leftRight' ? t.value.mirror.shiftWide : t.value.mirror.shiftTall
}
const isOn = (axis: MirrorAxis) => props.setting.axes[axis] && !offReason(axis)

/** A quarter turn needs a square Area; the Technique's half-bead shift has none at any size, so that reason names
 * the Technique. */
const quarterReason = computed(() => {
  const off = props.fit?.quarterOff
  if (!off) return undefined
  if (off === 'square') return t.value.mirror.quarterNeedsSquare
  return fillBlanks(t.value.mirror.foldMostOnTechnique, { count: MIN_FOLD, mode: modeName(props.setting.mode), technique: techniqueName(t.value, off.shift) })
})

/** Radial's quarter turn, or a direction where the half-bead shift lines up no more Axes at any size. */
const moreReason = (axis: MirrorAxis) => (axis === 'radial' ? quarterReason.value : props.fit?.capped?.[axis] ? t.value.mirror.moreAxesShift : undefined)

function valuesOf(axis: MirrorAxis): readonly number[] | undefined {
  if (axis === 'radial') return props.fit?.folds ?? [MIN_FOLD, MAX_GRID_FOLD]
  return props.fit?.counts[axis]
}

function stepperFor(axis: MirrorAxis) {
  const values = valuesOf(axis)
  const names = axis === 'radial'
    ? { fewer: t.value.mirror.fewerFolds, more: t.value.mirror.moreFolds, name: t.value.mirror.fold }
    : { fewer: t.value.mirror.fewerAxes, more: t.value.mirror.moreAxes, name: axis === 'leftRight' ? t.value.mirror.leftRightAxes : t.value.mirror.topBottomAxes }
  const wanted = axis === 'radial' ? props.setting.fold : props.setting.counts[axis]
  // What the size fits as it is, on a Canvas Area too (`now`), until a setting grows it.
  const used = props.fit?.now ?? props.fit
  const fitted = axis === 'radial' ? (values?.length ? Math.min(wanted, Math.max(...values)) : undefined) : used && nearestFittingCount(used, axis, wanted)
  const value = fitted ?? wanted
  // Without a fit an Axis count steps one at a time, with no top.
  const below = values ? [...values].reverse().find((each) => each < value) : value > 1 ? value - 1 : undefined
  const above = values ? values.find((each) => each > value) : value + 1
  return { value, below, above, ...names }
}

const steppers = computed(() => Object.fromEntries(MIRROR_AXES.map((axis) => [axis, stepperFor(axis)])) as Record<MirrorAxis, ReturnType<typeof stepperFor>>)
const stepperOf = (axis: MirrorAxis) => steppers.value[axis]

/** Its Radial and side count, or its one straight line, which Repeat cannot use. */
const shapeNote = computed(() => {
  const shape = props.shape
  if (!shape) return undefined
  if (shape.axes.radial) return fillBlanks(t.value.mirror.radialFromShape, { count: shape.sides ?? MIN_FOLD })
  const axis = axisName(shape.axes.leftRight ? 'leftRight' : 'topBottom')
  return fillBlanks(props.setting.mode === 'repeat' ? t.value.mirror.repeatNeedsRadial : t.value.mirror.lineFromShape, { axis })
})

const setMode = (mode: MirrorMode) => emit('update:setting', withMirrorMode(props.setting, mode))
function toggle(axis: MirrorAxis) {
  if (!offReason(axis)) emit('update:setting', withAxisToggled(props.setting, axis))
}
function step(axis: MirrorAxis, by: number) {
  // A count steps over the ones no size fits (on a Canvas Area) or the whole Frame's size does not.
  const { below, above } = stepperOf(axis)
  const next = by < 0 ? below : above
  if (next === undefined) return
  emit('update:setting', axis === 'radial' ? withMirrorFold(props.setting, next) : withMirrorCount(props.setting, axis, next))
}
</script>

<template>
  <!-- One root, so the bar can hide the items while it shows its size alone; `display: contents` keeps each a flex
       item of the bar. -->
  <div class="mirror-bar__items">
    <span class="context-bar__divider" aria-hidden="true" />
    <div class="mirror-bar__mode" role="radiogroup" :aria-label="t.mirror.mode" data-testid="mirror-bar-mode">
      <button
        v-for="mode in MIRROR_MODES"
        :key="mode"
        type="button"
        role="radio"
        class="context-bar__control mirror-bar__segment"
        :aria-checked="setting.mode === mode"
        :data-testid="`mirror-bar-mode-${mode}`"
        @click="setMode(mode)"
      >
        {{ modeName(mode) }}
      </button>
    </div>
    <span class="context-bar__divider mirror-bar__chips-divider" aria-hidden="true" />
    <span v-if="shapeNote" class="mirror-bar__note" data-testid="mirror-bar-shape-note">{{ shapeNote }}</span>
    <div v-else class="mirror-bar__chips" role="group" :aria-label="t.mirror.title" data-testid="mirror-bar-chips">
      <span
        v-for="axis in MIRROR_AXES"
        :key="axis"
        class="mirror-bar__chip"
        :class="{ 'mirror-bar__chip--on': isOn(axis), 'mirror-bar__chip--off': !!offReason(axis) }"
        :data-testid="`mirror-bar-chip-${axis}`"
      >
        <IconButton
          variant="plain"
          class="context-bar__control mirror-bar__chip-button"
          :icon="AXIS_ICONS[axis]"
          :icon-size="iconSize"
          :label="axisName(axis)"
          :pressed="isOn(axis)"
          :disabled="offReason(axis) ? true : undefined"
          :disabled-body="offReason(axis)"
          tooltip
          :data-testid="`mirror-bar-axis-${axis}`"
          @click="toggle(axis)"
        />
        <span v-if="isOn(axis)" class="mirror-bar__count">
          <AppTooltip :name="stepperOf(axis).fewer" :announce="false" :disabled="stepperOf(axis).below === undefined">
            <button
              type="button"
              class="context-bar__control mirror-bar__step"
              :aria-label="stepperOf(axis).fewer"
              :aria-disabled="stepperOf(axis).below === undefined ? 'true' : undefined"
              :data-testid="`mirror-bar-${axis}-fewer`"
              @click="step(axis, -1)"
            >
              −
            </button>
          </AppTooltip>
          <output class="mirror-bar__value" :aria-label="`${stepperOf(axis).name}, ${stepperOf(axis).value}`" :data-testid="`mirror-bar-${axis}-value`">{{ stepperOf(axis).value }}</output>
          <AppTooltip :name="stepperOf(axis).more" :announce="false" :disabled="stepperOf(axis).above === undefined" :disabled-body="moreReason(axis)">
            <button
              type="button"
              class="context-bar__control mirror-bar__step"
              :aria-label="stepperOf(axis).more"
              :aria-disabled="stepperOf(axis).above === undefined ? 'true' : undefined"
              :data-testid="`mirror-bar-${axis}-more`"
              @click="step(axis, 1)"
            >
              +
            </button>
          </AppTooltip>
        </span>
      </span>
    </div>
    <span class="context-bar__divider mirror-bar__close-divider" aria-hidden="true" />
    <IconButton
      variant="plain"
      class="context-bar__control context-bar__button mirror-bar__close"
      icon="close"
      :icon-size="iconSize"
      :label="t.mirror.closeMirror"
      tooltip
      data-testid="mirror-bar-close"
      @click="emit('close')"
    />
  </div>
</template>

<style scoped>
.mirror-bar__items {
  display: contents;
}

/* Hover, press, focus and the filled look are shared with the Selection bar's buttons, in ContextBar.vue. */
.mirror-bar__mode {
  display: inline-flex;
  flex: none;
  gap: 1px;
  box-sizing: border-box;
  height: var(--mirror-bar-control);
  padding: 1px;
  border: 1px solid color-mix(in srgb, var(--canvas) 30%, transparent);
  border-radius: var(--radius-sm);
}

.mirror-bar__segment {
  padding: 0 var(--space-8);
  font: var(--type-small);
  color: color-mix(in srgb, var(--canvas) 74%, transparent);
  white-space: nowrap;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-xs);
}

/* Parallel to the switch's corners: `radius-sm` less its 1px padding and 1px line. */
.mirror-bar__segment:first-child {
  border-top-left-radius: calc(var(--radius-sm) - 2px);
  border-bottom-left-radius: calc(var(--radius-sm) - 2px);
}

.mirror-bar__segment:last-child {
  border-top-right-radius: calc(var(--radius-sm) - 2px);
  border-bottom-right-radius: calc(var(--radius-sm) - 2px);
}

.mirror-bar__segment[aria-checked='true'] {
  font-weight: 600;
}

.mirror-bar__chips {
  display: flex;
  flex: none;
  gap: 3px;
  align-items: center;
}

.mirror-bar__chip {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  height: var(--mirror-bar-control);
  color: color-mix(in srgb, var(--canvas) 80%, transparent);
  border: 1px solid color-mix(in srgb, var(--canvas) 30%, transparent);
  border-radius: var(--radius-sm);
}

.mirror-bar__chip--on {
  border-color: var(--canvas);
}

.mirror-bar__chip :deep(.mirror-bar__chip-button) {
  display: grid;
  place-items: center;
  width: calc(var(--mirror-bar-control) - 2px);
  min-width: 0;
  height: calc(var(--mirror-bar-control) - 2px);
  padding: 0;
  color: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-xs);
}

/* Parallel to the chip's corners: `radius-sm` less the 1px line. An on chip's cell meets its Stepper, whose last
   button takes the right-hand end. */
.mirror-bar__chip :deep(.mirror-bar__chip-button) {
  border-top-left-radius: calc(var(--radius-sm) - 1px);
  border-bottom-left-radius: calc(var(--radius-sm) - 1px);
}

.mirror-bar__chip:not(.mirror-bar__chip--on) :deep(.mirror-bar__chip-button),
.mirror-bar__count > :last-child > .mirror-bar__step {
  border-top-right-radius: calc(var(--radius-sm) - 1px);
  border-bottom-right-radius: calc(var(--radius-sm) - 1px);
}

.mirror-bar__chip--off :deep(.mirror-bar__chip-button) {
  opacity: 0.38;
}

.mirror-bar__count {
  display: inline-flex;
  align-items: center;
}

.mirror-bar__step {
  display: grid;
  place-items: center;
  width: var(--mirror-bar-control);
  height: calc(var(--mirror-bar-control) - 2px);
  padding: 0;
  font: var(--type-meta-small);
  color: var(--canvas);
  cursor: pointer;
  background: none;
  border: 0;
}

.mirror-bar__step[aria-disabled='true'] {
  cursor: default;
  opacity: 0.38;
}

.mirror-bar__value {
  min-width: var(--space-14);
  font: var(--type-meta-small);
  font-weight: 500;
  color: var(--canvas);
  text-align: center;
}

.mirror-bar__note {
  flex: none;
  padding: 0 var(--space-6);
  font: var(--type-meta);
  color: color-mix(in srgb, var(--canvas) 74%, transparent);
  white-space: nowrap;
}

/* Mouse and pen: each target answers at least `hit-min` tall, over the switch's or the chip's own border. */
@media not (pointer: coarse) {
  .mirror-bar__segment,
  .mirror-bar__step,
  .mirror-bar__chip :deep(.mirror-bar__chip-button) {
    position: relative;
  }

  .mirror-bar__segment::before,
  .mirror-bar__step::before,
  .mirror-bar__chip :deep(.mirror-bar__chip-button::before) {
    content: '';
    position: absolute;
    top: 50%;
    inset-inline: 0;
    height: max(100%, var(--hit-min));
    transform: translateY(-50%);
  }

  .mirror-bar__chip :deep(.mirror-bar__chip-button) {
    width: var(--mirror-bar-control);
  }
}

/* Touch: each hit area is its control's own width and `touch-target` tall, so no two lie over each other. */
@media (pointer: coarse) {
  .mirror-bar__mode,
  .mirror-bar__chip {
    height: var(--mirror-bar-control-touch);
  }

  .mirror-bar__chips {
    gap: var(--space-4);
  }

  .mirror-bar__segment {
    min-width: var(--touch-target);
  }

  .mirror-bar__chip :deep(.mirror-bar__chip-button) {
    width: var(--touch-target);
    height: calc(var(--mirror-bar-control-touch) - 2px);
  }

  .mirror-bar__step {
    width: var(--touch-target);
    height: calc(var(--mirror-bar-control-touch) - 2px);
  }

  .mirror-bar__segment,
  .mirror-bar__step {
    position: relative;
  }

  .mirror-bar__segment::before,
  .mirror-bar__step::before,
  .mirror-bar__chip :deep(.mirror-bar__chip-button::before) {
    content: '';
    position: absolute;
    top: 50%;
    inset-inline: 0;
    width: auto;
    height: var(--touch-target);
    transform: translateY(-50%);
  }
}
</style>
