<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch, watchEffect } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import ProjectsLibrary from '../components/project/ProjectsLibrary.vue'
import ImportClashModal from '../components/import/ImportClashModal.vue'
import { useImportClashFlow } from '../composables/import/useImportClashFlow'
import { useImportFileFlow } from '../composables/import/useImportFileFlow'
import ShelfImportModal from '../components/project/ShelfImportModal.vue'
import { useShelfFlow } from '../composables/project/useShelfFlow'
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

// The Homepage (ticket 77; Homepage card): one canvas box like the editor's (ticket 540, ADR 0073) mid-page: the Canvas
// strip (its slogan and the way into the editor, ticket 0822), one section at a time, the Progress bar. Scrolling turns
// the box to the next section (ticket 0739); it never moves. It only reports which way in was chosen, not where it goes.
const props = defineProps<{
  /** How many Projects this device has saved, read without decoding any; none means a new visitor. */
  projectCount: number
  /** The Projects on this device couldn't be opened (spec 1018): the count is unknown, and Saved Projects says so. */
  libraryUnopened?: boolean
  /** Sending a Report: the Menu's Send feedback works here too (spec 0698), so a beader can say the app won't start. */
  feedback: FeedbackService
  /** The library, opened only once its Saved Projects are shown in the Menu (ticket 0716). */
  openLibrary?: () => Promise<HomepageLibrary>
  /** The Shelf of Motifs the Projects library shows (spec 1284); one in memory if none is given. */
  shelfStore?: ShelfStore
  /** Recently deleted (ticket 1318): what a delete here moves to; one in memory if none is given. */
  deletedStore?: DeletedStore
  /** The Activity log a library file carries (ticket 1321): an import here merges it; none given, it is dropped. */
  activityLogStore?: ActivityLogStore
  /** Reads What's new's notes file in a language (ticket 1047): the page's own Build's, from the Offline copy too. */
  notes?: NotesSource
  /** Opened by "Update ready"'s What's new (ticket 1048): at the coffee screen, What's new unfolded and in view. */
  atWhatsNew?: boolean
  /** The Offline copy's update: What's new shows what waits for Reload, with the toast's Reload (ticket 1049). */
  updates?: AppUpdates
  /** The Menu's Account section (ticket 1113): who is signed in, Sign out and Delete account; a Guest's twin if none. */
  account?: AccountService
}>()
const emit = defineEmits<{
  makeFirstProject: []
  /** The first Project, made at once and opened on the Project panel's Starter gallery (ticket 0953). */
  startFromStarter: []
  openEditor: []
  /** Create free account, and the Menu's Sign in: the editor, on the Sign in Subpanel (tickets 0391, 1113). */
  createAccount: []
  /** The Menu's New Project: the editor, with Menu on the New Project form (ticket 1113). */
  newProject: []
  /** The Menu's Convert image: the editor, on the Convert image page (ticket 1113). */
  /** The editor with no Project open and the Menu on Saved Projects (ticket 0716). */
  openSavedProjects: []
  /** The editor on the Project picked in the Menu's Saved Projects. */
  openProject: [id: string]
  exportAll: [projects: Project[], sealed: SealedProject[], shelf: Shelf]
  /** What's inside's Open editor from here (ticket 0879): the editor on a copy of the demo's Project, kept in the library. */
  openDemoCopy: [snapshot: DemoSnapshot]
}>()

