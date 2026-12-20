import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey } from 'vue'
import { provideI18n } from '../../i18n/useI18n'
import { plural } from '../../i18n/plural'
import { useThemePick } from '../../theme/useThemePick'
import { browserServices, type Services } from '../../services/index'
import { devicePreferencesKey } from '../../services/devicePreferences'
import { isFrameLayer, type FrameId, type FrameRef, type GridPosition } from '../../domain/grid'
import { useMediaQuery } from '../ui/useMediaQuery'
import { UNDER_TABLET_QUERY } from '../../rendering/rulerScale'
import type { Layer } from '../../domain/layers'
import { selectionExportable } from '../../domain/selectionExport'
import { selectionFrame, selectionHasBeads, selectionHoldsAllBeads, selectionLayer } from '../../domain/selection'
import type { FramePress } from '../../rendering/frameHandles'
import type { SheetArea } from '../tools/selectionBarPlacement'
import type { Tool } from '../../domain/tool'
import { useAppShortcutTable } from './useAppShortcutTable'
import { usePageZoomLock } from './usePageZoomLock'
import { useBackClosesPage } from './useBackClosesPage'
import { useUnloadGuard } from './useUnloadGuard'
import { useViewportGuard } from './useViewportGuard'
import { usePenInputMode } from './usePenInputMode'
import { useProjectManageFlow } from '../project/useProjectManageFlow'
import { useA11yAnnouncer } from '../ui/useA11yAnnouncer'
import { useCanvasFraming } from '../canvas/useCanvasFraming'
import { useCanvasPointer } from '../canvas/useCanvasPointer'
import { useConvertImageFlow } from '../import/useConvertImageFlow'
import { loadColorCatalog } from '../../services/colorCatalogs'
import { useEdit } from '../project/useEdit'
import { useDeleteAllFlow } from '../project/useDeleteAllFlow'
import { useFrameFlow } from '../project/useFrameFlow'
import { useFrameStaysToast } from '../project/useFrameStaysToast'
import { useRemoveLineFlow } from '../project/useRemoveLineFlow'
import { useRotateSelectionFlow } from '../tools/useRotateSelectionFlow'
import { useRotateFrameFlow } from '../tools/useRotateFrameFlow'
import { useRotateCanvasFlow } from '../canvas/useRotateCanvasFlow'
import { useFitFlow } from '../canvas/useFitFlow'
import { hasOpenLayer } from '../ui/useOverlayLayer'
import { scopeRoom, useShellScope } from '../ui/shellScope'
import { useDocumentTitle } from './useDocumentTitle'
import { provideTitleBlockFold } from '../canvas/useTitleBlockFold'
import { provideIdlePieces } from '../canvas/idlePieces'
import { useBackgroundFlow } from '../project/useBackgroundFlow'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { canvasOf, frameOf, lettersOn, projectNameOf, quarterTurnOf, rowMarksOn, withRowMarks, withStartBackground, type Layered } from '../../domain/layerRecord'
import { canvasWeave } from '../../domain/layerWeave'
import { useExportFlow } from '../export/useExportFlow'
import { useImportClashFlow } from '../import/useImportClashFlow'
import { useImportFileFlow } from '../import/useImportFileFlow'
import { useImportSwitchFlow } from '../import/useImportSwitchFlow'
import { useDefaultMakerName } from '../project/useDefaultMakerName'
import { withDefaultMakerName } from '../../domain/makerName'
import { useNewProjectFlow } from '../project/useNewProjectFlow'
import type { OpenPanel } from './openPanel'
import type { PaletteCode } from '../../domain/palette'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import { useOverlayVisibility } from './useOverlayVisibility'
import { useSignInPrompt } from './useSignInPrompt'
import { useUpdatePrompt } from './useUpdatePrompt'
import { usePaintStroke } from '../tools/usePaintStroke'
import { usePickColor } from '../tools/usePickColor'
import { radialScreenOf, useRadialToolboxFlow } from '../tools/useRadialToolboxFlow'
import { usePinchPan } from '../canvas/usePinchPan'
import { useProjectLabels } from '../project/useProjectLabels'
import { useProjectLibrary } from '../project/useProjectLibrary'
import { useStorageAskFlow } from '../project/useStorageAskFlow'
import { useSavedProjectConfirms } from '../project/useSavedProjectConfirms'
import { useDeleteProjectFlow } from '../project/useDeleteProjectFlow'
import { useSafeStart } from '../project/useSafeStart'
import { useRemoveColorFlow } from '../palette/useRemoveColorFlow'
import { useReplaceBeadFlow } from '../palette/useReplaceBeadFlow'
import { useRowOps } from '../project/useRowOps'
import { useRowInView } from '../canvas/useRowInView'
import type { ProjectSort } from '../../domain/projectSort'
import { useDuplicateProject } from '../project/useDuplicateProject'
import { useLinkedFileNames } from '../project/useLinkedFileNames'
import { SHELF_SECTION_ID, useShelfFlow } from '../project/useShelfFlow'
import { useRecentlyDeleted } from '../project/useRecentlyDeleted'
import { useLibrarySize } from '../project/useLibrarySize'
import type { ShelfImport } from '../../domain/shelf'
import { useSelectionGesture } from '../tools/useSelectionGesture'
import { useSettledProject } from '../project/useSettledProject'
import { useSaveOnPageHide } from '../project/useSaveOnPageHide'
import { useKeepViewOnPageHide } from '../canvas/useKeepViewOnPageHide'
import { useSpaceDragPan } from '../canvas/useSpaceDragPan'
import { useToasts } from '../ui/useToasts'
import { provideBeadColors, useBeadColors } from '../palette/useBeadColors'
import { provideBetaFeedback } from '../ui/betaFeedback'
import { useArmedToolToasts } from '../tools/useArmedToolToasts'
import { usePillTileNames } from '../tools/usePillTileNames'
import { provideAddAllColors, provideColorNudge, provideColorPick, provideMoveColor, provideMoveSection, providePaletteLetters, provideRemoveAddedColor, provideRemoveSection, useProjectPalette } from '../tools/usePalette'
import { useToolAndColor } from '../tools/useToolAndColor'
import { useToolPill } from '../tools/useToolPill'
import { useMirrorFlow } from '../tools/useMirrorFlow'
import { useUndoHistory } from '../project/useUndoHistory'
import { useBeadsSinceFile } from '../project/useBeadsSinceFile'
import { useActivityLog } from '../project/useActivityLog'
import { useSaveReminder } from '../project/useSaveReminder'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { useAppPage, type LibraryView } from './useAppPage'
import { useDialogs } from './useDialogs'
import { useFeedbackFlow } from './useFeedbackFlow'
import { useAccountFlow } from './useAccountFlow'
import { REFERENCE_SECTION_ID, useReferenceImageFlow } from '../project/useReferenceImageFlow'
import { usePictureBarFlow } from '../project/usePictureBarFlow'

/** The panel whose Select a frame armed the framing drag (ticket 0847): Export comes back once the Frame is set. */
type FramingFrom = 'frame' | 'export'

/** A touch device whose window is under 600px on its shorter side, either way up (MarginSheet card, Expanded on a
 * phone; ticket 1290). */
const PHONE_QUERY = '(pointer: coarse) and (max-width: 599.98px), (pointer: coarse) and (max-height: 599.98px)'

/** The shell width from which the strip shows the Project's name, as its CSS asks (CanvasStrip card, ticket 0986). */
const STRIP_NAME_FROM = 1024
/** The rows and columns an arrow moves an area by (ticket 0808). */
const ARROW_STEPS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

