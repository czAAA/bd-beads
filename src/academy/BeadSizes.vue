<script setup lang="ts">
import { computed } from 'vue'
import { beadLabel, findBead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { FILL_OFFSET, hatching, overshoots, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'

// The shapes a Project's Bead can have, all at one scale from the Bead data: each from the side, its hole running left to
// right, and from its end. Orange is the Article's bead, threaded; the last figure lays it over a TOHO 11/0.
const { t, locale } = useI18n()

/** px per mm: a Delica 11/0 comes out as every other Drawing's (`DELICA_BOX`). */
const SCALE = 29
/** Its middle, in every figure, and the room above for the marks and below for the length's arrow. */
const MIDDLE = 46
const HEIGHT = 112
const ARROW_GAP = 11
const HEAD = 4
const NEEDLE_LENGTH = 94
const ROUNDNESS = { square: 7, seed: 2.7, circle: 2 }

type Corners = keyof typeof ROUNDNESS

interface Side { x: number; width: number; height: number; corners: Corners; role: 'this' | 'other'; seed: number }

/** A box with its corners rounded as much as the bead's are, clockwise from the top's middle. */
function shape(x: number, width: number, height: number, corners: Corners, points = 20): Point[] {
  const power = 2 / ROUNDNESS[corners]
  const bend = (part: number) => Math.sign(part) * Math.abs(part) ** power
  return Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * 2 * Math.PI
    return { x: x + (width / 2) * bend(Math.sin(angle)), y: MIDDLE - (height / 2) * bend(Math.cos(angle)) }
  })
}

function body({ x, width, height, corners, role, seed }: Side) {
  const outline = shape(x, width, height, corners)
  const [right, bottom] = [x + width / 2, MIDDLE + height / 2]
  return {
    role,
    fill: smoothPath(outline, true),
    hatching: hatching(x, bottom - 11, bottom - 4, seed + 1),
    gloss: wobblyLine([{ x: x - width * 0.22, y: MIDDLE - height * 0.36 }, { x: x - width * 0.1, y: MIDDLE - height * 0.39 }, { x: x + width * 0.04, y: MIDDLE - height * 0.395 }], seed + 2, 0.3),
    outline: sketchOutline(outline, seed + 3),
    // A round bead has no corner to run past.
    over: corners === 'square' ? overshoots([[{ x, y: bottom }, { x: right - 6, y: bottom }], [{ x: right, y: MIDDLE }, { x: right, y: MIDDLE - height / 2 + 6 }], [{ x, y: MIDDLE - height / 2 }, { x: x - width / 2 + 6, y: MIDDLE - height / 2 }]], seed + 4) : [],
  }
}

/** `turned`, the cube's hole is a diamond. */
function hole(x: number, across: number, turned: boolean, seed: number): string {
  const half = across * 0.2
  const corners = [{ x, y: MIDDLE - half }, { x: x + half, y: MIDDLE }, { x, y: MIDDLE + half }, { x: x - half, y: MIDDLE }]
  return turned ? `M${corners.map((corner) => `${corner.x} ${corner.y}`).join('L')}Z` : smoothPath(shape(x, half * 2, half * 2, 'circle', 10).map((point, at) => ({ x: point.x + ((seed + at) % 3) * 0.2, y: point.y })), true)
}

/** Both ways between two points, a head at each. */
function arrow(from: Point, to: Point, seed: number): string {
  const flat = from.y === to.y
  const head = ({ x, y }: Point, way: number) => (flat ? `M${x + way * HEAD} ${y - HEAD}L${x} ${y}L${x + way * HEAD} ${y + HEAD}` : `M${x - HEAD} ${y + way * HEAD}L${x} ${y}L${x + HEAD} ${y + way * HEAD}`)
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  return wobblyLine([from, middle, to], seed, 0.4) + head(from, 1) + head(to, -1)
}

const measure = (mm: number) => `${mm.toLocaleString(locale.value)} ${t.value.form.unitMm}`