/** What the Homepage's Saved Projects needs of the library (ticket 0716). */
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
// The Menu holds the editor's rows (ticket 1113): the device's settings, the Shortcuts help and
// the Account section work here; New Project, Convert image and Sign in open the editor on them.
const preferences = useDevicePreferences()
const toolsPosition = preferences.get('toolPillPosition')
const pen = usePenInputMode(preferences)
/** Whether Menu's Subpanel is Keyboard shortcuts rather than the Projects library (ticket 1159). */
const shortcutsOpen = ref(false)
/** Whose Install app steps the Subpanel shows (ticket 1385); none while another Subpanel is its own. */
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
/** The width from which What's inside has its editor, as in the CSS (481px): a phone has the plain list (ticket 0797). */
const EDITOR_FROM = 481
const bodyEl = ref<HTMLElement>()
const bodySize = useElementSize(bodyEl)
/** A phone's box (ticket 0827): its own bar in place of the Progress bar, the way in on it, and no zoom. */
const phone = computed(() => (bodySize.width.value || window.innerWidth) < EDITOR_FROM)
const zoomPercent = computed(() => (phone.value ? 100 : zoom.percent.value))
/** A screen past 1440 × 900 grows the box and its sections by this (ticket 1059); the strip and the bar keep their size. */
const screenScale = useHomepageScale()
/** How much the sections are drawn larger: the beader's zoom, stepped from the grown size Fit is (ticket 1059). */
const contentScale = computed(() => (zoomPercent.value / 100) * screenScale.value)
/** The content's own width once zoomed: the width its layout is made for (the CSS asks the container the same). */
const pageWidth = computed(() => (bodySize.width.value || window.innerWidth) / contentScale.value)
/** The sections laid out for a phone's width: What's inside's and the promises' grouped lists, the plans stacked, and
 * each section's end saying what is next (ticket 0827). */
const narrow = computed(() => pageWidth.value < EDITOR_FROM)
/** The width from which What's inside's list stands beside its demo, as the CSS's 1000px steps (ticket 0830). */
const LIST_FROM = 1000
const wide = computed(() => pageWidth.value >= LIST_FROM)
/** The drawing area's plain ground: the device's Canvas background, no position marks (the box is a page, not a Canvas). */
const boxStyle = computed(() => {
  const color = canvasBackground.background.value?.color
  return color ? { '--canvas-bg': color } : undefined
})

/** Whether the library couldn't be opened: the list says so, with Reload. */
const libraryFailed = ref(props.libraryUnopened === true)
/** The library, once the Menu's Saved Projects opened it (ticket 0716); until then the count read at the start. */
const library = shallowRef<HomepageLibrary>()
const count = computed(() => (library.value ? library.value.projects.value.length + library.value.sealed.value.length : props.projectCount))
/** No Projects saved: Welcome's way in makes the first, and the plans show No account alone (ticket 0871). */
const isNew = computed(() => count.value === 0 && !libraryFailed.value)

