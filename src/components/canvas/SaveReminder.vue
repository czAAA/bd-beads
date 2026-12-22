<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useI18n } from '../../i18n/useI18n'
import { plural } from '../../i18n/plural'
import { saveReminderMeta } from '../../i18n/saveReminderWords'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import { actionKey } from '../ui/controlAction'

const props = defineProps<{
  beads: number
  /** On this device; none when it never was saved. */
  lastFileAt?: number
  labelOpen: boolean
}>()
const emit = defineEmits<{
  save: []
  /** The pointer or focus came onto the ring (true) or left it (false): an open label stays while it is there. */
  hold: [on: boolean]
}>()

const { t, locale } = useI18n()
const save = controlAction('save-project-file')
const countId = useId()

/** A bare "+n" reads as "n beads not saved". Before a first file "since the last file" means nothing: the label says
 * why to save, since on a coarse pointer the Tooltip that says it is a long-press away. */
const countOrWhy = computed(() =>
  props.lastFileAt === undefined ? t.value.saveReminder.noFileWhy : plural(locale.value, props.beads, t.value.saveReminder.since),
)
const meta = computed(() => saveReminderMeta(t.value.saveReminder, locale.value, { beads: props.beads, lastFileAt: props.lastFileAt }, Date.now()))
const countLine = computed(() => meta.value[0])
/** From the ring's right edge to 8px short of the screen's left edge, so the label is never cut; measured while it
 * is open and whenever the window is resized. A count with no room left on the line is left out. */
const buttonEl = ref<HTMLElement>()
const textEl = ref<HTMLElement>()
const countEl = ref<HTMLElement>()
const labelRoom = ref<string>()
const countLeftOut = ref(false)
const LABEL_MARGIN_PX = 8
async function measureRoom() {
  const right = buttonEl.value?.getBoundingClientRect().right
  if (right === undefined) return
  labelRoom.value = `${Math.max(0, right - LABEL_MARGIN_PX)}px`
  countLeftOut.value = false
  await nextTick()
  // On the hidden second line: below the words.
  countLeftOut.value = !!countEl.value && !!textEl.value && countEl.value.offsetTop >= textEl.value.offsetTop + textEl.value.offsetHeight
}
function onResize() {
  void measureRoom()
}
watch(
  () => props.labelOpen,
  async (open) => {
    window.removeEventListener('resize', onResize)
    if (!open) return
    await nextTick()
    await measureRoom()
    // Closed again while it was measured: nothing to follow.
    if (props.labelOpen) window.addEventListener('resize', onResize)
  },
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('resize', onResize))
</script>

<template>
  <AppTooltip
    class="save-ring"
    :class="{ 'save-ring--open': labelOpen }"
    :name="t.saveReminder.label"
    :hotkey="actionKey(save)"
    :body="t.saveReminder.body"
    :meta="meta"
    align="end"
    :announce="false"
  >
    <!-- Open, the label's words are the ring's name; closed, it is Export Project file, the count its description. -->
    <button
      ref="buttonEl"
      type="button"
      class="ui-control save-ring__button"
      :aria-label="labelOpen ? undefined : t.saveReminder.label"
      :aria-describedby="labelOpen && !countLeftOut ? undefined : countId"
      data-testid="save-ring"
      @click="emit('save')"
      @pointerenter="emit('hold', true)"
      @pointerleave="emit('hold', false)"
      @focus="emit('hold', true)"
      @blur="emit('hold', false)"
    >
      <AppIcon name="save" :size="16" />
      <span class="save-ring__label" :style="labelRoom ? { '--label-room': labelRoom } : undefined" :aria-hidden="labelOpen ? undefined : 'true'" data-testid="save-ring-label">
        <span class="save-ring__line">
          <span ref="textEl" class="save-ring__text">{{ t.saveReminder.label }}</span>
          {{ ' ' }}
          <span ref="countEl" class="save-ring__count" :class="{ 'save-ring__count--left-out': countLeftOut }" data-testid="save-ring-count">{{ countOrWhy }}</span>
        </span>
      </span>
    </button>
    <span :id="countId" class="save-ring__described">{{ countLine }}</span>
  </AppTooltip>
</template>

<style scoped>
/* Its right edge on Export's; still while the canvas pans, zooms or turns. */
.save-ring {
  --ring-size: var(--strip-item-height);

  position: absolute;
  top: var(--save-ring-inset-top);
  right: var(--save-ring-inset-right);
  z-index: var(--z-chrome);
  animation: save-ring-in var(--duration-slow) var(--ease-standard);
}

.save-ring__button {
  position: relative;
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--ring-size);
  height: var(--ring-size);
  padding: 0;
  color: var(--accent-strong);
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-full);
  box-shadow: var(--elevation-2);
  cursor: pointer;
  transition: scale var(--duration-fast) var(--ease-standard);
}

.save-ring__button:hover {
  background-image: linear-gradient(var(--hover-fill), var(--hover-fill));
}

.save-ring__button:active {
  background-image: linear-gradient(var(--press-fill), var(--press-fill));
  scale: 0.96;
}

.save-ring__button:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: 2px;
}

/* Part of the button, so a press on it saves too. A count with no room wraps onto the hidden second line, leaving
   the words. */
.save-ring__label {
  position: absolute;
  top: calc(100% + var(--space-6));
  right: -1px;
  z-index: var(--z-chrome);
  display: flex;
  box-sizing: border-box;
  width: max-content;
  max-width: min(32rem, var(--label-room, 32rem));
  padding: var(--space-6) var(--space-12);
  font: var(--type-tab);
  white-space: nowrap;
  pointer-events: none;
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-full);
  box-shadow: var(--elevation-2);
  opacity: 0;
  visibility: hidden;
  translate: 0 calc(-1 * var(--space-4));
  transition:
    opacity var(--duration-base) var(--ease-standard),
    translate var(--duration-slow) var(--ease-standard),
    visibility 0s linear var(--duration-base);
}

.save-ring--open .save-ring__label {
  pointer-events: auto;
  opacity: 1;
  visibility: visible;
  translate: 0 0;
  transition:
    opacity var(--duration-base) var(--ease-standard),
    translate var(--duration-slow) var(--ease-standard);
}

.save-ring__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-6);
  min-width: 0;
  height: 1lh;
  overflow: hidden;
}

.save-ring__text {
  font: var(--type-tab);
  color: var(--ink);
}

.save-ring__count {
  font: var(--type-meta-small);
  color: var(--muted);
  /* Too long for any line, it breaks on the hidden lines rather than running off the screen. */
  white-space: normal;
}

.save-ring__count--left-out {
  display: none;
}

.save-ring__described {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

:root[data-theme='contrast'] .save-ring__button,
:root[data-theme='contrast'] .save-ring__label {
  border: 2px solid var(--line-strong);
}

:root[data-theme='contrast'] .save-ring__button {
  color: var(--ink);
}

@keyframes save-ring-in {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
}

@keyframes save-ring-fade-in {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .save-ring {
    animation-name: save-ring-fade-in;
  }

  .save-ring__label,
  .save-ring--open .save-ring__label {
    translate: none;
  }
}
</style>
