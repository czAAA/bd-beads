<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import type { RowPress } from '../../composables/project/useRowOps'
import { useI18n } from '../../i18n/useI18n'
import MenuButton from '../ui/MenuButton.vue'
import FramePopover from './FramePopover.vue'
import type { FrameToolItem } from './framePopoverTools'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { closingBeforeQuestions, type FrameActions } from './frameActions'

/** Always on the sheet, in the band's row or, where the sheet is bare, beside the Move bar. `asked` opens the
 * popover from elsewhere (the Frame stays toast's Open Frame). */
const props = defineProps<{
  project: Project
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  frame: FrameId
  actions: FrameActions
  asked?: boolean
  /** Where the popover was held when this button's predecessor on the sheet went: it opens there. */
  held?: Record<string, string>
  rowHighlight?: boolean
  rowPress?: RowPress
}>()
const emit = defineEmits<{
  opened: []
  /** The popover is kept at this place through a turn, or is closed. */
  held: [place: Record<string, string> | undefined]
}>()

const { t } = useI18n()
const replaceColor = useReplaceColor()
/** The Replace color strip its Beads needed opened: the popover stays over it, ending above. */
const replacing = computed(() => !!replacingFrom(replaceColor, { frame: props.frame }))
const menu = ref<InstanceType<typeof MenuButton>>()
watch(
  () => props.asked,
  async (asked) => {
    if (!asked) return
    await nextTick()
    menu.value?.show()
    emit('opened')
  },
  { immediate: true },
)

onMounted(async () => {
  const place = props.held
  if (!place) return
  await menu.value?.show()
  menu.value?.hold(place)
})

/** A tile closes the popover first; Rotate Frame keeps it open where it is. */
function onTool(item: FrameToolItem) {
  if (item.id === 'rotate') emit('held', menu.value?.hold())
  else menu.value?.close()
  item.run()
}

const popoverActions = computed(() => closingBeforeQuestions(props.actions, () => menu.value?.close()))
</script>

<template>
  <MenuButton
    ref="menu"
    variant="plain"
    class="margin-sheet__tool"
    icon="more"
    icon-only
    popover
    popover-width="min(var(--frame-popover-width), 100vw - 2 * var(--frame-panel-gap))"
    :floor="replacing ? replaceColor?.menuTop.value : undefined"
    :stays="replacing"
    :label="t.frame.margin.frameTools"
    align="end"
    :data-frame="frame"
    data-testid="margin-frame-tools"
    @close="emit('held', undefined)"
  >
    <FramePopover
      :project="project"
      :frame="frame"
      :actions="popoverActions"
      :items="items"
      :deps="deps"
      :row-highlight="rowHighlight"
      :row-press="rowPress"
      @tool="onTool"
    />
  </MenuButton>
</template>

<style scoped>
:deep(.menu-button__list.menu-button__list--popover) {
  padding: var(--space-4);
}
</style>
