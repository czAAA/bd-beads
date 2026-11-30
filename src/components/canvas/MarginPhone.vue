<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import type { RowPress } from '../../composables/project/useRowOps'
import { useElementSize } from '../../composables/ui/useElementSize'
import type { FrameEdge } from '../../domain/frame'
import { rotateFrameQuestion } from '../../domain/wovenLines'
import type { FrameSettings } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import type { Background, Project } from '../../domain/project'
import type { SeenWay } from '../../domain/rowProgress'
import type { Insets } from '../../domain/toolPill'
import type { Technique } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import type { PhoneLayout } from '../../rendering/expandedSheet'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginColorPopover from './MarginColorPopover.vue'
import MarginPhoneProgress from './MarginPhoneProgress.vue'
import MarginPhoneSheet from './MarginPhoneSheet.vue'
import { handBackExpandFocus } from './expandFocus'
import { insetsOf } from './insetsOf'
import type { FrameToolItem } from './framePopoverTools'
import { useFrameTools } from './frameTools'

// The expanded Frame on a phone (MarginSheet card, Expanded on a phone; ticket 1290): the pattern's window, Back to the
// Canvas and ···, Undo and Redo in its free corners, the Tool pill's place and Row progress along the foot. The facts,
// the tools and Beads needed are in the sheet behind ···.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  project: Project
  frame: FrameId
  layout: PhoneLayout
  rowHighlight?: boolean
  rowPress?: RowPress
  mirrorOnFrame?: boolean
  /** The Frame's settings popover is asked to open (ticket 1222): the sheet holds it. */
  popoverAsked?: boolean
  canUndo?: boolean
  canRedo?: boolean
  /** The Tool pill's width as it measured itself: sideways, Row progress takes the rest of its row. */
  pillWidth?: number
}>()

const emit = defineEmits<{
  mirror: []
  rotate: []
  'toggle-edit': []
  remove: []
  'toggle-expand': []
  undo: []
  redo: []
  'move-row': [delta: number]
  'reset-progress': []
  'set-row-direction': [way: SeenWay]
  'toggle-row-highlight': []
  rename: [name: string]
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'save-maker-name': [name: string]
  'replace-bead': [beadId: string]
  'set-letters': [on: boolean]
  step: [edge: FrameEdge, step: 1 | -1]
  resize: [columns: number, rows: number]
  'set-settings': [change: FrameSettings]
  'set-background': [background: Background]
  'settle-settings': []
  'popover-opened': []
  export: [opener: 'margin-frame-tools']
  /** What the corners and the foot take from each side of the drawing area (`chrome`), and the box the Tool pill stands
   * in (`round`). */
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

const sheetOpen = ref(false)
const colorOpen = ref(false)
function closeSheet() {
  if (!sheetOpen.value) return
  sheetOpen.value = false
  moreButton()?.focus({ preventScroll: true })
}

const tools = useFrameTools(() => props.project, () => props.frame, {
  mirrorOn: () => !!props.mirrorOnFrame,
  run: {
    mirror: () => emit('mirror'),
    rotate: () => emit('rotate'),
    edit: () => emit('toggle-edit'),
    export: () => emit('export', 'margin-frame-tools'),
    color: () => (colorOpen.value = true),
    remove: () => emit('remove'),
  },
})
/** As the ··· popover's tiles do: a Rotate with no question leaves the sheet, every other tile closes it first. */
function onTool(item: FrameToolItem) {
  if (item.id !== 'rotate' || rotateFrameQuestion(props.project, props.frame)) closeSheet()
  item.run()
}
/** The question comes up with the sheet gone (StackingOrder card). */
function onResetProgress() {
  closeSheet()
  emit('reset-progress')
}
/** So does Replace bead?, once the picker that asked has handed its focus back. */
async function onReplaceBead(beadId: string) {
  await nextTick()
  closeSheet()
  emit('replace-bead', beadId)
}

watch(
  () => props.popoverAsked,
  (asked) => {
    if (!asked) return
    sheetOpen.value = true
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
/** The right corner's buttons: in a column ··· stands first, in a row it ends it. */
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
      <IconButton variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="emit('toggle-expand')" />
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
          @click="sheetOpen = !sheetOpen"
        />
        <IconButton v-else-if="button === 'undo'" variant="plain" :action="undo" :deps="deps" data-testid="margin-phone-undo" @click="emit('undo')" />
        <IconButton v-else variant="plain" :action="redo" :deps="deps" data-testid="margin-phone-redo" @click="emit('redo')" />
      </template>
    </div>
    <div ref="windowEl" class="margin-phone__window" data-testid="margin-rails-window" />
    <div class="margin-phone__foot">
      <!-- The Tool pill's place: paper, so no bead lies under the pill. Sideways the pill's row is the whole foot. -->
      <div ref="pillRowEl" class="margin-phone__pill" />
      <MarginPhoneProgress
        class="margin-phone__progress"
        :project="project"
        :frame="frame"
        :row-highlight="rowHighlight"
        :row-press="rowPress"
        :sideways="layout.sideways"
        @move-row="emit('move-row', $event)"
        @reset-progress="emit('reset-progress')"
        @set-row-direction="emit('set-row-direction', $event)"
        @toggle-row-highlight="emit('toggle-row-highlight')"
      />
    </div>
    <MarginPhoneSheet
      v-if="sheetOpen"
      :project="project"
      :frame="frame"
      :items="tools.items.value"
      :deps="deps"
      :sideways="layout.sideways"
      :opener="moreButton"
      @close="closeSheet"
      @tool="onTool"
      @rename="emit('rename', $event)"
      @set-technique="emit('set-technique', $event)"
      @set-setting="(id, value) => emit('set-setting', id, value)"
      @save-maker-name="emit('save-maker-name', $event)"
      @replace-bead="onReplaceBead"
      @set-letters="emit('set-letters', $event)"
      @step="(edge, step) => emit('step', edge, step)"
      @resize="(columns, rows) => emit('resize', columns, rows)"
      @set-settings="emit('set-settings', $event)"
      @reset-progress="onResetProgress"
      @settle-settings="emit('settle-settings')"
    />
    <MarginColorPopover v-if="colorOpen" :project="project" :frame="frame" :anchor="moreButton()" @set-background="emit('set-background', $event)" @close="colorOpen = false" />
  </div>
</template>

<style scoped>
/* The paper runs to the drawing area's edges. Its corners and foot are opaque, so the rows scroll under them; the window
 * between lets every press through to the beads. */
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

/* The row's empty middle is paper too. */
.margin-phone--row::before {
  content: '';
  grid-area: top;
  background: var(--margin-fill);
  pointer-events: auto;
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

.margin-phone--sideways .margin-phone__pill {
  grid-area: 1 / 1 / 2 / -1;
}

.margin-phone--sideways .margin-phone__progress {
  grid-area: 1 / 2;
}
</style>
