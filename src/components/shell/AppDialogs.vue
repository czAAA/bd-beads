<script setup lang="ts">
import ConvertStepInfoDialog from '../import/ConvertStepInfoDialog.vue'
import ImportClashModal from '../import/ImportClashModal.vue'
import ShelfImportModal from '../project/ShelfImportModal.vue'
import { computed } from 'vue'
import { framesFull } from '../../domain/frameLimit'
import { motifPlaceBlock } from '../../domain/shelf'
import { framesFullReason } from '../../i18n/framesFullReason'
import type { PlaceAnswer } from '../../composables/project/useShelfFlow'
import { fillBlanks } from '../../domain/fillBlanks'
import { useDialogsContext } from '../../composables/shell/useAppShell'
import ConfirmModal from '../ui/ConfirmModal.vue'
import FeedbackSheet from './FeedbackSheet.vue'
import { projectNameOf } from '../../domain/layerRecord'
import { inMillions } from '../../domain/formatNumber'
import { useI18n } from '../../i18n/useI18n'
import { plural } from '../../i18n/plural'
import type { Choice } from '../ui/choice'

// One dialog shows at a time; each flow holds what its dialog asks about and answers it.
const {
  t,
  activeProject,
  saveFailed,
  onConfirmReplaceBead,
  onOpenAnotherProject,
  deleteAllCount,
  dialogs,
  referenceImage,
  deleteAll,
  rowOps,
  frameFlow,
  removeLine,
  removeColor,
  replaceBead,
  importSwitch,
  savedProjectConfirms,
  manageProject,
  accountFlow,
  workHere,
  shelfFlow,
  importClash,
  feedback,
  convertImage,
} = useDialogsContext()
const { locale } = useI18n()

/** A failed save comes first, then a name that was taken, then what came in. */
const importMessage = computed(() => {
  const joined = importSwitch.pendingImport
  const opens = importSwitch.pendingImportOpens
  const current = activeProject.value
  if (!joined || !opens || !current) return ''
  const words = t.value.importSwitch
  if (saveFailed.value) return fillBlanks(words.unsavedMessage, { current: projectNameOf(current) })
  const imported = projectNameOf(opens)
  if (joined.projects.length === 1) {
    const taken = joined.takenNames.get(opens.id)
    return taken === undefined
      ? fillBlanks(words.messageOne, { imported, current: projectNameOf(current) })
      : fillBlanks(words.messageTaken, { taken, imported })
  }
  const count = joined.projects.length
  return joined.takenNames.size > 0
    ? fillBlanks(words.messageManyTaken, { count })
    : fillBlanks(words.messageMany, { count, current: projectNameOf(current) })
})

// The first listed is the one on the button unless said otherwise.
const removeFrameChoices = computed<Choice[]>(() => {
  const words = t.value.frame
  const blocked = frameFlow.removeFramePrompt.mergeBlocked
  const help = blocked && { label: words.mergeBlockedLabel, body: blocked === 'shape' ? words.mergeBlockedShape : words.mergeBlockedWeave }
  return [
    { id: 'merge', label: words.mergeButton, danger: true, disabled: !!blocked, help },
    { id: 'remove', label: words.removeConfirmButton, danger: true },
    { id: 'copy', label: words.removeAndCopyButton, danger: true },
  ]
})
function onRemoveFrameChoice(id: string) {
  if (id === 'merge') frameFlow.confirmMerge()
  else if (id === 'copy') frameFlow.confirmRemoveAndCopy()
  else frameFlow.confirmRemove()
}
const switchChoices = computed<Choice[]>(() => [
  { id: 'save', label: t.value.switchProject.saveButton },
  { id: 'unsaved', label: t.value.switchProject.switchWithoutButton },
])
const importChoices = computed<Choice[]>(() => [
  { id: 'save', label: t.value.importSwitch.saveButton },
  { id: 'unsaved', label: t.value.importSwitch.openUnsavedButton },
])
const placeMotifChoices = computed<Choice[]>(() => {
  const words = t.value.projects
  const project = activeProject.value
  const asked = shelfFlow.pendingPlace
  const blocked = project && asked && motifPlaceBlock(project, asked.motif)
  const full = framesFull(project)
  return [
    { id: 'beads', label: words.placeBeads, disabled: !!blocked, help: blocked && { label: words.placeBeadsHelp, body: blocked === 'too-big' ? words.placeBeadsTooBig : words.placeBeadsWeave } },
    { id: 'frame', label: words.addMotifAsFrame, disabled: full, help: full ? { label: words.addMotifAsFrame, body: framesFullReason(t.value, locale.value) } : undefined },
    { id: 'project', label: words.openAsProject },
  ]
})
const deleteAllChoices = computed<Choice[]>(() => [
  { id: 'delete', label: t.value.panels.menu.deleteAllConfirm, danger: true },
  { id: 'save-and-delete', label: t.value.panels.menu.deleteAllAndSave, danger: true },
])
</script>

