<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch, watchEffect } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import ProjectsLibrary from '../components/project/ProjectsLibrary.vue'
import ImportClashModal from '../components/import/ImportClashModal.vue'
import { useImportClashFlow } from '../composables/import/useImportClashFlow'
import { useImportFileFlow } from '../composables/import/useImportFileFlow'
import ShelfImportModal from '../components/project/ShelfImportModal.vue'
import { useShelfFlow } from '../composables/project/useShelfFlow'
import { useExportFlow } from '../composables/export/useExportFlow'
import { withFilesSaved } from '../domain/beadsSinceFile'
import type { DownloadFile } from '../services/fileDownload'
import type { PictureStore } from '../services/pictureStore'
import type { SinceFileStore } from '../services/sinceFileStore'
import { useProjectManageFlow } from '../composables/project/useProjectManageFlow'
import type { Shelf } from '../domain/shelf'
import { memoryShelfStore, type ShelfStore } from '../services/shelfStore'
import { memoryDeletedStore, type DeletedStore } from '../services/deletedStore'
import type { ActivityLogStore } from '../services/activityLogStore'
import { mergedActivity } from '../domain/activityLog'
import { useRecentlyDeleted } from '../composables/project/useRecentlyDeleted'
import LoadingState from '../components/ui/LoadingState.vue'
import LibraryUnopened from '../components/shell/LibraryUnopened.vue'
import { controlAction } from '../composables/shell/controlRegistry'
import type { ProjectLibrary } from '../composables/project/useProjectLibrary'
import { useDeleteProjectFlow } from '../composables/project/useDeleteProjectFlow'
import type { Project } from '../domain/project'
import type { SealedProject } from '../domain/sealedProject'
import CanvasStrip from '../components/canvas/CanvasStrip.vue'
import MenuPanel from '../components/shell/MenuPanel.vue'
import PanelHost from '../components/shell/PanelHost.vue'
import { useElementSize } from '../composables/ui/useElementSize'
import { useMediaQuery } from '../composables/ui/useMediaQuery'
import AppLogo from '../components/ui/AppLogo.vue'
import { useCanvasBackground } from '../theme/useCanvasBackground'
import CoffeeScreen from './CoffeeScreen.vue'
import { wheelPixels } from './wheelTurn'
import type { DemoSnapshot } from './demoCopy'
import WhatsInside from './inside/WhatsInside.vue'
import MoreBelow from './MoreBelow.vue'
import NextLine from './NextLine.vue'
import PhoneBar from './PhoneBar.vue'
import PlanTiles from './PlanTiles.vue'
import SectionBar from './SectionBar.vue'
import WelcomeTile from './WelcomeTile.vue'
import { welcomeHeading } from './welcomeCopy'
import WinterCharms from './WinterCharms.vue'
import { winterShown } from './winterCharms'
import { homepageTitle } from './pageCopy'
import { stepName, type HomepageSection } from './sections'
import { useFreeGrowth } from './useFreeGrowth'
import { useMoreBelow } from './useMoreBelow'
import { useScrollNudge } from './useScrollNudge'
import { useSectionInput } from './useSectionInput'
import { provideI18n } from '../i18n/useI18n'
import { HOMEPAGE_MAX_ZOOM_PERCENT, HOMEPAGE_MIN_ZOOM_PERCENT, useHomepageScale, useHomepageZoom } from './homepageZoom'
import { fillBlanks } from '../domain/fillBlanks'
import FeedbackSheet from '../components/shell/FeedbackSheet.vue'
import ShortcutsHelp from '../components/shell/ShortcutsHelp.vue'
import InstallSteps from '../components/shell/InstallSteps.vue'
import ConfirmModal from '../components/ui/ConfirmModal.vue'
import { useAccountFlow } from '../composables/shell/useAccountFlow'
import { usePenInputMode } from '../composables/shell/usePenInputMode'
import { useThemePick } from '../theme/useThemePick'
import { memoryAccount } from '../services/memoryAccount'
import { useDevicePreferences } from '../services/devicePreferences'
import { withDefaultMakerName } from '../domain/makerName'
import type { AccountService } from '../services/account'
import ToastRegion from '../components/ui/ToastRegion.vue'
import { useDialogs } from '../composables/shell/useDialogs'
import { useFeedbackFlow } from '../composables/shell/useFeedbackFlow'
import { provideBetaFeedback } from '../composables/ui/betaFeedback'
import { useToasts } from '../composables/ui/useToasts'
import type { FeedbackService } from '../services/feedback'
import type { NotesSource } from '../services/notesFile'
import type { AppUpdates } from '../services/offlineShell'