function needle(eye: number) {
  const at = (along: number, y: number): Point => ({ x: eye + along * NEEDLE_LENGTH, y: MIDDLE + y })
  const outline = [at(1, 0), at(0.7, -2.4), at(0.3, -3), at(0.06, -3.4), at(-0.02, 0), at(0.06, 3.4), at(0.3, 3), at(0.7, 2.4)]
  return {
    fill: smoothPath(outline, true),
    outline: sketchOutline(outline, 12),
    eye: wobblyLine([at(0.05, -1.2), { x: eye + 0.05 * NEEDLE_LENGTH + 4, y: MIDDLE }, at(0.05, 1.2)], 13, 0.3),
    tail: wobblyLine([at(0.05, 0), at(-0.02, 1.5), at(-0.12, 6), at(-0.3, 10)], 16, 0.4),
  }
}

/** The side view and the end view, their sizes beside them. */
function figure(id: string, side: Corners, chosen = false) {
  const bead = findBead(id)!
  const [length, across] = [bead.widthMm * SCALE, bead.heightMm * SCALE]
  const role = chosen ? 'this' : 'other'
  const seed = 40 + bead.id.length * 10
  const x = (chosen ? 30 : 8) + length / 2
  const right = x + length / 2
  // The thread's bare run, then the needle, before the end view.
  const eye = right + 40
  const endX = (chosen ? eye + NEEDLE_LENGTH + 22 : right + 22) + across / 2
  const under = MIDDLE + across / 2 + ARROW_GAP
  const beside = endX + across / 2 + ARROW_GAP
  return {
    id,
    name: beadLabel(bead),
    width: beside + 48,
    bodies: [body({ x, width: length, height: across, corners: side, role, seed }), body({ x: endX, width: across, height: across, corners: side === 'square' && !chosen ? 'square' : 'circle', role, seed: seed + 5 })],
    ring: chosen ? sketchOutline(shape(x, length + 8, across + 8, side), 84) : undefined,
    holes: [hole(endX, across, side === 'square' && !chosen, seed)],
    thread: chosen ? wobblyLine([{ x: 2, y: MIDDLE + 6 }, { x: x - length / 2, y: MIDDLE }, { x: right, y: MIDDLE + 1 }, { x: eye, y: MIDDLE }], 11, 0.8) : undefined,
    stubs: chosen ? [`M${x - length / 2} ${MIDDLE}h6`, `M${right} ${MIDDLE}h-6`] : [],
    needle: chosen ? needle(eye) : undefined,
    arrows: [arrow({ x: x - length / 2, y: under }, { x: right, y: under }, seed + 8), arrow({ x: beside, y: MIDDLE - across / 2 }, { x: beside, y: MIDDLE + across / 2 }, seed + 9)],
    sizes: [{ x, y: under + 17, text: measure(bead.widthMm), anchor: 'middle' as const }, { x: beside + 7, y: MIDDLE + 4, text: measure(bead.heightMm), anchor: 'start' as const }],
  }
}

/** The chosen bead over the round one, from the side and from the end, on one middle. */
function together(chosenId: string, otherId: string) {
  const [chosen, other] = [findBead(chosenId)!, findBead(otherId)!]
  const x = 8 + (other.widthMm * SCALE) / 2
  const endX = x + (other.widthMm * SCALE) / 2 + 22 + (other.heightMm * SCALE) / 2
  return {
    id: 'together',
    name: `${chosen.brand.name} + ${other.brand.name} ${chosen.size}`,
    width: endX + (other.heightMm * SCALE) / 2 + 8,
    bodies: [
      body({ x, width: other.widthMm * SCALE, height: other.heightMm * SCALE, corners: 'seed', role: 'other', seed: 201 }),
      body({ x, width: chosen.widthMm * SCALE, height: chosen.heightMm * SCALE, corners: 'square', role: 'this', seed: 211 }),
      body({ x: endX, width: other.heightMm * SCALE, height: other.heightMm * SCALE, corners: 'circle', role: 'other', seed: 221 }),
      body({ x: endX, width: chosen.heightMm * SCALE, height: chosen.heightMm * SCALE, corners: 'circle', role: 'this', seed: 231 }),
    ],
    ring: undefined,
    holes: [hole(endX, chosen.heightMm * SCALE, false, 3)],
    thread: undefined,
    stubs: [],
    needle: undefined,
    arrows: [],
    sizes: [],
  }
}

