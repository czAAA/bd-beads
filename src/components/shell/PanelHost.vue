<script setup lang="ts">
import { computed } from 'vue'
import AppPanel from './AppPanel.vue'
import { PANELS, type PanelId } from './panels'
import { useI18n } from '../../i18n/useI18n'
import type { Region } from '../../rendering/surfaceView'

// Adding a panel is a descriptor in panels.ts and its content here or in AppPanels.
const props = defineProps<{
  open: PanelId | null
  /** So Menu and Project share one host that stays mounted while they swap. */
  only: readonly PanelId[]
  /** By test id, when not its descriptor's: Export from the margin sheet. */
  anchor?: string
  /** A press on the canvas leaves the panel open. */
  keepsCanvas?: boolean
}>()
const emit = defineEmits<{ close: []; placed: [box: Region] }>()

const { t } = useI18n()
const panel = computed(() => (props.open && props.only.includes(props.open) ? PANELS[props.open] : undefined))
</script>

<template>
  <AppPanel
    v-if="panel"
    :title="panel.title(t)"
    :anchor="anchor ?? panel.anchor"
    :menu="panel.menu"
    :skips-fields="panel.skipsFields"
    :width="panel.width"
    :align="panel.align"
    :keeps-canvas="keepsCanvas"
    @close="emit('close')"
    @placed="emit('placed', $event)"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </AppPanel>
</template>