// It only reports which way in was chosen, not where it goes.
const props = defineProps<{
  /** Read without decoding any Project; none means a new visitor. */
  projectCount: number
  /** The count is unknown, and Saved Projects says so. */
  libraryUnopened?: boolean
  /** Here too, so a beader can say the app won't start. */
  feedback: FeedbackService
  /** Called only once Saved Projects are shown in the Menu. */
  openLibrary?: () => Promise<HomepageLibrary>
  /** In memory if none is given. */
  shelfStore?: ShelfStore
  /** In memory if none is given. */
  deletedStore?: DeletedStore
  /** None given, the log an imported library file carries is dropped. */
  activityLogStore?: ActivityLogStore
  /** The browser's download if none is given. */
  downloadFile?: DownloadFile
  /** Reference images' pictures, which go into a Project file. */
  pictureStore?: Pick<PictureStore, 'get'>
  /** Each Project's Beads since last file, which saving its file resets. */
  sinceFiles?: SinceFileStore
  notes?: NotesSource
  /** Opened by "Update ready"'s What's new: at the coffee screen, What's new unfolded and in view. */
  atWhatsNew?: boolean
  updates?: AppUpdates
  /** A Guest's twin if none. */
  account?: AccountService
}>()
const emit = defineEmits<{
  makeFirstProject: []
  /** Made at once and opened on the Project panel's Starter gallery. */
  startFromStarter: []
  openEditor: []
  /** The editor, on the Sign in Subpanel. */
  createAccount: []
  newProject: []
  /** The editor with no Project open. */
  openSavedProjects: []
  openProject: [id: string]
  exportAll: [projects: Project[], sealed: SealedProject[], shelf: Shelf]
  /** On a copy of the demo's Project, kept in the library. */
  openDemoCopy: [snapshot: DemoSnapshot]
}>()

type HomepageLibrary = Pick<ProjectLibrary, 'projects' | 'sealed' | 'removed' | 'removeProject' | 'removeProjects' | 'restoreRemoved' | 'forgetRemoved' | 'addProjects' | 'entryOf' | 'replaceProject' | 'replaceImported'>

const { t, locale, setLocale } = provideI18n()
watchEffect(() => {
  document.title = homepageTitle(t.value)
})

const menuOpen = ref(false)
// The Homepage has no app shell: its dialogs, the Feedback sheet and Delete, have a registry and toasts of their own.
const dialogs = useDialogs()
const { toasts, show: showToast, dismiss: dismissToast } = useToasts()
const canvasBackground = useCanvasBackground()
const feedback = useFeedbackFlow({ feedback: props.feedback, locale: () => locale.value, messages: () => t.value, showToast, dialogs })
provideBetaFeedback((subject) => feedback.onOpenFeedback('general', { message: `${subject}\n\n` }))
const zoom = useHomepageZoom()
// The device's settings, the Shortcuts help and the Account section work here; New Project, Convert image and Sign in
// open the editor on them.
const preferences = useDevicePreferences()
const toolsPosition = preferences.get('toolPillPosition')
const pen = usePenInputMode(preferences)
const shortcutsOpen = ref(false)
const installSteps = ref<'ios' | 'mac'>()
watch(menuOpen, (open) => {
  if (open) return
  shortcutsOpen.value = false
  installSteps.value = undefined
})
const themePick = useThemePick()
const accountFlow = useAccountFlow({
  dismissToast,
  account: props.account ?? memoryAccount(),
  messages: () => t.value,
  showToast,
  openMenu: (on) => (on === 'sign-in' ? emit('createAccount') : (menuOpen.value = true)),
  foldedSections: preferences.get('panelSectionsClosed'),
  settings: {
    language: { value: () => locale.value, set: setLocale },
    theme: { value: () => themePick.pick.value, set: themePick.setPick },
  },
  dialogs,
})
watch(menuOpen, (open) => open && accountFlow.askAgain())
/** As in the CSS (481px): a phone has the plain list. */
const EDITOR_FROM = 481
const bodyEl = ref<HTMLElement>()
const bodySize = useElementSize(bodyEl)
const phone = computed(() => (bodySize.width.value || window.innerWidth) < EDITOR_FROM)
const zoomPercent = computed(() => (phone.value ? 100 : zoom.percent.value))
/** The strip and the bar keep their size. */
const screenScale = useHomepageScale()
/** The beader's zoom, stepped from the grown size Fit is. */
const contentScale = computed(() => (zoomPercent.value / 100) * screenScale.value)
/** The content's own width once zoomed: the CSS asks the container the same. */
const pageWidth = computed(() => (bodySize.width.value || window.innerWidth) / contentScale.value)
/** Laid out for a phone's width, which a large zoom reaches on a desktop too. */
const narrow = computed(() => pageWidth.value < EDITOR_FROM)
/** As the CSS's 1000px steps. */
const LIST_FROM = 1000
const wide = computed(() => pageWidth.value >= LIST_FROM)
/** No position marks: the box is a page, not a Canvas. */
const boxStyle = computed(() => {
  const color = canvasBackground.background.value?.color
  return color ? { '--canvas-bg': color } : undefined
})