const figures = computed(() => [
  figure('miyuki/delica/11-0', 'square', true),
  figure('miyuki/round/11-0', 'seed'),
  figure('toho/round/11-0', 'seed'),
  figure('toho/cube/1.5mm', 'square'),
  together('miyuki/delica/11-0', 'toho/round/11-0'),
])
</script>

<template>
  <div class="bead-sizes">
    <figure v-for="bead in figures" :key="bead.id" class="bead-sizes__bead" :data-bead="bead.id">
      <svg :viewBox="`0 0 ${bead.width} ${HEIGHT}`" :width="bead.width" :height="HEIGHT" aria-hidden="true" focusable="false">
        <path v-if="bead.thread" class="bead-sizes__thread" :d="bead.thread" />
        <path v-if="bead.ring" class="bead-sizes__ring" :d="bead.ring" />
        <g v-for="(part, at) in bead.bodies" :key="at" :class="`bead-sizes__body--${part.role}`">
          <path class="bead-sizes__fill" :d="part.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
          <path class="bead-sizes__hatching" :d="part.hatching" />
          <path class="bead-sizes__gloss" :d="part.gloss" />
          <path class="bead-sizes__line" :d="part.outline" />
          <path v-for="(line, over) in part.over" :key="over" class="bead-sizes__line" :d="line" />
        </g>
        <path v-for="(line, at) in bead.holes" :key="`hole-${at}`" class="bead-sizes__hole" :d="line" />
        <path v-for="(line, at) in bead.stubs" :key="`stub-${at}`" class="bead-sizes__thread" :d="line" />
        <template v-if="bead.needle">
          <path class="bead-sizes__thread" :d="bead.needle.tail" />
          <path class="bead-sizes__needle" :d="bead.needle.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
          <path class="bead-sizes__line" :d="bead.needle.eye" />
          <path class="bead-sizes__line" :d="bead.needle.outline" />
        </template>
        <path v-for="(line, at) in bead.arrows" :key="`arrow-${at}`" class="bead-sizes__arrow" :d="line" />
        <text v-for="(size, at) in bead.sizes" :key="`size-${at}`" class="bead-sizes__size" :x="size.x" :y="size.y" :text-anchor="size.anchor">{{ size.text }}</text>
      </svg>
      <figcaption>{{ bead.name }}</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.bead-sizes {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-24) var(--space-32);
  align-items: end;
  justify-content: center;
}

.bead-sizes__bead {
  display: grid;
  gap: var(--space-4);
  justify-items: center;
  margin: 0;
}

.bead-sizes svg {
  max-width: 100%;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bead-sizes figcaption {
  color: var(--muted);
  font: var(--type-meta);
}

.bead-sizes__body--this {
  --marker: var(--drawing-bead-this);
}

.bead-sizes__body--other {
  --marker: var(--drawing-bead);
}

.bead-sizes__fill {
  fill: var(--marker);
}

.bead-sizes__hatching {
  stroke: color-mix(in srgb, var(--marker) 35%, var(--bead-seam));
  stroke-width: var(--hand-drawn-hatching);
}

.bead-sizes__gloss {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-gloss);
}

.bead-sizes__line {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.bead-sizes__hole {
  fill: var(--canvas);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
}

.bead-sizes__ring {
  stroke: var(--drawing-bead-this);
  stroke-width: var(--drawing-ring-width);
}

.bead-sizes__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.bead-sizes__needle {
  fill: var(--muted);
}

.bead-sizes__arrow {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
}

.bead-sizes__size {
  fill: var(--ink);
  font: var(--type-meta);
}
</style>
