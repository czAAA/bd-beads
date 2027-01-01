<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId } from 'vue'
import { cssPx } from '../../composables/ui/cssPx'
import { cssZoomOf } from '../../composables/ui/cssZoom'
import { provideShellScope } from '../../composables/ui/shellScope'
import { useI18n } from '../../i18n/useI18n'
import { MARGIN_TOP } from '../../domain/margin'
import type { Project } from '../../domain/project'
import type { DemoSnapshot } from '../demoCopy'
import GhostPointer from './GhostPointer.vue'
import InsideShell from './InsideShell.vue'
import { DEMO_CUFF, DEMO_VIEW_MARGIN, demoLibrary } from './demoProjects'
import { createHand, ghostState, type Hand } from './hand'
import { watchOnly } from './watchOnly'

// The shell takes keys and presses only inside the box, and its panels, popovers and dialogs stay in it, so the page
// around it works as before. Starting afresh mounts a new shell on a fresh demo library.
const props = withDefaults(
  defineProps<{
    /** Its New Project opens the form. */
    form?: boolean
    /** An Article's own, open at the fit the editor gives it, in place of the demo library. */
    project?: () => Project
    /** None where the demo has the width already. */
    expand?: 'expand' | 'collapse'
    /** The Projects as this page shows them: an Article gives their Palettes its own colors. */
    prepare?: (projects: Project[]) => Project[]
  }>(),
  { project: undefined, expand: undefined, prepare: (projects: Project[]) => projects },
)
const emit = defineEmits<{
  toggleExpand: []
  /** Anywhere but Expand: it does nothing in the demo, so the page answers. */
  pressed: []
}>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
/** The one thing in the box a beader can press. */
const EXPAND = '.canvas-strip__expand'
// Every press in the box is the page's, never the shell's: none closes what the ghost opened.
// Its overlays go to this box by name: an Article may hold several demos.
const boxId = useId()
provideShellScope({ root: () => rootEl.value, teleportTo: `[data-shell-box="${boxId}"]`, pagesOwn: () => true })

/** Each fresh demo is a new shell, keyed by its session. */
const session = ref(0)
const shell = shallowRef<InstanceType<typeof InsideShell>>()
const library = computed(() => (void session.value, props.prepare(props.project ? [props.project()] : demoLibrary(t.value))))
const ghost = ghostState()

/** Only to watch: all of the box but Expand is inert, whatever the ghost opens in it. */
let stopWatchOnly: (() => void) | undefined
onMounted(() => (stopWatchOnly = rootEl.value && watchOnly(rootEl.value, EXPAND)))
onBeforeUnmount(() => stopWatchOnly?.())

/** The ghost's presses are the controls' own clicks, never trusted ones. */
function onClick(event: MouseEvent) {
  if (event.isTrusted && !(event.target instanceof Element && event.target.closest(EXPAND))) emit('pressed')
}

/** Before something the ghost opened took it. */
let focusBefore: HTMLElement | undefined

/** A panel the ghost opens may focus itself before the box makes it inert, so it lets go at once, which closes
 * nothing, and the focus goes back once the row is done. */
function onFocusIn(event: FocusEvent) {
  if (event.target instanceof Element && event.target.closest(EXPAND)) return
  const from = event.relatedTarget
  if (from instanceof HTMLElement && !rootEl.value?.contains(from)) focusBefore = from
  if (event.target instanceof HTMLElement) event.target.blur()
}

/** Unless the beader has put it somewhere since. */
function giveFocusBack(): void {
  const was = focusBefore
  focusBefore = undefined
  if (was?.isConnected && (!document.activeElement || document.activeElement === document.body)) was.focus({ preventScroll: true })
}

/** In ms. */
function cssMs(name: string): number {
  const value = rootEl.value ? getComputedStyle(rootEl.value).getPropertyValue(name).trim() : ''
  const amount = Number.parseFloat(value)
  return Number.isNaN(amount) ? 0 : value.endsWith('ms') ? amount : amount * 1000
}


/** A frame or two once it is mounted. */
async function settle(): Promise<void> {
  await nextTick()
  for (let frames = 0; frames < 60 && !shell.value?.wired.canvas.surfaceProbe.value; frames++) await new Promise((resolve) => requestAnimationFrame(resolve))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}

/** The cuff's margin sheet round its Frame, which stands at the view's middle: 5 beads above, and as many below, where
 * the sheet has 4. */
const SHEET_MARGIN_LINES = 2 * MARGIN_TOP

/** From the Frames' middle to the view's, along the piece, in beads: the Frames' middle lies between two beads of a
 * peyote line, and the bead under the view's middle is where a Starter's Frame is laid (it lands where the band was
 * only from the further of the two). */
const STARTER_ALONG = 0.75

/** The cuff's Frame and `DEMO_VIEW_MARGIN` beads either side across nine tenths of the area, its sheet clear of the
 * Tool pill. Set before anything is drawn, and again only when Expand or Collapse resizes the demo. The Canvas is
 * turned: rows run across. */