const libraryFailed = ref(props.libraryUnopened === true)
/** Until the Menu's Saved Projects opened it, the count read at the start stands in. */
const library = shallowRef<HomepageLibrary>()
const count = computed(() => (library.value ? library.value.projects.value.length + library.value.sealed.value.length : props.projectCount))
const isNew = computed(() => count.value === 0 && !libraryFailed.value)

// The one place the sections are named and ordered: the page draws them and turns between them, the Progress bar its
// steps.
const sections = computed<HomepageSection[]>(() => [
  {
    id: 'welcome',
    heading: welcomeHeading(t.value, locale.value),
    step: t.value.homepage.sections.welcome,
    title: 'inside',
    centred: true,
    shows: WelcomeTile,
    with: (): Record<string, unknown> => ({
      phone: narrow.value,
      isNew: isNew.value,
      count: count.value,
      onMakeFirstProject: () => emit('makeFirstProject'),
      onOpenEditor: () => emit('openEditor'),
      onOpenSavedProjects: () => emit('openSavedProjects'),
      onStartFromStarter: () => emit('startFromStarter'),
      shown: sections.value[section.value]?.id === 'welcome',
    }),
  },
  {
    id: 'inside',
    heading: t.value.homepage.whatsInside,
    title: 'inside',
    shows: WhatsInside,
    with: (): Record<string, unknown> => ({ class: narrow.value ? undefined : 'homepage__fill', withEditor: !narrow.value, wide: wide.value, shown: sections.value[section.value]?.id === 'inside', onOpenFromHere: openFromHere }),
  },
  {
    id: 'coffee',
    heading: t.value.homepage.coffee.title,
    title: 'hidden',
    centred: true,
    shows: CoffeeScreen,
    with: (): Record<string, unknown> => ({
      phone: narrow.value,
      shown: sections.value[section.value]?.id === 'coffee',
      notes: props.notes,
      whatsNewOpen: props.atWhatsNew,
      updates: props.updates,
      onFeedback: () => feedback.onOpenFeedback('general'),
    }),
  },
  {
    id: 'plans',
    heading: isNew.value ? t.value.homepage.plans.alone.heading : t.value.homepage.plans.heading,
    title: 'inside',
    shows: PlanTiles,
    // A phone's list has no growing and no fade: Show all opens it.
    with: () => ({
      phone: narrow.value,
      isNew: isNew.value,
      freeHeight: narrow.value ? undefined : freeGrowth.height.value,
      freeOpen: narrow.value || freeGrowth.open.value,
      onMakeFirstProject: () => emit('makeFirstProject'),
      onOpenEditor: () => emit('openEditor'),
      onCreateAccount: () => emit('createAccount'),
    }),
  },
])
const plansIndex = computed(() => sections.value.findIndex((entry) => entry.id === 'plans'))
/** On Welcome the way in is the section's own; a phone's strip has none to hide. */
const wayInAway = computed(() => !phone.value && sections.value[section.value]?.id === 'welcome')
const pageEl = ref<HTMLElement>()
const boxEl = ref<HTMLElement>()
const winter = winterShown(new Date(), window.location.search, import.meta.env.DEV)
/** The one truth of where the Homepage is, which every way of turning sets. */
const section = ref(props.atWhatsNew ? Math.max(0, sections.value.findIndex((entry) => entry.id === 'coffee')) : 0)
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

/** What the keys and More below scroll when it is taller than its room. */
function shownSection() {
  return sectionEls.get(sections.value[section.value]!.id)
}

