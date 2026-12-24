<script setup lang="ts">
import AppButton from '../ui/AppButton.vue'
import AppMessage from '../ui/AppMessage.vue'
import AppDialogs from './AppDialogs.vue'
import ImportDropOverlay from '../import/ImportDropOverlay.vue'
import PictureDropOverlay from '../import/PictureDropOverlay.vue'
import CanvasPanel from '../canvas/CanvasPanel.vue'
import AppPanels from './AppPanels.vue'
import { useShellFrame } from '../../composables/shell/useAppShell'
import { fillBlanks } from '../../domain/fillBlanks'

const {
  t,
  saveFailed,
  announcement,
  endStroke,
  endCancelledStroke,
  missedProject,
  onRemoveMissed,
  onExportMissed,
  onDismissMissed,
  onImportFiles,
  exportFlow,
  convertImage,
  dialogs,
  appPage,
} = useShellFrame()
</script>

<template>
  <div class="app-shell" @mouseup="endStroke" @pointerup="endStroke" @pointercancel="endCancelledStroke">
    <p class="app-shell__announcer" role="status" aria-live="polite" data-testid="announcer">{{ announcement }}</p>

    <!-- It stays up until a save gets through (useProjectLibrary's saveFailed): there is nothing to close, since
         the edit really isn't saved yet. A press on it is not a press outside an open panel: its buttons act on the
         first press. -->
    <div v-if="saveFailed || missedProject" class="app-shell__notices" data-notice-row data-testid="app-notices">
      <!-- The Project that didn't open last time stays shut, named here with a way out. -->
      <AppMessage v-if="missedProject" tone="warning" placement="notice" data-testid="missed-project" @close="onDismissMissed">
        <span data-testid="missed-project-message">{{ fillBlanks(t.opening.didNotOpen, { name: missedProject.name }) }}</span>
        <!-- Under the line, not beside it: two buttons beside a long name leave the line no room on a phone. -->
        <span class="app-shell__notice-actions">
          <AppButton variant="in-box" size="sm" icon="delete" data-testid="missed-project-remove" @click="onRemoveMissed">{{ t.opening.removeButton }}</AppButton>
          <AppButton variant="in-box" size="sm" icon="save" data-testid="missed-project-export" @click="onExportMissed">{{ t.panels.project.saveFile }}</AppButton>
        </span>
      </AppMessage>
      <AppMessage v-if="saveFailed" tone="danger" placement="notice" :closable="false">
        <span data-testid="save-failed-message">{{ t.storage.saveFailedMessage }}</span>
        <template #actions>
          <AppButton variant="in-box" size="sm" icon="save" data-testid="save-failed-export" @click="exportFlow.onSave()">
            {{ t.panels.project.saveFile }}
          </AppButton>
        </template>
      </AppMessage>
    </div>

    <div class="app-shell__body">
      <CanvasPanel />
    </div>

    <AppPanels />

    <AppDialogs />

    <!-- On Convert image the page takes a dropped or pasted picture itself. -->
    <PictureDropOverlay :disabled="!!dialogs.open || appPage.page !== 'editor'" @picture="convertImage.onPicture" />

    <ImportDropOverlay :disabled="!!dialogs.open" @files="onImportFiles" />

  </div>
</template>

<style scoped>
/* The page never scrolls; the Project scrolls inside the canvas box. */
.app-shell {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  /* Pinned to the screen, not sized by 100dvh: iOS's dvh can fall short of the screen and leave a band under the
     Dock. */
  position: fixed;
  inset: 0;
  /* clip, not hidden: not even a focus() on a sheet placed off-screen may scroll the shell and push the Canvas strip
     out of view (iPad Safari). hidden is the fallback where clip is unknown (Safari before 16). */
  overflow: hidden;
  overflow: clip;
  background: var(--canvas);
  /* The shell's parts size themselves by its width. A container the screen's size, fixed at it, so nothing `fixed`
     inside it moves. */
  container: shell / inline-size;
}

/* Heard, not seen. */
.app-shell__announcer {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.app-shell__notices {
  flex: none;
  padding: var(--space-8) var(--space-16) 0;
}

.app-shell__notice-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-8);
  margin-top: var(--space-8);
}

/* Room for the device's safe-area inset, but not at the bottom: the box runs to the screen's edge there and its
   footer takes the inset inside itself (`--bar-bottom-inset`), so no dead band shows under it on an iPad. */
.app-shell__body {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
  position: relative;
  --body-inset: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
  --bar-bottom-inset: env(safe-area-inset-bottom);
  padding: var(--body-inset);
}

/* A transparent frame over the safe-area band with `touch-action: none`, so a drag there pans nothing. Not
   touch-action on the body, which would reach the canvas box too. */
.app-shell__body::before {
  content: '';
  position: absolute;
  inset: 0;
  border-style: solid;
  border-color: transparent;
  border-width: var(--body-inset);
  touch-action: none;
}
</style>
