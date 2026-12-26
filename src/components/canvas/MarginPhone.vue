<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import type { RowPress } from '../../composables/project/useRowOps'
import { useElementSize } from '../../composables/ui/useElementSize'
import type { FrameId } from '../../domain/grid'
import { frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { Insets } from '../../domain/toolPill'
import { useI18n } from '../../i18n/useI18n'
import type { PhoneLayout } from '../../rendering/expandedSheet'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginColorPopover from './MarginColorPopover.vue'
import MarginPhoneLegend from './MarginPhoneLegend.vue'
import MarginPhoneProgress from './MarginPhoneProgress.vue'
import MarginPhoneSheet from './MarginPhoneSheet.vue'
import { handBackExpandFocus } from './expandFocus'
import { insetsOf } from './insetsOf'
import type { FrameToolItem } from './framePopoverTools'
import { useFrameTools } from './frameTools'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { closingBeforeQuestions, type FrameActions } from './frameActions'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  layout: PhoneLayout
  rowHighlight?: boolean
  rowPress?: RowPress
  mirrorOnFrame?: boolean
  /** The Frame's settings popover is asked to open: the sheet behind ··· holds it. */
  popoverAsked?: boolean
  canUndo?: boolean
  canRedo?: boolean
  /** As it measured itself: sideways, Row progress takes the rest of its row. */
  pillWidth?: number
}>()

const emit = defineEmits<{
  undo: []
  redo: []
  'popover-opened': []
  /** What the corners and the foot take from each side of the drawing area (`chrome`), and the box the Tool pill
   * stands in (`round`). */
  measured: [chrome: Insets, round: Insets]
}>()

const { t } = useI18n()
const canvas = useCanvasBackground(() => props.project)
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame, canUndo: () => !!props.canUndo, canRedo: () => !!props.canRedo }))
const undo = controlAction('undo')
const redo = controlAction('redo')

const rootEl = ref<HTMLElement>()
const windowEl = ref<HTMLElement>()
const pillRowEl = ref<HTMLElement>()
const moreButton = () => rootEl.value?.querySelector<HTMLElement>('[data-testid="margin-frame-tools"]') ?? undefined

/** Set while the Frame tools sheet is open: what opened it, a color of the line, else ···. */
const sheet = ref<{ from?: HTMLElement; atBeads?: boolean }>()
const sheetOpen = computed(() => !!sheet.value)
/** What opened the sheet last, which a color replaced meanwhile may have taken off the line. */
let openedFrom: HTMLElement | undefined
const opener = () => (openedFrom?.isConnected ? openedFrom : moreButton())
function openSheet(from?: HTMLElement) {
  openedFrom = from
  sheet.value = { from, atBeads: !!from }
}
function toggleSheet() {
  if (sheet.value) sheet.value = undefined
  else openSheet()
}
const colorOpen = ref(false)
function closeSheet() {
  if (!sheet.value) return
  sheet.value = undefined
  opener()?.focus({ preventScroll: true })
}

const name = computed(() => (canvas.margin.titleBlock.value ? frameById(props.project, props.frame)?.name : undefined))

/** The Replace color strip needs the beads in sight, so the sheet that opened it goes; the focus comes back to what
 * opened the sheet. */
const replaceColor = useReplaceColor()
watch(() => replacingFrom(replaceColor, { frame: props.frame }), async (open) => {
  sheet.value = undefined
  if (open) return
  await nextTick()
  if (document.activeElement === document.body) opener()?.focus({ preventScroll: true })
})

const tools = useFrameTools(() => props.project, () => props.frame, {
  mirrorOn: () => !!props.mirrorOnFrame,
  actions: () => props.actions,
  openExport: () => props.actions.openExport('margin-frame-tools'),
  openColor: () => (colorOpen.value = true),
})
/** Rotate leaves the sheet open, every other tile closes it first. */
function onTool(item: FrameToolItem) {
  if (item.id !== 'rotate') closeSheet()
  item.run()
}
const sheetActions = computed(() => closingBeforeQuestions(props.actions, closeSheet))

watch(
  () => props.popoverAsked,
  (asked) => {
    if (!asked) return
    openSheet()
    emit('popover-opened')
  },
  { immediate: true },
)

const rootSize = useElementSize(rootEl)
const windowSize = useElementSize(windowEl)
watch(
  [rootSize.width, rootSize.height, windowSize.width, windowSize.height, () => props.layout.sideways, () => props.layout.bar],
  () => {
    const [root, window, pill] = [rootEl.value, windowEl.value, pillRowEl.value]
    if (!root || !window || !pill || !window.offsetWidth) return
    emit('measured', insetsOf(root, window), insetsOf(root, pill))
  },
  { flush: 'post' },
)

const style = computed(() => {
  const margin = canvas.projectTheme.value.margin
  return { '--margin-fill': margin.fill, '--margin-line': margin.line, '--margin-edge': margin.edge, '--pill-width': `${props.pillWidth ?? 0}px` }
})
const corner = computed(() => (props.layout.bar === 'sides' ? (['more', 'undo', 'redo'] as const) : (['undo', 'redo', 'more'] as const)))

