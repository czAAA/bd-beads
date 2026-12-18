<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import { sizeCanvas } from '../components/canvas/surface/useSurfaceDrawing'
import { useElementSize } from '../composables/ui/useElementSize'
import { useMediaQuery } from '../composables/ui/useMediaQuery'
import { withLaidTurn } from '../domain/framePlacement'
import { firstFrameId } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { useI18n } from '../i18n/useI18n'
import { renderProject } from '../rendering/projectRenderer'
import { useCanvasBackground } from '../theme/useCanvasBackground'
import { fillOrder, filledTo } from './demoFill'
import { demoProject } from './demoProject'
import { demoView } from './demoView'
import { useDemoPlayback } from './useDemoPlayback'

// An Article's live demo (ticket 1397; Academy card, Live demo): the Demo chip and Pause, its Frame on its margin sheet
// drawn by the editor's renderer, filled a bead at a time, and Open editor from here. Only to watch, as What's inside's
// demo is: its body is inert, and nothing it does reaches the library, Palette, settings or Undo.
const props = defineProps<{
  /** The Article's slug, whose folder holds the demo's Project file. */
  slug: string
  /** The demo's name: its file is `<name>.openbeads`. */
  name: string
}>()
const emit = defineEmits<{
  /** Open editor from here: the editor on a copy of the demo's Project. */
  open: [project: Project]
}>()

const { t } = useI18n()
const rootEl = ref<HTMLElement>()
const bodyEl = ref<HTMLElement>()
const canvasEl = ref<HTMLCanvasElement>()

/** The demo's Project as its file holds it; none until it is read. */
const source = shallowRef<Project>()
onMounted(() =>
  demoProject(props.slug, props.name).then(
    (read) => (source.value = read),
    // Not read (no network): the figure stays empty, Open editor from here off.
    () => undefined,
  ),
)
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
const playback = useDemoPlayback({ total: () => order.value.length, stepMs, onScreen: () => onScreen.value, reducedMotion: () => reducedMotion.value })

/** The Project as the demo shows it now: its first beads filled. */
const shownProject = computed(() => project.value && filledTo(project.value, order.value, playback.filled.value))
const background = useCanvasBackground(() => shownProject.value)

/** The most a demo's Frame is enlarged: a small Frame stands in the middle at this zoom rather than fill the width. */
const MOST_ZOOM = 2
const { width: bodyWidth } = useElementSize(bodyEl)
/** The sheet at zoom 1. */
const unit = computed(() => project.value && demoView(project.value, 1).region)
const zoom = computed(() => (unit.value && bodyWidth.value ? Math.min(MOST_ZOOM, bodyWidth.value / unit.value.width) : 1))
const view = computed(() => project.value && demoView(project.value, zoom.value))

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

/** Open editor from here: the Project as its file holds it, every bead, whatever the demo shows. */
function openFromHere(): void {
  if (source.value) emit('open', source.value)
}
</script>

<template>
  <figure ref="rootEl" class="article-demo" data-testid="academy-demo">
    <div class="article-demo__head">
      <span class="article-demo__chip">{{ t.academy.demo }}</span>
      <!-- With reduced motion the demo shows its end and never plays, so it has nothing to pause. Each word keeps the
           width of the other, which its `data-other` holds. -->
      <AppButton v-if="!reducedMotion" size="sm" data-testid="academy-demo-pause" @click="playback.toggle">
        <span class="article-demo__word" :data-other="playback.paused.value || playback.ended.value ? t.academy.pause : t.academy.play">{{
          playback.paused.value || playback.ended.value ? t.academy.play : t.academy.pause
        }}</span>
      </AppButton>
    </div>
    <div ref="bodyEl" class="article-demo__body" inert :data-filled="playback.filled.value" data-testid="academy-demo-body">
      <canvas ref="canvasEl" aria-hidden="true" />
    </div>
    <div class="article-demo__foot">
      <AppButton size="sm" :disabled="!source" data-testid="academy-demo-open" @click="openFromHere">{{ t.academy.openFromHere }}</AppButton>
    </div>
  </figure>
</template>

<style scoped>
/* The Academy card's Live demo: a figure on `elevated`, 1px `line-strong`, `radius-lg`, 12px in; the Demo chip and
 * Pause in its head, the Frame in its body, Open editor from here (secondary) in its foot. */
.article-demo {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  margin: var(--space-16) 0;
  padding: var(--space-12);
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

.article-demo__head,
.article-demo__foot {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}

.article-demo__head {
  justify-content: space-between;
}

/* The demo's chip, as in What's inside's Canvas strip. */
.article-demo__chip {
  padding: var(--space-2) var(--space-8);
  font: var(--type-meta-small);
  color: var(--accent-strong);
  white-space: nowrap;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border-radius: var(--radius-full);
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
}

.article-demo__body canvas {
  display: block;
  max-width: 100%;
}
</style>
