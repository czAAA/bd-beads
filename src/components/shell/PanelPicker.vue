<script setup lang="ts" generic="T extends string">
import { computed, nextTick, ref, useId } from 'vue'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import type { IconName } from '../ui/icons'
import { useShellScope } from '../../composables/ui/shellScope'

const teleportTo = useShellScope().teleportTo

// Applies at once. Escape closes only the picker. `bare` drops the visible label so several share a row.
const props = defineProps<{
  label: string
  icon?: IconName
  bare?: boolean
  disabled?: boolean
  disabledBody?: string
  body?: string
  /** The margin sheet's chip: the value on the button before this icon, the button named by `label` and the value. */
  chipIcon?: IconName
  /** The list sits in the app shell, not beside its button: inside the margin sheet's scale, Safari keeps a
   * top-layer list where it first showed (the top-left corner). */
  inShell?: boolean
  /** No visible label, `label` in the Tooltip, and ←/→ left to the toolbar's own stepping (↓, Enter or Space open
   * it). */
  toolbar?: boolean
  /** In a toolbar: the icon alone, the value in the button's name only. */
  iconOnly?: boolean
  info?: { label: string; body: string; testid: string }
  /** A quiet link under the options: picking it closes the list and emits `footer`. */
  footer?: { label: string; testid: string }
  options: readonly { value: T; label: string; icon?: IconName; lang?: string; shortLabel?: string }[]
}>()
const value = defineModel<T>({ required: true })
const emit = defineEmits<{ footer: [] }>()

const open = ref(false)
const rootEl = ref<HTMLElement>()
const buttonEl = ref<HTMLElement>()
const listEl = ref<HTMLElement>()
const listId = useId()
const anchored = useAnchoredPosition(buttonEl, listEl, () => 'end')

const chosen = computed(() => props.options.find((option) => option.value === value.value))
const tooltip = computed(() => {
  if (props.disabled && props.disabledBody) return { name: props.label, disabled: true as const, disabledBody: props.disabledBody, announce: false }
  if (props.body) return { name: props.label, body: props.body, announce: false }
  return props.chipIcon || props.toolbar ? { name: props.label, announce: false } : undefined
})
/** A code or word shown for the value; the name always says label and value. */
const shown = computed(() => chosen.value?.shortLabel ?? chosen.value?.label ?? '')
/** With the code the button shows where the value doesn't hold it, so the name holds the visible text: "Language:
 * EN, English". */
const buttonName = computed(() => {
  const value = chosen.value?.label ?? ''
  return props.chipIcon || props.iconOnly || value.includes(shown.value) ? `${props.label}: ${value}` : `${props.label}: ${shown.value}, ${value}`
})

function items(): HTMLElement[] {
  return [...(listEl.value?.querySelectorAll<HTMLElement>('[role="menuitemradio"], [role="menuitem"]') ?? [])]
}

async function show() {
  open.value = true
  await nextTick()
  anchored.follow()
  const list = items()
  list[Math.max(0, props.options.findIndex((option) => option.value === value.value))]?.focus()
}

function close(returnFocus = true) {
  if (!open.value) return
  open.value = false
  anchored.stop()
  if (returnFocus) buttonEl.value?.focus()
}

useOverlayLayer({
  isOpen: () => open.value,
  root: () => listEl.value,
  close: () => close(),
  onOutsidePress: () => close(false),
  isOpener: (target) => rootEl.value?.contains(target) ?? false,
})

function onButtonClick() {
  if (props.disabled) return
  if (open.value) close(false)
  else void show()
}

function onButtonKeydown(event: KeyboardEvent) {
  if (props.disabled || props.toolbar) return
  // ↓/↑ are the panel's: they step past this row. →, Enter and Space open the list.
  if (event.key === 'ArrowRight' && !open.value) {
    event.preventDefault()
    void show()
  } else if (event.key === 'ArrowLeft' && open.value) {
    event.preventDefault()
    close()
  }
}

function choose(next: T) {
  value.value = next
  close()
}

function chooseFooter() {
  close()
  emit('footer')
}