async function frameDrawings(): Promise<void> {
  if (props.project) return
  const canvas = shell.value?.wired.canvas
  const area = rootEl.value?.querySelector('[data-testid="app-drawing-area"]')?.getBoundingClientRect()
  if (!canvas || !area) return
  const pill = rootEl.value?.querySelector('[data-testid="tool-pill"]')?.getBoundingClientRect().height ?? 0
  // Measured on screen, which the Homepage's zoom draws larger; the view moves in the Canvas's own px.
  const zoom = cssZoomOf(rootEl.value)
  // The sheet lies round the view's middle, so it keeps clear of the pill below and as much room above.
  const room = area.height - 2 * (pill + 16 * zoom)
  const at = (row: number, column: number) => canvas.surfaceProbe.value?.beadOnScreen({ row, column })
  const last = { row: DEMO_CUFF.row + DEMO_CUFF.rows - 1, column: DEMO_CUFF.column + DEMO_CUFF.columns - 1 }
  const first = at(DEMO_CUFF.row, DEMO_CUFF.column)
  const opposite = at(last.row, last.column)
  if (first && opposite && opposite.x !== first.x && opposite.y !== first.y) {
    const along = Math.abs(opposite.x - first.x) / (DEMO_CUFF.rows - 1)
    const line = Math.abs(opposite.y - first.y) / (DEMO_CUFF.columns - 1)
    const wide = (area.width * 0.9) / ((DEMO_CUFF.rows + 2 * DEMO_VIEW_MARGIN) * along)
    const tall = room / ((DEMO_CUFF.columns + SHEET_MARGIN_LINES) * line)
    // No cap: the beads' step grows with the zoom, so the fit is the same zoom however often it is set. An area not
    // laid out yet leaves the view as it is.
    const fit = Math.min(wide, tall)
    if (Number.isFinite(fit) && fit > 0) canvas.canvasView.setZoom(canvas.canvasView.zoom * fit)
  }
  await settle()
  const corner = at(DEMO_CUFF.row, DEMO_CUFF.column)
  const far = at(last.row, last.column)
  if (!corner || !far) return
  // The Starter's ring is laid round the bead under the view's middle: a little along from the Frames', it is the band's.
  const along = ((far.x - corner.x) / (DEMO_CUFF.rows - 1)) * STARTER_ALONG
  canvas.canvasView.panBy((area.left + area.width / 2 - (corner.x + far.x) / 2 - along) / zoom, (area.top + area.height / 2 - (corner.y + far.y) / 2) / zoom)
}

async function fresh(): Promise<void> {
  ghost.shown = false
  session.value += 1
  await settle()
  await frameDrawings()
  await settle()
}

/** For the demo's new size, the editor otherwise as it is. */
async function refit(): Promise<void> {
  await settle()
  await frameDrawings()
  await settle()
}

/** As they are at the call; none before the demo has a Project. */
async function snapshot(): Promise<DemoSnapshot | undefined> {
  const canvas = shell.value?.wired.canvas
  const project = canvas?.activeProject.value
  if (!canvas || !project) return undefined
  const at = canvas.canvasView.visibleCentre()
  const view = at && { zoom: canvas.canvasView.zoom, at: { row: at.row, column: at.column } }
  const picture = project.referenceImage ? (await canvas.referenceImage.picturesOf([project.id])).get(project.id) : undefined
  return { project, ...(picture ? { picture } : {}), ...(view ? { view } : {}) }
}

function hand(instant: boolean, signal: AbortSignal): Hand {
  const wired = shell.value!.wired
  return createHand({
    root: rootEl.value!,
    shell: wired.shell,
    canvas: wired.canvas,
    ghost,
    instant,
    signal,
    moveMs: cssMs('--ghost-move'),
    rippleMs: cssMs('--ghost-ripple'),
    pauseMs: cssMs('--ghost-pause'),
    dragMs: cssMs('--ghost-drag'),
    dragHoldMs: cssMs('--ghost-drag-hold'),
    roomPx: cssPx(rootEl.value, '--ghost-room'),
    holdMs: cssMs('--hold-duration'),
  })
}

defineExpose({ fresh, refit, snapshot, hand, hideGhost: () => void (ghost.shown = false), giveFocusBack })
</script>

<template>
  <div
    ref="rootEl"
    class="inside-editor"
    :data-shell-box="boxId"
    role="region"
    :aria-label="t.homepage.inside.editor"
    data-testid="inside-editor"
    @focusin="onFocusIn"
    @click="onClick"
  >
    <InsideShell :key="session" ref="shell" :projects="library" :expand="expand" :form="form" @start-afresh="fresh" @toggle-expand="emit('toggleExpand')" />
    <GhostPointer :ghost="ghost" />
  </div>
</template>

<style scoped>
/* `contain` makes the box the room of its overlays' `fixed` place, and it clips them. */
.inside-editor {
  container: shell / inline-size;
  position: relative;
  contain: layout paint;
  transform: translate(0); /* Without it Safari leaves a scrolling panel in here blank. */
  overflow: hidden;
  overflow: clip;
  min-width: 0;
  min-height: 0;
  border-radius: var(--canvas-box-radius);
}
</style>
