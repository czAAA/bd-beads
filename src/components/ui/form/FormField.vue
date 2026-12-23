<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, ref, useId } from 'vue'
import AppIcon from '../AppIcon.vue'
import { FORM_FIELD } from './formFieldContext'

/** `labelFor` names the control, a group takes `labelId` instead. */
const props = defineProps<{
  label: string
  labelFor?: string
  labelId?: string
  /** Shown right of the label. The `aside` slot overrides this with richer content in the same place. */
  aside?: string
  hint?: string
  error?: string
  errorTestid?: string
}>()

const hintId = useId()
const errorId = useId()
provide(FORM_FIELD, {
  controlId: () => props.labelFor,
  describedBy: () => [props.hint ? hintId : undefined, props.error ? errorId : undefined].filter(Boolean).join(' ') || undefined,
})

// An error still shown when its form is sent again is put in afresh, so a screen reader reads it again.
const root = ref<HTMLElement>()
const errorTurn = ref(0)
let form: HTMLFormElement | null = null
function onSubmit() {
  if (props.error) errorTurn.value++
}
onMounted(() => {
  form = root.value?.closest('form') ?? null
  form?.addEventListener('submit', onSubmit)
})
onBeforeUnmount(() => form?.removeEventListener('submit', onSubmit))
</script>

<template>
  <div ref="root" class="form-field">
    <div class="form-field__label-row">
      <label v-if="labelFor" :id="labelId" class="form-field__label" :for="labelFor">{{ label }}</label>
      <span v-else :id="labelId" class="form-field__label">{{ label }}</span>
      <span v-if="aside || $slots.aside" class="form-field__aside">
        <slot name="aside">{{ aside }}</slot>
      </span>
    </div>
    <slot />
    <p v-if="hint" :id="hintId" class="form-field__hint">{{ hint }}</p>
    <p v-if="error" :id="errorId" :key="errorTurn" class="form-field__error" role="alert" :data-testid="errorTestid">
      <AppIcon name="warning" :size="14" />
      <span>{{ error }}</span>
    </p>
    <slot name="after" />
  </div>
</template>

<style scoped>
.form-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
}

.form-field__label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-8);
}

/* Undoes the pill look of the global `label` rule. */
.form-field__label {
  display: block;
  margin: 0;
  padding: 0;
  font: var(--type-control);
  color: var(--ink);
  background: none;
  border-radius: 0;
}

.form-field__aside {
  font: var(--type-meta-small);
  color: var(--muted);
  text-transform: lowercase;
  white-space: nowrap;
}

.form-field__hint {
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

.form-field__error {
  display: flex;
  gap: var(--space-6);
  align-items: flex-start;
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--danger);
}

.form-field__error > .icon {
  margin-top: var(--space-2);
}
</style>
