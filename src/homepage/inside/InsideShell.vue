<script setup lang="ts">
import CanvasPanel from '../../components/canvas/CanvasPanel.vue'
import AppPanels from '../../components/shell/AppPanels.vue'
import AppDialogs from '../../components/shell/AppDialogs.vue'
import { provideAppShell } from '../../composables/shell/useAppShell'
import type { Project } from '../../domain/project'
import { memoryServices } from '../../services/memoryServices'

// The editor's own wiring on services in memory, so every press in it is real editing. AppShell less what belongs to
// the page: the notice row (nothing here is saved) and the picture drop over the screen.
const props = defineProps<{
  projects: Project[]
  /** None where the demo has the width already. */
  expand?: 'expand' | 'collapse'
  /** Its New Project opens the form. */
  form?: boolean
}>()
const emit = defineEmits<{
  /** New Project in its Menu. */
  startAfresh: []
  toggleExpand: []
}>()

const wired = provideAppShell(memoryServices(props.projects), {
  demo: { startAfresh: () => emit('startAfresh'), form: props.form, expand: () => props.expand, toggleExpand: () => emit('toggleExpand') },
})
const { announcement, endStroke, endCancelledStroke } = wired.shell

/** For the tour to work the demo through the same flows a press reaches. */
defineExpose({ wired })
</script>

<template>
  <div class="inside-shell" @mouseup="endStroke" @pointerup="endStroke" @pointercancel="endCancelledStroke">
    <p class="inside-shell__announcer" role="status" aria-live="polite">{{ announcement }}</p>
    <div class="inside-shell__body">
      <CanvasPanel />
    </div>
    <AppPanels />
    <AppDialogs />
  </div>
</template>

<style scoped>
.inside-shell {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--canvas);
}

.inside-shell__announcer {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.inside-shell__body {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}
</style>
