<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'
import { cssPx } from '../../composables/ui/cssPx'
import { useElementSize } from '../../composables/ui/useElementSize'
import { findBead } from '../../domain/beads'
import { FIRST_CONVERT_CHOICES } from '../../domain/convertChoices'
import { loupeCone } from '../../domain/convertLoupe'
import { GRID_DEMO_BEAD, gridDemoProject } from '../../domain/gridDemo'
import { firstFrameId } from '../../domain/layerRecord'
import { frameWeave } from '../../domain/layerWeave'
import { beadCell, beadRoundness, describeWeave } from '../../domain/weave'
import { LIGHT_THEME } from '../../rendering/beadLook'
import { cellSizePx } from '../../rendering/cellSize'
import { drawConvertGrid } from '../../rendering/convertGrid'
import type { HandleId } from '../../rendering/frameHandles'
import { renderProject } from '../../rendering/projectRenderer'
import { spaceOf } from '../../rendering/space'
import { useResolvedTheme } from '../../theme/useResolvedTheme'
import AppHandle from '../ui/AppHandle.vue'

// A box of Grid's Step info demo (ConvertImage card, Step info, 3C; ticket 1388): the sample strip by the Project renderer,
// the stage's cell and loupe on a bead, the whole grid as the editor's tiles. `play` runs it once in CSS; `loupe` and
// `whole` are its two stills, for reduced motion. Decorative.
defineProps<{ look: 'play' | 'loupe' | 'whole' }>()

type Corner = Extract<HandleId, `${'top' | 'bottom'}-${'left' | 'right'}`>
const CORNERS: readonly Corner[] = ['top-left', 'top-right', 'bottom-right', 'bottom-left']

const boxEl = ref<HTMLElement>()
const stripEl = ref<HTMLCanvasElement>()
const gridEl = ref<HTMLCanvasElement>()
const lensEl = ref<HTMLCanvasElement>()
const { width, height } = useElementSize(boxEl)
const theme = useResolvedTheme()

const project = gridDemoProject()
const frame = firstFrameId(project)
const space = spaceOf(project, false, frame)
const weave = frameWeave(project, frame)
const cell = beadCell(findBead(FIRST_CONVERT_CHOICES.beadId), weave.technique)
const bead = cellSizePx(weave.technique, cell)
const roundness = beadRoundness(weave.technique, cell)
const described = describeWeave(weave)
/** The bead the cell settles on, in the strip's own px. */
const target = {
  x: GRID_DEMO_BEAD.column * bead.width + described.rowOffset(GRID_DEMO_BEAD.row, bead.width),
  y: GRID_DEMO_BEAD.row * bead.height + described.columnOffset(GRID_DEMO_BEAD.column, bead.height),
}

/** How much bigger than the bead the cell arrives (3C: "half again too big"), and how far off it, up and left, in beads. */
const ARRIVES_GROWN = 1.5
const ARRIVES_OFF = { x: 0.3, y: 0.25 }
/** How far right of the bead the lens stands, a share of the box's width (3C), so its cone runs aside the strip. */
const LENS_ASIDE = 0.3

const px = (name: string, fallback: number) => cssPx(boxEl.value, name) || fallback
type Rect = { x: number; y: number; width: number; height: number }

/** Where everything stands in the box's px: the strip across it, the bead, the cell's start, the lens under the strip. */
const layout = computed(() => {
  const box = { width: width.value, height: height.value }
  if (box.width === 0 || box.height === 0) return undefined
  const scale = box.width / space.extent.width
  const strip = { top: px('--space-10', 10), height: space.extent.height * scale }
  const goal: Rect = { x: target.x * scale, y: target.y * scale, width: bead.width * scale, height: bead.height * scale }
  const grown = (ARRIVES_GROWN - 1) / 2
  const start: Rect = {
    x: goal.x - goal.width * (grown + ARRIVES_OFF.x),
    y: goal.y - goal.height * (grown + ARRIVES_OFF.y),
    width: goal.width * ARRIVES_GROWN,
    height: goal.height * ARRIVES_GROWN,
  }
  const middle = { x: goal.x + goal.width / 2, y: goal.y + goal.height / 2 }
  const gap = px('--space-12', 12)
  const size = Math.max(0, Math.min(box.height - strip.top - strip.height - gap - px('--space-8', 8), px('--step-info-loupe-max', 160)))
  const inner = size - 2 * px('--space-4', 4)
  const centre = { x: Math.min(middle.x + LENS_ASIDE * box.width, box.width - size / 2 - gap), y: strip.top + strip.height + gap + size / 2 }
  // The bead's longer side the stage's share of the lens.
  const zoom = (inner * (px('--convert-loupe-fill', 30) / 100)) / Math.max(goal.width, goal.height)
  const inLens = (rect: Rect): Rect => ({ x: inner / 2 + (rect.x - middle.x) * zoom, y: inner / 2 + (rect.y - middle.y) * zoom, width: rect.width * zoom, height: rect.height * zoom })
  const onBox = { ...goal, y: goal.y + strip.top }
  return { box, scale, strip, goal, start, middle, size, inner, centre, zoom, lensGoal: inLens(goal), lensStart: inLens(start), cone: loupeCone(centre, size / 2, onBox) }
})

