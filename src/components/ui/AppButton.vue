<script setup lang="ts">
import { computed, mergeProps } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from './AppIcon.vue'
import LoadingBeads from './LoadingBeads.vue'
import AppTooltip from './AppTooltip.vue'
import { actionKey, type ControlActionLike } from './controlAction'
import type { IconName, IconSize } from './icons'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'accent-2' | 'in-box' | 'toolbox' | 'box' | 'text' | 'danger' | 'link'
    /** `xl` and `2xl` are for the Homepage Welcome tile's way in alone. */
    size?: 'md' | 'lg' | 'sm' | 'xl' | '2xl'
    icon?: IconName
    trailingIcon?: IconName
    iconSize?: IconSize
    danger?: boolean
    selected?: boolean
    /** Opens a panel: `aria-expanded` follows this, and there is no `aria-pressed`. */
    expanded?: boolean
    disabled?: boolean
    /** Working on what it was pressed for. The caller disables it, changes its words and tells a screen reader. */
    busy?: boolean
    type?: 'button' | 'submit'
    /** Opens in a new tab with `rel="noopener"`. */
    href?: string
    action?: ControlActionLike
    deps?: unknown
    /** The label as a disabled Tooltip names it, for a button whose label is the slot; an `action` supplies its own. */
    label?: string
    tooltip?: string | { body: string; placement?: 'top' | 'bottom' }
    disabledBody?: string
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    icon: undefined,
    trailingIcon: undefined,
    iconSize: undefined,
    danger: false,
    selected: undefined,
    expanded: undefined,
    disabled: undefined,
    busy: false,
    type: 'button',
    href: undefined,
    action: undefined,
    deps: undefined,
    label: undefined,
    tooltip: undefined,
    disabledBody: undefined,
  },
)

const { t } = useI18n()

const name = computed(() => props.label ?? props.action?.name(t.value) ?? '')
const iconName = computed(() => props.icon ?? props.action?.icon)
const ICON_SIZE = { sm: 15, md: 15, lg: 15, xl: 18, '2xl': 22 } as const satisfies Record<NonNullable<typeof props.size>, IconSize>
const trailingIconSize = computed(() => ICON_SIZE[props.size])
const leadingIconSize = computed(() => props.iconSize ?? (props.variant === 'link' ? 16 : ICON_SIZE[props.size]))
const isDisabled = computed(() => props.disabled ?? (props.action?.enabled ? !props.action.enabled(props.deps as never) : false))
const reason = computed(
  () => props.disabledBody ?? (props.action?.disabledBody && props.deps ? props.action.disabledBody(t.value, props.deps as never) : undefined),
)
const placement = computed(() => (typeof props.tooltip === 'object' ? props.tooltip.placement : undefined))

const tooltipProps = computed(() => {
  if (props.tooltip === undefined && !props.action && props.disabledBody === undefined) return undefined
  if (isDisabled.value) {
    return reason.value === undefined ? undefined : { name: name.value, disabled: true as const, disabledBody: reason.value, placement: placement.value, announce: false }
  }
  if (typeof props.tooltip === 'string') return { name: props.tooltip, placement: placement.value, announce: false }
  const body = typeof props.tooltip === 'object' ? props.tooltip.body : props.action?.body?.(t.value)
  return { name: name.value, hotkey: actionKey(props.action), body, placement: placement.value, announce: false }
})

const buttonAttrs = computed(() => ({
  class: ['ui-control', 'app-button', `app-button--${props.variant}`, `app-button--${props.size}`, { 'app-button--selected': props.selected || props.expanded, 'app-button--danger-link': props.danger }],
  type: props.href ? undefined : props.type,
  href: props.href,
  target: props.href ? '_blank' : undefined,
  rel: props.href ? 'noopener' : undefined,
  'aria-pressed': props.selected === undefined ? undefined : props.selected,
  'aria-expanded': props.expanded,
  'aria-disabled': isDisabled.value ? true : undefined,
  'aria-busy': props.busy ? true : undefined,
}))

/** Captured before any listener the parent attached sees the click. */
function swallowClick(event: MouseEvent) {
  if (!isDisabled.value) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
</script>

<template>
  <!-- Without a Tooltip the button is the root, so a parent's scoped styles on it still apply. -->
  <component :is="href ? 'a' : 'button'" v-if="!tooltipProps" v-bind="mergeProps(buttonAttrs, $attrs)" @click.capture="swallowClick">
    <AppIcon v-if="iconName" :name="iconName" :size="leadingIconSize" />
    <LoadingBeads v-if="busy" compact />
    <slot>{{ name }}</slot>
    <AppIcon v-if="trailingIcon" class="app-button__trailing" :name="trailingIcon" :size="trailingIconSize" />
  </component>
  <AppTooltip v-else v-bind="tooltipProps" class="app-button-wrap">
    <component :is="href ? 'a' : 'button'" v-bind="mergeProps(buttonAttrs, $attrs)" @click.capture="swallowClick">
      <AppIcon v-if="iconName" :name="iconName" :size="leadingIconSize" />
      <LoadingBeads v-if="busy" compact />
      <slot>{{ name }}</slot>
      <AppIcon v-if="trailingIcon" class="app-button__trailing" :name="trailingIcon" :size="trailingIconSize" />
    </component>
  </AppTooltip>
</template>

<style scoped>
.app-button-wrap {
  display: inline-flex;
}

.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-8);
  height: var(--control-height);
  padding: 0 var(--space-12);
  box-sizing: border-box;
  font: var(--type-control);
  color: var(--ink);
  white-space: nowrap;
  text-decoration: none;
  background: var(--button);
  border: 1px solid var(--button-line);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    border-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard),
    transform var(--duration-instant) var(--ease-standard);
}

