<script setup lang="ts">
import { computed } from 'vue'
import { useFrameSettings } from '../../composables/canvas/useFrameSettings'
import type { FrameId } from '../../domain/grid'
import { frameById } from '../../domain/layerRecord'
import { MAX_MAKER_NAME } from '../../domain/makerName'
import type { Project } from '../../domain/project'
import { techniqueName } from '../../i18n/techniqueName'
import { useI18n } from '../../i18n/useI18n'
import EditableLine from '../project/EditableLine.vue'
import PanelPicker from '../shell/PanelPicker.vue'
import MarginSettingCell from './MarginSettingCell.vue'
import { frameNameLine } from './marginFrameName'
import type { IdentityPart } from './marginForms'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'rename' | 'setTechnique' | 'setSetting' | 'saveMakerName'>
  /** Each cut with an ellipsis before its pencil leaves. */
  only: readonly IdentityPart[]
  below?: boolean
}>()

const { t } = useI18n()

const name = computed(() => frameById(props.project, props.frame)?.name)
const nameLine = computed(() => frameNameLine(t.value, name.value))

/** Once a pass is done a Technique change asks first. */
const { weave, settings, techniques } = useFrameSettings(() => props.project, () => props.frame)
const technique = computed(() => weave.value.technique)
const options = computed(() => techniques.value.map((value) => ({ value, label: techniqueName(t.value, value) })))

/** "by {maker}", in the order of the language. */
const makerLine = computed(() => {
  const [prefix = '', suffix = ''] = t.value.print.byMaker.split('{maker}')
  return {
    bare: true,
    prefix: prefix.trim(),
    suffix: suffix.trim(),
    label: t.value.panels.project.makerLabel,
    value: props.project.makerName ?? '',
    editLabel: t.value.panels.project.changeMaker,
    emptyText: t.value.saveBox.yourName,
    placeholder: t.value.saveBox.yourName,
    maxlength: MAX_MAKER_NAME,
    normalize: (raw: string) => raw.trim(),
    testid: 'margin-maker',
  }
})

const shows = (part: IdentityPart) => props.only.includes(part)
</script>

<template>
  <div class="margin-identity" data-testid="margin-identity">
    <div v-if="shows('name')" class="margin-identity__name">
      <EditableLine v-bind="nameLine" :below="below" @save="actions.rename" />
    </div>
    <template v-if="shows('technique')">
      <PanelPicker
        class="margin-identity__part"
        bare
        in-shell
        chip-icon="pencil"
        :model-value="technique"
        :label="t.frame.margin.changeTechnique"
        :options="options"
        data-testid="margin-technique-picker"
        @update:model-value="actions.setTechnique"
      />
      <MarginSettingCell
        v-for="{ setting, value, disabledBody } in settings"
        :key="setting.id"
        class="margin-identity__part"
        :setting="setting"
        :value="value"
        :disabled-body="disabledBody"
        :below="below"
        @set="actions.setSetting(setting.id, $event)"
      />
    </template>
    <div v-if="shows('maker')" class="margin-identity__part">
      <EditableLine v-bind="makerLine" :below="below" @save="actions.saveMakerName" />
    </div>
  </div>
</template>

<style scoped>
.margin-identity {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  white-space: nowrap;
}

/* One line, the name and "by {maker}" giving way; every pencil stays. */
.margin-identity__name {
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
  max-width: min(100%, var(--margin-edit-width));
}

.margin-identity__name :deep(button.margin-chip) {
  font: var(--margin-title-name);
}

/* Outranks the picker's own, which never shrinks. */
.margin-identity .margin-identity__part {
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
}

.margin-identity :deep(.panel-picker) {
  min-height: 0;
  padding: 0;
}
</style>