const rectVars = (from: Rect, to: Rect, radius: number) => ({
  '--from-x': `${from.x}px`,
  '--from-y': `${from.y}px`,
  '--from-w': `${from.width}px`,
  '--from-h': `${from.height}px`,
  '--to-x': `${to.x}px`,
  '--to-y': `${to.y}px`,
  '--to-w': `${to.width}px`,
  '--to-h': `${to.height}px`,
  borderRadius: `${radius * Math.min(to.width, to.height)}px`,
})
const stripCell = computed(() => layout.value && rectVars(layout.value.start, layout.value.goal, roundness))
const lensCell = computed(() => layout.value && rectVars(layout.value.lensStart, layout.value.lensGoal, roundness))
const boxVars = computed(() => {
  const at = layout.value
  if (!at) return {}
  return {
    '--strip-top': `${at.strip.top}px`,
    '--strip-height': `${at.strip.height}px`,
    '--strip-drop': `${(at.box.height - at.strip.height) / 2 - at.strip.top}px`,
    '--bead-x': `${at.middle.x}px`,
    '--bead-y': `${at.middle.y + at.strip.top}px`,
    '--lens-x': `${at.centre.x - at.size / 2}px`,
    '--lens-y': `${at.centre.y - at.size / 2}px`,
    '--lens': `${at.size}px`,
  }
})
const conePoints = computed(() => layout.value?.cone?.map((point) => `${point.x},${point.y}`).join(' '))
const cornerAt = (corner: Corner) => ({ left: corner.endsWith('left') ? '0' : '100%', top: corner.startsWith('top') ? '0' : '100%' })

/** A canvas sized to `width` × `height` CSS px at the screen's density, drawn on in CSS px. */
function fitted(canvas: HTMLCanvasElement, w: number, h: number) {
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round(w * ratio))
  canvas.height = Math.max(1, Math.round(h * ratio))
  return { context: canvas.getContext('2d'), ratio }
}

watchPostEffect(() => {
  const at = layout.value
  // Read so a change of theme draws the grid again in its colors.
  void theme.value
  if (!at || !stripEl.value || !gridEl.value || !lensEl.value) return
  const { width: w } = at.box
  const h = at.strip.height
  const strip = fitted(stripEl.value, w, h)
  // The picture of beads, in light whatever the app's theme, as the stage's beads are.
  if (strip.context) renderProject(strip.context, { project, space, region: { x: 0, y: 0, width: w, height: h }, zoom: at.scale, pixelRatio: strip.ratio, theme: LIGHT_THEME, rowMarks: false })

  const grid = fitted(gridEl.value, w, h)
  if (grid.context && typeof DOMMatrix !== 'undefined') {
    grid.context.setTransform(grid.ratio, 0, 0, grid.ratio, 0, 0)
    // The strip is the whole picture: no margin beads past it.
    grid.context.beginPath()
    grid.context.rect(0, 0, w, h)
    grid.context.clip()
    const value = (name: string, fallback: string) => getComputedStyle(boxEl.value!).getPropertyValue(name).trim() || fallback
    drawConvertGrid(grid.context, {
      weave,
      cell: { width: bead.width * at.scale, height: bead.height * at.scale },
      offset: { x: 0, y: 0 },
      columns: space.columns,
      rows: space.rows,
      roundness,
      pixelRatio: grid.ratio,
      colors: { canvas: value('--canvas', '#ffffff'), ink: value('--ink', '#000000'), gapAlpha: px('--convert-grid-gap-alpha', 90) / 100, edgeAlpha: px('--convert-grid-edge-alpha', 70) / 100 },
      edge: px('--convert-grid-edge', 1.5),
    })
  }

  const lens = fitted(lensEl.value, at.inner, at.inner)
  if (lens.context) {
    lens.context.setTransform(lens.ratio, 0, 0, lens.ratio, 0, 0)
    const { zoom, middle, inner } = at
    lens.context.drawImage(stripEl.value, inner / 2 - middle.x * zoom, inner / 2 - middle.y * zoom, w * zoom, h * zoom)
  }
})
</script>

