<script setup lang="ts">
import ShelfImportModal from '../project/ShelfImportModal.vue'
import { computed } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { useDialogsContext } from '../../composables/shell/useAppShell'
import ConfirmModal from '../ui/ConfirmModal.vue'
import DeleteProjectModal from '../project/DeleteProjectModal.vue'
import FeedbackSheet from './FeedbackSheet.vue'
import { projectNameOf } from '../../domain/layerRecord'
import { inMillions } from '../../domain/formatNumber'
import { useI18n } from '../../i18n/useI18n'
import { plural } from '../../i18n/plural'
import type { Choice } from '../ui/choice'
import type { WovenAskPrompt } from '../../composables/project/wovenAskPrompt'

// The app's dialogs (ticket 0618): the registry shows one at a time, named by `open`; each flow holds what its dialog
// asks about and answers it.
const {
  t,
  open,
  activeProject,
  onConfirmRemoveReferenceImage,
  onCancelRemoveReferenceImage,
  saveFailed,
  onCancelDeleteAll,
  onConfirmDeleteAll,
  onCancelResetProgress,
  onConfirmResetProgress,
  removeFramePrompt,
  onCancelRemoveFrame,
  onConfirmRemoveFrame,
  onRemoveFrameAndCopy,
  onMergeFrame,
  removeLinePrompt,
  onCancelRemoveLine,
  onConfirmRemoveLine,
  rotateFramePrompt,
  onStartOverRotateFrame,
  onKeepRowsRotateFrame,
  onCancelRotateFrame,
  techniqueChangePrompt,
  onStartOverTechniqueChange,
  onKeepRowsTechniqueChange,
  onCancelTechniqueChange,
  pendingColorRemovalHex,
  removeColorMessage,
  removeSectionTitle,
  removeSectionMessage,
  onConfirmRemoveSection,
  onCancelRemoveSection,
  onCancelRemoveAddedColor,
  onConfirmRemoveAddedColor,
  replaceBeadPendingBead,
  replaceBeadConfirmMessage,
  onCancelReplaceBead,
  onConfirmReplaceBead,
  pendingImport,
  pendingImportOpens,
  importSaveRefused,
  pendingSwitch,
  switchSaveRefused,
  onCancelSwitch,
  onConfirmSwitch,
  onSaveBeforeSwitch,
  pendingLargeOpen,
  onConfirmLargeOpen,
  onCancelLargeOpen,
  onKeepCurrentAfterImport,
  onSwitchToImported,
  onSaveBeforeImportSwitch,
  pendingDelete,
  onConfirmDelete,
  onCancelDelete,
  onSaveAndDelete,
  onConfirmDeleteAllProjects,
  onCancelDeleteAllProjects,
  onConfirmDeleteAccount,
  onCancelDeleteAccount,
  onWorkHere,
  onOpenAnotherProject,
  deleteAllCount,
  onSaveAndDeleteAllProjects,
  pendingShelfImport,
  onShelfImportAnswer,
  feedbackRequest,
  onCloseFeedback,
  sendReport,
  verifyFeedback,
  copyReport,
  shrinkScreenshot,
  onConfirmLeaveConverter,
  onCancelLeaveConverter,
} = useDialogsContext()
const { locale } = useI18n()

/** The import question's message: a failed save comes first, then a name that was taken, then what came in (ticket
 * 0860). */
