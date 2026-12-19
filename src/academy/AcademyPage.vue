<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import ConfirmModal from '../components/ui/ConfirmModal.vue'
import ToastRegion from '../components/ui/ToastRegion.vue'
import CanvasStrip from '../components/canvas/CanvasStrip.vue'
import FeedbackSheet from '../components/shell/FeedbackSheet.vue'
import InstallSteps from '../components/shell/InstallSteps.vue'
import MenuPanel from '../components/shell/MenuPanel.vue'
import PanelHost from '../components/shell/PanelHost.vue'
import ShortcutsHelp from '../components/shell/ShortcutsHelp.vue'
import { useAccountFlow } from '../composables/shell/useAccountFlow'
import { useDialogs } from '../composables/shell/useDialogs'
import { useFeedbackFlow } from '../composables/shell/useFeedbackFlow'
import { usePenInputMode } from '../composables/shell/usePenInputMode'
import { useToasts } from '../composables/ui/useToasts'
import { signInAddress } from '../domain/account'
import { newProjectAddress, savedProjectsAddress } from '../domain/openingAddress'
import type { Project } from '../domain/project'
import { editorUrl } from '../homepage/homepageRoute'
import { pagesBase } from '../i18n/addressLocale'
import { provideI18n } from '../i18n/useI18n'
import type { AccountService } from '../services/account'
import { useDevicePreferences } from '../services/devicePreferences'
import type { FeedbackService } from '../services/feedback'
import { memoryAccount } from '../services/memoryAccount'
import { useThemePick } from '../theme/useThemePick'
import AcademyArticle from './AcademyArticle.vue'
import AcademyIndex from './AcademyIndex.vue'
import { articleIn, articlesIn } from './articles'
import { useChosenStage } from './useChosenStage'

// The Academy (ticket 1392; Academy card): the Homepage's Canvas strip over `page-ground` (Menu, whose editor-only rows
// leave for the editor, Open the editor, Language), then the index (ticket 1394) or an Article. It never leaves itself:
// it says where to go; the index's chosen stage is kept in its own address.
const props = defineProps<{
  /** The Article the address names; none for the index. */
  slug: string
  /** How many Projects the device holds, for the Menu's Saved Projects. */
  projectCount: number
  /** The Projects couldn't be opened (spec 1018): Saved Projects says so in the editor. */
  libraryUnopened?: boolean
  /** Sending a Report: the Menu's Send feedback and the Language list's translation report. */
  feedback: FeedbackService
  /** The Menu's Account section; a Guest's twin if none. */
  account?: AccountService
}>()
const emit = defineEmits<{
  /** Leaves for another page of the app, at this address. */
  leave: [address: string]
  /** An Article's live demo's Open editor from here (ticket 1397): the editor on a copy of its Project. */
  openDemoCopy: [project: Project]
}>()

const { t, locale, setLocale } = provideI18n()
const shown = computed(() => (props.slug ? articleIn(props.slug, locale.value) : undefined))
const articles = computed(() => articlesIn(locale.value))
const stage = useChosenStage()
// The tab's title, and the description a link preview shows: the Article's own, the Academy's line for the index.
watchEffect(() => {
  document.title = `${shown.value?.article.title ?? t.value.academy.title} · ${t.value.app.title}`
  let description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!description) {
    description = document.createElement('meta')
    description.name = 'description'
    document.head.append(description)
  }
  description.content = shown.value?.article.lead ?? t.value.academy.line
})
/** The editor's address in the address's language, which the language switch changes. */
const editor = computed(() => editorUrl(pagesBase()))

const menuOpen = ref(false)
// The page has no app shell: its dialogs, the Feedback sheet and Delete account, have a registry and toasts of their own.
const dialogs = useDialogs()
const { toasts, show: showToast, dismiss: dismissToast } = useToasts()
const feedback = useFeedbackFlow({ feedback: props.feedback, locale: () => locale.value, messages: () => t.value, showToast, dialogs })
const preferences = useDevicePreferences()
const toolsPosition = preferences.get('toolPillPosition')
const pen = usePenInputMode(preferences)
/** Which Subpanel Menu shows: Keyboard shortcuts, or one browser's Install app steps; none for the Menu alone. */
const sub = ref<'shortcuts' | 'ios' | 'mac'>()
watch(menuOpen, (open) => {
  if (!open) sub.value = undefined
})
const themePick = useThemePick()
const accountFlow = useAccountFlow({
  dismissToast,
  account: props.account ?? memoryAccount(),
  messages: () => t.value,
  showToast,
  openMenu: (on) => (on === 'sign-in' ? emit('leave', signInAddress(editor.value)) : (menuOpen.value = true)),
  foldedSections: preferences.get('panelSectionsClosed'),
  settings: {
    language: { value: () => locale.value, set: setLocale },
    theme: { value: () => themePick.pick.value, set: themePick.setPick },
  },
  dialogs,
})
watch(menuOpen, (open) => open && accountFlow.askAgain())
</script>

