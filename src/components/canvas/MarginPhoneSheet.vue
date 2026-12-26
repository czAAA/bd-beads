<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useShellScope } from '../../composables/ui/shellScope'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import FrameToolTiles from './FrameToolTiles.vue'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizeFact from './MarginSizeFact.vue'
import type { FrameToolItem } from './framePopoverTools'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  sideways: boolean
  /** Opened scrolled to Beads needed, which takes the focus. */
  atBeads?: boolean
  opener: () => HTMLElement | undefined
}>()

const emit = defineEmits<{ close: []; tool: [item: FrameToolItem] }>()

const teleportTo = useShellScope().teleportTo
const { t } = useI18n()
const canvas = useCanvasBackground(() => props.project)
/** With Name and size on the margin off, the sheet keeps the tools, Beads needed and Letters. */
const named = computed(() => canvas.margin.titleBlock.value && !!frameById(props.project, props.frame))
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)

const sheetEl = ref<HTMLElement>()
useOverlayLayer({
  isOpen: () => true,
  root: () => sheetEl.value,
  close: () => emit('close'),
  isOpener: (target) => props.opener()?.contains(target) ?? false,
})

const headEl = ref<HTMLElement>()
const beadsEl = ref<HTMLElement>()
onMounted(() => {
  const [sheet, head, beads] = [sheetEl.value, headEl.value, beadsEl.value]
  if (!props.atBeads || !sheet || !head || !beads) return sheet?.focus({ preventScroll: true })
  // Under the sticky head.
  sheet.scrollTop = beads.offsetTop - head.offsetHeight
  beads.focus({ preventScroll: true })
})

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
      <header ref="headEl" class="margin-phone-sheet__head">
        <h2 class="margin-phone-sheet__title">{{ t.frame.margin.frameTools }}</h2>
        <IconButton variant="plain" icon="close" :label="t.form.beadPicker.close" data-testid="margin-phone-sheet-close" @click="emit('close')" />
      </header>
      <div v-if="named" class="margin-phone-sheet__facts">
        <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['name']" />
        <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['maker']" />
        <MarginSizeFact :project="project" :frame="frame" :actions="actions" />
        <div class="margin-phone-sheet__pair">
          <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['technique']" />
          <MarginBeadCell v-if="bead" :bead="bead" @pick="actions.replaceBead" />
        </div>
      </div>
      <FrameToolTiles :items="items" :deps="deps" @tool="emit('tool', $event)" />
      <div ref="beadsEl" class="margin-phone-sheet__beads" tabindex="-1" data-testid="margin-phone-sheet-beads">
        <MarginBeadsNeeded :project="project" :frame="frame" :actions="actions" />
      </div>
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

.margin-phone-sheet {
  --margin-phone-sheet-foot: max(var(--space-12), env(safe-area-inset-bottom));
  --margin-phone-sheet-head: calc(var(--touch-target) + var(--space-4));
  --beads-table-ground: var(--elevated);
  --beads-table-top: var(--margin-phone-sheet-head);
  --beads-table-bottom: calc(-1 * var(--margin-phone-sheet-foot));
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
  padding: 0 max(var(--space-12), env(safe-area-inset-right)) var(--margin-phone-sheet-foot) max(var(--space-12), env(safe-area-inset-left));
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
  z-index: calc(var(--beads-table-layer) + 1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: var(--margin-phone-sheet-head);
  background: var(--elevated);
}

.margin-phone-sheet__title {
  margin: 0;
  font: var(--type-control);
}

.margin-phone-sheet__beads:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: calc(-1 * var(--focus-width));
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
