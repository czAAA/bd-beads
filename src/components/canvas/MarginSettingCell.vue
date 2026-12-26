<script setup lang="ts">
import { computed, ref } from 'vue'
import { useChipPopover } from '../../composables/canvas/useChipPopover'
import { fillBlanks } from '../../domain/fillBlanks'
import type { SettingSpec } from '../../domain/settingSpec'
import { weaveSettingWords } from '../../i18n/settingWords'
import { useI18n } from '../../i18n/useI18n'
import SettingStepper from '../project/SettingStepper.vue'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import { settingTestid } from '../project/settingTestid'
import { useShellScope } from '../../composables/ui/shellScope'

const teleportTo = useShellScope().teleportTo

// Drawn from the setting's description, never named per Technique.
const props = defineProps<{
  setting: SettingSpec
  value: number
  /** Its reason while a pass is done and the setting is locked. */
  disabledBody?: string
  /** The popover opens under the chip, as on the expanded sheet's top line. */
  below?: boolean
}>()
const emit = defineEmits<{ set: [value: number] }>()

const { t } = useI18n()
const words = computed(() => weaveSettingWords(t.value, props.setting))
const testid = computed(() => settingTestid('margin', props.setting))
const short = computed(() => fillBlanks(words.value.short, { count: props.value }))

const rootEl = ref<HTMLElement>()
const popupEl = ref<HTMLElement>()
const { open, style, toggle } = useChipPopover(rootEl, popupEl, () => (props.below ? 'below' : 'above'))
</script>

<template>
  <span ref="rootEl" class="margin-setting" :data-testid="testid">
    <AppButton
      variant="text"
      class="margin-chip"
      :label="fillBlanks(t.frame.margin.changeSetting, { setting: words.label })"
      :aria-label="`${fillBlanks(t.frame.margin.changeSetting, { setting: words.label })}: ${short}`"
      :tooltip="{ body: words.body ?? '' }"
      :disabled="disabledBody !== undefined"
      :disabled-body="disabledBody"
      :expanded="open"
      aria-haspopup="dialog"
      :data-testid="`${testid}-edit`"
      @click="toggle"
    >
      <span :data-testid="`${testid}-short`">{{ short }}</span>
      <AppIcon name="pencil" :size="12" />
    </AppButton>
    <!-- In the app shell: inside the sheet's scale, Safari keeps a top-layer popup where it first showed. -->
    <Teleport v-if="open" :to="teleportTo">
      <div ref="popupEl" class="margin-setting__popover anchored-popup" popover="manual" :style="style" role="dialog" :aria-label="words.label" :data-testid="`${testid}-popover`">
        <SettingStepper :setting="setting" :model-value="value" :testid="`${testid}-stepper`" @update:model-value="emit('set', $event)" />
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.margin-setting {
  display: inline-flex;
}

.margin-setting__popover {
  position: fixed;
  z-index: var(--z-popover);
  box-sizing: border-box;
  padding: var(--space-12);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

:root[data-theme='contrast'] .margin-setting__popover {
  border-width: var(--border-emphasis);
  box-shadow: none;
}
</style>
