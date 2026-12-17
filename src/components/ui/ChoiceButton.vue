<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppButton from './AppButton.vue'
import AppMenuItem from './AppMenuItem.vue'
import type { Choice } from './choice'
import InfoTooltipButton from './InfoTooltipButton.vue'
import MenuButton from './MenuButton.vue'

// The split button (ticket 1283; ConfirmDialogs card): one button that runs the answer picked, and past a hairline an
// arrow opening the menu of all of them. Picking one only puts it on the button; a second press runs it. An answer that
// can't be picked stays listed, disabled, with an info button saying how to enable it.
const props = defineProps<{
  choices: readonly Choice[]
  /** The answer on the button at first; the first one that can be picked otherwise. */
  defaultChoice?: string
}>()
const emit = defineEmits<{ choose: [id: string] }>()
const { t } = useI18n()

const picked = ref<string>()
const current = computed(() => {
  const enabled = props.choices.filter((choice) => !choice.disabled)
  return enabled.find((choice) => choice.id === picked.value) ?? enabled.find((choice) => choice.id === props.defaultChoice) ?? enabled[0]!
})
const variant = computed(() => (current.value.danger ? 'danger' : 'primary'))
</script>

<template>
  <span class="choice-button">
    <AppButton :variant="variant" class="choice-button__run" data-wrap-ok data-testid="confirm-modal-confirm" @click="emit('choose', current.id)">
      {{ current.label }}
    </AppButton>
    <MenuButton :label="t.form.moreOptions" :variant="variant" align="end" class="choice-button__more" data-testid="confirm-modal-more">
      <template #label><span class="choice-button__spoken">{{ t.form.moreOptions }}</span></template>
      <template v-for="choice in choices" :key="choice.id">
        <div v-if="choice.disabled && choice.help" class="choice-button__blocked" role="none">
          <AppMenuItem :chosen="false" disabled :data-testid="`confirm-modal-choice-${choice.id}`">{{ choice.label }}</AppMenuItem>
          <InfoTooltipButton role="menuitem" tabindex="-1" :label="choice.help.label" :body="choice.help.body" :data-testid="`confirm-modal-help-${choice.id}`" />
        </div>
        <AppMenuItem v-else :chosen="choice.id === current.id" :disabled="choice.disabled" :data-testid="`confirm-modal-choice-${choice.id}`" @select="picked = choice.id">
          {{ choice.label }}
        </AppMenuItem>
      </template>
    </MenuButton>
  </span>
</template>

<style scoped>
.choice-button {
  display: inline-flex;
  min-width: 0;
}

/* A long answer wraps inside the button rather than running out of the dialog. */
.choice-button__run {
  height: auto;
  min-height: var(--control-height);
  min-width: 0;
  white-space: normal;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.choice-button > :deep(.menu-button) {
  flex: none;
}

.choice-button :deep(.app-button.choice-button__more) {
  height: 100%;
  min-height: var(--control-height);
  gap: 0;
  padding: 0 var(--space-8);
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

/* The pipe between the two halves, in the fill's own label color. */
.choice-button :deep(.app-button--primary.choice-button__more) {
  border-left-color: var(--on-accent);
}

.choice-button :deep(.app-button--danger.choice-button__more) {
  border-left-color: var(--on-danger);
}

.choice-button__spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.choice-button__blocked {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding-right: var(--space-6);
}
</style>