// The app's composition root (ADR 0020): wires every composable together and hands each part of the shell its own
// context (ticket 0618); nothing here decides anything. Deps are lazy arrows so composables can reference each other.
// Call once from the root setup (see provideAppShell).
function wireAppShell(services: Services, options: ShellOptions) {
  /** The Homepage's demo (ticket 0797) leaves out what belongs to the page, and its New Project starts it afresh. */
  const demo = options.demo
  /** Where this shell lives: the whole page for the editor, a box for the Homepage's demo (ticket 0797). */
  const scope = useShellScope()
  const { t, locale, setLocale } = provideI18n(services.devicePreferences)
  // The theme pick is shared by the header's controls; this is where it is first read, from this device's preferences.
  const themePick = useThemePick(services.devicePreferences)

  /** Which dialog shows (ticket 0618): every flow that asks a question opens it here, so the root holds one value. */
  const dialogs = useDialogs()

  /** Which App page fills the canvas box, and the leave guard the page may register (ADR 0085, ticket 0756). */
  const appPage = useAppPage()

  // The Project library and persistence (ticket 55, ADR 0012): replaceProject is the single commit point for the open
  // Project and saves as it lands; a dragged stroke defers its save per cell and writes once at the end (see
  // usePaintStroke).
  /** Safe start (ticket 0716): a Project whose last open never drew a frame is held back sealed, and none opens. */
  const safeStart = useSafeStart({ note: services.openingNote })
  const {
    projects,
    sealed,
    entryOf,
    openProject,
    activeProjectId,
    activeProject,
    saveFailed,
    unsaved,
    addProject,
    addProjects,
    names: projectNames,
    replaceProject,
    replaceImported,
    removeProject,
    removeProjects,
    removed: removedProject,
    restoreRemoved,
    forgetRemoved,
    removeAllProjects,
    fillMakerName,
    flushPendingSave,
    noteClosing,
    saveNow,
    openElsewhere,
    workHere,
  } = useProjectLibrary(services.libraryStore, { held: safeStart.held, locks: services.projectLocks })
  /** The dialog asking a tab whose Project is open in another tab whether to work here instead: up while it is open
   * there, and back on any press on the read-only Canvas once put aside for Open another Project. */
  const openElsewhereAsked = dialogs.flag('open-elsewhere')
  const openingAddress = services.openingAddress()
  // `?open=saved-projects` lands with no Project open; `?project=<id>` is opened below, through the Saved Projects pick.
  if (openingAddress.savedProjects || openingAddress.project) activeProjectId.value = undefined
  safeStart.follow(() => activeProject.value && { id: activeProject.value.id, name: projectNameOf(activeProject.value) })
  /** The Project that didn't open last time, while it is still sealed in the library: the notice row names it. */
  const missedProject = computed(() => sealed.value.find((project) => project.id === safeStart.missed.value?.id))

  const currentProject = () => activeProject.value
  const messages = () => t.value
  const currentLocale = () => locale.value

  /** Short-lived results, shown as toasts in the canvas box (ticket 76). */
  const { toasts, show: showToast, dismiss: dismissToast } = useToasts()

  /** The tab names the open Project at every width (ticket 0986); the demo's box leaves the page's title alone. */
  if (!demo) useDocumentTitle({ projectName: () => activeProject.value && projectNameOf(activeProject.value), appTitle: () => t.value.app.title })

  /** "Update ready", once a newer version has downloaded behind the open page (ticket 69). */
  if (!demo) useUpdatePrompt({ updates: services.appUpdates, messages, locale: currentLocale, showToast })

  /** "Sign in", once the host's sign-in has run out under an app opened from the device (ticket 1041). */
  if (!demo) useSignInPrompt({ signIn: services.appSignIn, messages, showToast })

  /** The device's last Background pick (ticket 0666): a new Project's layers start on it, and keep it on every device. */
  const backgrounds = useCanvasBackground(currentProject, services.devicePreferences)
  /** This device's maker's name (ticket 1383), what a new Project starts with. */
  const deviceMakerName = services.devicePreferences.get('makerName')
  /** A new Project opens on the device's last Background with a first color that shows on it (ticket 0838). */
  const addNewProject = (project: Parameters<typeof addProject>[0]) => {
    addProject(withStartBackground(project, backgrounds.start.value))
    onStartOn(backgrounds.projectTheme.value.canvas)
  }

  // Convert image (spec 0645, ADR 0010, ADR 0086): an App page creating a new Project, independent of the open one, so
  // nothing here touches replaceProject, undo or the Row lock.
  const convertImage = useConvertImageFlow({
    dialogs,
    appPage,
    addProject: addNewProject,
    makerName: () => deviceMakerName.value,
    decodeImage: services.decodeImage,
    loadCatalog: loadColorCatalog,
    // Close with no Project open goes back to the New Project form the converter was opened from (ticket 0861).
    onClosed: () => {
      if (!activeProject.value) overlays.openMenuOnForm()
    },
    // Opened from the reference image's All settings, Add to Canvas puts the beads on the open Project (ticket 0883).
    addToCanvas: (grid, laid, codes) => pictureBar.addGrid(grid, laid, codes),
    convertChoices: services.devicePreferences.get('convertChoices'),
    gridStepInfoOff: services.devicePreferences.get('gridStepInfoOff'),
    showToast,
    messages,
  })

  /** A Menu action that leaves the page asks the page's guard first, and only goes on once it has been let go (ADR 0085). */
  const afterLeaving =
    <Args extends unknown[]>(action: (...args: Args) => void) =>
    async (...args: Args) => {
      if (await appPage.leave()) action(...args)
    }

  /** New-Project creation, blank or from a Starter (tickets 196, 0596). */
  const { onCreateProject, onCreateFirstProject, onCreateFromStarter, unnamedName } = useNewProjectFlow({
    addProject: addNewProject,
    projectNames,
    messages,
    makerName: () => deviceMakerName.value,
  })
  const defaultMakerName = useDefaultMakerName({ makerName: deviceMakerName, fillMakerName, showToast, messages, locale: currentLocale })
  /** New Project's Name placeholder: what the Project is called if it stays empty (ticket 0866). */
  const unnamedProjectName = computed(unnamedName)

  /** The Rulers toggle (R, the canvas strip's button): on by default and kept on the device. */
  const showRulers = services.devicePreferences.get('rulers')
  const toggleRulers = () => void (showRulers.value = !showRulers.value)

  /** The input mode toggle (tickets 325, 326): offered once a pen has been seen. */
  const { inputMode, inputModeAvailable, setInputMode, surfaceInputMode, handedness, setHandedness } = usePenInputMode(services.devicePreferences)

  /** Whether touch leads the device. */
  const touch = useMediaQuery('(pointer: coarse)')

  /** Canvas sizing, zoom and the strip's size/zoom meta (tickets 27, 57, 197). */
  const { bindCanvasArea, zoom, scroll, viewPlaced, zoomIn, zoomOut, setZoom, resetZoom, panBy, carryBy, scrollBy, centreOn, bringIntoView, visibleCentre, keptView, canvasOnScreen, isAtFit, stripZoomPercent, orientation: canvasOrientation, twistPhase, turnCanvas, pinchStep, endTwist, onToolPillPlaced, frameExpanded, expandedFrame, expandedContent, toggleFrameExpand, collapseFrame, onExpandedMeasured } =
    useCanvasFraming({
      currentProject,
      keepTwist: (turned) => rotateCanvasFlow.onTwistTable(turned),
      compact: typeof window === 'undefined' ? undefined : useMediaQuery(UNDER_TABLET_QUERY),
      phone: typeof window === 'undefined' ? undefined : useMediaQuery(PHONE_QUERY),
      touch,
      // The address's view, for the Project it names (What's inside's Open editor from here, ticket 0879); at the plain
      // address, the view the tab left its Project at, for a reload (ticket 1108).
      opening: openingAddress.project
        ? openingAddress.view && { project: openingAddress.project, view: openingAddress.view }
        : openingAddress.savedProjects || openingAddress.firstProject ? undefined : services.keptView.read(),
    })
  useKeepViewOnPageHide(
    services.keptView,
    () => {
      // An expanded Frame is not kept: a reload opens unexpanded, at its fit (ticket 1169).
      const view = frameExpanded.value ? undefined : keptView()
      return activeProject.value && view && { project: activeProject.value.id, view }
    },
    () => activeProject.value !== undefined && viewPlaced.value,
  )

  /** Recently deleted (ticket 1318): Projects and Motifs wait here 7 days, kept on the device outside every Project. */
  const recentlyDeleted = useRecentlyDeleted({
    store: services.deletedStore,
    addProjects,
    holds: (id) => projects.value.some((project) => project.id === id) || sealed.value.some((project) => project.id === id),
    restoreMotif: (motif) => shelfFlow.restoreDeleted(motif),
  })

  /** Every Project in the library, sealed ones too, the one Delete holds for Undo (ticket 0983) and those in Recently
   * deleted: what a Project's records beside the library are kept for. */
  const libraryIds = () => [
    ...projects.value.map((project) => project.id),
    ...sealed.value.map((project) => project.id),
    ...removedProject.value.map((each) => each.project.id),
    ...recentlyDeleted.projectIds(),
  ]

  /** Beads since last file (ticket 0796): Edit, Undo and Redo count, any Project file save puts it back to 0. */
  const sinceFile = useBeadsSinceFile({ currentProject, libraryIds, libraryIdsReady: recentlyDeleted.loaded, store: services.sinceFiles })
  const activity = useActivityLog({ currentProject, store: services.activityLog, since: services.devicePreferences.get('activitySince') })
  /** An Edit, Undo or Redo is counted for the Save reminder and on the Activity map (ticket 1321). */
  const countChange = (before: Layered, after: Layered, sign: 1 | -1) => {
    sinceFile.count(before, after, sign)
    activity.count(before, after, sign)
  }

  /** Undo/redo history and the commit/step logic around it (ticket 189). Its deps reach for Selection
   * state declared below, through lazy arrows only called at runtime. */
  const {
    canUndo,
    canRedo,
    record: recordHistory,
    reset: resetHistory,
    onUndo: undoStep,
    onRedo,
  } = useUndoHistory({
    currentProject,
    // Undo and Redo stop Row done's motion on the Pattern (ticket 0730).
    restore: (snapshot) => {
      rowOps.stopRowMotion()
      editing.restore(snapshot)
    },
    settle: () => editing.settle(),
    countChange,
  })

  /** Every undoable change to the open Project (ADR 0036), and the session resets it runs. Its deps reach for Selection
   * state declared below, through lazy arrows only called at runtime. */
  const editing = useEdit({
    currentProject,
    replaceProject,
    recordHistory,
    resetAfterFrameChange: () => {
      clearSelectionAndHover()
    },
    flushPendingSave,
    countChange,
    onRowsHeld: () => rowOps.tellMarkedDone(),
    // Open in another tab (ticket 0937): nothing changes here, so no Undo step and no bead counted since the last file.
    readOnly: () => openElsewhere.value,
  })
  const { edit } = editing

  /** Mirror (ADR 0082, ticket 0750): the Project's one Mirror, its place and bar settings, and Mirror mode. */
  const mirror = useMirrorFlow({ currentProject, replaceProject, edit, showToast, messages, locale: () => locale.value })

  /** The Select tool's whole gesture (ticket 63): the Selection, the in-session clipboard, the in-progress press and
   * the Select-tool paste preview. Only ever called into while Select is the active tool, or from a command that
   * isn't tied to a tool. */
  const {
    selection,
    refusals: selectionRefusals,
    beginPress: beginSelectPress,
    extendPress: extendSelection,
    endPress: endSelectPress,
    lastMarked,
    cancelPress: cancelSelectPress,
    cancel: backOutOfSelect,
    leaveSelectTool,
    copy: copySelected,
    pasteAt: pasteAtGesture,
    deleteSelection: onEmptySelection,
    cut: cutSelected,
    copyBlock,
    armRuled,
    ruledName,
    armPaste,
    turnCopy,
    dismissPaste: leavePasteMode,
    fill: fillSelection,
    tapPiece,
    selectAll: selectAllBeads,
    beginAdjust,
    dragAdjust,
    endAdjust,
    dropAdjust,
    resume: resumeSelectionDrag,
    pastePreviewCells,
    pastePreviewStamp,
    clearSelection: resetSelection,
    moveSelectionBy,
    carriedProject,
    carriedPiece,
    pasteProjectionActive,
    hasClipboard,
    pasted,
  } = useSelectionGesture(
    currentProject,
    edit,
    (count, loss) => showToast('paste-clipped', loss === 'kind' ? t.value.tools.pasteKindMessage : plural(locale.value, count, loss === 'shape' ? t.value.tools.droppedOnShapeMessage : t.value.tools.pasteClippedMessage), 'info'),
    () => mirror.setting.value,
  )

  /** The Shelf of Motifs (spec 1284): kept on the device, outside every Project and its Undo. */
  const shelfFlow = useShelfFlow({
    store: services.shelfStore,
    currentProject,
    selection: () => selection.value,
    arm: armRuled,
    showToast,
    messages,
    locale: () => locale.value,
    deleted: { keep: (motif) => void recentlyDeleted.keepMotif(motif), undo: (id) => void recentlyDeleted.drop(id) },
    addProject: (project) => {
      importFile.forget()
      onImportProjects([withDefaultMakerName(project, deviceMakerName.value)])
    },
    saveMotifs: (motifs, fileName) => exportFlow.onSaveMotifFile(motifs, fileName),
    dialogs,
  })

  /** A Motif's tag pressed: Paste mode under Select, as after Copy, with the panel closed and out of Mirror mode. */
  function onPasteMotif(id: string) {
    if (!shelfFlow.paste(id)) return
    mirror.marking.value = false
    openPanel.value = null
    selectTool('select')
  }

  /** Add as Frame on a Motif's tag: the Motif as a new Frame of the open Project, the library page, if up, going. */
  function onAddMotifAsFrame(id: string) {
    const motif = shelfFlow.shelf.value.find((each) => each.id === id)
    if (motif && frameFlow.placeMotif(motif)) showEditor()
  }

  /** Undo, which on touch also leaves paste mode: touch has no Escape (ticket 437, ADR 0016). */
  function onUndo() {
    if (touch.value) leavePasteMode()
    undoStep()
  }

  /** A Selection (or hover) that no longer fits after a step or a size change changed the grid. */
  function clearSelectionAndHover() {
    resetSelection()
    hoveredCell.value = undefined
  }

  /** The Palette: the open Project's built-in colors and the Custom colors that joined it (ticket 0525). */
  const { palette, addUsed, addAll, nudge, clearNudge, removeAdded, removeSection, paintedBeads, moveColor, moveSection, setLetter } = useProjectPalette({ currentProject, edit })
  provideColorNudge(nudge, clearNudge)
  provideAddAllColors(addAll)
  /** The Feedback sheet (ADR 0081, ticket 0700): the Menu's two entries and the Bead colors list's foot row open it. */
  const feedback = useFeedbackFlow({ feedback: services.feedback, locale: currentLocale, messages, showToast, dialogs, accountEmail: () => accountFlow.account.value?.email })
  const beadColors = useBeadColors({ currentProject, palette, addUsed, select: (colorId) => onSelectColor(colorId), remove: (colorId) => removeColor.onRemoveAddedColorOrAsk(colorId), selectedColorId: () => selectedColorId.value, report: feedback.onOpenFeedback })
  provideBeadColors(beadColors)
  provideBetaFeedback((subject) => feedback.onOpenFeedback('general', { message: `${subject}\n\n` }))

  /** The active tool and which of the two paint colors is chosen (tickets 58, 171, 206). */
  const {
    activeTool,
    selectedColorId,
    customColor,
    selectedColorHex,
    previewColor,
    onSelectTool: selectTool,
    onSelectColor,
    onSelectCustomColor: selectCustomColor,
    onCustomColorAdded,
    onStartOn,
  } = useToolAndColor({
    leaveSelectTool,
    palette: () => palette.value,
    projectOpen: () => activeProject.value !== undefined,
    paintColor: services.devicePreferences.get('paintColor'),
  })

  /** Where the Tool pill is docked, what its colour control shows and the recent colours (ticket 439, ADR 0046). */
  const toolPill = useToolPill({
    preferences: services.devicePreferences,
    selectedColorHex,
    palette: () => palette.value,
    onSelectColor,
    onSelectCustomColor: (hex) => onSelectCustomColor(hex),
  })

  /** Whether Pick color from canvas is on (ticket 398); see pickColorAt. */
  const pickingColor = ref(false)

  /** Whether the next Selection becomes the Frame (ticket 568), and which panel's Select a frame armed it: ended by the
   * Selection being made, Escape or another tool. Armed from Export, Export opens again once it is set (ticket 0847). */
  const selectingFrame = ref<FramingFrom>()

  /** The framing drag is over, made or cancelled: its notice about dragging goes with it (ticket 0847). */
  function endFraming() {
    if (selectingFrame.value) dismissToast('select-frame')
    selectingFrame.value = undefined
  }

  // Choosing a tool. Leaving Select drops the Selection, the Eraser included; its beads stay. Any tool leaves Mirror mode,
  // the Mirror staying on (ADR 0082).
  function onSelectTool(tool: Tool) {
    pickingColor.value = false
    endFraming()
    mirror.marking.value = false
    // Another tool leaves paste mode (Piece included, which leaveSelectTool spares); a second tap on Select does on
    // touch.
    if (tool !== 'select' || (touch.value && activeTool.value === 'select')) leavePasteMode()
    selectTool(tool)
  }

  /** Clear selection (Del, ticket 415): one Undo step. A Selection of every placed bead (Select all) is Delete all
   * instead, via its confirmation, so no finished row remains. */
  function onClearSelection() {
    const project = currentProject()
    const current = selection.value
    if (!project || !current) return
    if (selectionHoldsAllBeads(project, current)) deleteAll.onRequestDeleteAll()
    else onEmptySelection()
  }

  /** Fill (ticket 415): the Selection takes the current color; nothing with no color chosen. */
  /** Whether a color is chosen to paint with: Fill needs one (ticket 415). */
  function hasPaintColor() {
    return selectedColorHex() !== undefined
  }

  function onFillSelection() {
    const color = selectedColorHex()
    if (color) fillSelection(color)
  }

  /** Frame from a Selection (ticket 415): the Frame becomes the Selection's rectangle. */
  function onFrameFromSelection() {
    if (selection.value) frameFlow.setTo(selectionFrame(selection.value))
  }

  /** Select a frame (ticket 568): Select is the tool, and the Selection the next drag makes is framed on release. From
   * the Export panel, the panel comes back once the Frame is set (ticket 0847). On touch the notice names no Escape key:
   * picking a tool cancels there (ticket 0954). */
  function onSelectFrame(from: FramingFrom = 'frame') {
    onSelectTool('select')
    selectingFrame.value = from
    showToast('select-frame', touch.value ? t.value.frame.selectFrameTouchHint : t.value.frame.selectFrameHint, 'info')
  }

  /** Select a Piece to make a Frame: Piece is the tool, and the Piece the next tap selects is framed at once, as the
   * drag of Select a frame does. Same notices and Escape as that. */
  function onSelectPieceFrame(from: FramingFrom = 'frame') {
    onSelectTool('piece')
    selectingFrame.value = from
    showToast('select-frame', touch.value ? t.value.frame.selectPieceFrameTouchHint : t.value.frame.selectPieceFrameHint, 'info')
  }

  /** The end of a Select press: when the drag was made to set the Frame, the Frame is set to it; in Mirror mode its
   * rectangle is the Mirror's Area at once (ADR 0082), the Selection gone and the tool before Mirror mode back (ticket
   * 0845); a click that dragged nothing makes none. */
  function endSelectPressFraming() {
    endSelectPress()
    if (mirror.marking.value && selection.value) {
      const marked = lastMarked()
      const area = marked?.asked ?? selectionFrame(selection.value)
      resetSelection()
      // A drag out and back to its bead asks one bead, which makes no Area, however big it would stick.
      if (area.rows * area.columns > 1) {
        mirror.makeFrom(area, marked?.from)
        onSelectTool(toolBeforeMirror)
      }
      return
    }
    finishFraming()
  }

  /** Frames the Selection just made when it was made to set the Frame, the Selection gone after. */
  function finishFraming() {
    const from = selectingFrame.value
    if (!from || !selection.value) return
    endFraming()
    onFrameFromSelection()
    resetSelection()
    if (from === 'export' && frameOf(currentProject())) overlays.showExport('strip-export')
  }

  // A tap of the Piece tool made the Selection: framing it needs no drag to end.
  watch(selection, () => {
    if (activeTool.value === 'piece') finishFraming()
  })

  // An expanded Frame is all there is (ticket 1291): a Selection off it is let go, so nothing unseen is acted on.
  watch([expandedFrame, selection], () => {
    if (expandedFrame.value && selection.value && selectionLayer(selection.value) !== expandedFrame.value) clearSelectionAndHover()
  })

  // Mirror mode runs under Select: whatever takes the tool elsewhere (a colour picked into Paint too) ends it.
  watch(activeTool, (tool) => {
    if (tool !== 'select') mirror.marking.value = false
  })

  /** The tool lit before Mirror mode, handed back once its drag has made the Area (ticket 0845). */
  let toolBeforeMirror: Tool = 'paint'

  /** Mirror mode (ADR 0082, ToolPill card): the Select tool's drag makes the Mirror's Area, the Selection and paste mode
   * put away first. */
  function enterMirrorMode() {
    if (!mirror.marking.value) toolBeforeMirror = activeTool.value
    onSelectTool('select')
    leavePasteMode()
    resetSelection()
    mirror.marking.value = true
  }

  /** The Mirror tile or its key: Mirror mode on, or, while on, off for Paint as Escape does. */
  function onMirrorTile() {
    if (mirror.marking.value) onSelectTool('paint')
    else enterMirrorMode()
  }

  /** Escape in Mirror mode falls to Paint, the Mirror kept; whether it was on. */
  function leaveMirrorMode(): boolean {
    if (!mirror.marking.value) return false
    onSelectTool('paint')
    return true
  }

  /** The margin's Mirror the whole Frame (MarginSheet card): the whole Frame becomes the Mirror and Mirror mode is on;
   * pressed while it is there, the Mirror is closed. */
  function onMirrorWholeFrame(frame: FrameId) {
    if (mirror.onFrameOf(frame)) {
      mirror.close()
      return
    }
    mirror.placeWholeFrame(frame)
    enterMirrorMode()
  }

  /** The Selection bar's Mirror (ADR 0082): the Selection's rectangle, a shape's bounding one, becomes the Mirror. */
  function onMirrorSelection() {
    if (!selection.value) return
    mirror.makeFrom(selectionFrame(selection.value))
    resetSelection()
  }

  /** Escape under Select: ends the framing drag too, which counts as the key being used. */
  function backOutOfSelectOrFraming(): boolean {
    const was = selectingFrame.value !== undefined
    endFraming()
    return backOutOfSelect() || was
  }

  /** Copy (ticket 437, ADR 0016): keeps the drawn beads, clears the Selection and arms paste mode under Select; with
   * no drawn bead the bar's button is disabled and the shortcut does nothing (ticket 499). */
  function onCopy() {
    if (copySelected()) selectTool('select')
  }

  /** Cut (tickets 415, 447): copies and empties the Selection, then, as Copy does, arms paste mode under Select. */
  function onCut() {
    if (cutSelected()) selectTool('select')
  }

  /** The Paste tool and the Selection bar's Paste button (ticket 447): paste mode under Select, nothing stamped; it
   * leaves Mirror mode. */
  function onPasteMode() {
    if (!armPaste()) return
    mirror.marking.value = false
    selectTool('select')
  }

  /** Turns the copy in paste mode (ticket 1376). Said aloud, and on touch in a toast too: with no hover there is no
   * preview to show it until the tap. */
  function onTurnPaste() {
    if (!pasteProjectionActive.value) return
    const message = fillBlanks(t.value.tools.pasteTurnedMessage, { angle: turnCopy() * 90 })
    if (touch.value) showToast('paste-turned', message, 'info')
    else announce(message)
  }

  /** `Shift+R` and Rotate: in paste mode there is no Selection, and they turn the copy. */
  function onRotate() {
    if (pasteProjectionActive.value) onTurnPaste()
    else rotateFlow.onRotate()
  }

  /** Ctrl/Cmd+V (ticket 92) pastes at the pointer and, like Copy, leaves paste mode on under Select (ADR 0016), out of
   * Mirror mode. */
  function pasteAtCell(cell: GridPosition | undefined): boolean {
    if (!pasteAtGesture(cell)) return false
    mirror.marking.value = false
    selectTool('select')
    return true
  }

  /** Select all (ticket 414): selects the rectangle round every bead and makes Select the active tool, so the
   * Selection can be copied, cut or resized at once. Nothing on an empty canvas. */
  function onSelectAll() {
    if (!selectAllBeads()) return
    // Select and Piece share a Selection, so switching to Select keeps the one just made.
    onSelectTool('select')
  }

  /** The Selection's handles or inside were pressed (ticket 414): the active tool decides what a tap inside does. With
   * no Selection in Mirror mode they are the Mirror's Area's (ADR 0082), resized and moved the same way. An area's bar's
   * move grip names its area (ticket 0808) and moves it whatever the tool, with no tap. */
  function onSelectionPress(target: FramePress, cell: GridPosition, area?: SheetArea) {
    if (area === 'mirror' || (!area && !selection.value && mirror.marking.value)) mirror.pressArea(target, cell)
    else beginAdjust(target, cell, area ? undefined : activeTool.value === 'piece' ? 'piece' : 'select')
  }

  function onSelectionDrag(cell: GridPosition) {
    if (mirror.holding()) mirror.dragArea(cell)
    else dragAdjust(cell)
  }

  /** An arrow on an area's bar's move grip (ticket 0808): its area moves a bead that way, and the page doesn't scroll. */
  function onAreaKey(event: KeyboardEvent, area: SheetArea) {
    const step = ARROW_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    if (area === 'mirror') mirror.moveAreaBy(...step)
    else moveSelectionBy(...step)
  }

  function onSelectionRelease() {
    mirror.releaseArea()
    endAdjust()
  }

  /** Removing added colors from the Palette, one or all, each after a confirmation (tickets 228, 304, 0532). */
  const removeColor = useRemoveColorFlow({ palette, removeAdded, removeSection, paintedBeads, selectedColorId, onSelectColor, showToast, messages, locale: currentLocale, dialogs })
  provideRemoveAddedColor(removeColor.onRequestRemoveAddedColor)
  provideRemoveSection(removeColor.onRequestRemoveSection)
  provideMoveSection(moveSection)

  provideMoveColor(moveColor)

  /** A Custom color that is about to paint a cell joins the Palette on its first use (ticket 227). */
  function onPaintColorUsed(hex: string, code?: PaletteCode) {
    if (selectedColorId.value) return
    const { outcome, colorId } = addUsed(hex, code)
    if (outcome === 'added' && colorId) onCustomColorAdded(colorId)
  }

  /** A Custom color was picked (ticket 398): it becomes the paint color and, with a slot free, joins the Palette at
   * once, with its catalog code when it is a bead color matched to the reference image (ticket 1119). */
  function onSelectCustomColor(hex: string, code?: PaletteCode) {
    selectCustomColor(hex)
    onPaintColorUsed(hex, code)
  }

  /** Pick color from canvas (ticket 398): the next press on a bead takes its color, on an empty cell the shown reference
   * image's as the nearest bead color (ticket 1119); a tool choice or Escape ends it. The Palette's button and the
   * Radial toolbox arm it through one handler (ticket 1089). */
  const { pressPick, liftPick, dropPick } = usePickColor({ picking: pickingColor, currentProject, onSelectCustomColor, picture: shownPicture, decodePixels: services.decodeImage, beadColors })
  const toggleColorPick = () => {
    pickingColor.value = !pickingColor.value
  }
  provideColorPick({ picking: pickingColor, toggle: toggleColorPick })

  /** The Radial toolbox (ticket 1064, ADR 0098): each pick goes to the handler its own control calls. */
  const radialToolbox = useRadialToolboxFlow({
    currentProject,
    readOnly: () => openElsewhere.value,
    canUndo: () => canUndo.value,
    canRedo: () => canRedo.value,
    recents: () => toolPill.recentsInPill.value,
    onSelectTool,
    pickRecent: toolPill.pickRecent,
    onUndo,
    onRedo,
    toggleColorPick,
    onOpenShelf,
    screen: () => radialScreenOf(scope),
  })

  /** On touch, Mirror mode, paste mode and Pick color say in a toast what to tap next (ticket 0845). */
  useArmedToolToasts({
    touch,
    showToast,
    dismissToast,
    messages,
    mirrorMarking: () => mirror.marking.value,
    mirrorOn: () => mirror.on.value,
    picking: () => pickingColor.value,
    pictureShown: () => !!shownPicture(),
    pasteArmed: () => pasteProjectionActive.value,
    pasteName: () => ruledName.value,
  })
  /** On touch a pill tile's first tap says its name (ticket 0927). */
  const pillTileNames = usePillTileNames({ touch, showToast, messages, preferences: services.devicePreferences })

  /** A Paint-tool drag (ticket 24): the stroke lifecycle and its one undo step and one save (ticket 190). strokeMode
   * is 'paint'/'erase' while a stroke is in progress, else null. */
  const { strokeMode, fillRefusals, fillPreviewCells, endStroke, endCancelledStroke, cancelStroke, paintStrokeCells, beginOrCommitPress } = usePaintStroke({
    currentProject,
    edit: editing,
    activeTool: () => activeTool.value,
    endSelectPress: endSelectPressFraming,
    cancelSelectPress,
    mirror: () => mirror.setting.value,
    onScreen: canvasOnScreen,
    colorUsed: onPaintColorUsed,
    showToast,
    messages,
  })
  /** Drops what a press started that waits for its lift or can be taken back: the stroke, a Fill, a colour pick. */
  const dropPress = () => {
    dropPick()
    cancelStroke()
  }

  /** The open Project for what only summarises it, Beads needed and the accessible name: it waits for a stroke's end
   * to follow it (tickets 0674, 0680). */
  const settledProject = useSettledProject(currentProject, () => strokeMode.value !== null)
  const { projectLabel } = useProjectLabels({ currentProject: () => settledProject.value, messages, locale: currentLocale })

  /** The canvas panel's horizontal scroller (ticket 95), which Space+drag scrolls sideways; vertical panning scrolls
   * the window, as nothing traps vertical overflow. */
  const canvasScrollEl = ref<HTMLElement | null>(null)
  const { spaceHeld, panning: spacePanning } = useSpaceDragPan(panBy)

  /** A template function ref for the canvas panel's scroller, so the element stays the wiring's own rather than a
   * name the panel has to declare. */
  function bindCanvasScroll(el: unknown) {
    canvasScrollEl.value = el instanceof HTMLElement ? el : null
  }

  /** Two fingers on the Project pinch to zoom and pan it (ticket 79); the one-finger paint stroke in progress is
   * taken back when the second lands. */
  usePinchPan(canvasScrollEl, {
    zoom: () => zoom.value,
    pinch: pinchStep,
    // The pinch ends the hold the first finger was timing too (ticket 1065).
    cancelStroke: () => {
      dropPress()
      radialToolbox.endHold()
    },
    endTwist,
  })

  /** Mouse, touch and pen input on the Project (tickets 22-25, 31, 33, 92, 95, 176, 206). */
  const {
    hoveredCell,
    previewCells,
    previewStamp,
    onCellHover,
    onHoverEnd,
    pasteAtPointer,
    onCellPrimaryDown,
    onCellPrimaryMove,
    onCellsPrimaryMove,
  } = useCanvasPointer({
    currentProject,
    activeTool: () => activeTool.value,
    spaceHeld: () => spaceHeld.value,
    strokeMode: () => strokeMode.value,
    selectedColorHex,
    pastePreviewCells,
    pastePreviewStamp,
    fillPreviewCells,
    // In Mirror mode the same press marks out the Mirror's Area, refused on the Frame and leaving the clipboard alone.
    beginSelectPress: (row, column, layer) => beginSelectPress(row, column, layer, mirror.marking.value),
    extendSelection,
    tapPiece,
    beginOrCommitPress: (mode, color, row, column, layer) => {
      // Before the press, so the Palette's Undo step comes before the stroke's own.
      // A Fill's color joins at its lift (ticket 1075): a press a hold takes over leaves nothing behind.
      if (mode === 'paint' && color && activeTool.value !== 'fill') onPaintColorUsed(color)
      beginOrCommitPress(mode, color, row, column, layer)
    },
    paintStrokeCells,
    mirror: () => mirror.setting.value,
    pasteAt: pasteAtCell,
    pickColorAt: pressPick,
    // Open in another tab (ticket 0937): the Canvas is read-only, and a press asks again whether to work here.
    readOnly: () => openElsewhere.value,
    onReadOnlyPress: () => {
      openElsewhereAsked.value = true
    },
  })

  const { announcement, announce } = useA11yAnnouncer()
  /** Expand the Frame and Back to the Canvas, the margin's button (ticket 1169): each press is announced once. */
  const onToggleFrameExpand = (frame: FrameId) => announce(toggleFrameExpand(frame) ? t.value.frame.announceFrameExpanded : t.value.frame.backToCanvas)
  /** Escape's Back to the Canvas, announced as the button's is; whether the Frame was expanded. */
  function backToCanvas(): boolean {
    const was = collapseFrame()
    if (was) announce(t.value.frame.backToCanvas)
    return was
  }

  /** Delete all and its confirmation (tickets 42, 198). */
  const deleteAll = useDeleteAllFlow({ currentProject, edit, dialogs })

  /** Edit Frame: moving and resizing the Frame and stepping its edges, Fit to drawing and Remove Frame (tickets 233,
   * 417). */
  /** The one panel open over the canvas (ticket 510): Menu, Project or Export. */
  const openPanel = ref<OpenPanel | null>(null)
  const frameFlow = useFrameFlow({
    currentProject,
    edit,
    hold: editing.hold,
    settle: editing.settle,
    announce,
    showToast,
    messages,
    locale: () => locale.value,
    centreOn,
    visibleCentre,
    dialogs,
    copyToClipboard: (block) => {
      copyBlock(block)
      selectTool('select')
    },
  })

  /** The edit pencil in the Frame's gutter (ticket 452, ADR 0054). */
  const editFrame = frameFlow.toggleHandles

  /** The reference image (ticket 0790, ADR 0089): its picture kept on the device, shown, hidden and adjusted as a view. */
  const referenceImage = useReferenceImageFlow({
    currentProject,
    replaceProject,
    libraryIds,
    libraryIdsReady: recentlyDeleted.loaded,
    store: services.pictureStore,
    prepare: services.preparePicture,
    decode: services.drawablePicture,
    inView: () => canvasOnScreen(),
    bringIntoView,
    announce,
    // The refusal is told in the reference image section, so a folded one opens for it.
    openProjectPanel: () => {
      const closed = services.devicePreferences.get('panelSectionsClosed')
      closed.value = closed.value.filter((id) => id !== REFERENCE_SECTION_ID)
      openPanel.value = 'project'
    },
    closePanel: () => void (openPanel.value = null),
    dialogs,
  })
  /** The reference image while it is shown, as Pick color reads it (ticket 1119). */
  function shownPicture() {
    const drawn = referenceImage.drawn.value
    const blob = referenceImage.blob.value
    return drawn && blob ? { blob, place: drawn.place, height: drawn.height, crop: drawn.crop } : undefined
  }
  /** The reference image's picture bar (ticket 0883): the size it covers, Set Frame around the picture and Convert to
   * beads, whose All settings opens Convert image to add to this Project. */
  const pictureBar = usePictureBarFlow({
    currentProject,
    edit,
    onUndo,
    place: () => referenceImage.place.value,
    crop: () => referenceImage.crop.value,
    picture: () => referenceImage.blob.value,
    decodePixels: services.decodeImage,
    loadCatalog: loadColorCatalog,
    setShown: referenceImage.setShown,
    setPlace: (place) => referenceImage.commit(place),
    setFrameAround: frameFlow.setAround,
    openAllSettings: (request) => {
      const project = currentProject()
      if (!project) return
      const { technique, techniqueSettings } = canvasWeave(project)
      // The page names the Project its beads go on (ticket 0897): Add to Canvas makes none.
      const draft = { name: canvasOf(project).name, technique, ...(techniqueSettings ? { techniqueSettings } : {}), beadId: canvasOf(project).beadId, makerName: '' }
      void convertImage.openFromReference(request, draft)
    },
    showToast,
    announce,
    messages,
    locale: () => locale.value,
  })
  /** An import's answers applied (ticket 1308): imported Projects bring their reference images' pictures, kept under the
   * ids they came in under; one that replaced the open Project starts its Undo and Selection afresh. */
  const importClash = useImportClashFlow({
    held: () => [...projects.value, ...sealed.value],
    replaceImported,
    openProject,
    commit: ({ added, replaced, pictures }) => {
      void referenceImage.keepImported(pictures)
      sinceFile.imported([...added, ...replaced].map((project) => project.id))
      if (replaced.some((project) => project.id === activeProjectId.value)) {
        resetHistory()
        resetSelection()
      }
      importSwitch.onImportProjects(added, replaced)
      importFile.landed([...added, ...replaced])
    },
    showToast,
    messages,
    dialogs,
  })
  const onImportProjects = (imported: Project[], pictures: ReadonlyMap<string, Blob> = new Map()) => importClash.onImport(imported, pictures)
  /** Import file (ticket 1313, control `import-file`): picked or dropped anywhere, one handler and one toast. */
  const importFile = useImportFileFlow({
    importProjects: onImportProjects,
    importShelf: shelfFlow.importShelf,
    importActivity: activity.imported,
    importMotifFile: shelfFlow.importMotifFile,
    openProject: (id) => {
      activeProjectId.value = id
      showEditor()
    },
    showToast,
    messages,
    locale: () => locale.value,
  })

  /** A file dropped or picked outside the editor: a page with something to lose is asked first; the library page, which
   * has none and is where files are brought in, stays (ticket 1314). */
  const importFileHere = (file: File) => (appPage.page.value === 'library' ? importFile.onFile(file) : afterLeaving(importFile.onFile)(file))

  /** Rotate: the Selection a quarter turn, with a Message saying when it covered beads (ticket 416, ADR 0052). */
  const rotateFlow = useRotateSelectionFlow({
    edit,
    currentProject,
    selection,
    pasted,
    announce,
    showToast,
    onUndo,
    messages,
    locale: () => locale.value,
  })

  /** Rotate Frame: the Frame and its own beads a quarter turn, one Undo step (ticket 471, ADR 0052, 0066). */
  const rotateFrameFlow = useRotateFrameFlow({ edit, currentProject, announce, messages, showToast })

  /** Rotate canvas: the picture a quarter turn, saved but no Undo step (ticket 471, ADR 0052). */
  const rotateCanvasFlow = useRotateCanvasFlow({ currentProject, replaceProject, announce, messages, turnView: (to) => turnCanvas(to) })

  /** Fit: the Table turn back to 0°, then the zoom to fit (ticket 1227, spec 1234). */
  const fitFlow = useFitFlow({
    currentProject,
    turnTableBack: () => {
      const project = currentProject()
      if (!project) return
      turnCanvas(quarterTurnOf(project))
      rotateCanvasFlow.onTwistTable(quarterTurnOf(project))
    },
    fitView: resetZoom,
    frameExpanded: () => frameExpanded.value,
  })

  /** Remove line: the selected whole row or column of the Frame, as one undo step, asking first where it touches
   * finished rows (tickets 123, 199, 233, 0647). */
  const removeLine = useRemoveLineFlow({
    currentProject,
    edit,
    selection: () => selection.value,
    dialogs,
    messages,
    locale: () => locale.value,
  })

  /** Replace Bead, its select and its confirmation (tickets 48, 113, 205). */
  const replaceBead = useReplaceBeadFlow({ currentProject, edit, messages, locale: currentLocale, dialogs })
  /** A change of the Canvas's Technique or Bead that leaves the Frame on another says so (ticket 0935), offering the
   * Frame panel's own change and its settings. Both layers' Layer settings run through it; only the Canvas's toasts. */
  const frameStays = useFrameStaysToast({
    currentProject,
    messages,
    showToast,
    setFrameTechnique: (technique, frame) => onSetTechnique(frame, technique),
    requestFrameBead: (beadId, frame) => replaceBead.onRequestReplaceBead(frame, beadId),
    openFrameSettings: frameFlow.openSettings,
  })
  const onSetTechnique = (layer: Layer, technique: Technique) => frameStays.afterChange('technique', () => frameFlow.setLayerTechnique(layer, technique))
  const onConfirmReplaceBead = () => frameStays.afterChange('bead', replaceBead.onConfirmReplaceBead)

  /** Project import, under free names, and whether to open what came in (tickets 154, 168, 200, 0860). */
  const importSwitch = useImportSwitchFlow({
    currentProject,
    addProjects,
    openProject: (id) => {
      activeProjectId.value = id
      showEditor()
    },
    saveNow,
    dialogs,
  })

  /** Asking the browser to keep the library, at a device's first Project file or export, and saying its answer
   * (tickets 399, 0839); its Message saves the open Project's file through Export Project file. */
  const storageAsk = useStorageAskFlow({
    persistentStorage: services.persistentStorage,
    devicePreferences: services.devicePreferences,
    messages,
    showToast,
  })

  /** Exporting as a file, PNG or PDF, and the maker's name they print (tickets 68, 73, 74, 158, 161, 202). */
  const exportFlow = useExportFlow({
    currentProject,
    projects: () => projects.value,
    sealed: () => sealed.value,
    messages,
    locale: currentLocale,
    downloadFile: services.downloadFile,
    replaceProject,
    showToast,
    picturesOf: referenceImage.picturesOf,
    shelf: () => shelfFlow.shelf.value,
    activity: () => activity.log.value,
    fileWriter: services.fileWriter,
    linkedFiles: services.linkedFiles,
    libraryIds,
    libraryIdsReady: recentlyDeleted.loaded,
    onFileSaved: sinceFile.fileSaved,
    onFileReached: storageAsk.onFileReached,
    exportFrame: () => overlays.exportedFrame.value,
  })
  // The Palette's letters (ticket 1092): its Letters switch is the Canvas's, saved as the Frame's is.
  providePaletteLetters({
    letters: computed(() => currentProject()?.paletteLetters ?? {}),
    shown: computed(() => !!currentProject() && lettersOn(currentProject()!, 'canvas')),
    setShown: (on) => exportFlow.onSetLetters(on, 'canvas'),
    setLetter,
  })

  /** Each layer's Background (ticket 0666): a view, so no Edit. */
  const backgroundFlow = useBackgroundFlow({ currentProject, replaceProject, remember: backgrounds.remember, start: () => backgrounds.start.value })

  /** An opened Project's view brought to the row the weaver is on (ticket 0934). */
  useRowInView({ currentProject, bringIntoView, placed: viewPlaced, isAtFit })
  /** Rotate and the Row progress controls; none is an undo step (tickets 32, 171, 201). */
  const rowOps = useRowOps({ currentProject, replaceProject, showToast, messages, dialogs, announce })

  /** The deferred save's safety net (see useSaveOnPageHide). */
  if (!demo) useSaveOnPageHide(flushPendingSave, noteClosing)

  function onSelectProject(id: string) {
    openProject(id)
  }

  /** A pick in the Projects library opens at once; only a failed last save asks first (tickets 232, 0860). */
  const savedProjectConfirms = useSavedProjectConfirms({
    currentProject,
    findProject: entryOf,
    openProject: onSelectProject,
    saveFailed: () => saveFailed.value,
    saveNow,
    nameHidden: () => {
      const room = scopeRoom(scope)
      return room.right - room.left < STRIP_NAME_FROM
    },
    showToast,
    messages,
    dialogs,
  })

  /** Delete “{name}”?, from the library's ×, the Project panel and the missed Project notice alike (ticket 0842). */
  const deleteProject = useDeleteProjectFlow({
    findProject: entryOf,
    removeProject,
    restoreRemoved,
    forgetRemoved,
    removeProjects,
    removedProjects: () => removedProject.value.map((each) => each.project),
    keepDeleted: (projects) => void recentlyDeleted.keepProjects(projects),
    undoDeleted: (ids) => void recentlyDeleted.dropMany(ids),
    openProjectId: () => activeProjectId.value,
    showToast,
    toastShowing: (id) => toasts.value.some((toast) => toast.id === id),
    messages,
    locale: currentLocale,
  })
  const onDeleteOpen = () => {
    const project = currentProject()
    if (project) deleteProject.onDelete(project.id)
  }

  /** Rename for the open Project, from the Project panel, and Delete all (spec 0440, ticket 443). */
  const manageProject = useProjectManageFlow({
    currentProject,
    projects: () => projects.value,
    sealed: () => sealed.value,
    replaceProject,
    removeAllProjects: () => {
      // Kept first, so a tab closed between the two loses none.
      void recentlyDeleted.keepProjects([...projects.value, ...sealed.value]).then(removeAllProjects)
    },
    saveAllProjects: exportFlow.onExportLibraryFile,
    saveProjectFile: exportFlow.onDownloadFileOf,
    deleteProject: deleteProject.onDelete,
    dialogs,
  })

  /** The Drawer and the phone tier's sheets (tickets 79, 168, 188, 204). */
  const overlays = useOverlayVisibility({ selectProject: savedProjectConfirms.onRequestSwitch, openPanel })

  /** The Shelf button (ticket 1293): the Projects library, its Shelf unfolded and in sight. */
  const atShelf = ref(false)

  /** What the Projects library page lists (ticket 1314). */
  const libraryView = ref<LibraryView>('projects')
  /** The rows' Linked files' names (ticket 1315), read while the page shows. */
  const libraryLinkedFiles = useLinkedFileNames(
    services.linkedFiles,
    () => projects.value.map((project) => project.id),
    () => appPage.page.value === 'library',
  )
  /** The library's sizes and the storage nudge (ticket 1319), worked out only while the page shows. */
  const librarySize = useLibrarySize({
    projects: () => projects.value,
    sealed: () => sealed.value,
    shelf: () => shelfFlow.shelf.value,
    deleted: () => recentlyDeleted.items.value,
    persistentStorage: services.persistentStorage,
    saveFailed: () => saveFailed.value,
    active: () => appPage.page.value === 'library',
  })
  /** Duplicate on a library row (ticket 1315): a copy under the next free name, nothing opened. */
  const duplicateFlow = useDuplicateProject({
    find: (id) => projects.value.find((project) => project.id === id),
    addProjects,
    pictureOf: async (id) => (await referenceImage.picturesOf([id])).get(id),
    keepPicture: (id, blob) => referenceImage.keepImported(new Map([[id, blob]])),
    openProject: (id) => savedProjectConfirms.onRequestSwitch(id, showEditor),
    showToast,
    messages,
    locale: () => locale.value,
  })
  /** Menu's Projects library row, the strip's Shelf button and the Radial toolbox's open the library as an App page, on
   * the list asked for (ticket 1314); a page showing is asked to let go first (ADR 0085). The editor has no guard, so it
   * opens at once. The demo keeps the Menu's subpanel, as the Homepage does. */
  function onOpenLibrary(view: LibraryView = 'projects') {
    if (demo) {
      if (view === 'shelf') {
        const closed = services.devicePreferences.get('panelSectionsClosed')
        closed.value = closed.value.filter((id) => id !== SHELF_SECTION_ID)
      }
      overlays.openMenuOnSavedProjects()
      atShelf.value = view === 'shelf'
      return
    }
    openPanel.value = null
    const show = () => {
      libraryView.value = view
      appPage.open('library')
    }
    if (appPage.page.value === 'editor' || appPage.page.value === 'library') show()
    else void appPage.leave().then((left) => left && show())
  }
  function onOpenShelf() {
    onOpenLibrary('shelf')
  }
  /** A Project showing in the editor (a pick, an import's Open, Make Project): the library page, if it was up, goes. */
  function showEditor() {
    if (appPage.page.value === 'library') appPage.open('editor')
  }
  /** New Project from the library page: the page goes, then the Menu's own form opens. */
  async function onNewProjectFromLibrary() {
    if (await appPage.leave()) overlays.openMenuOnForm()
  }

  // The Export panel of the Selection bar (ticket 1210) goes when its Selection is dropped or the tool changes, and stays
  // while the Selection is moved or resized.
  watch([() => !!selection.value, activeTool], ([held], [wasHeld]) => {
    if (openPanel.value === 'export' && overlays.exportScope.value === 'selection' && (!held || wasHeld === held)) openPanel.value = null
  })
  // A Project the address names opens as a pick from Saved Projects does (a gated one asks first); a load that opened
  // none of a library that has some lands on Saved Projects (ticket 0716).
  if (openingAddress.project && !safeStart.held) savedProjectConfirms.onRequestSwitch(openingAddress.project)
  // Make your first Project (tickets 0866, 0945): with none in the library it is made in peyote on Delica 11/0 and opens
  // on the Canvas, no panel open; with some, the editor opens as usual.
  // Start from a ready design (ticket 0953) makes it the same way and opens the Project panel on its Starter gallery.
  if (openingAddress.firstProject && projects.value.length === 0 && sealed.value.length === 0) {
    onCreateFirstProject()
    if (openingAddress.starterGallery) overlays.openProjectOnStarters()
  }
  // The Homepage Menu's New Project and Convert image (ticket 1113): the editor opens on the form, or on the page.
  if (openingAddress.newProject) overlays.openMenuOnForm()
  else if (openingAddress.convertImage) convertImage.open()
  else if (!activeProject.value && (projects.value.length > 0 || sealed.value.length > 0)) {
    // Its own address opens the library page; a load that opened no Project lands on Menu, where its row is (ticket 1314).
    if (openingAddress.savedProjects) onOpenLibrary()
    else overlays.openMenuOnAccount()
  }

  /** Signing in from the Menu (ticket 0078): who is signed in, the Sign in Subpanel, back from Google, Sign out. After
   * the lines above, so a return from Google decides what the Menu opens on. */
  const accountFlow = useAccountFlow({
    account: services.account,
    messages,
    showToast,
    dismissToast,
    openMenu: (on) => (on === 'sign-in' ? overlays.openMenuOnSignIn() : overlays.openMenuOnAccount()),
    foldedSections: services.devicePreferences.get('panelSectionsClosed'),
    // The Settings kept in step (ticket 1086), read as they show and set by the Menu's own setters.
    settings: {
      language: { value: () => locale.value, set: setLocale },
      theme: { value: () => themePick.pick.value, set: themePick.setPick },
    },
    dialogs,
  })

  // Signing in worked but the account was not loaded: the Menu opening asks again (ticket 1231).
  watch(() => openPanel.value === 'menu', (open) => open && accountFlow.askAgain())

  /** Whether Menu shows Keyboard shortcuts, its Subpanel (ticket 1159), which `?` opens and closes. */
  const shortcutsHelpOpen = () => openPanel.value === 'menu' && overlays.shortcutsOpen.value

  /** The save ring (SaveReminder card, ticket 0796): once the Project file is well behind; it waits for a quiet moment. */
  const saveReminder = useSaveReminder({
    project: () => activeProject.value && { id: activeProject.value.id, createdAt: activeProject.value.createdAt },
    since: () => sinceFile.current.value,
    persistentStorage: services.persistentStorage,
    busy: () => strokeMode.value !== null || hasOpenLayer(scope) || dialogs.open.value !== undefined || openPanel.value !== null,
    announce: (beads) => announce(fillBlanks(t.value.saveReminder.announce, { count: groupThousands(beads, locale.value) })),
  })

  if (!demo) {
    usePageZoomLock()
    useViewportGuard()
    // The browser's Back is the converter's Close, and a reload or closing the tab asks while it holds a setup (0861).
    useBackClosesPage({ page: appPage.page, close: () => (appPage.page.value === 'library' ? appPage.leave() : convertImage.onClose()) })
    const unloadGuard = useUnloadGuard()
    unloadGuard.askWhile(() => appPage.guarded.value)
    // While the last save failed the latest change is only on screen, so a reload or closing the tab asks too (0858).
    unloadGuard.askWhile(() => saveFailed.value)
  }
  useAppShortcutTable({
    activeProject: currentProject,
    activeTool: () => activeTool.value,
    hasSelection: () => !!selection.value,
    selectionHasBeads: () => !!selection.value && !!currentProject() && selectionHasBeads(currentProject()!, selection.value),
    canUndo: () => canUndo.value,
    canRedo: () => canRedo.value,
    hasClipboard,
    shelfRefusal: shelfFlow.refusal,
    onAddToShelf: () => void shelfFlow.add(),
    onPickColorKey: toolPill.pickByKey,
    cancelColorPick: () => {
      const was = pickingColor.value
      pickingColor.value = false
      return was
    },
    leaveMirrorMode,
    hasOpenLayer: () => hasOpenLayer(scope),
    anyDialogOpen: () => dialogs.open.value !== undefined,
    backOutOfSelect: backOutOfSelectOrFraming,
    collapseFrame: backToCanvas,
    onUndo,
    onRedo,
    onSelectTool,
    onSelectAll,
    onSelectColor,
    onClearSelection,
    onCut,
    onPasteMode,
    onMirrorTile,
    onFillSelection,
    onFrameFromSelection,
    onToggleRulers: toggleRulers,
    onToggleReferenceImage: referenceImage.toggleShown,
    onOpenShelf,
    onEditFrame: editFrame,
    onCopy,
    pasteAtPointer,
    onRotate,
    selectionInFinishedRows: () => rotateFlow.heldBack.value,
    selectionOnFrame: () => !!selection.value && !!currentProject() && isFrameLayer(selectionLayer(selection.value)),
    selectionExportable: () => !!selection.value && !!currentProject() && selectionExportable(currentProject()!, selection.value),
    canRemoveSelectedLine: () => removeLine.canRemoveSelectedLine.value,
    onRemoveSelectedLine: removeLine.onRemoveSelectedLine,
    hasPaintColor,
    onMoveRow: rowOps.onMoveRow,
    onResetProgress: rowOps.onResetProgress,
    onZoomIn: () => zoomIn(),
    onZoomOut: () => zoomOut(),
    onFit: fitFlow.onFit,
    shortcutsHelpOpen,
    toggleShortcutsHelp: overlays.toggleMenuOnShortcuts,
    onSaveProjectFile: exportFlow.onSave,
    onSaveProjectFileAs: exportFlow.onSaveAs,
  })

  // Another tab has the open Project now (ticket 0937): this tab asks whether to work here instead, and its Undo steps
  // and Selection, made on beads it no longer saves, go. Once it is this tab's again, the question goes.
  watch(openElsewhere, (elsewhere) => {
    openElsewhereAsked.value = elsewhere
    if (!elsewhere) return
    resetHistory()
    resetSelection()
  }, { immediate: true })

  watch(activeProjectId, () => {
    resetHistory()
    // Selection resets here through the module's reset(); the clipboard deliberately survives a Project switch
    // (ticket 92, ADR 0016), unlike Undo/Redo history and Selection.
    resetSelection()
    deleteAll.onCancelDeleteAll()
    frameFlow.cancelRemove()
    replaceBead.onCancelReplaceBead()
    pickingColor.value = false
  })

  /** The Frame panel's keys: an arrow steps or moves the Frame, and the page doesn't scroll for it. */
  const onFrameKey = (event: KeyboardEvent, frame?: FrameId) => {
    if (frameFlow.onKey(event, frame)) event.preventDefault()
  }

  /** Where the drawing surface shows a bead, once it is drawn: the Homepage's tour points at beads with it (0797). */
  const surfaceProbe = shallowRef<SurfaceProbe>()

  return {
    /** The shell's own frame (AppShell): the announcer, the save-failed notice, and a stroke ending anywhere on it. */
    shell: {
      t,
      saveFailed,
      announcement,
      endStroke: () => {
        liftPick()
        endStroke()
      },
      endCancelledStroke: () => {
        dropPick()
        endCancelledStroke()
      },
      onSaveProjectFile: exportFlow.onSave,
      /** The notice of a Project that didn't open last time (ticket 0716), with its Remove and Export. */
      missedProject,
      onRemoveMissed: () => missedProject.value && deleteProject.onDelete(missedProject.value.id),
      onExportMissed: () => missedProject.value && exportFlow.onExportSealed(missedProject.value),
      onDismissMissed: () => {
        safeStart.missed.value = undefined
      },
      /** A picture dropped or pasted on the app opens Convert image with it set (spec 0645). */
      onPictureForConvert: convertImage.onPicture,
      /** A file dropped anywhere on the app goes to Import file's one handler (ticket 1313), after the page's leave guard. */
      onImportFile: importFileHere,
      dialogOpen: dialogs.open,
      page: appPage.page,
    },
    /** The canvas box (CanvasPanel): its strip, the drawing surface, the Tool pill, the Context and Progress bars, the
     * toasts. */
    canvas: {
      t,
      locale,
      // The App page in the box (ADR 0085): Convert image replaces the drawing area and the Progress bar
      page: appPage.page,
      convertSession: convertImage.session,
      /** The converter's Step info (ticket 1388): the Step info button opens it, and Grid by itself once a run. */
      convertStepInfo: convertImage.stepInfo,
      /** Opens Convert image with a picture already set: the demo tour's way in, where New Project would empty the demo. */
      onPictureForConvert: convertImage.onPicture,
      readClipboardImage: services.readClipboardImage,
      onCloseConvertImage: convertImage.onClose,
      onCreateConvertImage: convertImage.onCreate,
      // The library and the panels the strip opens
      projects,
      activeProject,
      /** The Project as summaries see it (useSettledProject): the Frame button's Tooltip counts Beads needed on it (0932). */
      settledProject,
      /** Open in another tab (ticket 0937): the Tool pill's tools are off. */
      openElsewhere,
      projectLabel,
      openPanel,
      onSelectPanel: overlays.onSelectPanel,
      openMenuOnForm: overlays.openMenuOnForm,
      /** The empty Canvas's message after a delete (ticket 0840): the deleted Project's name, and its Projects library link. */
      deletedProjectName: deleteProject.deletedName,
      onOpenLibrary,
      onImportProjects,
      onImportFile: importFile.onFile,
      /** The Projects library page (ticket 1314): what it lists, and the actions its rows and rail ask for. */
      libraryView,
      onSetLibraryView: (view: LibraryView) => (libraryView.value = view),
      onCloseLibrary: () => void appPage.leave(),
      sealed,
      shelf: shelfFlow.shelf,
      /** Recently deleted on the library page (ticket 1318). */
      deletedItems: recentlyDeleted.items,
      onRestoreDeleted: (id: string) => void recentlyDeleted.restore(id),
      onDeleteNow: (id: string) => void recentlyDeleted.drop(id),
      onEmptyDeleted: () => void recentlyDeleted.empty(),
      onSelectProjectFromLibrary: (id: string) => savedProjectConfirms.onRequestSwitch(id, showEditor),
      onRequestRemove: deleteProject.onDelete,
      onDuplicateProject: (id: string) => void duplicateFlow.duplicate(id),
      libraryLinkedFiles,
      /** The sizes and storage state of the library page (ticket 1319), and the nudge's Save to file & delete. */
      librarySize,
      /** The Activity map of the library page (ticket 1321): the log, the day its "Last year" starts from (1327) and
       * whether the map is open. */
      activityLog: activity.log,
      activitySince: activity.since,
      activityOpen: services.devicePreferences.get('activityOpen'),
      onSaveAndDelete: (id: string) => void manageProject.onSaveAndDeleteProject(id),
      /** The Projects list's order on the library page (ticket 1315), kept on the device. */
      projectSort: services.devicePreferences.get('projectSort'),
      /** The library page's maker's name for this device (ticket 1383): saving it also fills the Projects that have none. */
      deviceMakerName,
      onSaveDeviceMakerName: defaultMakerName.onSave,
      onSetProjectSort: (sort: ProjectSort) => (services.devicePreferences.get('projectSort').value = sort),
      projectSortReversed: services.devicePreferences.get('projectSortReversed'),
      onSetProjectSortReversed: (reversed: boolean) => (services.devicePreferences.get('projectSortReversed').value = reversed),
      onRenameLibraryProject: (id: string, name: string) => manageProject.onRenameProject(name, id),
      onSaveLibraryProjectFile: (id: string) => void exportFlow.onDownloadFileOf(id),
      /** The library page's Select mode (ticket 1320): the chosen Projects in one library file, or all to Recently deleted. */
      onSaveProjectsFile: (ids: readonly string[]) => void exportFlow.onExportProjectsFile(ids),
      onDeleteProjects: deleteProject.onDeleteMany,
      onNewProjectFromLibrary,
      onConvertImageFromLibrary: () => void afterLeaving(convertImage.open)(),
      onExportLibraryFile: exportFlow.onExportLibraryFile,
      onRequestDeleteAllProjects: manageProject.onRequestDeleteAllProjects,
      onPasteMotif: afterLeaving(onPasteMotif),
      onRemoveMotif: (id: string) => void shelfFlow.remove(id),
      onSaveMotifFile: (id: string) => void shelfFlow.saveMotif(id),
      onSaveFrameMotif: (frame?: FrameRef) => void shelfFlow.saveFrame(frame),
      onAddFrameToShelf: (frame?: FrameRef) => void shelfFlow.addFrame(frame),
      onSaveShelfFile: () => void shelfFlow.saveShelf(),
      onRenameMotif: (id: string, name: string) => void shelfFlow.rename(id, name),
      onMoveMotif: (id: string, to: number) => void shelfFlow.move(id, to),
      onAddMotifAsFrame: afterLeaving(onAddMotifAsFrame),
      onMakeProjectFromLibrary: (id: string) => {
        shelfFlow.makeProject(id)
        showEditor()
      },
      toasts,
      dismissToast,
      /** The save ring (ticket 0796): shown, its label, the count and last file it tells, and Save. */
      saveRing: computed(() => ({ shown: saveReminder.onCanvas.value, labelOpen: saveReminder.labelOpen.value, ...sinceFile.current.value })),
      onSaveProjectFile: exportFlow.onSave,
      onHoldSaveRing: saveReminder.hold,
      /** The ring has moved into the Project panel: the strip's Project shows a dot (ticket 1192). */
      saveNoteDocked: saveReminder.inPanel,
      /** The surface drew every bead in view: the safe start's first drawn frame (ticket 0716). */
      onSurfaceDrawn: safeStart.onDrawn,
      // The view
      bindCanvasArea,
      bindCanvasScroll,
      zoom,
      scroll,
      /** Whether the view has had its first fit, so the Frame's sheet is first shown where it stays (ticket 0991). */
      viewPlaced,
      /** The Canvas's orientation as shown: live while two fingers twist it (ticket 0672). */
      canvasOrientation,
      /** Whether two fingers twist the Canvas, or it eases onto a quarter turn after them (ticket 0709). */
      twistPhase,
      showRulers,
      /** Whether a Paint or Eraser stroke is going on, so the surface holds what it counts until it ends (ticket 0674). */
      stroking: computed(() => strokeMode.value !== null),
      toggleRulers,
      onOpenShelf,
      /** The reference image (ticket 0790): what the surface draws, the strip button, Adjust and its bar. */
      referenceImage,
      /** The reference image's picture bar (ticket 0883): its size, Set Frame around the picture and Convert to beads. */
      pictureBar,
      /** A Frame's Show row marks switch, saved with the Project, no Undo step. */
      toggleRowHighlight: (frame: FrameId) => replaceProject(withRowMarks(currentProject()!, frame, !rowMarksOn(currentProject()!, frame))),
      /** The last press of Row done or Row not done, which the Pattern's motion plays from (ticket 0730). */
      rowPress: rowOps.rowPress,
      /** How many times Rotate Frame has been pressed, which the Frame is seen turning by (ticket 1016). */
      frameTurns: rotateFrameFlow.frameTurns,
      frameTurned: rotateFrameFlow.frameTurned,
      panBy,
      carryBy,
      /** The bead in the middle of the view: what the Homepage's demo opens the editor on (ticket 0879). */
      visibleCentre,
      scrollBy,
      setZoom,
      zoomIn,
      zoomOut,
      resetZoom: fitFlow.onFit,
      stripZoomPercent,
      spaceHeld,
      spacePanning,
      surfaceInputMode,
      handedness,
      onRotateCanvas: rotateCanvasFlow.onRotateCanvas,
      // Drawing and the Selection
      canUndo,
      canRedo,
      onUndo,
      onRedo,
      /** The Language list's Report a translation problem (the strip's). */
      onOpenFeedback: feedback.onOpenFeedback,
      activeTool,
      selectedColorHex,
      selectedColorId,
      customColor,
      previewColor,
      onSelectTool,
      onSelectColor,
      onSelectCustomColor,
      toolPillPosition: toolPill.toolPillPosition,
      toolPillPopoverOpen: toolPill.toolPillPopoverOpen,
      recentsInPill: toolPill.recentsInPill,
      pickRecent: toolPill.pickRecent,
      /** The Radial toolbox (ticket 1064): the ring a right click on the Canvas opens round the pointer. */
      radialToolbox,
      /** A hold that opened the ring drops what its press started (ticket 1065), as a pinch drops its first finger's, and
       * the move of an area held by its inside (ticket 1084). */
      onDropPress: () => {
        dropPress()
        dropAdjust()
        mirror.dropArea()
      },
      // Mirror (ADR 0082, ticket 0750): the Project's one Mirror and its bar, Mirror mode, the three ways to make one
      mirrorSetting: mirror.setting,
      mirrorOn: mirror.on,
      mirrorOnFrame: mirror.onFrameOf,
      mirrorRect: mirror.rect,
      mirrorFit: mirror.fit,
      mirrorShape: mirror.shape,
      mirrorMarking: mirror.marking,
      mirrorAdjusting: mirror.adjusting,
      onMirrorChange: mirror.update,
      onCloseMirror: mirror.close,
      onMirrorTile,
      onMirrorWholeFrame,
      onMirrorSelection,
      onExportSelection: overlays.onOpenSelectionExport,
      onPillTileTap: pillTileNames.onPillTileTap,
      previewCells,
      previewStamp,
      onCellPrimaryDown,
      onCellPrimaryMove,
      onCellsPrimaryMove,
      onCellHover,
      onHoverEnd,
      selection,
      selectionRefusals,
      fillRefusals,
      onSelectionPress,
      onSelectionDrag,
      onAreaKey,
      onSelectionRelease,
      /** A finger that comes back onto the glass picks up the Select drag that slid off it (ticket 0805). */
      onSelectionResume: resumeSelectionDrag,
      pasteProjectionActive,
      hasClipboard,
      onCopy,
      onCut,
      onPasteMode,
      onTurnPaste,
      shelfRefusal: shelfFlow.refusal,
      onAddToShelf: () => void shelfFlow.add(),
      onClearSelection,
      onFillSelection,
      hasPaintColor,
      onSelectAll,
      onRotate,
      canRemoveSelectedLine: removeLine.canRemoveSelectedLine,
      onRemoveSelectedLine: removeLine.onRemoveSelectedLine,
      // The Frame and Row progress
      onFrameFromSelection,
      settingFrame: frameFlow.settingFrame,
      settingFrames: frameFlow.settingFrames,
      // What the canvas shows in place of the open Project: a Piece held by its move grip where the release will leave
      // it (ticket 1013), else the Frame's draft.
      frameDraftProject: computed(() => carriedProject.value ?? frameFlow.draftProject.value),
      // The Piece held by its move grip, moved as a bitmap over that Project with it lifted out (ticket 1151).
      carriedPiece,
      onEditFrame: editFrame,
      expandedFrame,
      onFrameKey,
      onRemoveFrame: frameFlow.remove,
      onFramePress: frameFlow.press,
      onFrameDrag: frameFlow.drag,
      onFrameRelease: frameFlow.release,
      onFrameCancel: frameFlow.cancel,
      onMoveRow: rowOps.onMoveRow,
      onResetProgress: rowOps.onResetProgress,
      // The margin sheet's tools and title block (ticket 0657): the flows the Frame and Project panels ask too
      onRotateFrame: rotateFrameFlow.onRotateFrame,
      onRenameFrame: frameFlow.rename,
      // The Frame settings popover and the Margin color popover's Background (ticket 1222)
      framePopoverAsked: frameFlow.popoverAsked,
      onFramePopoverOpened: () => (frameFlow.popoverAsked.value = undefined),
      onStepFrameEdge: frameFlow.stepEdge,
      onResizeFrame: frameFlow.resizeTo,
      onSetFrameSettings: frameFlow.setSettings,
      onSetFrameBackground: backgroundFlow.setBackground,
      onSettleFrameSettings: editing.settle,
      onSetFrameTechnique: frameFlow.setTechnique,
      onSetFrameSetting: (id: string, value: number, frame: FrameId) => frameFlow.setWeaveSetting(frame, id, value),
      onRequestFrameBead: (beadId: string, frame: FrameId) => replaceBead.onRequestReplaceBead(frame, beadId),
      onSaveMakerName: exportFlow.onSaveMakerName,
      /** The expanded Frame's export rows (ticket 1260): the Export panel's own actions, on that Frame. */
      exporting: exportFlow.exporting,
      onExportPng: exportFlow.onExportPng,
      onExportPdf: exportFlow.onExportPdf,
      // The Frame panel's and the title block's switch is the Frame's own (ticket 1092).
      onSetLetters: (on: boolean, frame: FrameId) => exportFlow.onSetLetters(on, frame),
      exportOpener: overlays.exportOpener,
      exportFrame: overlays.exportFrame,
      onOpenExport: overlays.onOpenExport,
      /** The Homepage's demo (ticket 0797): its margin sheet's band has no Row not done. */
      demo: !!demo,
      /** The demo's Expand in its Canvas strip (ticket 0830): the word it reads, none in the editor itself. */
      demoExpand: computed(() => demo?.expand?.()),
      onToggleDemoExpand: () => demo?.toggleExpand?.(),
      surfaceProbe,
      /** Where the Tool pill stands over the drawing area: a Fit leaves its room clear (ticket 0850). */
      onToolPillPlaced,
      frameExpanded,
      expandedContent,
      onToggleFrameExpand,
      onExpandedMeasured,
    },
    /** The panels over the canvas box (AppPanels): Menu with New Project and the Projects library, Project, and the
     * Frame panel. Each control only asks; the flows do the work. */
    panels: {
      t,
      openPanel,
      exportOpener: overlays.exportOpener,
      menuOpensOnForm: overlays.menuOpensOnForm,
      phoneSavedProjectsOpen: overlays.phoneSavedProjectsOpen,
      onSelectProjectFromPhoneDrawer: afterLeaving(overlays.onSelectProjectFromPhoneDrawer),
      /** The Menu's Account section and its Sign in Subpanel (ticket 0078). */
      signInOpen: overlays.signInOpen,
      menuOpensOnList: overlays.menuOpensOnList,
      /** Menu's Keyboard shortcuts Subpanel (ticket 1159): its Help row pushes it, `?` opens Menu on it. */
      shortcutsOpen: overlays.shortcutsOpen,
      account: accountFlow.account,
      mayOpenSignIn: accountFlow.mayOpenSignIn,
      accountUnloaded: accountFlow.accountUnloaded,
      signInRefusal: accountFlow.signInRefusal,
      signInAsks: accountFlow.signInAsks,
      signInLeaving: accountFlow.signInLeaving,
      verifySignIn: accountFlow.verifySignIn,
      onContinueWithGoogle: accountFlow.onContinueWithGoogle,
      onSignOut: accountFlow.onSignOut,
      onRequestDeleteAccount: accountFlow.onRequestDeleteAccount,
      /** The page the box shows, and the Menu's way to leave it (the Menu knows nothing of which page asks). */
      page: appPage.page,
      onLeavePage: appPage.leave,
      /** The Homepage's demo (ticket 0797): its Menu holds only the Projects and Keyboard shortcuts, and New Project
       * empties its Canvas. */
      demo: !!demo,
      /** An Academy demo's New Project opens the form in the Menu's subpanel instead (ticket 1418). */
      demoForm: !!demo?.form,
      onStartDemoAfresh: () => demo?.startAfresh(),
      onOpenFeedback: feedback.onOpenFeedback,
      // Menu: the device and the library
      toolPillPosition: toolPill.toolPillPosition,
      inputMode,
      setInputMode,
      inputModeAvailable,
      handedness,
      setHandedness,
      projects,
      sealed,
      activeProjectId,
      onRequestRemove: deleteProject.onDelete,
      shelf: shelfFlow.shelf,
      onPasteMotif: afterLeaving(onPasteMotif),
      atShelf,
      onOpenLibrary,
      onRenameMotif: (id: string, name: string) => void shelfFlow.rename(id, name),
      onMoveMotif: (id: string, to: number) => void shelfFlow.move(id, to),
      onRemoveMotif: (id: string) => void shelfFlow.remove(id),
      /** Export Motif file (ticket 1309): the Export panel's Selection or Frame, one Shelf Motif, the Shelf, a library Project. */
      onSaveExportedMotif: (frame?: FrameRef) => void (overlays.exportScope.value === 'selection' ? shelfFlow.saveSelection() : shelfFlow.saveFrame(frame ?? overlays.exportedFrame.value)),
      onAddFrameToShelf: (frame?: FrameRef) => void shelfFlow.addFrame(frame),
      onSaveMotifFile: (id: string) => void shelfFlow.saveMotif(id),
      onSaveShelfFile: () => void shelfFlow.saveShelf(),
      onSaveLibraryProjectFile: (id: string) => void exportFlow.onDownloadFileOf(id),
      onMakeProject: (id: string) => shelfFlow.makeProject(id),
      onAddMotifAsFrame: afterLeaving(onAddMotifAsFrame),
      onImportFile: importFileHere,
      onExportLibraryFile: exportFlow.onExportLibraryFile,
      onRequestDeleteAllProjects: manageProject.onRequestDeleteAllProjects,
      // New Project
      onNewProjectDraft: convertImage.onNewProjectDraft,
      unnamedProjectName,
      deviceMakerName,
      // Each leaves the page first, as the Menu's rows do, should the form show over one (ticket 0861)
      onCreateProject: afterLeaving(onCreateProject),
      onCreateFromStarter: afterLeaving(onCreateFromStarter),
      onOpenConvertImage: afterLeaving(convertImage.open),
      // Project
      activeProject,
      saveFailed,
      unsaved,
      openElsewhere,
      saveNow,
      onRenameProject: manageProject.onRenameProject,
      onRequestDelete: onDeleteOpen,
      onRequestDeleteAll: deleteAll.onRequestDeleteAll,
      // Each layer's Layer settings (ticket 0670): the Canvas's in Project, the Frame's in the Frame panel
      onSetTechnique,
      onSetWeaveSetting: frameFlow.setWeaveSetting,
      onSetBackground: backgroundFlow.setBackground,
      referenceImage,
      onRequestReplaceBead: replaceBead.onRequestReplaceBead,
      onSaveProjectFile: exportFlow.onSave,
      onSaveProjectFileAs: exportFlow.onSaveAs,
      canSaveAs: exportFlow.canSaveAs,
      /** The open Project's Beads since last file: the Project panel's head says whether its Project file holds them all. */
      sinceFile: sinceFile.current,
      // The Save row's value (ticket 0859): the Linked file, else the last file saved of the open Project, by any route.
      lastFileName: computed(() => exportFlow.linkedFileName.value ?? sinceFile.current.value.fileName),
      onSaveMakerName: exportFlow.onSaveMakerName,
      // The Project panel's Frames section (ticket 1222)
      projectOpensOnStarters: overlays.projectOpensOnStarters,
      onRemoveFrame: frameFlow.remove,
      onBringFrameIntoView: frameFlow.bringIntoView,
      onFitFrame: frameFlow.fit,
      onSelectFrame,
      onSelectPieceFrame,
      onPlaceFrameFromStarter: frameFlow.placeFromStarter,
      /** Export this Frame (ticket 1222): the Export panel from the strip's button, the Frame picked in its dropdown. */
      onExportFrame: (frame: FrameId) => {
        overlays.showExport('strip-export')
        overlays.exportPick.value = frame
        overlays.exportAboutFrame.value = true
      },
      exporting: exportFlow.exporting,
      onExportPng: exportFlow.onExportPng,
      onExportPdf: exportFlow.onExportPdf,
      // The row the Export panel opens on (ticket 0843)
      exportChoice: overlays.exportChoice,
      // What the Export panel exports (ticket 1210): the Frame, or the Selection the bar's Export button names.
      exportScope: overlays.exportScope,
      exportHoldsProject: overlays.exportHoldsProject,
      exportFrame: overlays.exportFrame,
      /** The Frame the panel's rows are about: the one picked, else its sheet's, else the Last edited (ticket 1222). */
      exportedFrame: overlays.exportedFrame,
      onPickExportFrame: (frame: FrameId) => (overlays.exportPick.value = frame),
      exportSelection: selection,
    },
    /** The dialogs (AppDialogs): which one the registry shows, what each asks about, and its answers. */
    dialogs: {
      t,
      open: dialogs.open,
      /** The open Project is open in another tab first (ticket 0834): Work here instead takes it over (ticket 0937), and
       * Open another Project puts the question aside for Saved Projects, the Canvas still read-only. */
      onWorkHere: workHere,
      onOpenAnotherProject: () => {
        openElsewhereAsked.value = false
        onOpenLibrary()
      },
      activeProject,
      saveFailed,
      onConfirmDeleteAll: deleteAll.onConfirmDeleteAll,
      onCancelDeleteAll: deleteAll.onCancelDeleteAll,
      onConfirmResetProgress: rowOps.onConfirmResetProgress,
      onCancelResetProgress: rowOps.onCancelResetProgress,
      removeFramePrompt: frameFlow.removeFramePrompt,
      onConfirmRemoveFrame: frameFlow.confirmRemove,
      onRemoveFrameAndCopy: frameFlow.confirmRemoveAndCopy,
      onMergeFrame: frameFlow.confirmMerge,
      onCancelRemoveFrame: frameFlow.cancelRemove,
      removeLinePrompt: removeLine.removeLinePrompt,
      onConfirmRemoveLine: removeLine.confirmRemoveLine,
      onCancelRemoveLine: removeLine.cancelRemoveLine,
      techniqueChangeName: frameFlow.techniqueChangeName,
      onConfirmTechniqueChange: frameFlow.confirmTechniqueChange,
      onCancelTechniqueChange: frameFlow.cancelTechniqueChange,
      pendingColorRemovalHex: removeColor.pendingColorRemovalHex,
      removeColorMessage: removeColor.removeColorMessage,
      onConfirmRemoveAddedColor: removeColor.onConfirmRemoveAddedColor,
      onCancelRemoveAddedColor: removeColor.onCancelRemoveAddedColor,
      removeSectionTitle: removeColor.removeSectionTitle,
      removeSectionMessage: removeColor.removeSectionMessage,
      onConfirmRemoveSection: removeColor.onConfirmRemoveSection,
      onCancelRemoveSection: removeColor.onCancelRemoveSection,
      replaceBeadPendingBead: replaceBead.replaceBeadPendingBead,
      replaceBeadConfirmMessage: replaceBead.replaceBeadConfirmMessage,
      onConfirmReplaceBead,
      onCancelReplaceBead: replaceBead.onCancelReplaceBead,
      pendingImport: importSwitch.pendingImport,
      pendingImportOpens: importSwitch.pendingImportOpens,
      importSaveRefused: importSwitch.importSaveRefused,
      onSwitchToImported: importSwitch.onSwitchToImported,
      onKeepCurrentAfterImport: importSwitch.onKeepCurrentAfterImport,
      onSaveBeforeImportSwitch: importSwitch.onSaveBeforeImportSwitch,
      pendingSwitch: savedProjectConfirms.pendingSwitch,
      switchSaveRefused: savedProjectConfirms.switchSaveRefused,
      onConfirmSwitch: savedProjectConfirms.onConfirmSwitch,
      onCancelSwitch: savedProjectConfirms.onCancelSwitch,
      onSaveBeforeSwitch: savedProjectConfirms.onSaveBeforeSwitch,
      pendingLargeOpen: savedProjectConfirms.pendingLargeOpen,
      onConfirmLargeOpen: savedProjectConfirms.onConfirmLargeOpen,
      onCancelLargeOpen: savedProjectConfirms.onCancelLargeOpen,
      feedbackRequest: feedback.feedbackRequest,
      onCloseFeedback: feedback.onCloseFeedback,
      sendReport: feedback.sendReport,
      verifyFeedback: feedback.verifyFeedback,
      copyReport: feedback.copyReport,
      shrinkScreenshot: feedback.shrinkScreenshot,
      onConfirmDeleteAllProjects: manageProject.onConfirmDeleteAllProjects,
      onCancelDeleteAllProjects: manageProject.onCancelDeleteAllProjects,
      /** Delete account (ticket 0082): "Delete your account?". */
      onConfirmDeleteAccount: accountFlow.onConfirmDeleteAccount,
      onCancelDeleteAccount: accountFlow.onCancelDeleteAccount,
      // Delete all Projects? names how many go, sealed ones too, and saves them all first as the library's row does (ticket 0984)
      deleteAllCount: computed(() => projects.value.length + sealed.value.length),
      onSaveAndDeleteAllProjects: manageProject.onSaveAndDeleteAllProjects,
      pendingShelfImport: shelfFlow.pendingImport,
      pendingImportClash: importClash.pending,
      onImportClashAnswer: importClash.onAnswer,
      onImportClashCancel: importClash.onCancel,
      onShelfImportAnswer: (mode: ShelfImport) => void shelfFlow.onImportAnswer(mode),
      onConfirmLeaveConverter: convertImage.onConfirmLeave,
      onConfirmRemoveReferenceImage: referenceImage.confirmRemove,
      onCancelRemoveReferenceImage: referenceImage.cancelRemove,
      onCancelLeaveConverter: convertImage.onCancelLeave,
      /** A converter step's Step info (ticket 1388): what it asks, and its close, which reads the tick. */
      convertStepInfo: convertImage.stepInfo,
    },
    /** The registry itself, for a test that opens a dialog the way its flow would. */
    dialogRegistry: dialogs,
  }
}