<template>
  <div class="academy" data-testid="academy">
    <div class="academy__strip">
      <CanvasStrip page="academy" :open-panel="menuOpen ? 'menu' : null" @select-panel="menuOpen = !menuOpen" @report-translation="feedback.onOpenFeedback('translation')">
        <template #way-in>
          <AppButton variant="primary" size="sm" :href="editor" data-testid="academy-open-editor">{{ t.homepage.openEditor }}</AppButton>
        </template>
      </CanvasStrip>
    </div>
    <PanelHost
      v-if="menuOpen"
      open="menu"
      :only="['menu']"
      :sub-title="sub === 'shortcuts' ? t.shortcutsHelp.title : t.panels.install.title"
      :sub-key="sub === 'shortcuts' ? '?' : undefined"
      :sub-width="sub === 'shortcuts' ? 'var(--panel-width-wide)' : undefined"
      :sub-opener="sub && sub !== 'shortcuts' ? 'menu-item-install' : undefined"
      @close="menuOpen = false"
    >
      <MenuPanel
        v-model:tools-position="toolsPosition"
        page="academy"
        :project-count="projectCount"
        :count-unknown="libraryUnopened"
        :input-mode="pen.inputMode.value"
        :pen-seen="pen.inputModeAvailable.value"
        :handedness="pen.handedness.value"
        :account="accountFlow.account.value"
        :may-open-sign-in="accountFlow.mayOpenSignIn"
        :account-unloaded="accountFlow.accountUnloaded.value"
        @new-project="emit('leave', newProjectAddress(editor))"
        @open-editor="emit('leave', editor)"
        @saved-projects="emit('leave', savedProjectsAddress(editor))"
        @sign-in="emit('leave', signInAddress(editor))"
        @sign-out="accountFlow.onSignOut"
        @delete-account="accountFlow.onRequestDeleteAccount"
        @update:input-mode="pen.setInputMode"
        @update:handedness="pen.setHandedness"
        @shortcuts="sub = 'shortcuts'"
        @install-steps="sub = $event"
        @feedback="feedback.onOpenFeedback"
      />
      <template #sub="{ depth }">
        <ShortcutsHelp v-if="depth === 1 && sub === 'shortcuts'" />
        <!-- Export library is the editor's Saved Projects' (ticket 1385); the Academy holds no library to export. -->
        <InstallSteps
          v-else-if="depth === 1 && sub && sub !== 'shortcuts'"
          :way="sub"
          :nothing-to-export="libraryUnopened || projectCount === 0"
          @export-library="emit('leave', savedProjectsAddress(editor))"
        />
      </template>
    </PanelHost>
    <FeedbackSheet
      v-if="dialogs.open.value === 'feedback' && feedback.feedbackRequest.value"
      :request="feedback.feedbackRequest.value"
      :verify="feedback.verifyFeedback"
      :send="feedback.sendReport"
      :copy="feedback.copyReport"
      :shrink="feedback.shrinkScreenshot"
      @cancel="feedback.onCloseFeedback"
    />
    <ConfirmModal
      v-if="dialogs.open.value === 'delete-account'"
      data-testid="delete-account-modal"
      :title="t.account.deleteTitle"
      :message="t.account.deleteMessage"
      :confirm-label="t.account.deleteConfirm"
      :cancel-label="t.panels.project.cancel"
      @confirm="accountFlow.onConfirmDeleteAccount"
      @cancel="accountFlow.onCancelDeleteAccount"
    />
    <ToastRegion :toasts="toasts" @dismiss="dismissToast" />

    <!-- Running text: titles and links wrap as they need to. -->
    <main class="academy__page" data-wrap-ok>
      <AcademyArticle v-if="shown" :shown="shown" :articles="articles" :editor="editor" :stage="stage.chosen.value" @open-demo-copy="emit('openDemoCopy', $event)" />
      <AcademyIndex v-else :articles="articles" :chosen="stage.chosen.value" @choose="stage.choose" />
    </main>
  </div>
</template>

<style scoped>
/* The Academy card's page: `page-ground` under the strip, one column at most `--academy-width` wide, 32px from the
 * sides; it scrolls as a page. */
.academy {
  min-height: 100dvh;
  color: var(--ink);
  background: var(--page-ground);
}

.academy__strip {
  container: shell / inline-size;
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--page-ground); /* Opaque: the strip has no fill of its own, and the page scrolls under it. */
}

.academy__strip :deep(.canvas-strip) {
  border-radius: 0;
}

.academy__page {
  box-sizing: border-box;
  max-width: calc(var(--academy-width) + 2 * var(--space-32));
  margin: 0 auto;
  padding: var(--space-32);
}

/* Narrow: the page sits 16px in from the sides, so the index's rows keep their room (Academy card, Sizes). */
@media (width < 600px) {
  .academy__page {
    padding: var(--space-16);
  }
}
</style>