const importMessage = computed(() => {
  const joined = pendingImport.value
  const opens = pendingImportOpens.value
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

// The questions with several answers (ticket 1283): the first listed is the one on the button unless said otherwise.
const removeFrameChoices = computed<Choice[]>(() => {
  const words = t.value.frame
  const blocked = removeFramePrompt.value.mergeBlocked
  const help = blocked && { label: words.mergeBlockedLabel, body: blocked === 'shape' ? words.mergeBlockedShape : words.mergeBlockedWeave }
  return [
    { id: 'merge', label: words.mergeButton, danger: true, disabled: !!blocked, help },
    { id: 'remove', label: words.removeConfirmButton, danger: true },
    { id: 'copy', label: words.removeAndCopyButton, danger: true },
  ]
})
function onRemoveFrameChoice(id: string) {
  if (id === 'merge') onMergeFrame()
  else if (id === 'copy') onRemoveFrameAndCopy()
  else onConfirmRemoveFrame()
}
/** Rotate Frame's and a Technique change's two answers: starting over first, as it is the one on the button. */
const wovenChoices = (prompt: WovenAskPrompt): Choice[] => [
  { id: 'reset', label: prompt.reset, danger: true },
  { id: 'keep', label: prompt.keep },
]
const switchChoices = computed<Choice[]>(() => [
  { id: 'save', label: t.value.switchProject.saveButton },
  { id: 'unsaved', label: t.value.switchProject.switchWithoutButton },
])
const importChoices = computed<Choice[]>(() => [
  { id: 'save', label: t.value.importSwitch.saveButton },
  { id: 'unsaved', label: t.value.importSwitch.openUnsavedButton },
])
const deleteAllChoices = computed<Choice[]>(() => [
  { id: 'delete', label: t.value.panels.menu.deleteAllConfirm, danger: true },
  { id: 'save-and-delete', label: t.value.panels.menu.deleteAllAndSave, danger: true },
])
</script>

<template>
  <!-- Leaving Convert image with a picture set (ADR 0086): Back to converter is the default, so Escape and a stray Enter keep the work. -->
  <ConfirmModal
    v-if="open === 'leave-converter'"
    data-testid="leave-converter-modal"
    :title="t.convertImage.leave.title"
    :message="t.convertImage.leave.message"
    :confirm-label="t.convertImage.leave.confirmButton"
    :cancel-label="t.convertImage.leave.cancelButton"
    @confirm="onConfirmLeaveConverter"
    @cancel="onCancelLeaveConverter"
  />

  <!-- Remove image asks first (ReferenceImage card, ticket 0790): the picture goes, the beads stay. -->
  <ConfirmModal
    v-if="open === 'remove-reference-image'"
    data-testid="remove-reference-image-modal"
    :title="t.referenceImage.removeTitle"
    :message="t.referenceImage.removeMessage"
    :confirm-label="t.referenceImage.removeButton"
    :cancel-label="t.referenceImage.cancelButton"
    @confirm="onConfirmRemoveReferenceImage"
    @cancel="onCancelRemoveReferenceImage"
  />

  <ConfirmModal
    v-if="open === 'delete-all'"
    data-testid="delete-all-modal"
    :title="t.deleteAll.confirmTitle"
    :message="t.deleteAll.confirmMessage"
    :confirm-label="t.deleteAll.confirmButton"
    :cancel-label="t.deleteAll.cancelButton"
    @confirm="onConfirmDeleteAll"
    @cancel="onCancelDeleteAll"
  />

  <ConfirmModal
    v-if="open === 'reset-progress'"
    data-testid="reset-progress-modal"
    :title="t.rowProgress.resetConfirmTitle"
    :message="t.rowProgress.resetConfirmMessage"
    :confirm-label="t.rowProgress.resetButton"
    :cancel-label="t.rowProgress.resetConfirmCancel"
    @confirm="onConfirmResetProgress"
    @cancel="onCancelResetProgress"
  />

  <ConfirmModal
    v-if="open === 'remove-frame'"
    data-testid="remove-frame-modal"
    :title="t.frame.removeConfirmTitle"
    :message="removeFramePrompt.message"
    :cancel-label="t.frame.removeConfirmCancel"
    :choices="removeFrameChoices"
    default-choice="remove"
    @choose="onRemoveFrameChoice"
    @cancel="onCancelRemoveFrame"
  />

  <ConfirmModal
    v-if="open === 'remove-line' && removeLinePrompt"
    data-testid="remove-line-modal"
    :title="removeLinePrompt.title"
    :message="removeLinePrompt.message"
    :confirm-label="t.removeLine.confirmButton"
    :cancel-label="t.removeLine.cancelButton"
    @confirm="onConfirmRemoveLine"
    @cancel="onCancelRemoveLine"
  />

  <!-- Rotate Frame and a Frame Technique change once a pass is done (ticket 1184; ConfirmDialogs card): reset the
       progress or keep it (ticket 1283), Cancel leaving the Frame as it was. -->
  <ConfirmModal
    v-if="open === 'rotate-frame' && rotateFramePrompt"
    data-testid="rotate-frame-modal"
    :title="rotateFramePrompt.title"
    :message="rotateFramePrompt.message"
    :cancel-label="t.frame.removeConfirmCancel"
    :choices="wovenChoices(rotateFramePrompt)"
    @choose="$event === 'keep' ? onKeepRowsRotateFrame() : onStartOverRotateFrame()"
    @cancel="onCancelRotateFrame"
  />

  <ConfirmModal
    v-if="open === 'technique-change' && techniqueChangePrompt"
    data-testid="technique-change-modal"
    :title="techniqueChangePrompt.title"
    :message="techniqueChangePrompt.message"
    :cancel-label="t.frame.removeConfirmCancel"
    :choices="wovenChoices(techniqueChangePrompt)"
    @choose="$event === 'keep' ? onKeepRowsTechniqueChange() : onStartOverTechniqueChange()"
    @cancel="onCancelTechniqueChange"
  />

  <ConfirmModal
    v-if="open === 'remove-color' && pendingColorRemovalHex"
    data-testid="remove-color-modal"
    :title="t.palette.removeConfirmTitle"
    :message="removeColorMessage"
    :confirm-label="t.palette.removeConfirmButton"
    :cancel-label="t.palette.removeCancelButton"
    @confirm="onConfirmRemoveAddedColor"
    @cancel="onCancelRemoveAddedColor"
  />

  <ConfirmModal
    v-if="open === 'remove-section'"
    data-testid="remove-section-modal"
    :title="removeSectionTitle"
    :message="removeSectionMessage"
    :confirm-label="t.palette.removeAllConfirmButton"
    :cancel-label="t.palette.removeCancelButton"
    @confirm="onConfirmRemoveSection"
    @cancel="onCancelRemoveSection"
  />

  <ConfirmModal
    v-if="open === 'replace-bead' && replaceBeadPendingBead"
    data-testid="replace-bead-modal"
    :title="t.replaceBead.confirmTitle"
    :message="replaceBeadConfirmMessage"
    :confirm-label="t.replaceBead.confirmButton"
    :cancel-label="t.replaceBead.cancelButton"
    @confirm="onConfirmReplaceBead"
    @cancel="onCancelReplaceBead"
  />

  <!-- What came in is in the library; the question is whether to open it (tickets 154, 0860). With a failed save it is
       about saving first. A taken name came in under the next free number, and the message says so. -->
  <ConfirmModal
    v-if="open === 'import-switch' && pendingImport && pendingImportOpens && activeProject"
    data-testid="import-switch-modal"
    :title="fillBlanks(t.importSwitch.title, { imported: projectNameOf(pendingImportOpens) })"
    :message="importMessage"
    :cancel-label="t.panels.project.cancel"
    :confirm-label="t.importSwitch.switchButton"
    :confirm-danger="false"
    :choices="saveFailed ? importChoices : undefined"
    @confirm="onSwitchToImported"
    @choose="$event === 'save' ? onSaveBeforeImportSwitch() : onSwitchToImported()"
    @cancel="onKeepCurrentAfterImport"
  >
    <p v-if="saveFailed && importSaveRefused" class="app-shell__modal-error" role="alert" data-testid="import-switch-save-failed">
      {{ t.storage.saveFailedMessage }}
    </p>
  </ConfirmModal>

  <!-- A pick in the Projects library opens at once; it asks only while the last save failed (tickets 232, 0860). -->
  <ConfirmModal
    v-if="open === 'switch-project' && pendingSwitch && activeProject"
    data-testid="switch-project-modal"
    :title="t.switchProject.title"
    :message="fillBlanks(t.importSwitch.unsavedMessage, { current: projectNameOf(activeProject) })"
    :cancel-label="t.panels.project.cancel"
    :choices="switchChoices"
    @choose="$event === 'save' ? onSaveBeforeSwitch() : onConfirmSwitch()"
    @cancel="onCancelSwitch"
  >
    <p v-if="switchSaveRefused" class="app-shell__modal-error" role="alert" data-testid="switch-project-save-failed">
      {{ t.storage.saveFailedMessage }}
    </p>
  </ConfirmModal>

  <!-- A Project over the size gate opens only when picked, after this warning (ticket 0716). -->
  <ConfirmModal
    v-if="open === 'open-large-project' && pendingLargeOpen"
    data-testid="open-large-project-modal"
    :title="fillBlanks(t.opening.largeTitle, { name: pendingLargeOpen.name })"
    :message="fillBlanks(t.opening.largeMessage, { count: inMillions(pendingLargeOpen.gatedBeads ?? 0, locale) })"
    :confirm-label="t.opening.openAnyway"
    :cancel-label="t.opening.cancelButton"
    :confirm-danger="false"
    @confirm="onConfirmLargeOpen"
    @cancel="onCancelLargeOpen"
  />

  <!-- A Report to the maintainer (ADR 0081, ticket 0700): from the Menu or the Bead colors list, which have closed. -->
  <FeedbackSheet
    v-if="open === 'feedback' && feedbackRequest"
    :request="feedbackRequest"
    :verify="verifyFeedback"
    :send="sendReport"
    :copy="copyReport"
    :shrink="shrinkScreenshot"
    @cancel="onCloseFeedback"
  />

  <!-- Delete “{name}”?, the one question of every delete of a Project, wherever it starts (ticket 0842). -->
  <DeleteProjectModal
    v-if="open === 'delete-project' && pendingDelete"
    :name="pendingDelete.name"
    @confirm="onConfirmDelete"
    @cancel="onCancelDelete"
    @save-and-delete="onSaveAndDelete"
  />

  <ConfirmModal
    v-if="open === 'delete-all-projects'"
    data-testid="delete-all-projects-modal"
    :title="plural(locale, deleteAllCount, t.panels.menu.deleteAllTitle)"
    :message="t.panels.menu.deleteAllMessage"
    :cancel-label="t.panels.project.cancel"
    :choices="deleteAllChoices"
    @choose="$event === 'save-and-delete' ? onSaveAndDeleteAllProjects() : onConfirmDeleteAllProjects()"
    @cancel="onCancelDeleteAllProjects"
  />

  <ShelfImportModal
    v-if="open === 'shelf-import' && pendingShelfImport"
    :file="pendingShelfImport.incoming.length"
    :mine="pendingShelfImport.mine"
    @answer="onShelfImportAnswer"
  />

  <!-- Delete your account? (ticket 0082): asked from the Menu's Account section; the Projects on the device stay. -->
  <ConfirmModal
    v-if="open === 'delete-account'"
    data-testid="delete-account-modal"
    :title="t.account.deleteTitle"
    :message="t.account.deleteMessage"
    :confirm-label="t.account.deleteConfirm"
    :cancel-label="t.panels.project.cancel"
    @confirm="onConfirmDeleteAccount"
    @cancel="onCancelDeleteAccount"
  />

  <!-- Two tabs on one Project (tickets 0834, 0937): this tab saves nothing while the other has it, so it asks before any
       edit. Closing the tab isn't offered: a browser lets a page close only a tab it opened itself. -->
  <ConfirmModal
    v-if="open === 'open-elsewhere'"
    data-testid="open-elsewhere-modal"
    :title="t.storage.openElsewhere"
    :message="t.storage.openElsewhereBody"
    :confirm-label="t.storage.workHere"
    :cancel-label="t.storage.openAnotherProject"
    :confirm-danger="false"
    @confirm="onWorkHere"
    @cancel="onOpenAnotherProject"
  />


</template>

<style scoped>
/* An error inside a confirmation, in the danger color (forms-and-states.md). */
.app-shell__modal-error {
  margin: 0 0 var(--space-8);
  color: var(--danger);
}
</style>