.app-button--lg {
  height: var(--control-height-lg);
}

.app-button--xl {
  gap: var(--space-10);
  height: var(--control-height-xl);
  padding: 0 var(--space-24);
  font: var(--type-control-xl);
  border-radius: var(--radius-lg);
}

.app-button--2xl {
  gap: var(--space-12);
  height: var(--control-height-2xl);
  padding: 0 var(--space-32);
  font: var(--type-control-2xl);
  border-radius: var(--radius-xl);
}

.app-button--sm {
  height: var(--control-height-sm);
  font: var(--type-tab);
}

.app-button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.app-button__trailing {
  color: var(--muted);
}

.app-button--primary {
  color: var(--on-accent);
  background: var(--accent);
  border-color: var(--accent);
}

.app-button--accent-2 {
  color: var(--accent-2);
  background: var(--accent-2-soft);
  border-color: var(--accent-2);
}

.app-button--in-box {
  background: var(--elevated);
  border-color: var(--in-box-line);
}

.app-button--toolbox {
  background: var(--elevated);
  border-color: var(--panel-line);
}

:root[data-theme='dark'] .app-button--toolbox {
  border-color: var(--elevated);
}

.app-button--box {
  background: var(--box-button);
  border-color: var(--box-button-line);
}

.app-button--text {
  padding: 0 var(--space-6);
  background: none;
  border-color: transparent;
}

.app-button--link {
  gap: var(--space-6);
  height: auto;
  padding: 0;
  font: var(--type-control);
  background: none;
  border: 0;
  border-radius: var(--radius-xs);
  text-underline-offset: var(--link-underline-offset);
  transition: opacity var(--duration-instant) var(--ease-standard);
}

.app-button--danger-link {
  color: var(--danger);
}

.app-button--danger {
  color: var(--on-danger);
  background: var(--danger);
  border-color: var(--danger);
}

.app-button--primary .app-button__trailing,
.app-button--danger .app-button__trailing {
  color: inherit;
}

.app-button--selected {
  color: var(--canvas);
  background: var(--ink);
  border-color: var(--ink);
}

/* The button is filled with ink, the ring's own color, so the ring is the surface color, inside the edge. */
.app-button--selected:focus-visible {
  outline-color: var(--focus-ring-lit);
  outline-offset: var(--focus-offset-lit);
}

/* The ring takes the fill's label color, so it shows against the fill. A disabled primary is grey, so the usual ring
   stays on it. */
.app-button--primary:not([aria-disabled='true']):focus-visible {
  outline-color: var(--focus-ring-on-accent);
}

.app-button--danger:not([aria-disabled='true']):focus-visible {
  outline-color: var(--focus-ring-on-danger);
}

/* On touch the pressed state is the only feedback. */
@media (hover: hover) {
  .app-button:hover:not([aria-disabled='true']) {
    background: var(--hover-fill);
  }

  .app-button--primary:hover:not([aria-disabled='true']) {
    background: var(--accent-hover);
    border-color: var(--accent-hover);
  }

  /* The edge doubles, so the soft fill keeps its label's contrast. */
  .app-button--accent-2:hover:not([aria-disabled='true']) {
    background: var(--accent-2-soft);
    box-shadow: var(--accent-2-ring);
  }

  .app-button--in-box:hover:not([aria-disabled='true']),
  .app-button--toolbox:hover:not([aria-disabled='true']) {
    background: var(--elevated);
    border-color: var(--ink);
  }

  .app-button--danger:hover:not([aria-disabled='true']) {
    background: var(--danger);
  }

  .app-button--selected:hover:not([aria-disabled='true']) {
    background: var(--ink);
  }

  .app-button--link:hover:not([aria-disabled='true']) {
    background: none;
    text-decoration: underline;
  }
}

.app-button:active:not([aria-disabled='true']) {
  background: var(--press-fill);
  transform: scale(var(--press-scale));
}

.app-button--primary:active:not([aria-disabled='true']) {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
}

.app-button--accent-2:active:not([aria-disabled='true']) {
  background: var(--accent-2-soft);
  box-shadow: var(--accent-2-ring);
}

.app-button--danger:active:not([aria-disabled='true']) {
  background: var(--danger);
}

.app-button--selected:active:not([aria-disabled='true']) {
  background: var(--ink);
}

.app-button--link:active:not([aria-disabled='true']) {
  background: none;
  opacity: 0.7;
  transform: none;
}

.app-button[aria-disabled='true'] {
  color: var(--faint);
  background: var(--surface);
  border-color: var(--line);
  cursor: not-allowed;
}

.app-button--primary[aria-disabled='true'] {
  color: var(--accent-disabled-fg);
  background: var(--accent-disabled-bg);
  border-color: var(--accent-disabled-bg);
}

.app-button--text[aria-disabled='true'],
.app-button--link[aria-disabled='true'] {
  background: none;
  border-color: transparent;
}

:root[data-theme='contrast'] .app-button:not(.app-button--link) {
  border-width: var(--border-emphasis);
}

:root[data-theme='contrast'] .app-button--link:active:not([aria-disabled='true']) {
  opacity: 1;
  text-decoration: underline;
  text-decoration-thickness: var(--link-underline-thickness);
}

@media (prefers-reduced-motion: reduce) {
  .app-button:active:not([aria-disabled='true']) {
    transform: none;
  }
}
</style>