function onListKeydown(event: KeyboardEvent) {
  if (event.key === 'Tab') {
    // The Tab closes the list and carries on from its button; the panel's own Tab handling stays out of it.
    event.stopPropagation()
    close()
    return
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    event.stopPropagation()
    return close()
  }
  const list = items()
  const current = list.indexOf(document.activeElement as HTMLElement)
  const last = list.length - 1
  const next =
    event.key === 'ArrowDown'
      ? current >= last ? 0 : current + 1
      : event.key === 'ArrowUp'
        ? current <= 0 ? last : current - 1
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : undefined
  if (next === undefined) return
  event.preventDefault()
  // The panel's own arrow keys don't also run while moving inside the picker.
  event.stopPropagation()
  list[next]?.focus()
}
</script>

<template>
  <div ref="rootEl" class="panel-picker" :class="{ 'panel-picker--bare': bare, 'panel-picker--toolbar': toolbar }">
    <span v-if="!bare && !toolbar" class="panel-picker__label">
      <AppIcon v-if="icon" :name="icon" :size="16" />{{ label }}
      <InfoTooltipButton v-if="info" class="panel-picker__info" :label="info.label" :body="info.body" :data-testid="info.testid" />
    </span>
    <component
      :is="tooltip ? AppTooltip : 'span'"
      v-bind="tooltip ?? {}"
      class="panel-picker__wrap"
    >
      <button
        ref="buttonEl"
        class="ui-control panel-picker__button"
        :class="{ 'panel-picker__button--open': open, 'margin-chip': chipIcon }"
        type="button"
        aria-haspopup="menu"
        :aria-expanded="open"
        :aria-disabled="disabled || undefined"
        :aria-controls="open ? listId : undefined"
        :aria-label="buttonName"
        @click="onButtonClick"
        @keydown="onButtonKeydown"
      >
        <template v-if="chipIcon">
          <span class="margin-chip__text" :lang="chosen?.lang">{{ shown }}</span>
          <AppIcon :name="chipIcon" :size="12" />
        </template>
        <template v-else>
          <AppIcon v-if="toolbar && icon" class="panel-picker__lead" :name="icon" :size="18" />
          <AppIcon v-if="chosen?.icon" :name="chosen.icon" :size="14" />
          <template v-if="!iconOnly">
            <span class="panel-picker__value" :lang="chosen?.lang">{{ shown }}</span>
            <AppIcon class="panel-picker__chevron" name="chevron-down" :size="12" />
          </template>
        </template>
      </button>
    </component>
    <Teleport v-if="open" :to="teleportTo" :disabled="!inShell">
      <div :id="listId" ref="listEl" class="panel-picker__list anchored-popup" popover="manual" :style="anchored.style.value" role="menu" :aria-label="label" @keydown="onListKeydown">
        <button
          v-for="option in options"
          :key="option.value"
          class="ui-control panel-picker__option"
          type="button"
          role="menuitemradio"
          tabindex="-1"
          :aria-checked="option.value === value"
          :data-value="option.value"
          :lang="option.lang"
          @click="choose(option.value)"
        >
          <AppIcon v-if="option.value === value" name="check" :size="16" />
          <span v-else class="panel-picker__gap" aria-hidden="true" />
          <span>{{ option.label }}</span>
        </button>
        <button v-if="footer" class="ui-control panel-picker__footer" type="button" role="menuitem" tabindex="-1" :data-testid="footer.testid" @click="chooseFooter">{{ footer.label }}</button>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* The button goes under its label when the browser's text leaves it no room beside it. */
.panel-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  box-sizing: border-box;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
  font: var(--type-control);
  color: var(--ink);
}

.panel-picker__label {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}

.panel-picker__label:has(.panel-picker__info) {
  gap: var(--space-4);
}

.panel-picker--bare {
  flex: 1 1 0;
  min-width: 0;
  padding: 0;
}

.panel-picker__wrap {
  display: block;
  min-width: 0;
}

.panel-picker--bare .panel-picker__wrap,
.panel-picker--bare .panel-picker__button {
  justify-content: space-between;
  width: 100%;
}

