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
import { selectionHasBeads, selectionHoldsAllBeads, selectionLayer } from '../../domain/selection'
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
import { swallowNextClick } from '../ui/swallowNextClick'
import { hasOpenLayer } from '../ui/useOverlayLayer'
import { scopeRoom, useShellScope } from '../ui/shellScope'
import { useDocumentTitle } from './useDocumentTitle'
import { provideTitleBlockFold } from '../canvas/useTitleBlockFold'
import { provideIdlePieces } from '../canvas/idlePieces'
import { useBackgroundFlow } from '../project/useBackgroundFlow'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { canvasOf, lettersOn, projectNameOf, quarterTurnOf, rowMarksOn, withBeadOrder, withColorCounts, withRowMarks, withStartBackground, type Layered } from '../../domain/layerRecord'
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
import type { Motif } from '../../domain/shelf'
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
import { provideReplaceColor, useReplaceColorFlow } from '../palette/useReplaceColorFlow'
import { useReplaceBeadFlow } from '../palette/useReplaceBeadFlow'
import { useRowOps } from '../project/useRowOps'
import { useRowThread } from '../project/useRowThread'
import { useRowInView } from '../canvas/useRowInView'
import { useDuplicateProject } from '../project/useDuplicateProject'
import { useLinkedFileNames } from '../project/useLinkedFileNames'
import { SHELF_SECTION_ID, useShelfFlow } from '../project/useShelfFlow'
import { useRecentlyDeleted } from '../project/useRecentlyDeleted'
import { useLibrarySize } from '../project/useLibrarySize'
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
import { useSelectModesFlow } from '../tools/useSelectModesFlow'
import { useUndoHistory } from '../project/useUndoHistory'
import { useBeadsSinceFile } from '../project/useBeadsSinceFile'
import { useActivityLog } from '../project/useActivityLog'
import { useSaveReminder } from '../project/useSaveReminder'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { useAppPage, type LibraryView } from './useAppPage'
import type { FlowDeps } from './flowDeps'
import { handFlows } from './handFlows'
import { useDialogs } from './useDialogs'
import { useFeedbackFlow } from './useFeedbackFlow'
import { useAccountFlow } from './useAccountFlow'
import { REFERENCE_SECTION_ID, useReferenceImageFlow } from '../project/useReferenceImageFlow'
import { usePictureBarFlow } from '../project/usePictureBarFlow'

/** Under 600px on its shorter side, either way up. */
const PHONE_QUERY = '(pointer: coarse) and (max-width: 599.98px), (pointer: coarse) and (max-height: 599.98px)'

