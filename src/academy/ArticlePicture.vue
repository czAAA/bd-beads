<script setup lang="ts">
import { computed } from 'vue'
import type { PictureMark } from '../domain/academyArticle'
import { useResolvedTheme } from '../theme/useResolvedTheme'
import { pictureUrl } from './articlePage'
import EnlargeablePicture from './EnlargeablePicture.vue'
import { penCircle } from './handDrawn'

const props = defineProps<{
  file: string
  caption: string
  marks?: PictureMark[]
  /** The enlarged picture's title, where it has no caption. */
  section: string
}>()

const theme = useResolvedTheme()
const url = computed(() => pictureUrl(props.file, theme.value))
const circles = computed(() => (props.marks ?? []).map((mark, at) => ({ ...mark, line: penCircle(mark, 31 + at) })))
</script>

<template>
  <figure class="article-picture" data-testid="academy-picture">
    <!-- The caption or the steps beside it carry the meaning, so the picture needs no words of its own. -->
    <span class="article-picture__board" :class="{ 'article-picture__board--marked': marks }">
      <EnlargeablePicture :title="caption || section">
        <span class="article-picture__frame">
          <!-- A marked picture is taken at 2x, so the app shows at its own size. -->
          <img :src="url" :srcset="marks && `${url} 2x`" alt="" loading="lazy" />
          <svg v-if="marks" class="article-picture__circles" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path v-for="(circle, at) in circles" :key="at" :d="circle.line" vector-effect="non-scaling-stroke" />
          </svg>
          <template v-for="(circle, at) in circles" :key="`step-${at}`">
            <span v-if="circle.step" class="article-picture__step" aria-hidden="true" :style="{ left: `${circle.x}%`, top: `${circle.y}%` }">{{ circle.step }}</span>
          </template>
        </span>
      </EnlargeablePicture>
    </span>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.article-picture {
  margin: var(--space-16) 0;
}

.article-picture__board {
  display: block;
  padding: var(--space-12);
  background: var(--board);
  border-radius: var(--radius-sm);
}

/* The app itself, edge to edge, with the pen over it. */
.article-picture__board--marked {
  padding: 0;
  background: none;
}

.article-picture__frame {
  position: relative;
  display: block;
}

.article-picture img {
  display: block;
  max-width: 100%;
  height: auto;
}

.article-picture__board--marked img {
  box-sizing: border-box;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

.article-picture__circles {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  fill: none;
  stroke: var(--drawing-bead-this);
  stroke-width: var(--drawing-circle-width);
  stroke-linecap: round;
  stroke-linejoin: round;
}

.article-picture__step {
  position: absolute;
  display: grid;
  place-items: center;
  width: var(--space-20);
  height: var(--space-20);
  color: var(--bead-seam);
  font: var(--type-control);
  font-weight: 600;
  background: var(--drawing-bead-this);
  border-radius: var(--radius-full);
  /* Mostly outside the circle, so on a phone it hides little of what is in it. */
  transform: translate(-75%, -75%);
}

.article-picture figcaption {
  margin-top: var(--space-8);
  color: var(--muted);
  font: var(--type-meta);
}
</style>
