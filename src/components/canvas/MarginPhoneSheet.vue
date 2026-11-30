<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useShellScope } from '../../composables/ui/shellScope'
import type { FrameEdge } from '../../domain/frame'
import type { FrameSettings } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import FrameToolTiles from './FrameToolTiles.vue'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizeFact from './MarginSizeFact.vue'
import type { FrameToolItem } from './framePopoverTools'

// The Frame tools sheet of a phone's expanded view (MarginSheet card, Expanded on a phone; ticket 1290): the facts, the
// six tools as tiles and Beads needed, from the bottom upright and from the right sideways. It only asks.
const props = defineProps<{
  project: Project
  frame: FrameId
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  sideways: boolean
  /** The ··· button, which toggles the sheet itself. */
  opener: () => HTMLElement | undefined
}>()

const emit = defineEmits<{
  close: []
  tool: [item: FrameToolItem]
  rename: [name: string]
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'save-maker-name': [name: string]
  'replace-bead': [beadId: string]
  'set-letters': [on: boolean]
  step: [edge: FrameEdge, step: 1 | -1]
  resize: [columns: number, rows: number]
  'set-settings': [change: FrameSettings]
  'reset-progress': []
  'settle-settings': []
}>()

/** Where this shell's overlays go: the app shell, or the Homepage demo's own box (ticket 0797). */
const teleportTo = useShellScope().teleportTo
const { t } = useI18n()
const canvas = useCanvasBackground(() => props.project)
/** Name and size on the margin: off, the sheet keeps the tools, Beads needed and Letters. */
const named = computed(() => canvas.margin.titleBlock.value && !!frameById(props.project, props.frame))
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)

const sheetEl = ref<HTMLElement>()
useOverlayLayer({
  isOpen: () => true,
  root: () => sheetEl.value,
  close: () => emit('close'),
  isOpener: (target) => props.opener()?.contains(target) ?? false,
})

onMounted(() => sheetEl.value?.focus({ preventScroll: true }))

/** Tab stays in the sheet while it is open, as in a dialog. */
function onTab(event: KeyboardEvent) {
  const stops = [...(sheetEl.value?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]), [tabindex="0"]') ?? [])]
  const [first, last] = [stops[0], stops.at(-1)]
  const active = document.activeElement
  const wraps = event.shiftKey ? active === first || active === sheetEl.value : active === last
  if (!wraps) return
  event.preventDefault()
  ;(event.shiftKey ? last : first)?.focus({ preventScroll: true })
}
</script>

<template>
  <Teleport defer :to="teleportTo">
    <div class="margin-phone-scrim" data-testid="margin-phone-scrim" />
    <section
      ref="sheetEl"
      class="margin-phone-sheet"
      :class="{ 'margin-phone-sheet--side': sideways }"
      role="dialog"
      aria-modal="true"
      :aria-label="t.frame.margin.frameTools"
      tabindex="-1"
      data-testid="margin-phone-sheet"
      @keydown.tab="onTab"
    >
      <header class="margin-phone-sheet__head">
        <h2 class="margin-phone-sheet__title">{{ t.frame.margin.frameTools }}</h2>
        <IconButton variant="plain" icon="close" :label="t.form.beadPicker.close" data-testid="margin-phone-sheet-close" @click="emit('close')" />
      </header>
      <div v-if="named" class="margin-phone-sheet__facts">
        <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['name']" capped @rename="emit('rename', $event)" />
        <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['maker']" capped @save-maker-name="emit('save-maker-name', $event)" />
        <MarginSizeFact :project="project" :frame="frame" @step="(edge, step) => emit('step', edge, step)" @resize="(columns, rows) => emit('resize', columns, rows)" @set-settings="emit('set-settings', $event)" @reset-progress="emit('reset-progress')" @settle-settings="emit('settle-settings')" />
        <div class="margin-phone-sheet__pair">
          <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['technique']" capped @set-technique="emit('set-technique', $event)" @set-setting="(id, value) => emit('set-setting', id, value)" />
          <MarginBeadCell v-if="bead" :bead="bead" @pick="emit('replace-bead', $event)" />
        </div>
      </div>
      <FrameToolTiles :items="items" :deps="deps" @tool="emit('tool', $event)" />
      <MarginBeadsNeeded :project="project" :frame="frame" place="phone" @set-letters="emit('set-letters', $event)" />
    </section>
  </Teleport>
</template>

<style scoped>
.margin-phone-scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-popover);
  background: var(--scrim);
}

/* From the bottom, at most the screen less 53px; it scrolls. */
.margin-phone-sheet {
  --panel-item-height: var(--touch-target);
  --swatch-gap: var(--elevated);
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  box-sizing: border-box;
  max-height: calc(100% - var(--margin-phone-clear));
  overflow: hidden auto;
  overscroll-behavior: contain;
  padding: 0 max(var(--space-12), env(safe-area-inset-right)) max(var(--space-12), env(safe-area-inset-bottom)) max(var(--space-12), env(safe-area-inset-left));
  color: var(--ink);
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  box-shadow: var(--elevation-3);
  animation: margin-phone-sheet-up var(--duration-slow) var(--ease-standard);
}

.margin-phone-sheet > * {
  flex: none;
}

/* Sideways it comes from the right, full height. */
.margin-phone-sheet--side {
  top: 0;
  left: auto;
  width: calc(var(--margin-phone-sheet) + env(safe-area-inset-right));
  max-width: 100%;
  max-height: none;
  padding-left: var(--space-12);
  border-radius: var(--radius-xl) 0 0 var(--radius-xl);
  animation-name: margin-phone-sheet-in;
}

.margin-phone-sheet__head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: calc(var(--touch-target) + var(--space-4));
  background: var(--elevated);
}

.margin-phone-sheet__title {
  margin: 0;
  font: var(--type-control);
}

.margin-phone-sheet__facts {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.margin-phone-sheet__facts > * {
  justify-content: center;
  min-height: var(--touch-target);
}

.margin-phone-sheet__facts > :deep(.margin-identity) {
  justify-content: flex-start;
}

.margin-phone-sheet__pair {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  min-width: 0;
}

.margin-phone-sheet__facts > .margin-phone-sheet__pair {
  justify-content: flex-start;
}

.margin-phone-sheet__pair > * {
  min-width: 0;
}

@keyframes margin-phone-sheet-up {
  from {
    transform: translateY(100%);
  }
}

@keyframes margin-phone-sheet-in {
  from {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .margin-phone-sheet {
    animation: none;
  }
}
</style>
