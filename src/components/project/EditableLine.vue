<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import CutText from '../ui/CutText.vue'
import FieldCounter from '../ui/form/FieldCounter.vue'
import TextField from '../ui/form/TextField.vue'
import { useShellScope } from '../../composables/ui/shellScope'
import { fillBlanks } from '../../domain/fillBlanks'

const teleportTo = useShellScope().teleportTo

// Saved at once, not part of Undo.
const props = defineProps<{
  label: string
  value: string
  editLabel: string
  editTooltip?: string
  /** Pressing it starts the edit. */
  emptyText?: string
  placeholder?: string
  maxlength: number
  requiredMessage?: string
  /** Empty means nothing is kept. */
  normalize: (raw: string) => string
  small?: boolean
  /** A chip on the margin sheet: no label, and the field floats over the sheet, since the chip is one row of text. */
  bare?: boolean
  /** The bare chip's field floats under it, not over it. */
  below?: boolean
  /** A chip's words before its value, as "by" before the maker's name. */
  prefix?: string
  suffix?: string
  fileName?: boolean
  /** A paper tag's name: no label, the pencil right after the value however long it is. */
  unlabelled?: boolean
  testid: string
}>()
const emit = defineEmits<{ save: [value: string] }>()

const { t } = useI18n()
const editing = ref(false)
const draft = ref('')
const refused = ref<'empty' | 'long'>()
const field = ref<InstanceType<typeof TextField>>()
const form = ref<HTMLFormElement>()
const rootEl = ref<HTMLElement>()
// Bare, the field floats in the top layer, so the margin sheet's scale never shrinks it, and sits in the app shell:
// inside the scale, Safari keeps it where it first showed (the top-left corner) and drops keys.
const anchored = useAnchoredPosition(rootEl, form, () => 'start', () => (props.below ? 'below' : 'above'))
const fieldId = useId()
const errorId = useId()
const tooLong = computed(() => draft.value.trim().length > props.maxlength)
const canSave = computed(() => draft.value === props.value || (!tooLong.value && (!props.requiredMessage || props.normalize(draft.value) !== '')))
const refusal = computed(() => (refused.value === 'long' ? fillBlanks(t.value.fields.tooLong, { max: props.maxlength }) : props.requiredMessage))

function start() {
  draft.value = props.value
  refused.value = undefined
  editing.value = true
  void nextTick(() => {
    if (props.bare) anchored.follow()
    // The person tapped to type, so the keyboard rises on a touch device too.
    field.value?.focus({ asked: true })
  })
}

/** On the pencil that opened the edit, or the line inviting a value, once the line shows again. */
function returnFocus() {
  void nextTick(() => {
    const id = props.testid
    const opener = rootEl.value?.querySelector<HTMLElement>(`[data-testid="${id}-edit"], [data-testid="${id}-add"], button[data-testid="${id}"]`)
    opener?.focus({ preventScroll: true })
  })
}

function save() {
  if (commit()) returnFocus()
}

function dismiss() {
  cancel()
  returnFocus()
}

/** False when the value is refused and the edit stays open. */
function commit(): boolean {
  // A value left as it was is kept whole, even one longer than the limit that came in with a file.
  if (draft.value === props.value) {
    cancel()
    return true
  }
  const next = props.normalize(draft.value)
  if (tooLong.value || (!next && props.requiredMessage)) {
    refused.value = tooLong.value ? 'long' : 'empty'
    return false
  }
  editing.value = false
  anchored.stop()
  if (next !== props.value) emit('save', next)
  return true
}

function cancel() {
  editing.value = false
  anchored.stop()
  refused.value = undefined
}

// A layer of its own while editing: Escape cancels, a press outside saves; focus then stays where the press put it.
useOverlayLayer({ isOpen: () => editing.value, root: () => form.value, close: dismiss, onOutsidePress: commit })
</script>