// The press that expanded the Frame took its button with it: the focus goes on to Back to the Canvas, and back.
onMounted(() => {
  if (document.activeElement === document.body) rootEl.value?.querySelector<HTMLElement>('[data-testid="margin-expand-frame"]')?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  if (rootEl.value?.contains(document.activeElement)) handBackExpandFocus(props.frame)
})
</script>

<template>
  <div ref="rootEl" class="margin-phone" :class="[`margin-phone--${layout.sideways ? 'sideways' : 'upright'}`, `margin-phone--${layout.bar}`]" :style="style" :data-frame="frame" data-testid="margin-phone">
    <div class="margin-phone__back">
      <IconButton variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="actions.toggleExpand()" />
    </div>
    <div class="margin-phone__buttons">
      <template v-for="button in corner" :key="button">
        <IconButton
          v-if="button === 'more'"
          variant="plain"
          icon="more"
          :label="t.frame.margin.frameTools"
          tooltip
          aria-haspopup="dialog"
          :expanded="sheetOpen"
          :data-frame="frame"
          data-testid="margin-frame-tools"
          @click="toggleSheet"
        />
        <IconButton v-else-if="button === 'undo'" variant="plain" :action="undo" :deps="deps" data-testid="margin-phone-undo" @click="emit('undo')" />
        <IconButton v-else variant="plain" :action="redo" :deps="deps" data-testid="margin-phone-redo" @click="emit('redo')" />
      </template>
    </div>
    <!-- Paper, so the rows scroll under the top row. -->
    <div v-if="layout.bar === 'row'" class="margin-phone__top">
      <span v-if="name" class="margin-phone__name" data-testid="margin-phone-name">{{ name }}</span>
    </div>
    <div ref="windowEl" class="margin-phone__window" data-testid="margin-expanded-window" />
    <div class="margin-phone__foot">
      <MarginPhoneLegend class="margin-phone__legend" :project="project" :frame="frame" @open="openSheet" />
      <!-- Paper, so no bead lies under the pill. -->
      <div ref="pillRowEl" class="margin-phone__pill" />
      <MarginPhoneProgress
        class="margin-phone__progress"
        :project="project"
        :frame="frame"
        :actions="actions"
        :row-highlight="rowHighlight"
        :row-press="rowPress"
        :sideways="layout.sideways"
      />
    </div>
    <MarginPhoneSheet
      v-if="sheet"
      :project="project"
      :frame="frame"
      :actions="sheetActions"
      :items="tools.items.value"
      :deps="deps"
      :sideways="layout.sideways"
      :at-beads="sheet.atBeads"
      :opener="opener"
      @close="closeSheet"
      @tool="onTool"
    />
    <MarginColorPopover v-if="colorOpen" :project="project" :frame="frame" :actions="actions" :anchor="moreButton()" @close="colorOpen = false" />
  </div>
</template>

<style scoped>
/* The corners and foot are opaque, so the rows scroll under them; the window between lets every press through to the
   beads. */
.margin-phone {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: var(--margin-phone-gutter) minmax(0, 1fr) var(--margin-phone-gutter);
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas:
    'back window buttons'
    'foot foot foot';
  overflow: hidden;
  color: var(--ink);
  pointer-events: none;
}

.margin-phone--row {
  grid-template-columns: var(--margin-phone-gutter) minmax(0, 1fr) auto;
  grid-template-rows: var(--margin-phone-gutter) minmax(0, 1fr) auto;
  grid-template-areas:
    'back top buttons'
    'window window window'
    'foot foot foot';
}

.margin-phone__top {
  display: flex;
  grid-area: top;
  align-items: center;
  min-width: 0;
  padding-inline: var(--space-4);
  background: var(--margin-fill);
  pointer-events: auto;
}

.margin-phone__name {
  min-width: 0;
  overflow: hidden;
  font: var(--type-control);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.margin-phone__back,
.margin-phone__buttons,
.margin-phone__foot {
  min-width: 0;
  min-height: 0;
  background: var(--margin-fill);
  pointer-events: auto;
}

.margin-phone__back {
  grid-area: back;
}

.margin-phone__buttons {
  display: flex;
  flex-direction: column;
  grid-area: buttons;
}

.margin-phone--row .margin-phone__buttons {
  flex-direction: row;
}

.margin-phone__back :deep(.icon-btn),
.margin-phone__buttons :deep(.icon-btn) {
  width: var(--margin-phone-gutter);
  height: var(--margin-phone-gutter);
  border-radius: var(--radius-md);
}

.margin-phone__window {
  grid-area: window;
  min-width: 0;
  min-height: 0;
}

.margin-phone__foot {
  display: grid;
  grid-area: foot;
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--space-4);
  padding: var(--space-2) var(--space-6);
}

.margin-phone__pill {
  height: calc(var(--pill-thickness) + 2px);
}

/* Sideways the pill's row is the whole foot, Row progress in what the pill leaves of it. */
.margin-phone--sideways .margin-phone__foot {
  grid-template-columns: var(--pill-width) minmax(0, 1fr);
  column-gap: var(--space-6);
  align-items: center;
  padding-block: var(--space-4);
}

.margin-phone--sideways .margin-phone__legend {
  grid-area: 1 / 1 / 2 / -1;
}

.margin-phone--sideways .margin-phone__pill {
  grid-area: 2 / 1 / 3 / -1;
}

.margin-phone--sideways .margin-phone__progress {
  grid-area: 2 / 2;
}
</style>