/** The shell width from which the strip shows the Project's name, as its CSS asks. */
const STRIP_NAME_FROM = 1024
// The app's composition root (ADR 0020): nothing here decides anything. Deps are lazy arrows so composables can
// reference each other. Call once from the root setup (see provideAppShell).
function wireAppShell(services: Services, options: ShellOptions) {
  /** The Homepage's demo leaves out what belongs to the page, and its New Project starts it afresh. */
  const demo = options.demo
  const scope = useShellScope()
  const { t, locale, setLocale } = provideI18n(services.devicePreferences)
  const themePick = useThemePick(services.devicePreferences)

  /** Every flow that asks a question opens it here, so the root holds one value. */
  const dialogs = useDialogs()

  const appPage = useAppPage()

  /** A Project whose last open never drew a frame is held back sealed, and none opens. */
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
  /** Up while the Project is open in another tab, and back on any press on the read-only Canvas once put aside for
   * Open another Project. */
  const openElsewhereAsked = dialogs.flag('open-elsewhere')
  const openingAddress = services.openingAddress()
  // `?open=saved-projects` lands with no Project open; `?project=<id>` is opened below, through the Saved Projects
  // pick.
  if (openingAddress.savedProjects || openingAddress.project) activeProjectId.value = undefined
  safeStart.follow(() => activeProject.value && { id: activeProject.value.id, name: projectNameOf(activeProject.value) })
  /** The Project that didn't open last time, while it is still sealed in the library. */
  const missedProject = computed(() => sealed.value.find((project) => project.id === safeStart.missed.value?.id))

  const currentProject = () => activeProject.value
  const messages = () => t.value

  const toastFlow = useToasts()
  const { toasts, show: showToast, dismiss: dismissToast } = toastFlow
  const flowDeps: FlowDeps = { currentProject, messages, locale: () => locale.value, showToast, dialogs }

  /** The demo's box leaves the page's title alone. */
  if (!demo) useDocumentTitle({ projectName: () => activeProject.value && projectNameOf(activeProject.value), appTitle: () => t.value.app.title })

  if (!demo) useUpdatePrompt({ ...flowDeps, updates: services.appUpdates })

  /** Once the host's sign-in has run out under an app opened from the device. */
  if (!demo) useSignInPrompt({ ...flowDeps, signIn: services.appSignIn })

  /** The device's last Background pick: a new Project's layers start on it, and keep it on every device. */
  const backgrounds = useCanvasBackground(currentProject, services.devicePreferences)
  const deviceMakerName = services.devicePreferences.get('makerName')
  /** On the device's last Background, with a first color that shows on it. */
  const addNewProject = (project: Parameters<typeof addProject>[0]) => {
    addProject(withStartBackground(project, backgrounds.start.value))
    onStartOn(backgrounds.projectTheme.value.canvas)
  }

  // Creates a new Project, independent of the open one, so nothing here touches replaceProject, undo or the Row lock.
  const convertImage = useConvertImageFlow({
    ...flowDeps,
    appPage,
    addProject: addNewProject,
    makerName: () => deviceMakerName.value,
    decodeImage: services.decodeImage,
    loadCatalog: loadColorCatalog,
    // Close with no Project open goes back to the New Project form the converter was opened from.
    onClosed: () => {
      if (!activeProject.value) overlays.openMenuOnForm()
    },
    // Opened from the reference image's All settings, Add to Canvas puts the beads on the open Project.
    addToCanvas: (grid, laid, codes) => pictureBar.addGrid(grid, laid, codes),
    convertChoices: services.devicePreferences.get('convertChoices'),
    gridStepInfoOff: services.devicePreferences.get('gridStepInfoOff'),
  })

  /** The page's guard is asked first, and the action only goes on once it has been let go (ADR 0085). */
  const afterLeaving =
    <Args extends unknown[]>(action: (...args: Args) => void) =>
    async (...args: Args) => {
      if (await appPage.leave()) action(...args)
    }

  const { onCreateProject, onCreateFirstProject, onCreateFromStarter, unnamedName } = useNewProjectFlow({
    addProject: addNewProject,
    projectNames,
    messages,
    makerName: () => deviceMakerName.value,
  })
  const defaultMakerName = useDefaultMakerName({ ...flowDeps, makerName: deviceMakerName, fillMakerName })
  const unnamedProjectName = computed(unnamedName)

  const showRulers = services.devicePreferences.get('rulers')
  const toggleRulers = () => void (showRulers.value = !showRulers.value)

  /** Offered once a pen has been seen. */
  const penInput = usePenInputMode(services.devicePreferences)

  const touch = useMediaQuery('(pointer: coarse)')

  const canvasView = useCanvasFraming({
    currentProject,
    keepTwist: (turned) => rotateCanvasFlow.onTwistTable(turned),
    compact: typeof window === 'undefined' ? undefined : useMediaQuery(UNDER_TABLET_QUERY),
    phone: typeof window === 'undefined' ? undefined : useMediaQuery(PHONE_QUERY),
    touch,
    // The address's view, for the Project it names; at the plain address, the view the tab left its Project at, for a
    // reload.
    opening: openingAddress.project
      ? openingAddress.view && { project: openingAddress.project, view: openingAddress.view }
      : openingAddress.savedProjects || openingAddress.firstProject ? undefined : services.keptView.read(),
  })
  const { zoom, viewPlaced, zoomIn, zoomOut, resetZoom, panBy, centreOn, bringIntoView, visibleCentre, keptView, canvasOnScreen, isAtFit, turnCanvas, pinchStep, endTwist, frameExpanded, expandedFrame, toggleFrameExpand, collapseFrame } = canvasView
  useKeepViewOnPageHide(
    services.keptView,
    () => {
      // An expanded Frame is not kept: a reload opens unexpanded, at its fit.
      const view = frameExpanded.value ? undefined : keptView()
      return activeProject.value && view && { project: activeProject.value.id, view }
    },
    () => activeProject.value !== undefined && viewPlaced.value,
  )

  const recentlyDeleted = useRecentlyDeleted({
    store: services.deletedStore,
    addProjects,
    holds: (id) => projects.value.some((project) => project.id === id) || sealed.value.some((project) => project.id === id),
    restoreMotif: (motif) => shelfFlow.restoreDeleted(motif),
  })

  /** Sealed ones too, the one Delete holds for Undo and those in Recently deleted: what a Project's records beside
   * the library are kept for. */
  const libraryIds = () => [
    ...projects.value.map((project) => project.id),
    ...sealed.value.map((project) => project.id),
    ...removedProject.value.map((each) => each.project.id),
    ...recentlyDeleted.projectIds(),
  ]

  const sinceFile = useBeadsSinceFile({ currentProject, libraryIds, libraryIdsReady: recentlyDeleted.loaded, store: services.sinceFiles })
  const activity = useActivityLog({ currentProject, store: services.activityLog, since: services.devicePreferences.get('activitySince') })
  const countChange = (before: Layered, after: Layered, sign: 1 | -1) => {
    sinceFile.count(before, after, sign)
    activity.count(before, after, sign)
  }

  /** Its deps reach for Selection state declared below, through lazy arrows only called at runtime. */
  const undoHistory = useUndoHistory({
    currentProject,
    restore: (snapshot) => {
      rowOps.stopRowMotion()
      rowThread.clear()
      editing.restore(snapshot)
    },
    settle: () => editing.settle(),
    countChange,
  })
  const { canUndo, canRedo, record: recordHistory, reset: resetHistory, onUndo: undoStep, onRedo } = undoHistory

  /** Its deps reach for Selection state declared below, through lazy arrows only called at runtime. */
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
    // Open in another tab: nothing changes here, so no Undo step and no bead counted since the last file.
    readOnly: () => openElsewhere.value,
  })
  const { edit } = editing

  const mirror = useMirrorFlow({ ...flowDeps, replaceProject, edit })

  /** Only ever called into while Select is the active tool, or from a command that isn't tied to a tool. */
  const gesture = useSelectionGesture(
    currentProject,
    edit,
    (count, loss) => showToast('paste-clipped', loss === 'kind' ? t.value.tools.pasteKindMessage : plural(locale.value, count, loss === 'shape' ? t.value.tools.droppedOnShapeMessage : t.value.tools.pasteClippedMessage), 'info'),
    () => mirror.setting.value,
  )
  const {
    selection,
    extendPress: extendSelection,
    cancelPress: cancelSelectPress,
    leaveSelectTool,
    deleteSelection: onEmptySelection,
    copyBlock,
    armRuled,
    ruledName,
    fill: fillSelection,
    tapPiece,
    dropAdjust,
    pastePreviewCells,
    pastePreviewStamp,
    clearSelection: resetSelection,
    carriedProject,
    pasteProjectionActive,
    hasClipboard,
    pasted,
  } = gesture

  const shelfFlow = useShelfFlow({
    ...flowDeps,
    store: services.shelfStore,
    selection: () => selection.value,
    arm: armRuled,
    deleted: { keep: (motif) => void recentlyDeleted.keepMotif(motif), undo: (id) => void recentlyDeleted.drop(id) },
    addProject: addMotifProject,
    place: {
      asBeads: onPasteMotif,
      asFrame: addAsFrame,
      // Already asked where it goes, so Open is asked again only for a failed save.
      asProject: (project) => {
        addMotifProject(project)
        if (!saveFailed.value) importSwitch.onSwitchToImported()
      },
    },
    saveMotifs: (motifs, fileName) => exportFlow.onSaveMotifFile(motifs, fileName),
  })

  function addMotifProject(project: Project) {
    importFile.forget()
    onImportProjects([withDefaultMakerName(project, deviceMakerName.value)])
  }

  function onPasteMotif(motif: Motif | string) {
    if (!shelfFlow.paste(motif)) return
    openPanel.value = null
    showEditor()
    selectModes.pasteUnderSelect()
  }

  function onAddMotifAsFrame(id: string) {
    const motif = shelfFlow.shelf.value.find((each) => each.id === id)
    if (motif) addAsFrame(motif)
  }

  function addAsFrame(motif: Motif) {
    if (frameFlow.placeMotif(motif)) showEditor()
  }

  /** After a step or a size change changed the grid. */
  function clearSelectionAndHover() {
    resetSelection()
    hoveredCell.value = undefined
  }

  const { palette, addUsed, addAll, nudge, clearNudge, removeAdded, removeSection, paintedBeads, moveColor, moveSection, setLetter } = useProjectPalette({ currentProject, edit })
  provideColorNudge(nudge, clearNudge)
  provideAddAllColors(addAll)
  const feedback = useFeedbackFlow({ ...flowDeps, feedback: services.feedback, accountEmail: () => accountFlow.account.value?.email })
  const beadColors = useBeadColors({ currentProject, palette, addUsed, select: (colorId) => onSelectColor(colorId), remove: (colorId) => removeColor.onRemoveAddedColorOrAsk(colorId), selectedColorId: () => selectedColorId.value, report: feedback.onOpenFeedback })
  provideBeadColors(beadColors)
  provideBetaFeedback((subject) => feedback.onOpenFeedback('general', { message: `${subject}\n\n` }))

  const toolAndColor = useToolAndColor({
    leaveSelectTool,
    palette: () => palette.value,
    projectOpen: () => activeProject.value !== undefined,
    paintColor: services.devicePreferences.get('paintColor'),
  })
  const {
    activeTool,
    selectedColorId,
    selectedColorHex,
    onSelectTool: selectTool,
    onSelectColor,
    onSelectCustomColor: selectCustomColor,
    onCustomColorAdded,
    onStartOn,
  } = toolAndColor

  const toolPill = useToolPill({
    preferences: services.devicePreferences,
    selectedColorHex,
    palette: () => palette.value,
    onSelectColor,
    onSelectCustomColor: (hex) => onSelectCustomColor(hex),
  })

  const pickingColor = ref(false)

  const selectModes = useSelectModesFlow({
    ...flowDeps,
    dismissToast,
    announce: (message) => announce(message),
    touch,
    gesture,
    mirror,
    activeTool,
    selectTool,
    endColorPick: () => void (pickingColor.value = false),
    undo: undoStep,
    rotateSelection: () => rotateFlow.onRotate(),
    setFrame: (frame) => frameFlow.setTo(frame),
    openExport: () => overlays.showExport('strip-export'),
  })
  const { onSelectTool, onUndo } = selectModes

  /** One Undo step. A Selection of every placed bead (Select all) is Delete all instead, via its confirmation, so no
   * finished row remains. */
  function onClearSelection() {
    const project = currentProject()
    const current = selection.value
    if (!project || !current) return
    if (selectionHoldsAllBeads(project, current)) deleteAll.onRequestDeleteAll()
    else onEmptySelection()
  }

  function hasPaintColor() {
    return selectedColorHex() !== undefined
  }

  function onFillSelection() {
    const color = selectedColorHex()
    if (color) fillSelection(color)
  }

  // An expanded Frame is all there is: a Selection off it is let go, so nothing unseen is acted on.
  watch([expandedFrame, selection], () => {
    if (expandedFrame.value && selection.value && selectionLayer(selection.value) !== expandedFrame.value) clearSelectionAndHover()
  })

  const removeColor = useRemoveColorFlow({ ...flowDeps, palette, removeAdded, removeSection, paintedBeads, selectedColorId, onSelectColor })
  provideRemoveAddedColor(removeColor.onRequestRemoveAddedColor)
  provideRemoveSection(removeColor.onRequestRemoveSection)
  provideMoveSection(moveSection)

  provideMoveColor(moveColor)

  const replaceColor = useReplaceColorFlow({
    ...flowDeps,
    holdExempt: editing.holdExempt,
    settle: editing.settle,
    onUndo,
    readOnly: () => openElsewhere.value,
    selectedColorId,
    selectColor: onCustomColorAdded,
  })
  provideReplaceColor(replaceColor)
  watch(appPage.page, replaceColor.close)
  // The menu recolors the beads it opened on, so it goes with the Selection it opened from.
  watch(gesture.selection, () => replaceColor.replacing.value?.opener === 'selection' && replaceColor.close())

  /** A Custom color that is about to paint a cell joins the Palette on its first use. */
  function onPaintColorUsed(hex: string, code?: PaletteCode) {
    if (selectedColorId.value) return
    const { outcome, colorId } = addUsed(hex, code)
    if (outcome === 'added' && colorId) onCustomColorAdded(colorId)
  }

  /** With a slot free it joins the Palette at once, with its catalog code when it is a bead color matched to the
   * reference image. */
  function onSelectCustomColor(hex: string, code?: PaletteCode) {
    selectCustomColor(hex)
    onPaintColorUsed(hex, code)
  }

  const { pressPick, liftPick, dropPick, takeColorAt } = usePickColor({ picking: pickingColor, currentProject, onSelectCustomColor, picture: shownPicture, decodePixels: services.decodeImage, beadColors })
  const toggleColorPick = () => {
    pickingColor.value = !pickingColor.value
  }
  provideColorPick({ picking: pickingColor, toggle: toggleColorPick })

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
    takeColorAt,
    replaceColor: (hex) => replaceColor.open(hex, 'radial-toolbox'),
    onOpenShelf,
    screen: () => radialScreenOf(scope),
  })

  useArmedToolToasts({
    ...flowDeps,
    touch,
    dismissToast,
    mirrorMarking: () => mirror.marking.value,
    mirrorOn: () => mirror.on.value,
    picking: () => pickingColor.value,
    pictureShown: () => !!shownPicture(),
    pasteArmed: () => pasteProjectionActive.value,
    pasteName: () => ruledName.value,
  })
  const pillTileNames = usePillTileNames({ ...flowDeps, touch, preferences: services.devicePreferences })

  const paintStroke = usePaintStroke({
    ...flowDeps,
    edit: editing,
    activeTool: () => activeTool.value,
    endSelectPress: selectModes.endPress,
    cancelSelectPress,
    mirror: () => mirror.setting.value,
    onScreen: canvasOnScreen,
    colorUsed: onPaintColorUsed,
  })
  const { strokeMode, fillPreviewCells, endStroke, endCancelledStroke, cancelStroke, paintStrokeCells, beginOrCommitPress } = paintStroke
  /** What a press started that waits for its lift or can be taken back. */
  const dropPress = () => {
    dropPick()
    cancelStroke()
  }

  /** For what only summarises the open Project (Beads needed, the accessible name): it follows a stroke at its end. */
  const settledProject = useSettledProject(currentProject, () => strokeMode.value !== null)
  const { projectLabel } = useProjectLabels({ ...flowDeps, currentProject: () => settledProject.value })

  const canvasScrollEl = ref<HTMLElement | null>(null)
  const spacePan = useSpaceDragPan(panBy)

  /** A template function ref, so the element stays the wiring's own rather than a name the panel has to declare. */
  function bindCanvasScroll(el: unknown) {
    canvasScrollEl.value = el instanceof HTMLElement ? el : null
  }

  usePinchPan(canvasScrollEl, {
    zoom: () => zoom.value,
    pinch: pinchStep,
    // The pinch ends the hold the first finger was timing too.
    cancelStroke: () => {
      dropPress()
      radialToolbox.endHold()
    },
    holdsFinger: () => replaceColor.replacing.value !== undefined,
    fingerTapped: () => {
      swallowNextClick()
      replaceColor.close()
    },
    endTwist,
  })

  const canvasPointer = useCanvasPointer({
    currentProject,
    activeTool: () => activeTool.value,
    spaceHeld: () => spacePan.spaceHeld.value,
    strokeMode: () => strokeMode.value,
    selectedColorHex,
    pastePreviewCells,
    pastePreviewStamp,
    fillPreviewCells,
    beginSelectPress: selectModes.beginPress,
    extendSelection,
    tapPiece,
    beginOrCommitPress: (mode, color, row, column, layer) => {
      // Before the press, so the Palette's Undo step comes before the stroke's own. A Fill's color joins at its lift: a
      // press a hold takes over leaves nothing behind.
      if (mode === 'paint' && color && activeTool.value !== 'fill') onPaintColorUsed(color)
      beginOrCommitPress(mode, color, row, column, layer)
    },
    paintStrokeCells,
    mirror: () => mirror.setting.value,
    pasteAt: selectModes.pasteAt,
    pickColorAt: pressPick,
    // Open in another tab: a press asks again whether to work here.
    readOnly: () => openElsewhere.value,
    onReadOnlyPress: () => {
      openElsewhereAsked.value = true
    },
  })
  const { hoveredCell, pasteAtPointer } = canvasPointer

  const { announcement, announce } = useA11yAnnouncer()
  const onToggleFrameExpand = (frame: FrameId) => announce(toggleFrameExpand(frame) ? t.value.frame.announceFrameExpanded : t.value.frame.backToCanvas)
  function backToCanvas(): boolean {
    const was = collapseFrame()
    if (was) announce(t.value.frame.backToCanvas)
    return was
  }

  const deleteAll = useDeleteAllFlow({ ...flowDeps, edit })

  const openPanel = ref<OpenPanel | null>(null)
  const frameFlow = useFrameFlow({
    ...flowDeps,
    edit,
    hold: editing.hold,
    settle: editing.settle,
    announce,
    centreOn,
    visibleCentre,
    copyToClipboard: (block) => {
      copyBlock(block)
      selectModes.pasteUnderSelect()
    },
  })

  const editFrame = frameFlow.toggleHandles

  const referenceImage = useReferenceImageFlow({
    ...flowDeps,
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
  })
  function shownPicture() {
    const drawn = referenceImage.drawn.value
    const blob = referenceImage.blob.value
    return drawn && blob ? { blob, place: drawn.place, height: drawn.height, crop: drawn.crop } : undefined
  }
  const pictureBar = usePictureBarFlow({
    ...flowDeps,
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
      // The page names the Project its beads go on: Add to Canvas makes none.
      const draft = { name: canvasOf(project).name, technique, ...(techniqueSettings ? { techniqueSettings } : {}), beadId: canvasOf(project).beadId, makerName: '' }
      void convertImage.openFromReference(request, draft)
    },
    announce,
  })
  /** Pictures are kept under the ids their Projects came in under; one that replaced the open Project starts its
   * Undo and Selection afresh. */
  const importClash = useImportClashFlow({
    ...flowDeps,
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
  })
  const onImportProjects = (imported: Project[], pictures: ReadonlyMap<string, Blob> = new Map()) => importClash.onImport(imported, pictures)
  const importFile = useImportFileFlow({
    ...flowDeps,
    importProjects: onImportProjects,
    importShelf: shelfFlow.importShelf,
    importActivity: activity.imported,
    importMotifFile: shelfFlow.importMotifFile,
    openProject: (id) => {
      activeProjectId.value = id
      showEditor()
    },
  })

  /** A page with something to lose is asked first; the library page, which has none and is where files are brought
   * in, stays. */
  const importFilesHere = (files: File[]) => (appPage.page.value === 'library' ? importFile.onFiles(files) : afterLeaving(importFile.onFiles)(files))

  const rotateFlow = useRotateSelectionFlow({
    ...flowDeps,
    edit,
    selection,
    pasted,
    announce,
    onUndo,
  })

  const rotateFrameFlow = useRotateFrameFlow({ ...flowDeps, edit, announce })

  const rotateCanvasFlow = useRotateCanvasFlow({ ...flowDeps, replaceProject, announce, turnView: (to) => turnCanvas(to) })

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

  const removeLine = useRemoveLineFlow({
    ...flowDeps,
    edit,
    selection: () => selection.value,
  })

  const replaceBead = useReplaceBeadFlow({ ...flowDeps, edit })
  /** Both layers' Layer settings run through it; only the Canvas's toasts. */
  const frameStays = useFrameStaysToast({
    ...flowDeps,
    setFrameTechnique: (technique, frame) => onSetTechnique(frame, technique),
    requestFrameBead: (beadId, frame) => replaceBead.onRequestReplaceBead(frame, beadId),
    openFrameSettings: frameFlow.openSettings,
  })
  const onSetTechnique = (layer: Layer, technique: Technique) => frameStays.afterChange('technique', () => frameFlow.setLayerTechnique(layer, technique))
  const onConfirmReplaceBead = () => frameStays.afterChange('bead', replaceBead.onConfirmReplaceBead)

  const importSwitch = useImportSwitchFlow({
    ...flowDeps,
    addProjects,
    openProject: (id) => {
      activeProjectId.value = id
      showEditor()
    },
    saveNow,
  })

  /** At a device's first Project file or export. */
  const storageAsk = useStorageAskFlow({
    ...flowDeps,
    persistentStorage: services.persistentStorage,
    devicePreferences: services.devicePreferences,
  })

  const exportFlow = useExportFlow({
    ...flowDeps,
    projects: () => projects.value,
    sealed: () => sealed.value,
    downloadFile: services.downloadFile,
    replaceProject,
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
  // The Palette's Letters switch is the Canvas's.
  providePaletteLetters({
    letters: computed(() => currentProject()?.paletteLetters ?? {}),
    shown: computed(() => !!currentProject() && lettersOn(currentProject()!, 'canvas')),
    setShown: (on) => exportFlow.onSetLetters(on, 'canvas'),
    setLetter,
  })

  const backgroundFlow = useBackgroundFlow({ currentProject, replaceProject, remember: backgrounds.remember, start: () => backgrounds.start.value })

  useRowInView({ currentProject, bringIntoView, placed: viewPlaced, isAtFit })
  const rowOps = useRowOps({ ...flowDeps, replaceProject, announce })
  const rowThread = useRowThread({ currentProject })

  if (!demo) useSaveOnPageHide(flushPendingSave, noteClosing)

  function onSelectProject(id: string) {
    openProject(id)
  }

  const savedProjectConfirms = useSavedProjectConfirms({
    ...flowDeps,
    findProject: entryOf,
    openProject: onSelectProject,
    saveFailed: () => saveFailed.value,
    saveNow,
    nameHidden: () => {
      const room = scopeRoom(scope)
      return room.right - room.left < STRIP_NAME_FROM
    },
  })

  const deleteProject = useDeleteProjectFlow({
    ...flowDeps,
    findProject: entryOf,
    removeProject,
    restoreRemoved,
    forgetRemoved,
    removeProjects,
    removedProjects: () => removedProject.value.map((each) => each.project),
    keepDeleted: (projects) => void recentlyDeleted.keepProjects(projects),
    undoDeleted: (ids) => void recentlyDeleted.dropMany(ids),
    openProjectId: () => activeProjectId.value,
    toastShowing: (id) => toasts.value.some((toast) => toast.id === id),
  })
  const onDeleteOpen = () => {
    const project = currentProject()
    if (project) deleteProject.onDelete(project.id)
  }

  const manageProject = useProjectManageFlow({
    ...flowDeps,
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
  })

  const overlays = useOverlayVisibility({ selectProject: savedProjectConfirms.onRequestSwitch, openPanel })

  const atShelf = ref(false)

  const libraryView = ref<LibraryView>('projects')
  /** Read while the page shows. */
  const libraryLinkedFiles = useLinkedFileNames(
    services.linkedFiles,
    () => projects.value.map((project) => project.id),
    () => appPage.page.value === 'library',
  )
  /** Worked out only while the page shows. */
  const librarySize = useLibrarySize({
    projects: () => projects.value,
    sealed: () => sealed.value,
    shelf: () => shelfFlow.shelf.value,
    deleted: () => recentlyDeleted.items.value,
    persistentStorage: services.persistentStorage,
    saveFailed: () => saveFailed.value,
    active: () => appPage.page.value === 'library',
  })
  const duplicateFlow = useDuplicateProject({
    ...flowDeps,
    find: (id) => projects.value.find((project) => project.id === id),
    addProjects,
    pictureOf: async (id) => (await referenceImage.picturesOf([id])).get(id),
    keepPicture: (id, blob) => referenceImage.keepImported(new Map([[id, blob]])),
    openProject: (id) => savedProjectConfirms.onRequestSwitch(id, showEditor),
  })
  /** A page showing is asked to let go first (ADR 0085); the editor has no guard, so it opens at once. The demo
   * keeps the Menu's subpanel, as the Homepage does. */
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
  function showEditor() {
    if (appPage.page.value === 'library') appPage.open('editor')
  }
  async function onNewProjectFromLibrary() {
    if (await appPage.leave()) overlays.openMenuOnForm()
  }

  // The Export panel of the Selection bar goes when its Selection is dropped or the tool changes, and stays while the
  // Selection is moved or resized.
  watch([() => !!selection.value, activeTool], ([held], [wasHeld]) => {
    if (openPanel.value === 'export' && overlays.exportScope.value === 'selection' && (!held || wasHeld === held)) openPanel.value = null
  })
  // As a pick from Saved Projects does (a gated one asks first); a load that opened none of a library that has some
  // lands on Saved Projects.
  if (openingAddress.project && !safeStart.held) savedProjectConfirms.onRequestSwitch(openingAddress.project)
  // The Homepage's Make your first Project, only with none in the library; Start from a ready design makes it the same
  // way and opens the Project panel on its Starter gallery.
  if (openingAddress.firstProject && projects.value.length === 0 && sealed.value.length === 0) {
    onCreateFirstProject()
    if (openingAddress.starterGallery) overlays.openProjectOnStarters()
  }
  if (openingAddress.newProject) overlays.openMenuOnForm()
  else if (openingAddress.convertImage) convertImage.open()
  else if (!activeProject.value && (projects.value.length > 0 || sealed.value.length > 0)) {
    if (openingAddress.savedProjects) onOpenLibrary()
    else overlays.openMenuOnAccount()
  }

  /** After the lines above, so a return from Google decides what the Menu opens on. */
  const accountFlow = useAccountFlow({
    ...flowDeps,
    account: services.account,
    dismissToast,
    openMenu: (on) => (on === 'sign-in' ? overlays.openMenuOnSignIn() : overlays.openMenuOnAccount()),
    foldedSections: services.devicePreferences.get('panelSectionsClosed'),
    // Read as they show and set by the Menu's own setters.
    settings: {
      language: { value: () => locale.value, set: setLocale },
      theme: { value: () => themePick.pick.value, set: themePick.setPick },
    },
  })

  // Signing in may have worked with the account not loaded: the Menu opening asks again.
  watch(() => openPanel.value === 'menu', (open) => open && accountFlow.askAgain())

  const shortcutsHelpOpen = () => openPanel.value === 'menu' && overlays.shortcutsOpen.value

  const saveReminder = useSaveReminder({
    project: () => activeProject.value && { id: activeProject.value.id, createdAt: activeProject.value.createdAt },
    since: () => sinceFile.current.value,
    persistentStorage: services.persistentStorage,
    busy: () => strokeMode.value !== null || hasOpenLayer(scope) || dialogs.open.value !== undefined || openPanel.value !== null,
    announce: (beads) => announce(fillBlanks(t.value.saveReminder.announce, { count: groupThousands(beads, locale.value) })),
  })

  const closePage = () => (appPage.page.value === 'library' ? appPage.leave() : convertImage.onClose())
  if (!demo) {
    usePageZoomLock()
    useViewportGuard()
    // The browser's Back is the converter's Close, and a reload or closing the tab asks while it holds a setup.
    useBackClosesPage({ page: appPage.page, close: closePage })
    const unloadGuard = useUnloadGuard()
    unloadGuard.askWhile(() => appPage.guarded.value)
    // While the last save failed the latest change is only on screen, so a reload or closing the tab asks too.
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
    leaveMirrorMode: selectModes.leaveMirrorMode,
    hasOpenLayer: () => hasOpenLayer(scope),
    anyDialogOpen: () => dialogs.open.value !== undefined,
    backOutOfSelect: selectModes.backOutOfSelect,
    collapseFrame: backToCanvas,
    clearThread: rowThread.clear,
    onUndo,
    onRedo,
    onSelectTool,
    onSelectAll: selectModes.onSelectAll,
    onSelectColor,
    onClearSelection,
    onCut: selectModes.onCut,
    onPasteMode: selectModes.onPasteMode,
    onMirrorTile: selectModes.onMirrorTile,
    onFillSelection,
    onFrameFromSelection: selectModes.onFrameFromSelection,
    onToggleRulers: toggleRulers,
    onToggleReferenceImage: referenceImage.toggleShown,
    onOpenShelf,
    onEditFrame: editFrame,
    onCopy: selectModes.onCopy,
    pasteAtPointer,
    onRotate: selectModes.onRotate,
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

  // Another tab has the open Project now: this tab's Undo steps and Selection, made on beads it no longer saves, go.
  // Once it is this tab's again, the question goes.
  watch(openElsewhere, (elsewhere) => {
    openElsewhereAsked.value = elsewhere
    if (!elsewhere) return
    resetHistory()
    resetSelection()
  }, { immediate: true })

  watch(activeProjectId, () => {
    resetHistory()
    // The clipboard deliberately survives a Project switch (ADR 0016), unlike Undo/Redo history and Selection.
    resetSelection()
    deleteAll.onCancelDeleteAll()
    frameFlow.cancelRemove()
    replaceBead.onCancelReplaceBead()
    pickingColor.value = false
  })

  /** The page doesn't scroll for an arrow the Frame used. */
  const onFrameKey = (event: KeyboardEvent, frame?: FrameId) => {
    if (frameFlow.onKey(event, frame)) event.preventDefault()
  }

  /** Where the drawing surface shows a bead, once it is drawn: the Homepage's tour points at beads with it. */
  const surfaceProbe = shallowRef<SurfaceProbe>()

  return {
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
      missedProject,
      onRemoveMissed: () => missedProject.value && deleteProject.onDelete(missedProject.value.id),
      onExportMissed: () => missedProject.value && exportFlow.onExportSealed(missedProject.value),
      onDismissMissed: () => {
        safeStart.missed.value = undefined
      },
      onImportFiles: importFilesHere,
      ...handFlows({ appPage, convertImage, dialogs, exportFlow }),
    },
    canvas: {
      t,
      locale,
      ...handFlows({ appPage, backgroundFlow, canvasPointer, canvasView, convertImage, deleteProject, exportFlow, feedback, fitFlow, frameFlow, gesture, importFile, mirror, overlays, paintStroke, penInput, pictureBar, pillTileNames, radialToolbox, referenceImage, removeLine, replaceBead, replaceColor, rotateCanvasFlow, rotateFrameFlow, rowOps, rowThread, safeStart, saveReminder, selectModes, shelfFlow, sinceFile, spacePan, toastFlow, toolAndColor, toolPill, undoHistory }),
      readClipboardImage: services.readClipboardImage,
      onClosePage: closePage,
      activeProject,
      holdsOneProject: computed(() => projects.value.length + sealed.value.length <= 1),
      /** The Tool pill's tools are off. */
      openElsewhere,
      projectLabel,
      onOpenLibrary,
      bindCanvasScroll,
      showRulers,
      toggleRulers,
      onOpenShelf,
      /** Saved with the Project, no Undo step. */
      toggleRowHighlight: (frame: FrameId) => replaceProject(withRowMarks(currentProject()!, frame, !rowMarksOn(currentProject()!, frame))),
      setColorCounts: (on: boolean, frame: FrameId) => replaceProject(withColorCounts(currentProject()!, frame, on)),
      setBeadOrder: (on: boolean, frame: FrameId) => replaceProject(withBeadOrder(currentProject()!, frame, on)),
      /** Not the tool's own: a Custom color picked joins the Palette. */
      onSelectCustomColor,
      /** A hold that opened the ring drops what its press started, as a pinch drops its first finger's, and the move
       * of an area held by its inside. */
      onDropPress: () => {
        dropPress()
        dropAdjust()
        mirror.dropArea()
      },
      onClearSelection,
      onFillSelection,
      hasPaintColor,
      // What the canvas shows in place of the open Project: a Piece held by its move grip where the release will leave
      // it, else the Frame's draft.
      frameDraftProject: computed(() => carriedProject.value ?? frameFlow.draftProject.value),
      onFrameKey,
      onSettleFrameSettings: editing.settle,
      /** The demo's margin sheet's band has no Row not done. */
      demo: !!demo,
      /** The word the demo's Expand reads, none in the editor itself. */
      demoExpand: computed(() => demo?.expand?.()),
      onToggleDemoExpand: () => demo?.toggleExpand?.(),
      surfaceProbe,
      onToggleFrameExpand,
    },
    library: {
      ...handFlows({ activity, appPage, defaultMakerName, deleteProject, duplicateFlow, exportFlow, importFile, librarySize, manageProject, recentlyDeleted, shelfFlow }),
      projects,
      sealed,
      activeProject,
      openElsewhere,
      libraryView,
      libraryLinkedFiles,
      activityOpen: services.devicePreferences.get('activityOpen'),
      projectSort: services.devicePreferences.get('projectSort'),
      projectSortReversed: services.devicePreferences.get('projectSortReversed'),
      deviceMakerName,
      onSelectProject: (id: string) => savedProjectConfirms.onRequestSwitch(id, showEditor),
      onNewProject: onNewProjectFromLibrary,
      onConvertImage: afterLeaving(convertImage.open),
      onPasteMotif: afterLeaving(onPasteMotif),
      onAddMotifAsFrame: afterLeaving(onAddMotifAsFrame),
      onMakeProject: (id: string) => {
        shelfFlow.makeProject(id)
        showEditor()
      },
    },
    panels: {
      t,
      ...handFlows({ accountFlow, appPage, backgroundFlow, convertImage, deleteAll, deleteProject, exportFlow, feedback, frameFlow, gesture, manageProject, overlays, penInput, referenceImage, replaceBead, selectModes, shelfFlow, sinceFile, toolPill }),
      onSelectProjectFromPhoneDrawer: afterLeaving(overlays.onSelectProjectFromPhoneDrawer),
      /** The demo's Menu holds only the Projects and Keyboard shortcuts, and New Project empties its Canvas. */
      demo: !!demo,
      /** An Academy demo's New Project opens the form in the Menu's subpanel instead. */
      demoForm: !!demo?.form,
      onStartDemoAfresh: () => demo?.startAfresh(),
      projects,
      sealed,
      activeProjectId,
      onPasteMotif: afterLeaving(onPasteMotif),
      atShelf,
      onOpenLibrary,
      onSaveExportedMotif: (frame?: FrameRef) => void (overlays.exportScope.value === 'selection' ? shelfFlow.saveSelection() : shelfFlow.saveFrame(frame ?? overlays.exportedFrame.value)),
      onAddMotifAsFrame: afterLeaving(onAddMotifAsFrame),
      onImportFiles: importFilesHere,
      unnamedProjectName,
      deviceMakerName,
      // Each leaves the page first, as the Menu's rows do, should the form show over one.
      onCreateProject: afterLeaving(onCreateProject),
      onCreateFromStarter: afterLeaving(onCreateFromStarter),
      onOpenConvertImage: afterLeaving(convertImage.open),
      activeProject,
      saveFailed,
      unsaved,
      openElsewhere,
      saveNow,
      onRequestDelete: onDeleteOpen,
      /** Not the Frame's flow's own: a Canvas change that leaves the Frame on another Technique says so. */
      onSetTechnique,
      // The Linked file, else the last file saved of the open Project, by any route.
      lastFileName: computed(() => exportFlow.linkedFileName.value ?? sinceFile.current.value.fileName),
    },
    dialogs: {
      t,
      ...handFlows({ accountFlow, convertImage, deleteAll, dialogs, feedback, frameFlow, importClash, importSwitch, manageProject, referenceImage, removeColor, removeLine, replaceBead, rowOps, savedProjectConfirms, shelfFlow }),
      workHere,
      onOpenAnotherProject: () => {
        openElsewhereAsked.value = false
        onOpenLibrary()
      },
      activeProject,
      saveFailed,
      /** Not the flow's own: a Bead change that leaves the Frame on another says so. */
      onConfirmReplaceBead,
      deleteAllCount: computed(() => projects.value.length + sealed.value.length),
    },
    /** For a test that opens a dialog the way its flow would. */
    dialogRegistry: dialogs,
  }
}

interface SurfaceProbe {
  /** The bead's middle, in client pixels. */
  beadOnScreen(position: GridPosition): { x: number; y: number } | undefined
}

export interface ShellOptions {
  /** On services of its own in memory: what belongs to the page (its zoom lock, the update prompt, the save on
   * leaving) stays the page's, and New Project asks the demo to start afresh. Its Canvas strip offers what `expand`
   * says, and none where it says none. */
  demo?: {
    startAfresh: () => void
    /** An Academy demo's New Project opens its form, as the editor's does. */
    form?: boolean
    expand?: () => 'expand' | 'collapse' | undefined
    toggleExpand?: () => void
  }
}

type Wired = ReturnType<typeof wireAppShell>
export type ShellFrameContext = Wired['shell']
export type CanvasContext = Wired['canvas']
export type LibraryPageContext = Wired['library']
export type PanelsContext = Wired['panels']
export type DialogsContext = Wired['dialogs']

// Each part of the shell injects only its own context (ADR 0020), so no component can reach a flow it doesn't use, and
// a part can be mounted on its own under the real wiring (testUtils/shellHost).
const shellKey: InjectionKey<ShellFrameContext> = Symbol('shellFrame')
const canvasKey: InjectionKey<CanvasContext> = Symbol('canvasContext')
const libraryKey: InjectionKey<LibraryPageContext> = Symbol('libraryPageContext')
const panelsKey: InjectionKey<PanelsContext> = Symbol('panelsContext')
const dialogsKey: InjectionKey<DialogsContext> = Symbol('dialogsContext')

/** @internal The page's tests mount it with a context of their own. */
export const provideLibraryPage = (context: LibraryPageContext) => provide(libraryKey, context)

/** Call once, from the root component's setup. */
export function provideAppShell(services: Services = browserServices, options: ShellOptions = {}): Wired {
  const wired = wireAppShell(services, options)
  provide(shellKey, wired.shell)
  provide(canvasKey, wired.canvas)
  provideLibraryPage(wired.library)
  provide(panelsKey, wired.panels)
  provide(dialogsKey, wired.dialogs)
  provide(devicePreferencesKey, services.devicePreferences)
  // This shell's own, so the Homepage's demo never shares it.
  provideTitleBlockFold()
  provideIdlePieces()
  return wired
}

function injected<T>(key: InjectionKey<T>, name: string): T {
  const context = inject(key)
  if (!context) throw new Error(`${name}() needs provideAppShell() called by an ancestor`)
  return context
}

export const useShellFrame = () => injected(shellKey, 'useShellFrame')
export const useCanvasContext = () => injected(canvasKey, 'useCanvasContext')
export const useLibraryPage = () => injected(libraryKey, 'useLibraryPage')
export const usePanelsContext = () => injected(panelsKey, 'usePanelsContext')
export const useDialogsContext = () => injected(dialogsKey, 'useDialogsContext')
