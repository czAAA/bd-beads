<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from './AppIcon.vue'
import AppTooltip from './AppTooltip.vue'
import { markOn } from './swatchMark'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    color: string
    label: string
    selected?: boolean
    hotkey?: string
    /** `action` is a plain button that does something and is never pressed. */
    role?: 'button' | 'radio' | 'action'
    /** The Palette holds this color already (a basic color). */
    held?: boolean
    /** Over the swatch: what a press does with the color. */
    mark?: 'close' | 'replace-color' | 'undo'
    tooltipName?: string
    /** The hex by default. */
    tooltipBody?: string
    /** One of the Tool pill's recent colors. The selected ring wins over its ring. */
    recent?: boolean
    /** A Bead color of a catalog: true is made from its family and Finish and carries the dashed mark; false is
     * measured. Unset, no mark. */
    approximate?: boolean
    letter?: string
  }>(),
  { selected: false, hotkey: undefined, role: 'button', mark: undefined, tooltipName: undefined, tooltipBody: undefined, recent: false, approximate: undefined, letter: undefined, held: false },
)
const emit = defineEmits<{
  select: []
}>()

const { t } = useI18n()

/** Black or white by the swatch's own hex, whatever the theme. */
const ink = computed(() => markOn(props.color))
const tooltip = computed(() => {
  const name = props.tooltipName ?? t.value.palette.colorLabel
  const body = props.tooltipBody ?? props.color
  return { name, body, hotkey: props.hotkey, announce: !props.label.toLowerCase().includes((body || name).toLowerCase()) }
})
</script>

<template>
  <span class="swatch">
    <AppTooltip v-bind="tooltip">
      <template #default="{ describedby }">
        <button
          v-bind="$attrs"
          type="button"
          class="swatch__chip"
          :class="{ 'swatch__chip--selected': selected, 'swatch__chip--recent': recent && !selected, 'swatch__chip--approximate': approximate }"
          :style="{ backgroundColor: color }"
          :role="role === 'radio' ? 'radio' : undefined"
          :aria-label="label"
          :aria-pressed="role === 'button' ? selected : undefined"
          :aria-checked="role === 'radio' ? selected : undefined"
          :aria-describedby="describedby"
          @click="emit('select')"
        >
          <span v-if="letter && !mark" class="swatch__letter" :class="`swatch__mark--${ink}`" aria-hidden="true" data-testid="palette-swatch-letter">{{ letter }}</span>
          <AppIcon v-if="held" :class="`swatch__held swatch__mark--${ink}`" name="check" :size="14" data-testid="swatch-held" />
          <slot />
        </button>
      </template>
    </AppTooltip>
    <span v-if="mark" class="swatch__sign" :class="[`swatch__mark--${ink}`, { 'swatch__sign--close': mark === 'close' }]" aria-hidden="true" :data-testid="`palette-swatch-${mark}`">
      <AppIcon class="swatch__sign-icon" :name="mark" :size="14" />
    </span>
  </span>
</template>

<style scoped>
/* The parent sets the size: `--swatch-size` (the whole cell by default), `--swatch-min` a floor for touch,
   `--swatch-gap` the surface the swatch sits on, drawn in the selected ring's gap. */
.swatch {
  position: relative;
  display: block;
  width: var(--swatch-size, 100%);
}

.swatch :deep(.app-tooltip) {
  display: block;
}

.swatch__chip {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  aspect-ratio: 1;
  width: 100%;
  min-width: var(--swatch-min, 0);
  min-height: var(--swatch-min, 0);
  padding: 0;
  color: var(--ink);
  border: 0;
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
  cursor: pointer;
  transition: transform var(--duration-instant) var(--ease-standard);
}

.swatch__chip--approximate {
  outline: 1px dashed var(--field-line);
  outline-offset: 1px;
}

.swatch__chip--recent {
  box-shadow:
    inset 0 0 0 1px var(--swatch-edge),
    0 0 0 2px var(--swatch-gap, var(--panel)),
    0 0 0 3px var(--field-line);
}

.swatch__chip--selected {
  box-shadow:
    inset 0 0 0 1px var(--swatch-edge),
    0 0 0 2px var(--swatch-gap, var(--panel)),
    0 0 0 4px var(--ring);
}

.swatch__chip:active {
  transform: scale(0.93);
}

.swatch__chip:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* A swatch's fill is any color, so its ring is two-tone, one of the two showing on any fill. */
.swatch__chip:focus-visible {
  --swatch-focus-band: inset 0 0 0 calc(2 * var(--focus-width)) var(--focus-ring-band);

  box-shadow: var(--swatch-focus-band);
}

.swatch__chip--recent:focus-visible {
  box-shadow:
    var(--swatch-focus-band),
    0 0 0 2px var(--swatch-gap, var(--panel)),
    0 0 0 3px var(--field-line);
}

.swatch__chip--selected:focus-visible {
  box-shadow:
    var(--swatch-focus-band),
    0 0 0 2px var(--swatch-gap, var(--panel)),
    0 0 0 4px var(--ring);
}

/* A picture: the press goes to the chip under it. */
.swatch__sign {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  pointer-events: none;
  animation: swatch-sign-in var(--duration-fast) var(--ease-standard);
}

@keyframes swatch-sign-in {
  from {
    opacity: 0;
  }
}

.swatch__mark--dark {
  --mark: var(--swatch-mark-dark);
  --mark-halo: var(--swatch-mark-light);
}

.swatch__mark--light {
  --mark: var(--swatch-mark-light);
  --mark-halo: var(--swatch-mark-dark);
}

.swatch__held {
  color: var(--mark);
}

.swatch__letter {
  font: var(--type-small);
  color: var(--mark);
  pointer-events: none;
}

.swatch__sign-icon {
  /* !important: the icon sets its own size inline, in rem, from its `size` prop (14 at least). */
  width: var(--swatch-edit-remove-size) !important;
  height: var(--swatch-edit-remove-size) !important;
  color: var(--mark);
  filter: drop-shadow(0 0 var(--swatch-mark-halo) var(--mark-halo)) drop-shadow(0 0 var(--swatch-mark-halo) var(--mark-halo));
}

.swatch__sign--close .swatch__sign-icon {
  stroke-width: var(--swatch-edit-remove-stroke);
}

@media (prefers-reduced-motion: reduce) {
  .swatch__chip:active {
    transform: none;
  }

  .swatch__sign {
    animation: none;
  }
}
</style>
