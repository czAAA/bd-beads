<script setup lang="ts">
import type { controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import IconButton from '../ui/IconButton.vue'
import MarginTopFacts from './MarginTopFacts.vue'
import MarginTopTools from './MarginTopTools.vue'
import type { FrameToolItem } from './framePopoverTools'
import type { FrameActions } from './frameActions'

// Back to the Canvas, the facts and the Frame tools, in the order Tab takes them.
defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  /** Off with Name and size on the margin. */
  named: boolean
  touch: boolean
  editing: boolean
  exportOpen?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <div class="margin-top-line" :class="{ 'margin-top-line--facts': named }" data-testid="margin-top-line">
    <IconButton class="margin-top-line__back" variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="actions.toggleExpand()" />
    <MarginTopFacts v-if="named" class="margin-top-line__facts" :project="project" :frame="frame" :actions="actions" :touch="touch" />
    <MarginTopTools class="margin-top-line__tools" :project="project" :frame="frame" :actions="actions" :items="items" :deps="deps" :editing="editing" :export-open="exportOpen" />
  </div>
</template>

<style scoped>
.margin-top-line {
  display: flex;
  align-items: center;
  column-gap: var(--space-16);
  min-width: 0;
}

.margin-top-line__back {
  flex: none;
}

.margin-top-line :deep(.margin-top-line__back.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-top-line__facts {
  flex: 1 1 0;
}

.margin-top-line__tools {
  flex: none;
  margin-left: auto;
}

/* The facts take a second row, under Back to the Canvas and the tools. */
@media (max-width: 959.98px) {
  .margin-top-line {
    flex-wrap: wrap;
  }

  .margin-top-line__facts {
    flex-basis: 100%;
    order: 1;
  }

  .margin-top-line__tools {
    flex: 0 1 auto;
  }
}

/* As close as on the Canvas's sheet: the buttons' hit areas end half way to the facts', which reach up to them. */
@media (max-width: 959.98px) and (pointer: coarse) {
  .margin-top-line {
    row-gap: var(--space-2);
  }

  .margin-top-line--facts :deep(.icon-btn)::before {
    inset: calc((var(--margin-tool) - var(--touch-target)) / 2) auto calc(-0.5 * var(--space-2)) 50%;
    height: auto;
    transform: translateX(-50%);
  }
}
</style>
