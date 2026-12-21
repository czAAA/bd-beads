<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Component } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import { sizeCanvas } from '../components/canvas/surface/useSurfaceDrawing'
import { useElementSize } from '../composables/ui/useElementSize'
import { useMediaQuery } from '../composables/ui/useMediaQuery'
import { withLaidTurn } from '../domain/framePlacement'
import { firstFrameId } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { useI18n } from '../i18n/useI18n'
import { TourStopped, type Hand } from '../homepage/inside/hand'
import type InsideEditor from '../homepage/inside/InsideEditor.vue'
import { useInsideTour } from '../homepage/inside/useInsideTour'
import { renderProject } from '../rendering/projectRenderer'
import { useCanvasBackground } from '../theme/useCanvasBackground'
import { fillOrder, filledTo } from './demoFill'
import { demoProject } from './demoProject'
import { demoKind, demoRun } from './demos'
import { demoView } from './demoView'
import { useDemoPlayback } from './useDemoPlayback'

// An Article's demo (tickets 1397, 1417, 1424; Academy card, Demo): a body that
// is a Project filling in (a `.openbeads` file) or the homepage demo's editor run by the ghost hand (a `.demo.ts` file),
// on the homepage demo's own tour, with one bar under it: Pause and Open editor from here. `still` shows only the end. Only to watch: nothing reaches the library or Undo.
const props = defineProps<{
  /** The Article's slug, whose folder holds the demo's Project file. */
  slug: string
  /** The demo's name: its file is `<name>.openbeads` or `<name>.demo.ts`. */
  name: string
  /** Shows only its end: no Pause or Play. */
  still?: boolean
}>()
const emit = defineEmits<{
  /** Open editor from here: the editor on a copy of the demo's Project. */
  open: [project: Project]
}>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
const canvasEl = ref<HTMLCanvasElement>()

/** What its file beside the Article plays: a run, or else a Project (a demo with no file shows an empty figure, which its test fails). */
const kind = computed(() => (demoKind(props.slug, props.name) === 'run' ? 'run' : 'canvas'))

/** The demo's Project as its file holds it; none until it is read. */
const source = shallowRef<Project>()
onMounted(() => {
  if (kind.value !== 'canvas') return
  demoProject(props.slug, props.name).then(
    (read) => (source.value = read),
    // Not read (no network): the figure stays empty, Open editor from here off.
    () => undefined,
  )
})
/** The Project laid as every preview lays it (ticket 1186). */
const project = computed(() => source.value && withLaidTurn(source.value, undefined, firstFrameId(source.value)))
const order = computed(() => (project.value ? fillOrder(project.value) : []))

/** Whether any of it is on screen: it plays only then. */
const onScreen = ref(false)
let observer: IntersectionObserver | undefined
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    onScreen.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => (onScreen.value = !!entry?.isIntersecting))
  if (rootEl.value) observer.observe(rootEl.value)
})
onBeforeUnmount(() => observer?.disconnect())

const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
/** The design value `--academy-demo-step` in ms. */
function stepMs(): number {
  const value = rootEl.value ? getComputedStyle(rootEl.value).getPropertyValue('--academy-demo-step').trim() : ''
  const amount = Number.parseFloat(value)
  return Number.isNaN(amount) ? STEP_FALLBACK_MS : value.endsWith('ms') ? amount : amount * 1000
}
/** The step where the page has no style sheet (a component test). */
const STEP_FALLBACK_MS = 120
/** Only its end is shown: asked for, or with reduced motion. */
const endOnly = computed(() => props.still || reducedMotion.value)
const playback = useDemoPlayback({ total: () => order.value.length, stepMs, onScreen: () => onScreen.value, reducedMotion: () => endOnly.value })

/** The Project as the demo shows it now: its first beads filled. */
const shownProject = computed(() => project.value && filledTo(project.value, order.value, playback.filled.value))
const background = useCanvasBackground(() => shownProject.value)

/** The most a demo's Frame is enlarged: a small Frame stands in the middle at this zoom rather than fill the width. */
const MOST_ZOOM = 2
/** The room the column gives it: the figure itself is as wide as its Frame, so its width is not measured. */
const { width: columnWidth } = useElementSize(rootEl)
/** How much of its Margin sheet the Frame keeps round it, in screen px (Academy card, Bar under). */
const KEEP_PX = 8
/** The sheet at zoom 1. */
const unit = computed(() => project.value && demoView(project.value, 1).region)
const zoom = computed(() => (unit.value && columnWidth.value ? Math.min(MOST_ZOOM, columnWidth.value / unit.value.width) : 1))
const view = computed(() => project.value && demoView(project.value, zoom.value, KEEP_PX))

function draw(): void {
  const canvas = canvasEl.value
  if (!canvas || !shownProject.value || !view.value) return
  const { space, region } = view.value
  const pixelRatio = window.devicePixelRatio || 1
  sizeCanvas(canvas, region.width, region.height, pixelRatio)
  canvas.style.width = `${region.width}px`
  canvas.style.height = `${region.height}px`
  const context = canvas.getContext('2d')
  if (!context) return
  const frame = firstFrameId(shownProject.value)
  renderProject(context, { project: shownProject.value, space, region, zoom: zoom.value, pixelRatio, theme: background.projectTheme.value, frameTheme: background.frameTheme.value, rowMarks: false, layer: frame })
}
watch([shownProject, view, background.projectTheme, background.frameTheme], draw, { flush: 'post' })