/** What the drawing surface tells of where it draws (ticket 0797). */
interface SurfaceProbe {
  /** A bead's middle on screen, in client pixels. */
  beadOnScreen(position: GridPosition): { x: number; y: number } | undefined
}

/** How a shell differs from the editor's own. */
export interface ShellOptions {
  /** The Homepage's demo editor (ticket 0797), on services of its own in memory: what belongs to the page (its zoom
   * lock, the update prompt, the save on leaving) stays the page's, and New Project asks the demo to start afresh.
   * Its Canvas strip offers Expand or Collapse (ticket 0830), whichever `expand` says, and none where it says none. */
  demo?: {
    startAfresh: () => void
    /** An Academy demo's New Project opens its form, as the editor's does (ticket 1418). */
    form?: boolean
    expand?: () => 'expand' | 'collapse' | undefined
    toggleExpand?: () => void
  }
}

type Wired = ReturnType<typeof wireAppShell>
/** What AppShell draws on. */
export type ShellFrameContext = Wired['shell']
/** What CanvasPanel draws on. */
export type CanvasContext = Wired['canvas']
/** What AppPanels draws on. */
export type PanelsContext = Wired['panels']
/** What AppDialogs draws on. */
export type DialogsContext = Wired['dialogs']

// Each part of the shell injects only its own context (ticket 0618), so no component can reach a handler it doesn't
// draw, and a part can be mounted on its own under the real wiring (testUtils/shellHost).
const shellKey: InjectionKey<ShellFrameContext> = Symbol('shellFrame')
const canvasKey: InjectionKey<CanvasContext> = Symbol('canvasContext')
const panelsKey: InjectionKey<PanelsContext> = Symbol('panelsContext')
const dialogsKey: InjectionKey<DialogsContext> = Symbol('dialogsContext')