function goTo(index: number) {
  if (index === section.value || index < 0 || index >= sections.value.length) return
  section.value = index
}

// A section taller than its room scrolls inside itself first, the plans' scroll growing the free list.
const input = useSectionInput({
  section,
  count: () => sections.value.length,
  page: () => pageEl.value,
  shown: shownSection,
  held: () => menuOpen.value || !!dialogs.open.value,
  reducedMotion,
  turn: goTo,
})
const nudge = useScrollNudge({ onFirst: () => section.value === 0, reducedMotion })

/** The demo editor is only to watch: a wheel over it is the page's own, never the editor's pan. */
function onWheelFirst(event: WheelEvent) {
  if (!(event.target instanceof Element) || !event.target.closest('.inside-editor')) return
  event.stopPropagation()
  onWheel(event)
  // The editor's panel lets no scroll chain past it, so the section is scrolled by hand.
  const room = event.target.closest('.homepage__section')
  if (!event.defaultPrevented && room) {
    event.preventDefault()
    room.scrollTop += wheelPixels(event, pageEl.value?.clientHeight ?? window.innerHeight)
  }
}

function onWheel(event: WheelEvent) {
  nudge.scrolled()
  input.onWheel(event)
}

function onTouchStart(event: TouchEvent) {
  nudge.acted()
  input.onTouchStart(event)
}

function onTouchEnd(event: TouchEvent) {
  if (input.onTouchEnd(event)) nudge.scrolled()
}

/** A key that scrolls or turns the page means the beader knows it scrolls; any other only holds the nudge off. */
function onKeydown(event: KeyboardEvent) {
  input.onKeydown(event)
  if (event.defaultPrevented) nudge.scrolled()
  else nudge.acted()
}

function sectionState(index: number) {
  return index === section.value ? 'shown' : index < section.value ? 'before' : 'after'
}