<template>
  <div ref="boxEl" class="grid-demo" :class="`grid-demo--${look}`" :style="boxVars" data-testid="convert-grid-demo" :data-look="look">
    <div class="grid-demo__scene" aria-hidden="true" inert>
      <div class="grid-demo__strip">
        <canvas ref="stripEl" class="grid-demo__fill" />
        <canvas ref="gridEl" class="grid-demo__fill grid-demo__grid" />
        <div v-if="stripCell" class="grid-demo__cell" :style="stripCell">
          <AppHandle v-for="corner in CORNERS" :key="corner" :place="corner" class="grid-demo__corner" :style="cornerAt(corner)" tabindex="-1" />
        </div>
      </div>
      <div class="grid-demo__loupe">
        <svg v-if="conePoints && layout?.cone" class="grid-demo__cone">
          <polygon :points="conePoints" />
          <line :x1="layout.cone[0]!.x" :y1="layout.cone[0]!.y" :x2="layout.cone[1]!.x" :y2="layout.cone[1]!.y" />
          <line :x1="layout.cone.at(-1)!.x" :y1="layout.cone.at(-1)!.y" :x2="layout.cone.at(-2)!.x" :y2="layout.cone.at(-2)!.y" />
        </svg>
        <div class="grid-demo__lens">
          <div class="grid-demo__glass">
            <canvas ref="lensEl" class="grid-demo__lens-picture" />
            <div v-if="lensCell" class="grid-demo__cell grid-demo__cell--lens" :style="lensCell">
              <AppHandle v-for="corner in CORNERS" :key="corner" :place="corner" class="grid-demo__corner" :style="cornerAt(corner)" tabindex="-1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid-demo {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 6;
  background: var(--surface);
  border-radius: var(--radius-md);
}

/* The two stills stand side by side, each a box of its own. */
.grid-demo--loupe,
.grid-demo--whole {
  aspect-ratio: 4 / 3;
}

.grid-demo__scene,
.grid-demo__loupe {
  position: absolute;
  inset: 0;
}

.grid-demo__strip {
  position: absolute;
  top: var(--strip-top);
  left: 0;
  width: 100%;
  height: var(--strip-height);
}

.grid-demo__fill {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.grid-demo__grid {
  opacity: 0;
}

/* The stage's cell: an `accent-2` outline with its corner brackets. */
.grid-demo__cell {
  position: absolute;
  top: var(--to-y);
  left: var(--to-x);
  width: var(--to-w);
  height: var(--to-h);
  outline: var(--convert-grid-cell-line) solid var(--accent-2);
  outline-offset: calc(var(--convert-grid-cell-line) / -2);
}

.grid-demo__corner {
  --handle-color: var(--accent-2);
}

.grid-demo__loupe {
  transform-origin: var(--bead-x) var(--bead-y);
}

/* The lens and cone as the stage draws them (ConvertGridLoupe). */
.grid-demo__cone {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.grid-demo__cone polygon {
  fill: color-mix(in srgb, var(--ink) var(--convert-loupe-cone-alpha), transparent);
}

.grid-demo__cone line {
  stroke: var(--line-strong);
  stroke-width: 1px;
}

.grid-demo__lens {
  position: absolute;
  top: var(--lens-y);
  left: var(--lens-x);
  width: var(--lens);
  height: var(--lens);
}

.grid-demo__glass {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: var(--box);
  border: var(--space-4) solid var(--canvas);
  border-radius: var(--radius-full);
  outline: 1px solid var(--line-strong);
  box-shadow: var(--elevation-3);
}

.grid-demo__lens-picture {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-full);
}

/* The full example: the strip in the middle under the whole grid, the loupe gone. */
.grid-demo--whole .grid-demo__strip {
  transform: translateY(var(--strip-drop));
}

.grid-demo--whole .grid-demo__grid {
  opacity: 1;
}

.grid-demo--whole .grid-demo__loupe {
  visibility: hidden;
}

/* Played once, one thing moving at a time (interaction-and-motion.md): the cell arrives, settles on the bead, the
 * loupe shrinks into it, the strip moves to the middle, the whole grid fades in and rests. */
.grid-demo--play {
  --settle-at: calc(var(--duration-base) + var(--step-info-pause));
  --loupe-at: calc(var(--settle-at) + var(--step-info-settle) + var(--step-info-look));
  --strip-at: calc(var(--loupe-at) + var(--duration-slow));
  --grid-at: calc(var(--strip-at) + var(--duration-slow) + var(--step-info-beat));
}

.grid-demo--play .grid-demo__cell {
  animation:
    grid-demo-arrive var(--duration-base) var(--ease-out) both,
    grid-demo-settle var(--step-info-settle) var(--ease-out) var(--settle-at) both;
}

.grid-demo--play .grid-demo__loupe {
  animation: grid-demo-loupe-out var(--duration-slow) var(--ease-in) var(--loupe-at) both;
}

.grid-demo--play .grid-demo__strip {
  animation: grid-demo-strip-down var(--duration-slow) var(--ease-standard) var(--strip-at) both;
}

.grid-demo--play .grid-demo__grid {
  animation: grid-demo-grid-in var(--step-info-grid-in) var(--ease-standard) var(--grid-at) both;
}

@keyframes grid-demo-arrive {
  from {
    opacity: 0;
  }
}

@keyframes grid-demo-settle {
  from {
    top: var(--from-y);
    left: var(--from-x);
    width: var(--from-w);
    height: var(--from-h);
  }
}

@keyframes grid-demo-loupe-out {
  to {
    opacity: 0;
    transform: scale(0.2);
  }
}

@keyframes grid-demo-strip-down {
  to {
    transform: translateY(var(--strip-drop));
  }
}

@keyframes grid-demo-grid-in {
  to {
    opacity: 1;
  }
}
</style>
