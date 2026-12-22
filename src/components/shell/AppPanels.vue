<script setup lang="ts">
import ExportPanel from '../canvas/ExportPanel.vue'
import MenuPanel from './MenuPanel.vue'
import SignInPanel from './SignInPanel.vue'
import ShortcutsHelp from './ShortcutsHelp.vue'
import InstallSteps from './InstallSteps.vue'
import PanelHost from './PanelHost.vue'
import NewProjectForm from '../project/NewProjectForm.vue'
import StarterGallery from '../project/StarterGallery.vue'
import StarterSetup from '../project/StarterSetup.vue'
import AppButton from '../ui/AppButton.vue'
import ProjectsLibrary from '../project/ProjectsLibrary.vue'
import ProjectPanel from '../project/ProjectPanel.vue'
import { computed, ref, watch } from 'vue'
import { starterById, type StarterCategoryId, type StarterId } from '../../domain/starters'
import { framesFull } from '../../domain/frameLimit'
import { framesFullReason } from '../../i18n/framesFullReason'
import { usePanelsContext } from '../../composables/shell/useAppShell'

// The sheets over the canvas box (tickets 79, 295, 443): Menu and Project in one PanelHost, New Project as the Menu's subpanel, and the Projects library and Sign in as others. Each panel only asks; the app shell does the work.
const {
  t,
  projects,
  sealed,
  activeProjectId,
  activeProject,
  saveFailed,
  unsaved,
  openElsewhere,
  unnamedProjectName,
  deviceMakerName,
  onCreateProject,
  onCreateFromStarter,
  onOpenConvertImage,
  demo,
  demoForm,
  onStartDemoAfresh,
  onSetTechnique,
  referenceImage,
  onImportFile,
  onPasteMotif,
  atShelf,
  onOpenLibrary,
  onSaveExportedMotif,
  onAddMotifAsFrame,
  lastFileName,
  saveNow,
  onRequestDelete,
  onSelectProjectFromPhoneDrawer,
  deleteProject,
  convertImage,
  frameFlow,
  appPage,
  deleteAll,
  manageProject,
  backgroundFlow,
  selectModes,
  replaceBead,
  shelfFlow,
  exportFlow,
  sinceFile,
  penInput,
  overlays,
  toolPill,
  feedback,
  gesture,
  accountFlow,
} = usePanelsContext()

/** The button the Export panel hangs from: the Selection bar's Export, or its "..." where the bar folded the button away
 * (ticket 1210). */
const exportAnchor = computed(() => {
  if (overlays.exportOpener === 'context-bar-export' && !document.querySelector('[data-testid="context-bar-export"]')) return 'context-bar-more'
  // On a Frame's sheet the button is the one on that Frame's (ticket 1220).
  return overlays.exportFrame ? `${overlays.exportOpener}@${overlays.exportFrame}` : overlays.exportOpener
})

/** The reference image's state the Project panel shows (ticket 0790). */
const referencePanel = computed(() => ({
  thumbnail: referenceImage.thumbnail,
  preparing: referenceImage.preparing,
  refusal: referenceImage.refusal,
  notSaved: referenceImage.notSaved,
}))

/** Whose Install app steps Menu's Subpanel shows (ticket 1385); none while another Subpanel is its own. */
const installSteps = ref<'ios' | 'mac'>()
watch(() => overlays.openPanel, () => (installSteps.value = undefined))
// `?` opens Keyboard shortcuts over the steps. Only its opening: the steps' own row closes it.
watch(() => overlays.shortcutsOpen, (open) => open && (installSteps.value = undefined))

/** The Starter gallery's category and Starter open (ticket 0596): a card sets its own as it pushes the next level. */
const chosenCategory = ref<StarterCategoryId>()
const chosenStarter = ref<StarterId>()
</script>