<template>
  <!-- Back to converter is the default, so Escape and a stray Enter keep the work. -->
  <ConfirmModal
    v-if="dialogs.open === 'leave-converter'"
    data-testid="leave-converter-modal"
    :title="t.convertImage.leave.title"
    :message="t.convertImage.leave.message"
    :confirm-label="t.convertImage.leave.confirmButton"
    :cancel-label="t.convertImage.leave.cancelButton"
    @confirm="convertImage.onConfirmLeave"
    @cancel="convertImage.onCancelLeave"
  />

  <ConvertStepInfoDialog
    v-if="dialogs.open === 'convert-step-info' && convertImage.stepInfo.asked"
    :asked="convertImage.stepInfo.asked"
    @close="convertImage.stepInfo.close"
  />

  <ConfirmModal
    v-if="dialogs.open === 'remove-reference-image'"
    data-testid="remove-reference-image-modal"
    :title="t.referenceImage.removeTitle"
    :message="t.referenceImage.removeMessage"
    :confirm-label="t.referenceImage.removeButton"
    :cancel-label="t.referenceImage.cancelButton"
    @confirm="referenceImage.confirmRemove"
    @cancel="referenceImage.cancelRemove"
  />

  <ConfirmModal
    v-if="dialogs.open === 'delete-all'"
    data-testid="delete-all-modal"
    :title="t.deleteAll.confirmTitle"
    :message="t.deleteAll.confirmMessage"
    :confirm-label="t.deleteAll.confirmButton"
    :cancel-label="t.deleteAll.cancelButton"
    @confirm="deleteAll.onConfirmDeleteAll"
    @cancel="deleteAll.onCancelDeleteAll"
  />

  <ConfirmModal
    v-if="dialogs.open === 'reset-progress'"
    data-testid="reset-progress-modal"
    :title="t.rowProgress.resetConfirmTitle"
    :message="t.rowProgress.resetConfirmMessage"
    :confirm-label="t.rowProgress.resetButton"
    :cancel-label="t.rowProgress.resetConfirmCancel"
    @confirm="rowOps.onConfirmResetProgress"
    @cancel="rowOps.onCancelResetProgress"
  />

  <ConfirmModal
    v-if="dialogs.open === 'remove-frame'"
    data-testid="remove-frame-modal"
    :title="t.frame.removeConfirmTitle"
    :message="frameFlow.removeFramePrompt.message"
    :cancel-label="t.frame.removeConfirmCancel"
    :choices="removeFrameChoices"
    :default-choice="frameFlow.removeFramePrompt.defaultAnswer"
    @choose="onRemoveFrameChoice"
    @cancel="frameFlow.cancelRemove"
  />

  <ConfirmModal
    v-if="dialogs.open === 'remove-line' && removeLine.removeLinePrompt"
    data-testid="remove-line-modal"
    :title="removeLine.removeLinePrompt.title"
    :message="removeLine.removeLinePrompt.message"
    :confirm-label="t.removeLine.confirmButton"
    :cancel-label="t.removeLine.cancelButton"
    @confirm="removeLine.confirmRemoveLine"
    @cancel="removeLine.cancelRemoveLine"
  />

  <ConfirmModal
    v-if="dialogs.open === 'technique-change' && frameFlow.techniqueChangeName"
    data-testid="technique-change-modal"
    :title="fillBlanks(t.frame.techniqueAsk.title, { technique: frameFlow.techniqueChangeName })"
    :message="t.frame.techniqueAsk.message"
    :confirm-label="t.frame.techniqueAsk.confirm"
    :cancel-label="t.frame.removeConfirmCancel"
    @confirm="frameFlow.confirmTechniqueChange"
    @cancel="frameFlow.cancelTechniqueChange"
  />

  <ConfirmModal
    v-if="dialogs.open === 'remove-color' && removeColor.pendingColorRemovalHex"
    data-testid="remove-color-modal"
    :title="t.palette.removeConfirmTitle"
    :message="removeColor.removeColorMessage"
    :confirm-label="t.palette.removeConfirmButton"
    :cancel-label="t.palette.removeCancelButton"
    @confirm="removeColor.onConfirmRemoveAddedColor"
    @cancel="removeColor.onCancelRemoveAddedColor"
  />

  <ConfirmModal
    v-if="dialogs.open === 'remove-section'"
    data-testid="remove-section-modal"
    :title="removeColor.removeSectionTitle"
    :message="removeColor.removeSectionMessage"
    :confirm-label="t.palette.removeAllConfirmButton"
    :cancel-label="t.palette.removeCancelButton"
    @confirm="removeColor.onConfirmRemoveSection"
    @cancel="removeColor.onCancelRemoveSection"
  />

  <ConfirmModal
    v-if="dialogs.open === 'replace-bead' && replaceBead.replaceBeadPendingBead"
    data-testid="replace-bead-modal"
    :title="t.replaceBead.confirmTitle"
    :message="replaceBead.replaceBeadConfirmMessage"
    :confirm-label="t.replaceBead.confirmButton"
    :cancel-label="t.replaceBead.cancelButton"
    @confirm="onConfirmReplaceBead"
    @cancel="replaceBead.onCancelReplaceBead"
  />

  <!-- What came in is already in the library; the question is whether to open it, or with a failed save about
       saving first. -->
  <ConfirmModal
    v-if="dialogs.open === 'import-switch' && importSwitch.pendingImport && importSwitch.pendingImportOpens && activeProject"
    data-testid="import-switch-modal"
    :title="fillBlanks(t.importSwitch.title, { imported: projectNameOf(importSwitch.pendingImportOpens) })"
    :message="importMessage"
    :cancel-label="t.panels.project.cancel"
    :confirm-label="t.importSwitch.switchButton"
    :confirm-danger="false"
    :choices="saveFailed ? importChoices : undefined"
    @confirm="importSwitch.onSwitchToImported"
    @choose="$event === 'save' ? importSwitch.onSaveBeforeImportSwitch() : importSwitch.onSwitchToImported()"
    @cancel="importSwitch.onKeepCurrentAfterImport"
  >
    <p v-if="saveFailed && importSwitch.importSaveRefused" class="app-shell__modal-error" role="alert" data-testid="import-switch-save-failed">
      {{ t.storage.saveFailedMessage }}
    </p>
  </ConfirmModal>

  <!-- A pick in the Projects library opens at once; it asks only while the last save failed. -->
  <ConfirmModal
    v-if="dialogs.open === 'switch-project' && savedProjectConfirms.pendingSwitch && activeProject"
    data-testid="switch-project-modal"
    :title="t.switchProject.title"
    :message="fillBlanks(t.importSwitch.unsavedMessage, { current: projectNameOf(activeProject) })"
    :cancel-label="t.panels.project.cancel"
    :choices="switchChoices"
    @choose="$event === 'save' ? savedProjectConfirms.onSaveBeforeSwitch() : savedProjectConfirms.onConfirmSwitch()"
    @cancel="savedProjectConfirms.onCancelSwitch"
  >
    <p v-if="savedProjectConfirms.switchSaveRefused" class="app-shell__modal-error" role="alert" data-testid="switch-project-save-failed">
      {{ t.storage.saveFailedMessage }}
    </p>
  </ConfirmModal>

  <ConfirmModal
    v-if="dialogs.open === 'open-large-project' && savedProjectConfirms.pendingLargeOpen"
    data-testid="open-large-project-modal"
    :title="fillBlanks(t.opening.largeTitle, { name: savedProjectConfirms.pendingLargeOpen.name })"
    :message="fillBlanks(t.opening.largeMessage, { count: inMillions(savedProjectConfirms.pendingLargeOpen.gatedBeads ?? 0, locale) })"
    :confirm-label="t.opening.openAnyway"
    :cancel-label="t.opening.cancelButton"
    :confirm-danger="false"
    @confirm="savedProjectConfirms.onConfirmLargeOpen"
    @cancel="savedProjectConfirms.onCancelLargeOpen"
  />

  <FeedbackSheet
    v-if="dialogs.open === 'feedback' && feedback.feedbackRequest"
    :request="feedback.feedbackRequest"
    :verify="feedback.verifyFeedback"
    :send="feedback.sendReport"
    :copy="feedback.copyReport"
    :shrink="feedback.shrinkScreenshot"
    @cancel="feedback.onCloseFeedback"
  />

  <ConfirmModal
    v-if="dialogs.open === 'delete-all-projects'"
    data-testid="delete-all-projects-modal"
    :title="plural(locale, deleteAllCount, t.panels.menu.deleteAllTitle)"
    :message="t.panels.menu.deleteAllMessage"
    :cancel-label="t.panels.project.cancel"
    :choices="deleteAllChoices"
    @choose="$event === 'save-and-delete' ? manageProject.onSaveAndDeleteAllProjects() : manageProject.onConfirmDeleteAllProjects()"
    @cancel="manageProject.onCancelDeleteAllProjects"
  />

  <ImportClashModal
    v-if="dialogs.open === 'import-clash' && importClash.pending"
    :clashes="importClash.pending.clashes"
    @answer="importClash.onAnswer"
    @cancel="importClash.onCancel"
  />

  <ShelfImportModal
    v-if="dialogs.open === 'shelf-import' && shelfFlow.pendingImport"
    :file="shelfFlow.pendingImport.incoming.length"
    :mine="shelfFlow.pendingImport.mine"
    @answer="shelfFlow.onImportAnswer"
  />

  <ConfirmModal
    v-if="dialogs.open === 'place-motif' && shelfFlow.pendingPlace && activeProject"
    data-testid="place-motif-modal"
    :title="t.projects.placeMotifTitle"
    :message="shelfFlow.pendingPlace.report"
    :cancel-label="t.panels.project.cancel"
    :choices="placeMotifChoices"
    @choose="shelfFlow.onPlaceAnswer($event as PlaceAnswer)"
    @cancel="shelfFlow.onPlaceAnswer()"
  />

  <ConfirmModal
    v-if="dialogs.open === 'delete-account'"
    data-testid="delete-account-modal"
    :title="t.account.deleteTitle"
    :message="t.account.deleteMessage"
    :confirm-label="t.account.deleteConfirm"
    :cancel-label="t.panels.project.cancel"
    @confirm="accountFlow.onConfirmDeleteAccount"
    @cancel="accountFlow.onCancelDeleteAccount"
  />

  <!-- This tab saves nothing while another has the Project, so it asks before any edit. Closing the tab isn't
       offered: a browser lets a page close only a tab it opened itself. -->
  <ConfirmModal
    v-if="dialogs.open === 'open-elsewhere'"
    data-testid="open-elsewhere-modal"
    :title="t.storage.openElsewhere"
    :message="t.storage.openElsewhereBody"
    :confirm-label="t.storage.workHere"
    :cancel-label="t.storage.openAnotherProject"
    :confirm-danger="false"
    @confirm="workHere"
    @cancel="onOpenAnotherProject"
  />


</template>

<style scoped>
.app-shell__modal-error {
  margin: 0 0 var(--space-8);
  color: var(--danger);
}
</style>