<template>
  <div ref="rootEl" class="editable-line" :class="{ 'editable-line--small': small, 'editable-line--bare': bare, 'editable-line--file': fileName, 'editable-line--unlabelled': unlabelled }" :data-testid="`${testid}-row`">
    <span v-if="!bare && !unlabelled" class="editable-line__label">{{ label }}</span>
    <div v-if="!editing" class="editable-line__body">
      <!-- The whole chip is the button, so what can be edited is plain to see. -->
      <AppButton
        v-if="bare"
        variant="text"
        class="margin-chip"
        :label="editLabel"
        :tooltip="{ body: editTooltip ?? '' }"
        :aria-label="value ? `${editLabel}: ${value}` : undefined"
        :data-testid="`${testid}-edit`"
        @click="start"
      >
        <span v-if="value" class="editable-line__words">
          <span v-if="prefix">{{ prefix }}</span>
          <span class="margin-chip__text" data-user-text :data-testid="testid">{{ value }}</span>
          <span v-if="suffix">{{ suffix }}</span>
        </span>
        <span v-else class="margin-chip__text margin-chip__empty" :data-testid="testid">{{ emptyText }}</span>
        <AppIcon name="pencil" :size="12" />
      </AppButton>
      <template v-else-if="value">
        <CutText class="editable-line__value" :text="value" :data-testid="testid" />
        <IconButton variant="plain" icon="pencil" :label="editLabel" :tooltip="{ body: editTooltip }" :data-testid="`${testid}-edit`" @click="start" />
      </template>
      <button v-else class="ui-control editable-line__empty" type="button" :data-testid="`${testid}-add`" @click="start">
        {{ emptyText }}
      </button>
    </div>
    <Teleport v-else :to="teleportTo" :disabled="!bare">
      <form
        ref="form"
        class="editable-line__form"
        :class="{ 'editable-line__form--bare anchored-popup': bare }"
        :popover="bare ? 'manual' : undefined"
        :style="bare ? anchored.style.value : undefined"
        :data-testid="`${testid}-form`"
        @submit.prevent="save"
      >
        <div class="editable-line__field">
          <TextField
            :id="fieldId"
            ref="field"
            v-model="draft"
            type="text"
            :maxlength="maxlength"
            :placeholder="placeholder"
            :invalid="!!refused"
            :aria-label="editLabel"
            :aria-describedby="refused ? errorId : undefined"
            :data-testid="`${testid}-input`"
            @input="refused = undefined"
          />
          <IconButton variant="plain" icon="check" :label="t.panels.project.save" tooltip :disabled="!canSave" :data-testid="`${testid}-save`" @click="save" />
          <IconButton variant="plain" icon="close" :label="t.panels.project.cancel" tooltip :data-testid="`${testid}-cancel`" @click="dismiss" />
        </div>
        <FieldCounter :length="draft.length" :max="maxlength" />
        <p v-if="refused" :id="errorId" class="editable-line__error" role="alert" :data-testid="`${testid}-error`">{{ refusal }}</p>
      </form>
    </Teleport>
  </div>
</template>

<style scoped>
.editable-line {
  display: flex;
  align-items: center;
  gap: 1ch;
  min-width: 0;
  min-height: var(--panel-item-height);
}

.editable-line:has(.editable-line__form) {
  align-items: flex-start;
}

.editable-line:has(.editable-line__form) .editable-line__label {
  padding-top: var(--space-4);
}

.editable-line__label {
  flex: none;
  font: var(--type-label);
  color: var(--muted);
}

.editable-line__body,
.editable-line__form {
  flex: 1 1 auto;
  min-width: 0;
}

.editable-line__body {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.editable-line :deep(.editable-line__value) {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font: var(--type-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editable-line--small :deep(.editable-line__value) {
  font: var(--type-control);
  color: var(--body);
}

.editable-line__empty {
  padding: 0;
  font: var(--type-control);
  color: var(--muted);
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.editable-line__empty:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.editable-line__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.editable-line__field {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.editable-line__field > :first-child {
  flex: 1 1 auto;
  min-width: 0;
}

.editable-line--unlabelled :deep(.cut-text),
.editable-line--unlabelled :deep(.editable-line__value) {
  flex: 0 1 auto;
}

.editable-line--file .editable-line__label {
  font: var(--type-meta-small);
}

.editable-line--file :deep(.editable-line__value) {
  font: var(--type-meta-small);
  color: var(--ink);
}

.editable-line--bare {
  position: relative;
  min-height: 0;
}

.editable-line--bare .editable-line__body,
.editable-line--bare :deep(.app-button-wrap) {
  min-width: 0;
  max-width: 100%;
}

.editable-line__words {
  display: flex;
  gap: var(--space-4);
  min-width: 0;
}

.editable-line__form--bare :deep(.icon-btn) {
  width: var(--margin-pencil);
  height: var(--margin-pencil);
  color: var(--body);
}

/* Far enough apart that Cancel's 44px hit area never lies over Save. */
@media (pointer: coarse) {
  .editable-line__form--bare .editable-line__field {
    gap: calc(var(--touch-target) - var(--margin-pencil));
  }
}

.editable-line__form--bare {
  z-index: var(--z-popover);
  box-sizing: border-box;
  width: var(--margin-edit-width);
  padding: var(--space-12);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

.editable-line__error {
  margin: 0;
  font: var(--type-body);
  color: var(--danger);
}
</style>
