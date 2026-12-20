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

/** Where this shell's popovers go: the app shell, or the Homepage demo's own box (ticket 0797). */
const teleportTo = useShellScope().teleportTo

// A line edited in place (ProjectPanel card): a label, the value (or a line inviting one) and a pencil that swaps in a
// TextField with Save, Cancel and a counter. Enter or a press outside saves, Escape cancels; a `required` line refuses
// empty, and none cuts a too-long value without a word (ticket 0854). Saved at once, not part of Undo.
const props = defineProps<{
  label: string
  value: string
  /** The pencil's name, and the field's. */
  editLabel: string
  editTooltip?: string
  /** What an empty optional line reads: pressing it starts the edit. */
  emptyText?: string
  placeholder?: string
  maxlength: number
  /** The text that follows a refused empty value. */
  requiredMessage?: string
  /** Cuts a typed value down to what is kept; empty means nothing. */
  normalize: (raw: string) => string
  /** The smaller line (the maker's name). */
  small?: boolean
  /** A chip on the margin sheet (tickets 0657, 1258): no label, the value or the empty text on a button with its pencil,
   * and the field floated over the sheet, since the chip is one row of text. */
  bare?: boolean
  /** A chip's words round its value, as "by" round the maker's name. */
  prefix?: string
  suffix?: string
  /** The Export panel's "Saves as" and "Name on exports" lines (tickets 1096, 1343): label and value both `meta-small`,
   * the value in `ink`, one line. */
  fileName?: boolean
  /** A paper tag's name (spec 1284): no label, the pencil right after the value however long it is. */
  unlabelled?: boolean
  testid: string
}>()
const emit = defineEmits<{ save: [value: string] }>()

const { t } = useI18n()
const editing = ref(false)
const draft = ref('')
/** Why the last Save was refused: empty where a value is required, or longer than the limit. */
const refused = ref<'empty' | 'long'>()
const field = ref<InstanceType<typeof TextField>>()
const form = ref<HTMLFormElement>()
const rootEl = ref<HTMLElement>()
// Bare, the field floats above its cell in the top layer, so the margin sheet's scale (ticket 0698) never shrinks it, and
// sits in the app shell: inside the scale, Safari keeps it where it first showed (the top-left corner) and drops keys.
const anchored = useAnchoredPosition(rootEl, form, () => 'start', () => 'above')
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
    // The person tapped to type, so the keyboard rises on a touch device too (ticket 520).
    field.value?.focus({ asked: true })
  })
}

/** Focus back on the pencil that opened the edit, or the line inviting a value (ticket 0939), once the line shows again. */
function returnFocus() {
  void nextTick(() => {
    const id = props.testid
    const opener = rootEl.value?.querySelector<HTMLElement>(`[data-testid="${id}-edit"], [data-testid="${id}-add"], button[data-testid="${id}"]`)
    opener?.focus({ preventScroll: true })
  })
}

/** Save from Enter or the Save button: the keyboard goes back to the line. */
function save() {
  if (commit()) returnFocus()
}

/** Cancel from Escape or the Cancel button: the keyboard goes back to the line. */
function dismiss() {
  cancel()
  returnFocus()
}

/** Ends the edit with what was typed; false when the value is refused and the edit stays open. */
function commit(): boolean {
  // A value left as it was is kept whole, even one longer than the limit that came in with a file (ticket 0854).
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

// While editing the line is a layer of its own (tickets 0685, 0854): Escape cancels, a press outside keeps what was
// typed, as Save does, in a panel as on the margin sheet; focus then stays where the press put it.
useOverlayLayer({ isOpen: () => editing.value, root: () => form.value, close: dismiss, onOutsidePress: commit })
</script>

<template>
  <div ref="rootEl" class="editable-line" :class="{ 'editable-line--small': small, 'editable-line--bare': bare, 'editable-line--file': fileName, 'editable-line--unlabelled': unlabelled }" :data-testid="`${testid}-row`">
    <span v-if="!bare && !unlabelled" class="editable-line__label">{{ label }}</span>
    <div v-if="!editing" class="editable-line__body">
      <!-- The whole chip is the button, so what can be edited is plain to see (ticket 1258). -->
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
  /* The value follows its own colon by one space; label and value share a centre line. */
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

/* A tag's name: the pencil stays with the words. */
.editable-line--unlabelled :deep(.cut-text),
.editable-line--unlabelled :deep(.editable-line__value) {
  flex: 0 1 auto;
}

/* The Export panel's lines (tickets 1096, 1343): the small type, the value cut on one line. */
.editable-line--file .editable-line__label {
  font: var(--type-meta-small);
}

.editable-line--file :deep(.editable-line__value) {
  font: var(--type-meta-small);
  color: var(--ink);
}

/* The margin sheet's chip (ticket 0657): one line; the field floats over the sheet above it, on the panel's own
 * surface. */
.editable-line--bare {
  position: relative;
  min-height: 0;
}

.editable-line--bare .editable-line__body,
.editable-line--bare :deep(.app-button-wrap) {
  min-width: 0;
  max-width: 100%;
}

/* The value with the words round it, a word's space apart. */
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

/* On touch each of these small buttons has a 44px hit area: far enough apart that Cancel's never lies over Save. */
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
