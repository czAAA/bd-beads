<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import ConvertImageWizard from '../components/import/ConvertImageWizard.vue'
import { useConvertImageWizard } from '../composables/import/useConvertImageWizard'
import { useConvertStepInfo } from '../composables/import/useConvertStepInfo'
import { useDialogs } from '../composables/shell/useDialogs'
import type { ColorCatalog } from '../domain/colorCatalog'
import type { CreateProjectInput } from '../domain/createProject'
import type { DecodeImage } from '../domain/imageConversion'

// Convert image as the canvas box shows it (tickets 0756, 0896): the page in a box as tall as the screen, for a browser
// test that mounts it on its own. The wizard is made here as the flow's session makes it; Grid's Step info opens by itself
// only when `gridStepInfo` is set (ticket 1388).
const props = defineProps<{
  gridStepInfo?: boolean
  start: { draft: CreateProjectInput; file?: File }
  decodeImage: DecodeImage
  loadCatalog: (id: string) => Promise<ColorCatalog | undefined>
  readClipboardImage: () => Promise<File | undefined>
}>()

const wizard = useConvertImageWizard({ start: props.start.draft, decodeImage: props.decodeImage, loadCatalog: props.loadCatalog as (id: string) => Promise<ColorCatalog> })
if (props.start.file) void wizard.setFile(props.start.file)
const stepInfo = useConvertStepInfo({ dialogs: useDialogs(), session: shallowRef(wizard), gridStepInfoOff: ref(!props.gridStepInfo) })
</script>

<template>
  <div class="convert-page-host">
    <ConvertImageWizard :wizard="wizard" :step-info="stepInfo" :read-clipboard-image="readClipboardImage" />
  </div>
</template>

<style scoped>
.convert-page-host {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  height: 100dvh;
  background: var(--box);
}
</style>