<template>
  <!-- The Export panel (tickets 0652, 0657): the strip's Export button's or the margin sheet's, hung from the one pressed. -->
  <PanelHost v-if="activeProject && overlays.openPanel === 'export'" open="export" :only="['export']" :anchor="exportAnchor" :keeps-canvas="overlays.exportScope === 'selection'" @close="overlays.openPanel = null">
    <ExportPanel
      :project="activeProject"
      :frame="overlays.exportedFrame"
      :exporting="exportFlow.exporting"
      :opens-on="overlays.exportChoice"
      :selection="overlays.exportScope === 'selection' ? gesture.selection : undefined"
      :scope="overlays.exportHoldsProject ? 'strip' : 'frame'"
      @fit="frameFlow.fit"
      @select-frame="selectModes.onSelectFrame('export')"
      @select-piece-frame="selectModes.onSelectPieceFrame('export')"
      @pick-frame="overlays.exportPick = $event"
      @export-png="exportFlow.onExportPng"
      @export-pdf="exportFlow.onExportPdf"
      @save-motif-file="onSaveExportedMotif"
      @export-project-file="exportFlow.onSave()"
      @save-maker-name="exportFlow.onSaveMakerName"
    />
  </PanelHost>

  <!--
    Menu and Project (spec 0440, ticket 443; MenuPanel and ProjectPanel cards): one panel host, a dropdown at every width,
    which stays mounted while the two swap. Menu is about the app and the device, Project about the open Project; New
    Project is Menu's subpanel, as is the library. Over the converter Menu opens on its root list, which asks (0861).
  -->
  <PanelHost
    v-if="overlays.openPanel === 'menu' || (overlays.openPanel === 'project' && activeProject)"
    :open="overlays.openPanel"
    :only="['menu', 'project']"
    :sub-title="overlays.openPanel === 'project' ? t.starters.title : installSteps ? t.panels.install.title : overlays.shortcutsOpen ? t.shortcutsHelp.title : overlays.signInOpen ? t.account.signIn : overlays.phoneSavedProjectsOpen ? t.projects.heading : t.projects.newProjectButton"
    :sub-meta="overlays.openPanel === 'menu' && overlays.phoneSavedProjectsOpen && !overlays.signInOpen && !overlays.shortcutsOpen && !installSteps ? String(projects.length + sealed.length) : undefined"
    :sub-key="overlays.openPanel === 'menu' && overlays.shortcutsOpen ? '?' : undefined"
    :sub-width="overlays.openPanel === 'menu' && overlays.shortcutsOpen ? 'var(--panel-width-wide)' : undefined"
    :sub-opener="installSteps ? 'menu-item-install' : overlays.shortcutsOpen ? 'menu-item-shortcuts' : undefined"
    :start-in-sub="overlays.openPanel === 'project' ? overlays.projectOpensOnStarters : overlays.shortcutsOpen || (appPage.page !== 'convert-image' && !overlays.menuOpensOnList && (overlays.menuOpensOnForm || projects.length + sealed.length === 0))"
    @close="overlays.openPanel = null"
  >
    <MenuPanel
      v-if="overlays.openPanel === 'menu'"
      v-model:tools-position="toolPill.toolPillPosition"
      :page="appPage.page"
      :leave="appPage.leave"
      :project-count="projects.length + sealed.length"
      :input-mode="penInput.inputMode"
      :pen-seen="penInput.inputModeAvailable"
      :handedness="penInput.handedness"
      :demo="demo"
      :form-in-demo="demoForm"
      :account="accountFlow.account"
      :may-open-sign-in="accountFlow.mayOpenSignIn"
      :account-unloaded="accountFlow.accountUnloaded"
      @new-project="demo && !demoForm ? onStartDemoAfresh() : ((installSteps = undefined), (overlays.phoneSavedProjectsOpen = false), (overlays.signInOpen = false), (overlays.shortcutsOpen = false))"
      @saved-projects="demo ? ((installSteps = undefined), (overlays.phoneSavedProjectsOpen = true), (overlays.signInOpen = false), (overlays.shortcutsOpen = false)) : onOpenLibrary()"
      @sign-in="(installSteps = undefined), (overlays.signInOpen = true), (overlays.shortcutsOpen = false)"
      @sign-out="accountFlow.onSignOut"
      @delete-account="accountFlow.onRequestDeleteAccount"
      @update:input-mode="penInput.setInputMode"
      @update:handedness="penInput.setHandedness"
      @install-steps="(installSteps = $event), (overlays.signInOpen = false), (overlays.shortcutsOpen = false), (overlays.phoneSavedProjectsOpen = false)"
      @shortcuts="(installSteps = undefined), (overlays.shortcutsOpen = true), (overlays.signInOpen = false), (overlays.phoneSavedProjectsOpen = false)"
      @feedback="feedback.onOpenFeedback"
    />
    <ProjectPanel
      v-else-if="activeProject"
      :project="activeProject"
      :save-failed="saveFailed"
      :unsaved="unsaved"
      :open-elsewhere="openElsewhere"
      :reference="referencePanel"
      :last-file-name="lastFileName"
      :since-file="sinceFile.current"
      :can-save-as="exportFlow.canSaveAs"
      @rename="manageProject.onRenameProject"
      @pick-reference-image="referenceImage.pick($event, 'panel')"
      @set-reference-opacity="referenceImage.setOpacity"
      @remove-reference-image="referenceImage.requestRemove"
      @set-technique="onSetTechnique"
      @set-weave-setting="frameFlow.setWeaveSetting"
      @set-background="backgroundFlow.setBackground"
      @replace-bead="replaceBead.onRequestReplaceBead"
      @save="saveNow"
      @save-project-file="exportFlow.onSave"
      @save-project-file-as="exportFlow.onSaveAs"
      @fit="frameFlow.fit"
      @draw-frame="selectModes.onSelectFrame()"
      @show-frame="frameFlow.bringIntoView"
      @export-frame="overlays.showFrameExport"
      @remove-frame="frameFlow.remove"
      @save-maker-name="exportFlow.onSaveMakerName"
      @clear="deleteAll.onRequestDeleteAll"
      @delete="onRequestDelete"
    />
    <template #sub="{ depth }">
      <!-- Frame from starter (tickets 495, 555, 0596, 1222): the Project panel's subpanel, the categories, a category's
        options, then a Starter's setup, to put its Frame on the open Project as a new Frame. -->
      <template v-if="overlays.openPanel === 'project'">
        <StarterGallery v-if="depth === 1" @choose-category="chosenCategory = $event" />
        <StarterGallery v-else-if="depth === 2" :category="chosenCategory" @choose="chosenStarter = $event" />
        <StarterSetup
          v-else-if="chosenStarter && activeProject"
          :starter="starterById(chosenStarter)"
          :project="activeProject"
          @submit="(choice) => { frameFlow.placeFromStarter(starterById(chosenStarter!), choice); overlays.openPanel = null }"
        />
      </template>
      <!-- Keyboard shortcuts (ticket 1159): Help's Subpanel, or what `?` opens Menu on. -->
      <InstallSteps
        v-else-if="installSteps && depth === 1"
        :way="installSteps"
        :nothing-to-export="projects.length + sealed.length === 0"
        @export-library="exportFlow.onExportLibraryFile"
      />
      <ShortcutsHelp v-else-if="overlays.shortcutsOpen && depth === 1" />
      <!-- Sign in (ticket 0078): the Account section's subpanel, also what Menu opens on back from Google refused. -->
      <SignInPanel
        v-else-if="overlays.signInOpen && depth === 1"
        :refusal="accountFlow.signInRefusal"
        :asks="accountFlow.signInAsks"
        :leaving="accountFlow.signInLeaving"
        :verify="accountFlow.verifySignIn"
        @continue="accountFlow.onContinueWithGoogle"
      />
      <!-- The Projects library: Menu's other subpanel. Picking a Project opens it and closes the panel. -->
      <ProjectsLibrary
        v-else-if="overlays.phoneSavedProjectsOpen && depth === 1"
        :projects="projects"
        :sealed="sealed"
        :active-project-id="activeProjectId"
        deletes-all
        @select="onSelectProjectFromPhoneDrawer"
        @remove="deleteProject.onDelete"
        @import-file="onImportFile"
        @export-all="exportFlow.onExportLibraryFile"
        @delete-all="manageProject.onRequestDeleteAllProjects"
        :shelf="shelfFlow.shelf"
        :add-frame="activeProject ? { off: framesFull(activeProject) ? framesFullReason(t) : undefined } : undefined"
        :at-shelf="atShelf"
        @shelf-shown="atShelf = false"
        @rename="(id, name) => manageProject.onRenameProject(name, id)"
        @paste-motif="onPasteMotif"
        @rename-motif="shelfFlow.rename"
        @move-motif="shelfFlow.move"
        @remove-motif="shelfFlow.remove"
        @save-motif-file="shelfFlow.saveMotif"
        @save-shelf="shelfFlow.saveShelf"
        @save-project-file="exportFlow.onDownloadFileOf"
        @make-project="shelfFlow.makeProject"
        @add-motif-frame="onAddMotifAsFrame"
      />
      <!-- Level 1 is New Project; its Pick a starter pushes the Starter gallery's categories, then a category's options,
        then a Starter's setup (ticket 0596). -->
      <template v-else-if="depth === 1">
        <NewProjectForm
          :name-placeholder="unnamedProjectName"
          :default-maker-name="deviceMakerName"
          @submit="(payload) => { onCreateProject(payload); overlays.openPanel = null }"
          @draft="convertImage.onNewProjectDraft"
          @convert-image="(draft) => { onOpenConvertImage(draft); overlays.openPanel = null }"
        />
      </template>
      <StarterGallery v-else-if="depth === 2" @choose-category="chosenCategory = $event" />
      <StarterGallery v-else-if="depth === 3" :category="chosenCategory" @choose="chosenStarter = $event" />
      <StarterSetup
        v-else-if="chosenStarter"
        :starter="starterById(chosenStarter)"
        @submit="(choice) => { onCreateFromStarter(starterById(chosenStarter!), choice); overlays.openPanel = null }"
      />
    </template>
    <template #footer="{ depth }">
      <AppButton v-if="overlays.openPanel === 'project' && depth === 3" class="app-panels__create" type="submit" form="starter-setup-form" variant="primary" icon="plus" data-testid="create-starter-project">
        {{ t.frame.addFrameButton }}
      </AppButton>
      <AppButton v-else-if="overlays.openPanel !== 'project' && depth === 4" class="app-panels__create" type="submit" form="starter-setup-form" variant="primary" icon="plus" data-testid="create-starter-project">
        {{ t.form.submit }}
      </AppButton>
    </template>
  </PanelHost>
</template>

<style scoped>
.app-panels__create {
  width: 100%;
  height: var(--field-height);
}
</style>