.panel-picker--bare:has(.margin-chip) {
  flex: none;
}

.panel-picker--bare .panel-picker__button.margin-chip {
  width: max-content;
}

.panel-picker__value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-picker__button[aria-disabled='true'] {
  color: var(--faint);
  cursor: default;
}

.panel-picker__button {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-4);
  box-sizing: border-box;
  height: var(--picker-height);
  padding: 0 var(--space-6) 0 var(--space-8);
  font: var(--type-pill);
  color: var(--ink);
  background: var(--button);
  border: 1px solid var(--button-line);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.panel-picker__button--open {
  border-color: var(--ink);
}

.panel-picker--toolbar {
  flex: none;
  min-height: 0;
  padding: 0;
}

.panel-picker--toolbar .panel-picker__button {
  height: var(--control-height-plain);
  padding: 0 var(--space-4) 0 var(--space-6);
  background: none;
  border-color: transparent;
}

@media (hover: hover) {
  .panel-picker--toolbar .panel-picker__button:hover {
    background: var(--hover-fill);
  }
}

.panel-picker--toolbar .panel-picker__button--open {
  color: var(--canvas);
  background: var(--ink);
}

@media (pointer: coarse) {
  .panel-picker--toolbar .panel-picker__button {
    height: var(--touch-target);
  }
}

.panel-picker__button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (pointer: coarse) {
  .panel-picker__button {
    height: var(--picker-height-touch);
  }
}

.panel-picker__list {
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: var(--picker-menu-width);
  padding: var(--space-4);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

:root[data-theme='contrast'] .panel-picker__list {
  border-width: var(--border-emphasis);
  box-shadow: none;
}

.panel-picker__option {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  width: 100%;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
  font: var(--type-control);
  color: var(--ink);
  text-align: left;
  white-space: nowrap;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.panel-picker__footer {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--panel-item-secondary-height);
  margin-top: var(--space-4);
  padding: var(--space-6) var(--space-10);
  font: var(--type-meta);
  color: var(--muted);
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  border-top: 1px solid var(--overlay-line);
  border-radius: 0 0 calc(var(--radius-md) - var(--space-4) - 1px) calc(var(--radius-md) - var(--space-4) - 1px);
  cursor: pointer;
}

.panel-picker__footer:focus {
  background: var(--overlay-hover);
}

.panel-picker__footer:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (hover: hover) {
  .panel-picker__footer:hover {
    background: var(--overlay-hover);
  }
}

@media (pointer: coarse) {
  .panel-picker__footer {
    min-height: var(--panel-row-touch);
  }
}

/* Parallel to the list's corner: `radius-md` less the 4px padding and the line (2px in high contrast). */
.panel-picker__option:first-child {
  border-top-left-radius: calc(var(--radius-md) - var(--space-4) - 1px);
  border-top-right-radius: calc(var(--radius-md) - var(--space-4) - 1px);
}

.panel-picker__option:last-child {
  border-bottom-right-radius: calc(var(--radius-md) - var(--space-4) - 1px);
  border-bottom-left-radius: calc(var(--radius-md) - var(--space-4) - 1px);
}

:root[data-theme='contrast'] .panel-picker__option:first-child {
  border-top-left-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
  border-top-right-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
}

:root[data-theme='contrast'] .panel-picker__option:last-child {
  border-bottom-right-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
  border-bottom-left-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
}

/* `panel-row-touch` wherever the picker sits: outside a panel `--panel-item-height` isn't set. Each row is its own
   hit area, as the rows touch. */
@media (pointer: coarse) {
  .panel-picker__option {
    min-height: var(--panel-row-touch);
  }

  .panel-picker__option::before {
    content: none;
  }
}

.panel-picker__option:focus {
  background: var(--overlay-hover);
}

.panel-picker__option:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (hover: hover) {
  .panel-picker__option:hover {
    background: var(--overlay-hover);
  }
}

.panel-picker__gap {
  flex: none;
  width: 16px;
}
</style>
