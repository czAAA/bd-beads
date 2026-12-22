<script setup lang="ts">
import { firstFrameId } from '../../domain/layerRecord'
import { computed, onMounted, ref, watch } from 'vue'
import { laidTurnOf, withLaidTurn } from '../../domain/framePlacement'
import { designSizes, STARTER_BEAD_ID, starterProject, type Starter, type StarterChoice } from '../../domain/starters'
import { PROJECT_THEMES } from '../../rendering/beadLook'
import { renderProject } from '../../rendering/projectRenderer'
import { spaceOf } from '../../rendering/space'
import { useResolvedTheme } from '../../theme/useResolvedTheme'

const props = withDefaults(
  defineProps<{
    starter: Starter
    /** The Starter's defaults unless the setup has changed them. */
    choice?: StarterChoice
    beadId?: string
    /** The longest side in CSS px; the well scales the drawing, made at twice that for a crisp edge. */
    drawnPx?: number
    /** For a Band only: a Ring and every other Starter lie as they are. */
    upright?: boolean
  }>(),
  { choice: undefined, beadId: STARTER_BEAD_ID, drawnPx: 240, upright: false },
)

const theme = useResolvedTheme()
const canvasEl = ref<HTMLCanvasElement>()

const project = computed(() =>
  starterProject(props.starter, { name: '', beadId: props.beadId, ...(props.choice ?? { sizes: designSizes(props.starter) }) }),
)

function draw() {
  const canvas = canvasEl.value
  const context = canvas?.getContext('2d')
  if (!canvas || !context) return
  // A Ring's or Band's own grid is drawn unturned and shown turned whole, so no end is cut off: by its Frame's
  // quarters, and one more for a Band standing upright.
  const strip = props.starter.measure !== 'frame'
  const laid = withLaidTurn(project.value, undefined, firstFrameId(project.value))
  const turns = strip ? (laidTurnOf(laid, firstFrameId(laid)) / 90 + (props.upright && props.starter.measure === 'band' ? 1 : 0)) % 4 : 0
  const drawn = strip ? withLaidTurn(laid, 0, firstFrameId(laid)) : laid
  const space = spaceOf(drawn, false, firstFrameId(drawn))
  // As shown, turned.
  const width = turns % 2 === 1 ? space.extent.height : space.extent.width
  const height = turns % 2 === 1 ? space.extent.width : space.extent.height
  const zoom = props.drawnPx / Math.max(width, height)
  const pixelRatio = 2
  const region = { x: 0, y: 0, width: space.extent.width * zoom, height: space.extent.height * zoom }
  // No board of its own: the well's fill shows round the beads.
  const look = { ...PROJECT_THEMES[theme.value], background: 'transparent' }
  const single = turns === 0
  const target = single ? canvas : document.createElement('canvas')
  target.width = Math.round(region.width * pixelRatio)
  target.height = Math.round(region.height * pixelRatio)
  renderProject(target.getContext('2d')!, { project: drawn, space, region, zoom, pixelRatio, theme: look, rowMarks: false })
  if (single) return
  canvas.width = Math.round(width * zoom * pixelRatio)
  canvas.height = Math.round(height * zoom * pixelRatio)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, canvas.width, canvas.height)
  // Where the drawing's own corner goes for each quarter clockwise: at one, its top edge runs down the right.
  const corner = [[0, 0], [target.height, 0], [target.width, target.height], [0, target.width]][turns]!
  context.translate(corner[0]!, corner[1]!)
  context.rotate((turns * Math.PI) / 2)
  context.drawImage(target, 0, 0)
  context.setTransform(1, 0, 0, 1, 0, 0)
}

onMounted(draw)
watch([project, theme, () => props.upright], draw)
</script>

<template>
  <canvas ref="canvasEl" class="starter-picture" aria-hidden="true" data-testid="starter-picture" />
</template>

<style scoped>
.starter-picture {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 7%;
  object-fit: contain;
}
</style>
