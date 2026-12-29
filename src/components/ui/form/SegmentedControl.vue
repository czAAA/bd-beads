<script setup lang="ts" generic="T extends string">
import { ref } from 'vue'
import AppIcon from '../AppIcon.vue'
import AppTooltip from '../AppTooltip.vue'
import type { IconName } from '../icons'

// ↑/↓ are left to the page or panel around it, so a panel's arrows can leave the group. A single word wider than its
// share moves the option to the next row.
/** The `disabledBody` replaces the body while the whole control is disabled. */
interface OptionTooltip {
  name: string
  body?: string
  disabledBody?: string
}

const props = withDefaults(
  defineProps<{
    options: readonly { value: T; label: string; icon?: IconName; tooltip?: OptionTooltip }[]
    labelledby?: string
    mono?: boolean
    small?: boolean
    disabled?: boolean
  }>(),
  { labelledby: undefined },
)
const value = defineModel<T>({ required: true })
const rootEl = ref<HTMLElement>()

function tipFor(tooltip: OptionTooltip) {
  if (props.disabled && tooltip.disabledBody !== undefined) {
    return { name: tooltip.name, disabled: true as const, disabledBody: tooltip.disabledBody, announce: false }
  }
  return { name: tooltip.name, body: tooltip.body, announce: false }
}

function choose(next: T, focus = false) {
  if (props.disabled) return
  value.value = next
  if (focus) rootEl.value?.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus()
}

function onKeydown(event: KeyboardEvent) {
  const index = props.options.findIndex((option) => option.value === value.value)
  const last = props.options.length - 1
  const next =
    event.key === 'ArrowRight'
      ? Math.min(last, index + 1)
      : event.key === 'ArrowLeft'
        ? Math.max(0, index - 1)
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : undefined
  if (next === undefined) return
  event.preventDefault()
  // The app's own hotkeys don't also run while choosing here.
  event.stopPropagation()
  choose(props.options[next]!.value, true)
}
</script>

<template>
  <div
    ref="rootEl"
    class="segmented"
    :class="{ 'segmented--mono': mono, 'segmented--small': small, 'segmented--disabled': disabled }"
    role="radiogroup"
    :aria-labelledby="labelledby"
    :aria-disabled="disabled || undefined"
    @keydown="onKeydown"
  >
    <template v-for="option in options" :key="option.value">
      <AppTooltip v-if="option.tooltip" class="segmented__tip" v-bind="tipFor(option.tooltip)">
        <button
          class="ui-control segmented__option"
          type="button"
          role="radio"
          :aria-checked="option.value === value"
          :tabindex="option.value === value ? 0 : -1"
          :data-value="option.value"
          :aria-disabled="disabled || undefined"
          @click="choose(option.value)"
        >
          <span class="segmented__face">
            <AppIcon v-if="option.icon" :name="option.icon" :size="16" />
            {{ option.label }}
          </span>
        </button>
      </AppTooltip>
      <button
        v-else
        class="ui-control segmented__option"
        type="button"
        role="radio"
        :aria-checked="option.value === value"
        :tabindex="option.value === value ? 0 : -1"
        :data-value="option.value"
        :aria-disabled="disabled || undefined"
        @click="choose(option.value)"
      >
        <span class="segmented__face">
          <AppIcon v-if="option.icon" :name="option.icon" :size="16" />
          {{ option.label }}
        </span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.segmented {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: var(--space-2);
  box-sizing: border-box;
  padding: var(--space-2);
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
}

.segmented__tip {
  display: flex;
  flex: 1 1 0;
  min-width: min-content;
}

.segmented__face {
  display: inline-flex;
  gap: var(--space-6);
  align-items: center;
  justify-content: center;
}

.segmented__tip > .segmented__option {
  flex: 1 1 auto;
}

.segmented__option {
  display: grid;
  flex: 1 1 0;
  place-items: center;
  min-width: min-content;
  min-height: var(--control-height);
  padding: var(--space-4) var(--space-10);
  font: var(--type-tab);
  line-height: 1rem;
  color: var(--body);
  text-align: center;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard);
}

/* Parallel to the frame's corners: `radius-md` less the 2px padding and the line; high contrast's 2px line brings
   that back to the segments' own `radius-sm`. */
:root:not([data-theme='contrast']) .segmented > .segmented__option:first-child,
:root:not([data-theme='contrast']) .segmented > .segmented__tip:first-child > .segmented__option {
  border-top-left-radius: calc(var(--radius-md) - var(--space-2) - 1px);
  border-bottom-left-radius: calc(var(--radius-md) - var(--space-2) - 1px);
}

:root:not([data-theme='contrast']) .segmented > .segmented__option:last-child,
:root:not([data-theme='contrast']) .segmented > .segmented__tip:last-child > .segmented__option {
  border-top-right-radius: calc(var(--radius-md) - var(--space-2) - 1px);
  border-bottom-right-radius: calc(var(--radius-md) - var(--space-2) - 1px);
}

.segmented--small .segmented__option {
  min-height: var(--control-height-small);
}

.segmented--mono .segmented__option {
  font: var(--type-meta);
}

@media (hover: hover) {
  .segmented__option:hover:not([aria-disabled='true'], [aria-checked='true']) {
    background: var(--hover-fill);
  }
}

.segmented__option[aria-checked='true'] {
  color: var(--canvas);
  background: var(--ink);
}

.segmented__option:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* The option is lit with ink, the ring's own color, so its ring is the surface color, inside the edge. */
.segmented__option[aria-checked='true']:focus-visible {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}

.segmented--disabled {
  background: var(--surface);
  border-color: var(--line);
}

.segmented__option[aria-disabled='true'] {
  color: var(--faint);
  cursor: not-allowed;
}

.segmented__option[aria-disabled='true'][aria-checked='true'] {
  color: var(--surface);
  background: var(--faint);
}

:root[data-theme='contrast'] .segmented {
  border-width: var(--border-emphasis);
}

:root[data-theme='contrast'] .segmented__option[aria-checked='true'] {
  font-weight: 700;
}

@media (forced-colors: active) {
  .segmented__option[aria-checked='true'] {
    outline: 2px solid Highlight;
  }
}
</style>