// The sections (tickets 0739, 0744, 0801): one at a time in the box, which never moves; the page itself never scrolls.
// This list is the one place they are named and ordered: the page draws them and turns between them, the Progress bar
// its steps.
const sections = computed<HomepageSection[]>(() => [
  {
    // Welcome (tickets 0830, 1157): the way in is its own, the same reports as the strip's; its cuff weaves while shown.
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
    // Say hello's Send feedback opens the Feedback sheet as the Menu's row does (ticket 0823).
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
    // A new visitor's plans are No account alone, under its own heading (ticket 0871).
    heading: isNew.value ? t.value.homepage.plans.alone.heading : t.value.homepage.plans.heading,
    title: 'inside',
    shows: PlanTiles,
    // A phone's list has no growing and no fade: Show all opens it (ticket 0827).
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
/** On Welcome the way in is the section's own, so the strip's is away (ticket 0830); a phone's strip has none to hide. */
const wayInAway = computed(() => !phone.value && sections.value[section.value]?.id === 'welcome')
const pageEl = ref<HTMLElement>()
const boxEl = ref<HTMLElement>()
/** From 19 November to 13 January the Winter charms and their three marks stand in for the two marks (ticket 1102). */
const winter = winterShown(new Date(), window.location.search, import.meta.env.DEV)
/** The section shown: the one truth of where the Homepage is, which every way of turning it sets (ticket 0801). */
const section = ref(props.atWhatsNew ? Math.max(0, sections.value.findIndex((entry) => entry.id === 'coffee')) : 0)
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

/** The section shown, as drawn: what the keys and More below scroll when it is taller than its room. */
function shownSection() {
  return sectionEls.get(sections.value[section.value]!.id)
}

/** Back, Next, the steps and every scroll and key: the box turns to the section at once, however far it is. */
function goTo(index: number) {
  if (index === section.value || index < 0 || index >= sections.value.length) return
  section.value = index
}

// Wheel, trackpad, swipe and keys turn the box one section at a time; a section taller than its room scrolls inside
// itself first, the plans' scroll growing the free list.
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

/** The demo editor in What's inside is only to watch (ticket 0879): a wheel over it is the page's own, never the editor's
 * pan, so a section taller than its room scrolls (and turns) over the editor too. */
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

/** Where a section is drawn: the one shown, or the side it slid out to. */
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

// The free list (tickets 0742, 0801): scrolling the plans section grows No account's list, the plans scrolling up as it
// grows, and the section reaches as far as the whole list needs.
const sectionEls = shallowReactive(new Map<string, HTMLElement>())
/** What each section shows, by its id: the plans' tiles are what the free list is measured in. */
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

// More below (tickets 0826, 0870): only while the section shown scrolls further; a press scrolls it on.
const moreBelow = useMoreBelow({ shown: shownSection })

/** A section's own scroll: the plans' grows the free list. */
function onSectionScroll(id: string, event: Event) {
  if (id === 'plans') freeGrowth.scrolled((event.target as HTMLElement).scrollTop)
}

// The Menu's Saved Projects (ticket 0716): the editor's list, its × asking the editor's Delete question first (ticket
// 0842), a pick opening the editor on it.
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

/** The Shelf in the Menu's Projects library (spec 1284): everything but Paste, which opens the editor. */
const shelfFlow = useShelfFlow({
  store: props.shelfStore ?? memoryShelfStore(),
  currentProject: () => undefined,
  selection: () => undefined,
  showToast,
  messages: () => t.value,
  locale: () => locale.value,
  deleted: { keep: (motif) => void recentlyDeleted.keepMotif(motif), undo: (id) => void recentlyDeleted.drop(id) },
  addProject: (project) => library.value?.addProjects([withDefaultMakerName(project, preferences.get('makerName').value)]),
  dialogs,
})

/** An import's clashes asked and answered here too (ticket 1308); the Homepage keeps no reference images' pictures. */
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

/** Import file (ticket 1313): the same handler as the app's, its toast saying where things landed. */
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

/** Whether the Menu's Saved Projects is waiting for the library to arrive. */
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

/** Export library, from the Projects library and from Install app's steps (ticket 1385). */
function exportLibrary() {
  if (library.value) emit('exportAll', library.value.projects.value, library.value.sealed.value, shelfFlow.shelf.value)
}

/** The phone bar's main button: into the editor as the strip's way in goes, a new visitor making their first Project. */
function goIn() {
  if (isNew.value) emit('makeFirstProject')
  else emit('openEditor')
}
/** What's inside's Open editor from here (ticket 0879): the demo's Project, kept and opened at the demo's bead size on
 * screen, the page's zoom taken in; the plain way in should the demo have none yet. */
function openFromHere(snapshot: DemoSnapshot | undefined) {
  if (!snapshot) return emit('openEditor')
  const scale = contentScale.value
  emit('openDemoCopy', snapshot.view ? { ...snapshot, view: { ...snapshot.view, zoom: snapshot.view.zoom * scale } } : snapshot)
}
/** The Menu row's action, whose name the strip's library button shows with the count (tickets 0716, 0822). */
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
      <!-- The two faint X1 marks beside the box, drifting a little as the box turns; in winter the charms and theirs. -->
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
            <!-- On a phone the way in is the phone bar's; the strip keeps Projects library, its icon and count (ticket 0827). -->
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
            <!-- The way into the editor beside Menu (ticket 0822): the hero's buttons, moved into the strip. -->
            <template v-else-if="!phone" #way-in>
              <AppButton v-if="isNew" variant="primary" size="sm" data-testid="homepage-make-first" @click="emit('makeFirstProject')">
                {{ t.homepage.makeFirstProject }}
              </AppButton>
              <template v-else>
                <AppButton variant="primary" size="sm" data-testid="homepage-open-editor" @click="emit('openEditor')">
                  {{ t.homepage.openEditor }}
                </AppButton>
                <!-- Projects library (ticket 0716): the editor with no Project open and the Menu on its list. -->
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
              @import-file="importFile.onFile"
              @rename="(id, name) => manageProject.onRenameProject(name, id)"
              @paste-motif="emit('openSavedProjects')"
              @rename-motif="shelfFlow.rename"
              @move-motif="shelfFlow.move"
              @remove-motif="shelfFlow.remove"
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
        <!-- Delete your account? (ticket 0082), asked from the Menu's Account section as in the editor. -->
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
                <!-- On a phone each section but the last ends saying what is next (ticket 0827). -->
                <NextLine v-if="narrow && index < sections.length - 1" :section="stepName(sections[index + 1]!)" />
                <!-- The plans section reaches on as far as the free list grows (ticket 0742). -->
                <span
                  v-if="entry.id === 'plans' && !narrow"
                  class="homepage__free-room"
                  :style="{ height: `calc(100% + ${freeGrowth.room.value}px)` }"
                  aria-hidden="true"
                />
              </section>
            </div>
          </main>
          <!-- At the drawing area's foot, so it rides on whatever bar sits under it (ticket 0826). -->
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
/* The page (tickets 0739, 0801): the theme's own ground, never scrolling itself; the stage holds the box in its middle,
 * and a section turns in it by every way of scrolling. */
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

/* Two faint X1 marks outside the box (the drawn layer is gone): `accent`, behind it, drifting as the box turns from the
 * first section (`--progress` 0) to the last (1); cut at the screen's edge. */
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

/* The canvas box (ticket 540, ADR 0073): the Canvas strip on top, one section under it, the Progress bar below, as the
 * editor's box is laid out. */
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

/* The box meets the screen's edges, so its strip and bar are square too. */
.homepage :deep(:is(.canvas-strip, .progress-bar)) {
  border-radius: 0;
}

/* The drawing area: the Canvas background, plain. */
.homepage__body {
  position: relative;
  display: flex;
  flex: 1 1 0;
  min-height: 0;
  background-color: var(--canvas-bg, var(--canvas));
}

/* The zoom scales the content; the layout is made for the width it ends up with, so the text reflows and the page never
 * scrolls sideways. */
/* The strip sizes itself by the box's width, as the editor's by its shell's (ticket 0797). */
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

/* One section at a time in the room left (ticket 0739): the one shown, the ones before slid up and faded, the ones after
 * waiting below; a section taller than the room scrolls inside itself. */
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

/* On a phone every section 16 16 24 (ticket 0827). */
@container homepage (max-width: 480px) {
  .homepage__section {
    padding: var(--space-16) var(--space-16) var(--space-24);
  }
}

/* What's inside gives its demo the box's whole width (ticket 0825); the phone's plain list keeps the phone's room. */
@container homepage (min-width: 481px) {
  .homepage__section--inside {
    max-width: none;
    padding: var(--space-8) var(--space-16) var(--space-16);
  }
}

.homepage__section--shown {
  transition-delay: 0s;
}

/* The nudge (ticket 0784): the first section lifts and settles once, the way it starts to turn. */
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

/* The room the plans section scrolls on into as the free list grows (tickets 0742, 0801): its own scroll grows the list. */
.homepage__free-room {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  pointer-events: none;
  visibility: hidden;
}

/* Centred while it fits; taller than its room it starts at the top, so the whole of it scrolls into view. */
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

/* Reduced motion: the sections swap without sliding. */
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
