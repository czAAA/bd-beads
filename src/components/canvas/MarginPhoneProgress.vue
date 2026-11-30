<script setup lang="ts">
import { computed, ref } from 'vue'
import { useFittingForm } from '../../composables/canvas/useFittingForm'
import type { RowPress } from '../../composables/project/useRowOps'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { rowProgressPosition, type SeenWay } from '../../domain/rowProgress'
import { useI18n } from '../../i18n/useI18n'
import RowProgressControls from './RowProgressControls.vue'
import { PHONE_STRIP_FITS, STRIP_FIT_PROPS, stripWidth, type StripFit } from './rowProgressFit'

// Row progress on a phone's expanded sheet (MarginSheet card, Expanded on a phone; ticket 1290): one line under the Tool
// pill upright, the rest of the pill's row sideways, giving up its track and then shortening its counter as room runs out.
const props = defineProps<{
  project: Project
  frame: FrameId
  rowHighlight?: boolean
  rowPress?: RowPress
  sideways: boolean
}>()

const emit = defineEmits<{
  'move-row': [delta: number]
  'reset-progress': []
  'set-row-direction': [way: SeenWay]
  'toggle-row-highlight': []
}>()

const { t, locale } = useI18n()
const way = computed(() => (props.sideways ? 'sideways' : 'upright'))
const rootEl = ref<HTMLElement>()
const size = useElementSize(rootEl)
const fitting = useFittingForm<`${'upright' | 'sideways'}:${StripFit}`>({
  forms: () => PHONE_STRIP_FITS[way.value].map((fit) => `${way.value}:${fit}` as const),
  room: () => size.width.value,
  measure: () => stripWidth(rootEl.value?.firstElementChild as HTMLElement | null | undefined),
  observed: () => [rootEl.value?.firstElementChild],
  labels: () => {
    const { current, total } = rowProgressPosition(props.project, props.frame)
    return JSON.stringify([locale.value, t.value.rowProgress, current, total])
  },
})
/** Where none fits, the strip stays at its least: its settings, Back a row and Row done are never dropped. */
const fit = computed(() => (fitting.value?.split(':')[1] as StripFit | undefined) ?? 'spare')

/** Row progress is one Tab stop, ←/→ along its controls (ADR 0075). */
const roving = useRovingFocus(rootEl, { axis: () => 'horizontal', managesTabIndex: true })
</script>

<template>
  <div ref="rootEl" class="margin-phone-progress" :data-form="fit" data-testid="margin-foot" @keydown="roving.onKeydown" @focusin="roving.onFocusin">
    <RowProgressControls
      :project="project"
      :frame="frame"
      :row-highlight="rowHighlight"
      :row-press="rowPress"
      v-bind="STRIP_FIT_PROPS[fit]"
      :phone="way"
      testid="margin-progress"
      @move-row="emit('move-row', $event)"
      @reset-progress="emit('reset-progress')"
      @set-row-direction="emit('set-row-direction', $event)"
      @toggle-row-highlight="emit('toggle-row-highlight')"
    />
  </div>
</template>

<style scoped>
.margin-phone-progress {
  display: flex;
  min-width: 0;
}
</style>