/** Wires the app and shares each part's context with the components below the caller; call once, from the root
 * component's setup. */
export function provideAppShell(services: Services = browserServices, options: ShellOptions = {}): Wired {
  const wired = wireAppShell(services, options)
  provide(shellKey, wired.shell)
  provide(canvasKey, wired.canvas)
  provide(panelsKey, wired.panels)
  provide(dialogsKey, wired.dialogs)
  provide(devicePreferencesKey, services.devicePreferences)
  // What the editor kept for the page is this shell's own, so the Homepage's demo never shares it (ticket 0797).
  provideTitleBlockFold()
  provideIdlePieces()
  return wired
}

function injected<T>(key: InjectionKey<T>, name: string): T {
  const context = inject(key)
  if (!context) throw new Error(`${name}() needs provideAppShell() called by an ancestor`)
  return context
}

/** AppShell's context: destructure what it draws on; refs unwrap in its template. */
export const useShellFrame = () => injected(shellKey, 'useShellFrame')
/** CanvasPanel's context. */
export const useCanvasContext = () => injected(canvasKey, 'useCanvasContext')
/** AppPanels' context. */
export const usePanelsContext = () => injected(panelsKey, 'usePanelsContext')
/** AppDialogs' context. */
export const useDialogsContext = () => injected(dialogsKey, 'useDialogsContext')