// The page holds the focus when it opens, so a screen reader starts in it; the keys turn it from anywhere.
onMounted(() => {
  pageEl.value?.focus({ preventScroll: true })
  // Capturing, to come before the editor's own wheel; the listener goes with the page element.
  pageEl.value?.addEventListener('wheel', onWheelFirst, { capture: true })
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

// Scrolling the plans section grows No account's list, and the section reaches as far as the whole list needs.
const sectionEls = shallowReactive(new Map<string, HTMLElement>())
/** The plans' tiles are what the free list is measured in. */
const shownIn = shallowReactive(new Map<string, unknown>())
const plans = computed(() => shownIn.get('plans') as InstanceType<typeof PlanTiles> | undefined)
const plansSection = computed(() => sectionEls.get('plans'))
const freeGrowth = useFreeGrowth({
  section: plansSection,
  freeWindow: () => plans.value?.freeWindow,
  freeTile: () => plans.value?.freeTile,
  zoom: () => contentScale.value,
})
const remeasureFree = () => void nextTick(freeGrowth.remeasure)
onMounted(() => {
  remeasureFree()
  void document.fonts?.ready.then(remeasureFree)
})
watch([locale, contentScale, bodySize.width, bodySize.height, () => section.value === plansIndex.value, isNew], remeasureFree)

const moreBelow = useMoreBelow({ shown: shownSection })

function onSectionScroll(id: string, event: Event) {
  if (id === 'plans') freeGrowth.scrolled((event.target as HTMLElement).scrollTop)
}

const recentlyDeleted = useRecentlyDeleted({
  store: props.deletedStore ?? memoryDeletedStore(),
  addProjects: (projects) => library.value?.addProjects(projects),
  holds: (id) => !!library.value?.entryOf(id),
  restoreMotif: (motif) => shelfFlow.restoreDeleted(motif),
})
const deleteProject = useDeleteProjectFlow({
  findProject: (id) => library.value?.entryOf(id),
  removeProject: (id) => library.value?.removeProject(id),
  restoreRemoved: () => library.value?.restoreRemoved(),
  forgetRemoved: () => library.value?.forgetRemoved(),
  removeProjects: (ids) => library.value?.removeProjects(ids),
  removedProjects: () => library.value?.removed.value.map((each) => each.project) ?? [],
  keepDeleted: (projects) => void recentlyDeleted.keepProjects(projects),
  undoDeleted: (ids) => void recentlyDeleted.dropMany(ids),
  showToast,
  toastShowing: (id) => toasts.value.some((toast) => toast.id === id),
  messages: () => t.value,
  locale: () => locale.value,
})

async function picturesOf(projectIds: readonly string[]) {
  const found = await Promise.all(projectIds.map(async (id) => [id, await props.pictureStore?.get(id)] as const))
  return new Map(found.filter((entry): entry is [string, Blob] => entry[1] !== undefined))
}

/** The library's file buttons save through the editor's own flow. */
const exportFlow = useExportFlow({
  currentProject: () => undefined,
  projects: () => library.value?.projects.value ?? [],
  sealed: () => library.value?.sealed.value ?? [],
  replaceProject: (project) => library.value?.replaceProject(project),
  downloadFile: props.downloadFile,
  picturesOf,
  onFileSaved: (ids, fileName) => props.sinceFiles?.write(withFilesSaved(props.sinceFiles.read(), ids, fileName, Date.now())),
  showToast,
  messages: () => t.value,
  locale: () => locale.value,
})

/** Everything but Paste, which opens the editor. */
const shelfFlow = useShelfFlow({
  store: props.shelfStore ?? memoryShelfStore(),
  currentProject: () => undefined,
  selection: () => undefined,
  showToast,
  messages: () => t.value,
  locale: () => locale.value,
  deleted: { keep: (motif) => void recentlyDeleted.keepMotif(motif), undo: (id) => void recentlyDeleted.drop(id) },
  addProject: (project) => {
    const [added] = library.value?.addProjects([withDefaultMakerName(project, preferences.get('makerName').value)]) ?? []
    if (added) emit('openProject', added.id)
  },
  saveMotifs: exportFlow.onSaveMotifFile,
  dialogs,
})

/** The Homepage keeps no reference images' pictures. */
const importClash = useImportClashFlow({
  held: () => [...(library.value?.projects.value ?? []), ...(library.value?.sealed.value ?? [])],
  replaceImported: (project) => library.value?.replaceImported(project) ?? (() => {}),
  openProject: (id) => emit('openProject', id),
  commit: ({ added }) => {
    if (added.length > 0) library.value?.addProjects(added)
    importFile.landed(added)
  },
  showToast,
  messages: () => t.value,
  dialogs,
})

const importFile = useImportFileFlow({
  importProjects: importClash.onImport,
  importShelf: shelfFlow.importShelf,
  importActivity: (log) => {
    const store = props.activityLogStore
    if (store && Object.keys(log).length > 0) store.write(mergedActivity(store.read(), log))
  },
  importMotifFile: shelfFlow.importMotifFile,
  openProject: (id) => emit('openProject', id),
  showToast,
  messages: () => t.value,
  locale: () => locale.value,
})

const manageProject = useProjectManageFlow({
  currentProject: () => undefined,
  projects: () => library.value?.projects.value ?? [],
  sealed: () => library.value?.sealed.value ?? [],
  replaceProject: (project) => library.value?.replaceProject(project),
  removeAllProjects: () => {},
  saveAllProjects: () => Promise.resolve(false),
  saveProjectFile: () => Promise.resolve(false),
  deleteProject: () => {},
  dialogs,
})

const libraryLoading = ref(false)

async function showSavedProjects() {
  if (library.value || libraryLoading.value) return
  libraryLoading.value = true
  try {
    library.value = await props.openLibrary?.()
  } catch {
    libraryFailed.value = true
  } finally {
    libraryLoading.value = false
  }
}

function exportLibrary() {
  if (library.value) emit('exportAll', library.value.projects.value, library.value.sealed.value, shelfFlow.shelf.value)
}

function goIn() {
  if (isNew.value) emit('makeFirstProject')
  else emit('openEditor')
}
/** At the demo's bead size on screen, the page's zoom taken in; the plain way in should the demo have none yet. */
function openFromHere(snapshot: DemoSnapshot | undefined) {
  if (!snapshot) return emit('openEditor')
  const scale = contentScale.value
  emit('openDemoCopy', snapshot.view ? { ...snapshot, view: { ...snapshot.view, zoom: snapshot.view.zoom * scale } } : snapshot)
}
/** The Menu row's action, so the strip's library button has the same name. */
const savedProjects = controlAction('saved-projects')
</script>

<template>
  <div
    ref="pageEl"
    class="homepage-page"
    tabindex="-1"
    data-testid="homepage-page"
    @wheel="onWheel"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
    @touchcancel.passive="input.onTouchCancel"
    @pointerdown="nudge.acted"
  >
    <div class="homepage-page__stage" :style="{ '--progress': section / Math.max(1, sections.length - 1), '--homepage-scale': screenScale }">
      <span class="homepage-page__marks">
        <WinterCharms v-if="winter" :box="boxEl" :drawing="bodyEl" :covered="menuOpen || !!dialogs.open.value" :scale="screenScale" />
        <template v-else>
          <AppLogo class="homepage-page__mark homepage-page__mark--large" :size="420" data-testid="homepage-mark" />
          <AppLogo class="homepage-page__mark homepage-page__mark--small" :size="120" data-testid="homepage-mark" />
        </template>
      </span>

      <div ref="boxEl" class="homepage" :style="boxStyle" data-testid="homepage">
        <div class="homepage__strip">
          <CanvasStrip
            page="homepage"
            :open-panel="menuOpen ? 'menu' : null"
            :zoom-percent="zoom.percent.value"
            :zoom-min-percent="HOMEPAGE_MIN_ZOOM_PERCENT"
            :zoom-max-percent="HOMEPAGE_MAX_ZOOM_PERCENT"
            :way-in-away="wayInAway"
            @select-panel="menuOpen = !menuOpen"
            @zoom-in="zoom.zoomIn"
            @zoom-out="zoom.zoomOut"
            @reset="zoom.reset"
            @report-translation="feedback.onOpenFeedback('translation')"
          >
            <!-- On a phone the way in is the phone bar's. -->
            <template v-if="phone && !isNew" #library>
              <AppButton
                variant="box"
                :action="savedProjects"
                :aria-label="fillBlanks(t.homepage.library, { library: savedProjects.name(t), count })"
                data-testid="homepage-saved-projects"
                @click="emit('openSavedProjects')"
              >
                {{ count }}
              </AppButton>
            </template>
            <template v-else-if="!phone" #way-in>
              <AppButton v-if="isNew" variant="primary" size="sm" data-testid="homepage-make-first" @click="emit('makeFirstProject')">
                {{ t.homepage.makeFirstProject }}
              </AppButton>
              <template v-else>
                <AppButton variant="primary" size="sm" data-testid="homepage-open-editor" @click="emit('openEditor')">
                  {{ t.homepage.openEditor }}
                </AppButton>
                <AppButton size="sm" :action="savedProjects" data-testid="homepage-saved-projects" @click="emit('openSavedProjects')">
                  <span class="canvas-strip__way-in-name">{{ savedProjects.name(t) }}</span><template v-if="!libraryFailed"> · {{ count }}</template>
                </AppButton>
              </template>
            </template>
          </CanvasStrip>
        </div>
        <PanelHost
          v-if="menuOpen"
          open="menu"
          :only="['menu']"
          :sub-title="installSteps ? t.panels.install.title : shortcutsOpen ? t.shortcutsHelp.title : t.projects.heading"
          :sub-meta="installSteps || shortcutsOpen || libraryFailed ? undefined : String(count)"
          :sub-key="shortcutsOpen ? '?' : undefined"
          :sub-width="shortcutsOpen ? 'var(--panel-width-wide)' : undefined"
          :sub-opener="installSteps ? 'menu-item-install' : undefined"
          @close="menuOpen = false"
        >
          <MenuPanel
            v-model:tools-position="toolsPosition"
            page="homepage"
            :project-count="count"
            :count-unknown="libraryFailed"
            :input-mode="pen.inputMode.value"
            :pen-seen="pen.inputModeAvailable.value"
            :handedness="pen.handedness.value"
            :account="accountFlow.account.value"
            :may-open-sign-in="accountFlow.mayOpenSignIn"
            :account-unloaded="accountFlow.accountUnloaded.value"
            @new-project="emit('newProject')"
            @open-editor="emit('openEditor')"
            @saved-projects="(installSteps = undefined), (shortcutsOpen = false), showSavedProjects()"
            @sign-in="emit('createAccount')"
            @sign-out="accountFlow.onSignOut"
            @delete-account="accountFlow.onRequestDeleteAccount"
            @update:input-mode="pen.setInputMode"
            @update:handedness="pen.setHandedness"
            @shortcuts="(installSteps = undefined), (shortcutsOpen = true)"
            @install-steps="(installSteps = $event), (shortcutsOpen = false), showSavedProjects()"
            @feedback="feedback.onOpenFeedback"
          />
          <template #sub="{ depth }">
            <InstallSteps v-if="depth === 1 && installSteps && !libraryFailed" :way="installSteps" :nothing-to-export="count === 0" @export-library="exportLibrary" />
            <ShortcutsHelp v-else-if="depth === 1 && shortcutsOpen" />
            <LibraryUnopened v-else-if="depth === 1 && libraryFailed" list />
            <LoadingState v-else-if="depth === 1 && libraryLoading" compact :text="t.projects.loading" />
            <ProjectsLibrary
              v-else-if="depth === 1 && library"
              :projects="library.projects.value"
              :sealed="library.sealed.value"
              @select="emit('openProject', $event)"
              @remove="deleteProject.onDelete"
              :shelf="shelfFlow.shelf.value"
              @import-files="importFile.onFiles"
              @rename="(id, name) => manageProject.onRenameProject(name, id)"
              @paste-motif="emit('openSavedProjects')"
              @rename-motif="shelfFlow.rename"
              @move-motif="shelfFlow.move"
              @remove-motif="shelfFlow.remove"
              @save-project-file="exportFlow.onDownloadFileOf"
              @save-motif-file="shelfFlow.saveMotif"
              @save-shelf="shelfFlow.saveShelf"
              @make-project="shelfFlow.makeProject"
              @export-all="exportLibrary"
            />
          </template>
        </PanelHost>
        <ImportClashModal
          v-if="dialogs.open.value === 'import-clash' && importClash.pending.value"
          :clashes="importClash.pending.value.clashes"
          @answer="importClash.onAnswer"
          @cancel="importClash.onCancel"
        />
        <ShelfImportModal
          v-if="dialogs.open.value === 'shelf-import' && shelfFlow.pendingImport.value"
          :file="shelfFlow.pendingImport.value.incoming.length"
          :mine="shelfFlow.pendingImport.value.mine"
          @answer="shelfFlow.onImportAnswer"
        />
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

        <div ref="bodyEl" class="homepage__body" data-testid="homepage-body">
          <main class="homepage__page" :style="{ zoom: contentScale }">
            <div class="homepage__sections">
              <section
                v-for="(entry, index) in sections"
                :key="entry.id"
                :ref="(el) => el ? sectionEls.set(entry.id, el as HTMLElement) : sectionEls.delete(entry.id)"
                class="homepage__section"
                :class="[
                  `homepage__section--${sectionState(index)}`,
                  `homepage__section--${entry.id}`,
                  {
                    'homepage__section--centred': entry.centred,
                    'homepage__section--nudge': index === 0 && section === 0 && nudge.nudging.value,
                  },
                ]"
                :aria-labelledby="entry.title === 'above' ? `homepage-${entry.id}` : undefined"
                :aria-label="entry.title === 'hidden' ? entry.heading : undefined"
                :data-testid="`homepage-section-${entry.id}`"
                @scroll.passive="onSectionScroll(entry.id, $event)"
              >
                <h2 v-if="entry.title === 'above'" :id="`homepage-${entry.id}`" class="homepage__heading">{{ entry.heading }}</h2>
                <component
                  :is="entry.shows"
                  v-bind="entry.with?.()"
                  :ref="(shown: unknown) => (shown ? shownIn.set(entry.id, shown) : shownIn.delete(entry.id))"
                />
                <NextLine v-if="narrow && index < sections.length - 1" :section="stepName(sections[index + 1]!)" />
                <!-- The plans section reaches on as far as the free list grows. -->
                <span
                  v-if="entry.id === 'plans' && !narrow"
                  class="homepage__free-room"
                  :style="{ height: `calc(100% + ${freeGrowth.room.value}px)` }"
                  aria-hidden="true"
                />
              </section>
            </div>
          </main>
          <!-- So it rides on whatever bar sits under it. -->
          <MoreBelow v-if="moreBelow.shows.value" @more="input.more" />
        </div>
        <PhoneBar v-if="phone" :section="section" :sections="sections" @go="goTo">
          <AppButton variant="primary" data-testid="homepage-phone-way-in" data-wrap-ok @click="goIn">
            {{ isNew ? t.homepage.makeFirstProject : t.homepage.openEditor }}
          </AppButton>
        </PhoneBar>
        <SectionBar v-else :section="section" :sections="sections" :nudging="nudge.nudging.value" @go="goTo" />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The page never scrolls itself. */
.homepage-page {
  position: fixed;
  inset: 0;
  overflow: hidden;
  overscroll-behavior: none;
  color: var(--ink);
  background: var(--page-ground);
  outline: none;
}

.homepage-page__stage {
  position: relative;
  box-sizing: border-box;
  display: flex;
  justify-content: center;
  height: 100%;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}

/* `--progress` is 0 at the first section, 1 at the last. */
.homepage-page__marks {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.homepage-page__mark {
  position: absolute;
  z-index: 0;
  color: var(--accent);
  pointer-events: none;
  transition: transform var(--section-turn) var(--ease-standard);
}

.homepage-page__mark--large {
  top: 14%;
  left: calc(50% - min(50%, var(--homepage-box-width) * var(--homepage-scale) / 2) - var(--homepage-mark-large) / 2 - var(--space-24));
  stroke-width: 1.4;
  opacity: 0.07;
  transform: translateY(calc(5rem - 13.75rem * var(--progress)));
}

.homepage-page__mark--small {
  right: calc(50% - min(50%, var(--homepage-box-width) * var(--homepage-scale) / 2) - var(--homepage-mark-small) - var(--space-32));
  bottom: 10%;
  stroke-width: 2.6;
  opacity: 0.16;
  transform: translateY(calc(-3.75rem + 10.625rem * var(--progress)));
}

.homepage {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: calc(var(--homepage-box-width) * var(--homepage-scale));
  height: 100%;
  overflow: hidden;
  color: var(--ink);
  background: var(--box);
}

/* The box meets the screen's edges. */
.homepage :deep(:is(.canvas-strip, .progress-bar)) {
  border-radius: 0;
}

.homepage__body {
  position: relative;
  display: flex;
  flex: 1 1 0;
  min-height: 0;
  background-color: var(--canvas-bg, var(--canvas));
}

/* The layout is made for the width it ends up with, so the text reflows and the page never scrolls sideways. */
.homepage__strip {
  container: shell / inline-size;
}

.homepage__page {
  container: homepage / inline-size;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* A section taller than the room scrolls inside itself. */
.homepage__sections {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
}

.homepage__section {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-width: 67.5rem;
  margin: 0 auto;
  padding: var(--space-4) var(--space-8) var(--space-12);
  overflow-y: auto;
  overscroll-behavior: contain;
  transition:
    opacity var(--section-turn) var(--ease-standard),
    transform var(--section-turn) var(--ease-standard),
    visibility 0s linear var(--section-turn);
}

@container homepage (min-width: 744px) {
  .homepage__section {
    padding: var(--space-8) var(--space-24) var(--space-24);
  }
}

@container homepage (min-width: 1024px) {
  .homepage__section {
    padding-right: var(--space-32);
    padding-left: var(--space-32);
  }
}

@container homepage (max-width: 480px) {
  .homepage__section {
    padding: var(--space-16) var(--space-16) var(--space-24);
  }
}

@container homepage (min-width: 481px) {
  .homepage__section--inside {
    max-width: none;
    padding: var(--space-8) var(--space-16) var(--space-16);
  }
}

.homepage__section--shown {
  transition-delay: 0s;
}

.homepage__section--nudge {
  animation: homepage-nudge var(--nudge-length) both;
}

@keyframes homepage-nudge {
  0% {
    transform: none;
    opacity: 1;
    animation-timing-function: var(--ease-out);
  }

  40% {
    transform: translateY(calc(var(--nudge-lift) * -1));
    opacity: var(--nudge-fade);
    animation-timing-function: var(--ease-standard);
  }

  100% {
    transform: none;
    opacity: 1;
  }
}

.homepage__section--before,
.homepage__section--after {
  visibility: hidden;
  opacity: 0;
}

.homepage__section--before {
  transform: translateY(calc(var(--section-shift) * -1)) scale(var(--section-scale));
}

.homepage__section--after {
  transform: translateY(var(--section-shift)) scale(var(--section-scale));
}

/* The plans section scrolls on into it as the free list grows. */
.homepage__free-room {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  pointer-events: none;
  visibility: hidden;
}

/* Taller than its room it starts at the top, so the whole of it scrolls into view. */
.homepage__section--centred {
  justify-content: center;
  justify-content: safe center;
}

.homepage__heading {
  flex: none;
  margin: 0 0 var(--space-12);
  font: var(--type-serif-heading);
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
}

.homepage__fill {
  flex: 1 1 0;
  min-height: 0;
}

@media (prefers-reduced-motion: reduce) {
  .homepage__section {
    transform: none !important;
    transition: none;
    animation: none;
  }

  .homepage-page__mark {
    transition: none;
  }
}
</style>
