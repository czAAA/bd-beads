<script setup lang="ts">
import { lastEditedFrameId, soloFrame } from '../../domain/layerRecord'
import { onMounted, ref, watch } from 'vue'
import { withLaidTurn } from '../../domain/framePlacement'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { thumbnailPixels } from '../../rendering/projectThumbnail'

// A Project's round thumbnail (ticket 147; SavedProjects card): the whole Project on the board color, drawn at twice
// its size for sharp screens, by its Frame's own turn (ticket 1186). Redrawn only when the Project is replaced, at most
// once a frame while a stroke lands.
/** `frame`: the one Frame to picture (a row of the Project panel's Frames, ticket 1250); the Last edited one without. */
const props = defineProps<{ project: Project; frame?: FrameId; /** Fills a Project tag's picture well (spec 1284). */ well?: boolean }>()

/** Pixels on the longer side: a tag's well or a row's 44px (ticket 0982), at twice the density. */
const DRAWN_SIZE = props.well ? 192 : 88

const canvasEl = ref<HTMLCanvasElement>()
let pending = 0

function draw() {
  pending = 0
  const context = canvasEl.value?.getContext('2d')
  if (!canvasEl.value || !context) return
  // Of one Frame (spec 1214): the one given, else the Last edited Frame (ticket 1222).
  const shown = props.frame ?? lastEditedFrameId(props.project)
  const image = thumbnailPixels(withLaidTurn(soloFrame(props.project, shown), undefined, shown), DRAWN_SIZE, shown)
  canvasEl.value.width = image.width
  canvasEl.value.height = image.height
  context.putImageData(new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height), 0, 0)
}

onMounted(draw)
watch(
  () => props.project,
  () => {
    if (typeof requestAnimationFrame !== 'function') draw()
    else if (!pending) pending = requestAnimationFrame(draw)
  },
)
</script>

<template>
  <span class="project-thumbnail" :class="{ 'project-thumbnail--well': well }">
    <canvas ref="canvasEl" class="project-thumbnail__picture" aria-hidden="true" />
  </span>
</template>

<style scoped>
.project-thumbnail {
  display: grid;
  place-items: center;
  width: var(--thumbnail-size);
  height: var(--thumbnail-size);
  overflow: hidden;
  background: var(--board);
  border-radius: var(--radius-full);
}

.project-thumbnail--well {
  width: 100%;
  height: 100%;
  padding: var(--space-4);
  box-sizing: border-box;
  border-radius: 0;
}

.project-thumbnail__picture {
  max-width: 100%;
  max-height: 100%;
  image-rendering: pixelated;
}
</style>