// A run of the editor: the homepage demo's editor and the Article's script load only here, then the homepage demo's tour
// plays it as its one row: fresh, the hand's steps, a rest, again; with its end only (`endOnly`) applied at once.
const editor = shallowRef<InstanceType<typeof InsideEditor>>()
const editorView = shallowRef<Component>()
const script = shallowRef<(hand: Hand) => Promise<void>>()
onMounted(() => {
  if (kind.value !== 'run') return
  Promise.all([import('../homepage/inside/InsideEditor.vue'), demoRun(props.slug, props.name)]).then(
    ([view, run]) => ([editorView.value, script.value] = [view.default, run]),
    // Not arrived (no network): the box stays empty, Open editor from here off.
    () => undefined,
  )
})
const tour = useInsideTour({
  rows: [props.name],
  fresh: async () => editor.value?.fresh(),
  hand: (instant, signal) => editor.value!.hand(instant, signal),
  play: async (_, hand) => {
    await script.value!(hand)
    editor.value?.giveFocusBack()
  },
  hideGhost: () => editor.value?.hideGhost(),
  reducedMotion: () => endOnly.value,
  isStop: (error) => error instanceof TourStopped,
})
tour.follow(() => kind.value === 'run' && onScreen.value && !!editor.value && !!script.value)

/** Whether Pause shows Play: it is paused (a run), or it has ended (a fill). */
const stopped = computed(() => (kind.value === 'run' ? tour.paused.value : playback.paused.value || playback.ended.value))
function toggle(): void {
  if (kind.value !== 'run') playback.toggle()
  else if (tour.paused.value) tour.resume()
  else tour.pause()
}

/** Open editor from here: the Project as its file holds it, every bead, whatever the demo shows; for a run, the Project
 * on its editor as it is at the press. */
async function openFromHere(): Promise<void> {
  if (kind.value === 'run') {
    const taken = await editor.value?.snapshot()
    if (taken) emit('open', taken.project)
  } else if (source.value) emit('open', source.value)
}
const canOpen = computed(() => (kind.value === 'run' ? !!editor.value : !!source.value))
</script>

<template>
  <figure ref="rootEl" class="article-demo" :aria-label="t.academy.demo" data-testid="academy-demo">
    <div class="article-demo__box" :class="{ 'article-demo__box--editor': kind === 'run' }" data-testid="academy-demo-box">
      <div v-if="kind === 'run'" class="article-demo__body article-demo__body--editor" inert data-testid="academy-demo-body">
        <component :is="editorView" v-if="editorView" ref="editor" form />
      </div>
      <div v-else class="article-demo__body" inert :data-filled="playback.filled.value" data-testid="academy-demo-body">
        <canvas ref="canvasEl" aria-hidden="true" />
      </div>
      <!-- One bar as wide as the Frame. With reduced motion or {still} the demo shows its end and never plays, so it has
           nothing to pause. Each word keeps the width of the other, which its `data-other` holds. -->
      <div class="article-demo__bar" data-testid="academy-demo-bar">
        <AppButton v-if="!endOnly" variant="text" size="sm" data-testid="academy-demo-pause" @click="toggle">
          <span class="article-demo__word" :data-other="stopped ? t.academy.pause : t.academy.play">{{ stopped ? t.academy.play : t.academy.pause }}</span>
        </AppButton>
        <AppButton variant="text" size="sm" class="article-demo__open" :disabled="!canOpen" data-testid="academy-demo-open" @click="openFromHere">{{ t.academy.openFromHere }}</AppButton>
      </div>
    </div>
  </figure>
</template>

<style scoped>
/* The Academy card's Demo, Bar under: no card; the figure is as wide as its Frame (the editor's screen of a run, the
 * column's width) and centered; the Frame cropped to 8px of its Margin sheet with `radius-sm`; one bar of quiet text
 * buttons right under it, Pause on the left, Open editor from here on the right. */
.article-demo {
  display: flex;
  justify-content: center;
  margin: var(--space-16) 0;
}

.article-demo__box {
  display: flex;
  flex-direction: column;
  max-width: 100%;
}

.article-demo__box--editor {
  width: 100%;
}

.article-demo__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Stays on the right when Pause is not there (reduced motion, {still}). */
.article-demo__open {
  margin-left: auto;
}

.article-demo__bar :deep(.app-button--text) {
  /* The Academy card's Bar under: quiet text buttons, `muted`, 8px in; `surface` and `ink` on hover. */
  padding: 0 var(--space-8);
  color: var(--muted);
}

@media (hover: hover) {
  .article-demo__bar :deep(.app-button--text:hover:not([aria-disabled='true'])) {
    color: var(--ink);
    background: var(--surface);
  }
}

.article-demo__word {
  display: inline-grid;
}

.article-demo__word::after {
  content: attr(data-other);
  grid-area: 1 / 1;
  height: 0;
  visibility: hidden;
}

.article-demo__body {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: var(--radius-sm);
}

.article-demo__body--editor {
  display: block;
  position: relative;
  aspect-ratio: 4 / 3;
  min-height: 20rem;
}

.article-demo__body--editor :deep(.inside-editor) {
  width: 100%;
  height: 100%;
}

.article-demo__body canvas {
  display: block;
  max-width: 100%;
}
</style>
