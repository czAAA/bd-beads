<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useElementSize } from '../../composables/ui/useElementSize'
import CanvasHint from './CanvasHint.vue'
import FirstRunHints from './FirstRunHints.vue'
import { useInstallApp } from '../../composables/shell/useInstallApp'
import CanvasStrip from './CanvasStrip.vue'
import ContextBar, { type MirrorBarState } from '../tools/ContextBar.vue'
import AppButton from '../ui/AppButton.vue'
import ProjectImport from '../import/ProjectImport.vue'
import ConvertImageWizard from '../import/ConvertImageWizard.vue'
import LibraryPage from '../project/LibraryPage.vue'
import HoldHairline from '../tools/HoldHairline.vue'
import RadialToolbox from '../tools/RadialToolbox.vue'
import ToolPill from '../tools/ToolPill.vue'
import MarginPhone from './MarginPhone.vue'
import MarginRails from './MarginRails.vue'
import MarginSheet from './MarginSheet.vue'
import EmptyCanvas from './EmptyCanvas.vue'
import ProjectSurface from './ProjectSurface.vue'
import ReferenceAdjust from './ReferenceAdjust.vue'
import ReferencePictureBar from './ReferencePictureBar.vue'
import ReferencePreviews from './ReferencePreviews.vue'
import ConvertToBeadsPopover from './ConvertToBeadsPopover.vue'
import { usePictureBarLayout } from '../../composables/canvas/usePictureBarLayout'
import { framesFull } from '../../domain/frameLimit'
import { framesFullReason } from '../../i18n/framesFullReason'
import ToastRegion from '../ui/ToastRegion.vue'
import SaveReminder from './SaveReminder.vue'
import { useCanvasContext } from '../../composables/shell/useAppShell'
import { useColorPick, usePalette } from '../../composables/tools/usePalette'
import { colorName } from '../../i18n/colorName'
import { codeName } from '../../i18n/colorLabel'
import { catalogOfColor, loadCatalogsOf, useBeadColorsList } from '../../composables/palette/useBeadColors'
import { controlAction } from '../../composables/shell/controlRegistry'
import type { FrameAnchor, SelectionAnchor } from '../../composables/tools/selectionBarPlacement'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { expandedPattern, expandedPillPosition, litPillTool, turnedAbout, type Insets, type PillPosition, type PillRect } from '../../domain/toolPill'
import { expandedSides } from '../../rendering/expandedSheet'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { useShellScope } from '../../composables/ui/shellScope'
import { seenSelectionSize, selectionLayer } from '../../domain/selection'
import { toolCapabilities } from '../../domain/tool'
import { hasProjectBeads } from '../../domain/layerBeads'
import { beadOfLayer, frameById, frameIdOf, frameOf, framesOf, layerOf, rowMarksOn } from '../../domain/layerRecord'
import type { FrameId } from '../../domain/grid'
import { placeFrame } from '../../domain/mirror'
import type { Project } from '../../domain/project'
import { canvasWeave, layerWeave } from '../../domain/layerWeave'
import { cellSizePx } from '../../rendering/cellSize'
import type { SurfaceView } from '../../rendering/surfaceView'
import { estimatedSizeMm, formatSizeMm } from '../../domain/projectSize'
import { seenMm, seenSize } from '../../domain/frameOrientation'
import { fillBlanks } from '../../domain/fillBlanks'
import { useDrawingScrollGuard } from '../../composables/shell/useDrawingScrollGuard'
import { useTableWheel } from '../../composables/canvas/useTableWheel'

const {
  t,
  page,
  convertSession,
  convertStepInfo,
  readClipboardImage,
  onCloseConvertImage,
  onCreateConvertImage,
  openPanel,
  onSelectPanel,
  onImportFile,
  openMenuOnForm,
  deletedProjectName,
  onOpenLibrary,
  libraryView,
  onSetLibraryView,
  onCloseLibrary,
  projects,
  sealed,
  shelf,
  deletedItems,
  onRestoreDeleted,
  onDeleteNow,
  onEmptyDeleted,
  onSelectProjectFromLibrary,
  onRequestRemove,
  onDuplicateProject,
  projectSort,
  onSetProjectSort,
  projectSortReversed,
  onSetProjectSortReversed,
  libraryLinkedFiles,
  deviceMakerName,
  onSaveDeviceMakerName,
  librarySize,
  activityLog,
  activitySince,
  activityOpen,
  onSaveAndDelete,
  onRenameLibraryProject,
  onSaveLibraryProjectFile,
  onSaveProjectsFile,
  onDeleteProjects,
  onNewProjectFromLibrary,
  onConvertImageFromLibrary,
  onExportLibraryFile,
  onRequestDeleteAllProjects,
  onPasteMotif,
  onRemoveMotif,
  onSaveMotifFile,
  onSaveFrameMotif,
  onAddFrameToShelf,
  onSaveShelfFile,
  onRenameMotif,
  onMoveMotif,
  onMakeProjectFromLibrary,
  onAddMotifAsFrame,
  activeProject,
  openElsewhere,
  projectLabel,
  toasts,
  dismissToast,
  saveRing,
  onSaveProjectFile,
  onHoldSaveRing,
  saveNoteDocked,
  onSurfaceDrawn,
  bindCanvasArea,
  bindCanvasScroll,
  zoom,
  scroll,
  viewPlaced,
  canvasOrientation,
  twistPhase,
  selectionRefusals,
  fillRefusals,
  activeTool,
  showRulers,
  stroking,
  toggleRulers,
  onOpenShelf,
  referenceImage,
  pictureBar,
  toggleRowHighlight,
  rowPress,
  frameTurns,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenFeedback,
  panBy,
  carryBy,
  scrollBy,
  setZoom,
  zoomIn,
  zoomOut,
  resetZoom,
  stripZoomPercent,
  spaceHeld,
  spacePanning,
  previewColor,
  selection,
  pasteProjectionActive,
  onCopy,
  onCut,
  onPasteMode,
  onTurnPaste,
  shelfRefusal,
  onAddToShelf,
  hasClipboard,
  onClearSelection,
  onFillSelection,
  onFrameFromSelection,
  hasPaintColor,
  previewCells,
  previewStamp,
  onCellPrimaryDown,
  onCellPrimaryMove,
  onCellsPrimaryMove,
  onCellHover,
  onHoverEnd,
  onRotate,
  onRotateCanvas,
  onSelectAll,
  toolPillPosition,
  toolPillPopoverOpen,
  recentsInPill,
  pickRecent,
  mirrorSetting,
  mirrorOn,
  mirrorOnFrame,
  mirrorRect,
  mirrorFit,
  mirrorShape,
  mirrorMarking,
  mirrorAdjusting,
  onMirrorChange,
  onCloseMirror,
  onMirrorTile,
  onPillTileTap,
  onMirrorWholeFrame,
  onMirrorSelection,
  onExportSelection,
  selectedColorHex,
  selectedColorId,
  customColor,
  onSelectTool,
  onSelectColor,
  onSelectCustomColor,
  onMoveRow,
  canRemoveSelectedLine,
  onRemoveSelectedLine,
  locale,
  settingFrame,
  settingFrames,
  frameTurned,
  expandedFrame,
  exportFrame,
  framePopoverAsked,
  onFramePopoverOpened,
  onStepFrameEdge,
  onResizeFrame,
  onSetFrameSettings,
  onSetFrameBackground,
  onSettleFrameSettings,
  surfaceInputMode,
  handedness,
  onEditFrame,
  onFrameKey,
  onRemoveFrame,
  onResetProgress,
  onRotateFrame,
  onRenameFrame,
  onSetFrameTechnique,
  onRequestFrameBead,
  onSetFrameSetting,
  onSaveMakerName,
  onSetLetters,
  exportOpener,
  onOpenExport,
  frameDraftProject,
  carriedPiece,
  onFramePress,
  onFrameDrag,
  onFrameRelease,
  onFrameCancel,
  onSelectionPress,
  onSelectionDrag,
  onAreaKey,
  onSelectionRelease,
  onSelectionResume,
  demo,
  demoExpand,
  onToggleDemoExpand,
  surfaceProbe,
  onToolPillPlaced,
  frameExpanded,
  expandedContent,
  onToggleFrameExpand,
  onExpandedMeasured,
  exporting,
  onExportPng,
  onExportPdf,
  radialToolbox,
  onDropPress,
} = useCanvasContext()

const { installedApart } = useInstallApp()

const newProjectAction = controlAction('new-project')

/** The editor is the page unless Convert image fills the box (ADR 0085): the editor stays mounted behind it, so leaving
 * lands on the Project as it was. */
const onEditor = computed(() => page.value === 'editor')

/** Whenever the empty canvas appears (nothing open, and no page over it), Menu opens on its New Project form. */
watch(
  () => !activeProject.value && page.value === 'editor',
  (empty) => {
    if (empty) openMenuOnForm()
  },
  { immediate: true },
)

/** The chosen colour as the pill's colour control shows it: its hex and its name (a Palette colour's own, "Custom"
 * for a one-off). */
const colorHex = computed(() => selectedColorHex() ?? undefined)
const palette = usePalette()
const beadColors = useBeadColorsList()
loadCatalogsOf(beadColors, () => [palette.value.byId(selectedColorId.value)])
const colorLabel = computed(() => {
  const id = selectedColorId.value
  const color = palette.value.byId(id)
  if (id) return codeName(t.value, color, catalogOfColor(beadColors, color))
  return customColor.value ? colorName(t.value, undefined) : undefined
})

/** Where the Tool pill is in the drawing area, so the Selection bar keeps clear of it (ticket 439). */
const pillRect = ref<PillRect>()

/** Pick color from canvas (ticket 403): the surface shows the eyedropper while it is on. */
const colorPick = useColorPick()

/** Where the Radial toolbox goes: the app shell, as the pill's popovers do. */
const teleportTo = useShellScope().teleportTo
/** The Tool the Radial toolbox shows pressed: the one lit in the pill, by the pill's own rule. */
const litTool = computed(() =>
  litPillTool({ activeTool: activeTool.value, picking: colorPick?.picking.value, pasteArmed: pasteProjectionActive.value, hasClipboard: hasClipboard(), mirrorMarking: mirrorMarking.value }),
)

/** The Project as drawn: with the Frame as it looks mid-drag while a gesture is going on, which is committed only on
 * release. */
/** What the tool in hand and the modes on let the Drawing surface do (ticket 0619): one value, worked out once. */
const surfaceTools = computed(() =>
  toolCapabilities(activeTool.value, { picking: colorPick?.picking.value, spaceHeld: spaceHeld.value, settingFrame: settingFrame.value, pasteArmed: pasteProjectionActive.value, markingArea: mirrorMarking.value }),
)

/** The strip's Reference image button (ticket 0790): none yet, shown or hidden. */
const referenceState = computed(() => {
  const image = referenceImage.image.value
  return image ? (image.shown ? 'shown' : 'hidden') : 'none'
})
/** The surface's view, which the picture's handles are laid through. */
const surfaceView = shallowRef<SurfaceView>()
/** What the handles and the picture bar work, whenever the picture is drawn on the editor (ticket 0799): the picture as
 * it is saved, its shape and limits, and one bead's width. */
const handled = computed(() => {
  const image = referenceImage.image.value
  const limits = referenceImage.limits.value
  const project = activeProject.value
  if (!onEditor.value || !referenceImage.drawn.value || !image || !limits || !project || !surfaceView.value) return undefined
  const weave = canvasWeave(project)
  return { image, limits, aspect: image.picture.height / image.picture.width, bead: cellSizePx(weave.technique, weave.cell).width, view: surfaceView.value }
})

/** The Project as drawn: Convert to beads' preview while its popover is open (ticket 0883), else the Frame mid-drag. */
const shownProject = computed(() => pictureBar.previewProject.value ?? frameDraftProject.value)

const pictureBarRef = ref<InstanceType<typeof ReferencePictureBar>>()
/** Convert to beads' popover closed: focus goes back to its button on the bar. */
function closeConvert() {
  pictureBar.close()
  pictureBarRef.value?.focusConvert()
}
/** A handle of the picture is pressed: its bar hides meanwhile (ticket 0883). */
const referencePressing = ref(false)
/** Set Frame around the picture is hovered or focused: its new Frame is previewed. */
const framePreviewOn = ref(false)
/** The picture bar's width as it last measured itself: kept while a press hides the bar, so the Turn handle keeps clear
 * of where it comes back (ticket 1160). */
const pictureBarWidth = ref(0)
const pictureLayout = usePictureBarLayout({
  project: () => activeProject.value,
  view: () => surfaceView.value,
  place: () => referenceImage.place.value,
  crop: () => referenceImage.crop.value,
  covered: () => pictureBar.box.value,
  framed: () => pictureBar.frameBox.value,
  sheet: () => frameAnchor.value?.sheet,
  barWidth: () => pictureBarWidth.value,
  framePreviewOn,
  converting: () => pictureBar.converting.value,
  messages: () => t.value,
})
/** The shown picture's own controls (ticket 0883): Convert to beads' popover and preview stay through a corner drag,
 * which updates them live; the bar hides while a handle is dragged. */
const pictureOnEditor = computed(() => !!handled.value && !!pictureLayout.picture.value)
const barShown = computed(() => pictureOnEditor.value && !referencePressing.value)
watch(barShown, (shown) => shown || (framePreviewOn.value = false))
/** The size while a corner is dragged: "28×19 beads" over its measure. */
const referenceSize = computed(() => {
  const size = pictureBar.size.value
  const words = t.value.referenceImage.bar
  return size && { beads: fillBlanks(words.sizeBeads, { size: size.grid }), measure: fillBlanks(words.sizeMeasure, { measure: size.measure }) }
})
/** Set Frame around the picture's and Convert to beads' Tooltip bodies, and why each is off. */
const barTooltips = computed(() => {
  const words = t.value.referenceImage
  const size = pictureBar.size.value?.grid ?? ''
  const project = activeProject.value
  const off = pictureBar.convertOff.value
  const framed = pictureBar.frameBox.value
  return {
    frame: fillBlanks(words.frameAround.body, { size: framed ? `${framed.columns}×${framed.rows}` : size }),
    frameOff: framesFull(project) ? framesFullReason(t.value, locale.value) : !pictureBar.box.value ? words.convert.tooSmall : undefined,
    convert: fillBlanks(words.convert.body, { size }),
    convertOff: off === 'too-small' ? words.convert.tooSmall : off === 'too-big' ? words.convert.tooBig : undefined,
  }
})

/** A Frame's size tooltip while it is set: beads and measured size, "13×13 ≈ 2.1 × 2.1 cm" (Frame card). */
function frameTooltipOf(project: Project, ref: FrameId): string {
  const frame = frameById(project, ref)
  if (!frame) return ''
  const bead = layerOf(project, ref)?.bead
  const estimate = bead ? formatSizeMm(estimatedSizeMm(frame, bead, frame.technique), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return fillBlanks(t.value.frame.sizeTooltip, { ...seenSize(frame), estimate })
}
/** Every Frame's, by its id (ticket 1220): the corner being dragged shows its own Frame's. */
const frameTooltips = computed(() => {
  const project = shownProject.value
  return project ? Object.fromEntries(framesOf(project).map((frame) => [frame.id, frameTooltipOf(project, frameIdOf(frame))])) : {}
})

/** The Selection's size for the bar's readout: "12×8 ≈ 4.2 × 2.6 cm", the rectangle through the Bead of the layer it
 * is on (tickets 415, 0665). */
const selectionSummary = computed(() => {
  const project = activeProject.value
  const current = selection.value
  if (!project || !current) return undefined
  const layer = selectionLayer(current)
  const { bead } = beadOfLayer(project, layer)
  // Columns and rows as seen: a turned Frame's own lie across (ticket 1279).
  const frame = frameById(project, layer)
  const estimate = bead ? formatSizeMm(seenMm(frame, estimatedSizeMm(current, bead, layerWeave(project, layer).technique)), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return fillBlanks(t.value.frame.sizeTooltip, { ...seenSelectionSize(project, current), estimate })
})

/** The Mirror bar's state while the Mirror is on (ADR 0082): its readout is the Area's size as the Selection bar's,
 * through the Bead of the layer it is on; the whole Frame's the Frame's own, a Custom frame's shape named first. */
const mirrorBar = computed<MirrorBarState | undefined>(() => {
  const project = activeProject.value
  const setting = mirrorSetting.value
  const rect = mirrorRect.value
  if (!project || !mirrorOn.value || !rect) return undefined
  if (setting.place?.layer === 'frame') {
    const mirrored = placeFrame(project, setting.place)
    const shape = frameById(project, mirrored)?.shape
    const size = frameTooltipOf(shownProject.value ?? project, mirrored as FrameId)
    return { setting, rect, fit: mirrorFit.value, shape: mirrorShape.value, summary: shape ? `${t.value.frame.shapes[shape]} · ${size}` : size }
  }
  // A Canvas Area is hidden with the Canvas while a Frame is expanded (ticket 1291), its bar too.
  if (frameExpanded.value) return undefined
  const { bead } = beadOfLayer(project, 'canvas')
  const estimate = bead ? formatSizeMm(estimatedSizeMm(rect, bead, layerWeave(project, 'canvas').technique), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return { setting, rect, fit: mirrorFit.value, summary: fillBlanks(t.value.frame.sizeTooltip, { columns: rect.columns, rows: rect.rows, estimate }) }
})

/** Where the Selection is on the surface and whether a pointer is down on it: the bar anchors to the one and steps
 * aside for the other (ticket 415). */
const selectionAnchor = ref<SelectionAnchor>()
/** Where the Mirror's Area is on the surface: the Mirror bar anchors to it (ADR 0082). */
const mirrorAnchor = ref<SelectionAnchor>()
/** Where the Frame and its margin sheet are on the canvas box: the sheet's tools follow them (tickets 473, 0657). */
const frameAnchor = ref<FrameAnchor>()
/** Where every Frame and its margin sheet are (ticket 1220): each Frame's sheet follows its own. */
const frameAnchors = ref<Readonly<Record<string, FrameAnchor>>>({})
/** The Frames' anchors in the Project's order, each with a sheet of its own (ticket 1220). */
const sheetAnchors = computed(() => (activeProject.value ? Object.fromEntries(framesOf(activeProject.value).flatMap((frame) => (frameAnchors.value[frame.id] ? [[frame.id, frameAnchors.value[frame.id]]] : []))) : {}) as Record<FrameId, FrameAnchor>)
/** The sheets drawn: every Frame's, or the expanded one's alone, its rails covering the rest (ticket 1260). */
const shownSheets = computed(() => {
  const id = expandedFrame.value
  const anchor = id && sheetAnchors.value[id]
  return id && anchor ? ({ [id]: anchor } as Record<FrameId, FrameAnchor>) : sheetAnchors.value
})
/** Where the bars over the drawing are placed: the whole drawing area, or, the Frame expanded, the window its rows are
 * seen in between the rails and over Row progress (ticket 1260). */
function inRows<A extends { box: { left: number; top: number }; viewport: { width: number; height: number } }>(anchor: A | undefined): A | undefined {
  const chrome = expandedContent.value?.chrome
  if (!anchor || !chrome) return anchor
  const { width, height } = anchor.viewport
  return { ...anchor, box: { ...anchor.box, left: anchor.box.left - chrome.left, top: anchor.box.top - chrome.top }, viewport: { width: width - chrome.left - chrome.right, height: height - chrome.top - chrome.bottom } }
}
/** The surface, so a press on the Move handle's button is handed to it as a press on the canvas (ticket 455). */
const surfaceRef = ref<InstanceType<typeof ProjectSurface>>()
// The surface tells the shell where it draws a bead (ticket 0797).
watch(surfaceRef, (shown) => (surfaceProbe.value = shown ?? undefined))
/** Whether a press outside the open ring is the Canvas's press that opens it, so it moves the ring there (ticket 1147). */
const surfaceOpensToolbox = (event: PointerEvent) => surfaceRef.value?.opensToolbox(event) ?? false
const surfacePressing = ref(false)
/** The wheel over the margin sheet, a bar or the Tool pill zooms and moves the Table as over the beads. */
const onTableWheel = useTableWheel(() => surfaceRef.value)

/** The Canvas's Background (tickets 252, 0666) as the drawing area's fill; the device's last pick with no Project open. */
const canvasBackground = useCanvasBackground(() => activeProject.value)

/** The drawing area, also tracked here for the layer that carries the Selection bar over it. */
const drawingEl = ref<HTMLElement>()
function bindDrawing(el: unknown) {
  bindCanvasArea(el)
  drawingEl.value = el instanceof HTMLElement ? el : undefined
}
const drawingSize = useElementSize(drawingEl)
// Nothing in the drawing area scrolls the drawn Canvas away from what sits on it (ticket 1107).
useDrawingScrollGuard(drawingEl)
/** A move of the pill while the Frame is expanded: kept until Back to the Canvas, the device's edge left as it is. */
const expandedPillMove = ref<PillPosition>()
watch(frameExpanded, (expanded) => expanded || (expandedPillMove.value = undefined))
/** Where the pill stands as the Frame is expanded: its own edge (ticket 1259), or on a tablet the free axis of the
 * sheet as it lies (ticket 1277). */
const expandedPillOwn = computed<PillPosition>(() => {
  if (expandedContent.value?.phone) return 'bottom'
  const layout = expandedContent.value?.tablet
  return layout ? expandedPillPosition(toolPillPosition.value, layout === 'tall') : toolPillPosition.value
})
/** How a phone's expanded sheet lies (ticket 1290), none elsewhere: the Canvas strip is hidden meanwhile and the pill
 * is held in the sheet's foot. */
const expandedPhone = computed(() => expandedContent.value?.phone)
/** What draws a Frame's sheet: its margin sheet, or expanded the rails or a phone's view. */
const sheetPart = (id: unknown) => (expandedFrame.value !== id ? MarginSheet : expandedPhone.value ? MarginPhone : MarginRails)
/** Where the pill stands: its own edge, or the expanded sheet's until moved there. */
const shownPillPosition = computed<PillPosition>({
  get: () => expandedPillMove.value ?? expandedPillOwn.value,
  set: (position) => {
    if (frameExpanded.value) expandedPillMove.value = position
    else toolPillPosition.value = position
  },
})
const insetStyle = (sides: Insets | undefined) => (sides ? { top: `${sides.top}px`, right: `${sides.right}px`, bottom: `${sides.bottom}px`, left: `${sides.left}px` } : undefined)
/** The expanded rows' window, which the bars are placed in: inside the rails, over Row progress and clear of the Tool
 * pill's place (tickets 1259, 1260). */
const rowsInsetStyle = computed(() => insetStyle(expandedContent.value?.chrome))
/** The box the pill docks round while expanded: the rows' window and its own place in it. */
const pillInsetStyle = computed(() => insetStyle(expandedContent.value?.round))
/** How far in from that box's left and right the expanded Frame and its numbers begin: a pill on a side stands beside
 * a narrow Frame, not out at the rails (ticket 1259). */
const pillFlank = computed(() => {
  const content = expandedContent.value
  const box = frameAnchor.value?.box
  if (!content || content.phone || !box) return undefined
  const { left, right } = expandedSides(content)
  const end = drawingSize.width.value - content.round.right
  return { left: Math.max(0, box.left - left - content.round.left), right: Math.max(0, end - (box.left + box.width + right)) }
})
/** The expanded Frame and its numbers on a tablet, which the pill stands against (ticket 1277), in the box it docks
 * round. */
const pillPattern = computed(() => {
  const content = expandedContent.value
  const anchor = frameAnchor.value
  if (!content?.tablet || !anchor) return undefined
  const sides = expandedSides(content)
  const inset = MARGIN_PX.expanded.inset[content.compact ? 'compact' : 'full']
  const numbers = { left: content.numbers.left ? sides.left - inset : 0, top: content.numbers.top ? sides.top - MARGIN_PX.expanded.numbers : 0 }
  const frame = turnedAbout(anchor.box, anchor.tilt ?? 0, anchor.viewport)
  return expandedPattern(frame, numbers, content.chrome, content.round, { width: drawingSize.width.value, height: drawingSize.height.value })
})
/** The pill as it last measured itself, in the box it docks round. */
const pillPlaced = ref<PillRect>()
/** The Tool pill where it now stands: the Selection bar keeps clear of it, and so does a Fit on the Canvas (ticket
 * 0850); an expanded Frame's sheet keeps its place for it itself. */
function onPillRect(rect: PillRect | undefined) {
  pillPlaced.value = rect
  const round = expandedContent.value?.round
  pillRect.value = rect && round ? { ...rect, left: rect.left + round.left, top: rect.top + round.top } : rect
  const el = drawingEl.value
  if (el && !round) onToolPillPlaced(rect, { width: el.clientWidth, height: el.clientHeight }, shownPillPosition.value)
}
/** The Tool pill as the bars keep clear of it, in their box's px. */
const barObstacle = computed(() => {
  const rect = pillRect.value
  const chrome = expandedContent.value?.chrome
  return rect && chrome ? { ...rect, left: rect.left - chrome.left, top: rect.top - chrome.top } : rect
})
// The rails measure themselves after the pill does: its place is counted again in them.
watch(pillInsetStyle, () => onPillRect(pillPlaced.value), { flush: 'post' })
const selectionLayerStyle = computed(() => {
  const el = drawingEl.value
  if (!el) return undefined
  return { left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${drawingSize.width.value}px`, height: `${drawingSize.height.value}px` }
})
/** The open Project has no beads and no Frame, not even an empty one: the CanvasHint line and the first-run welcome show
 * (FirstRunHints card, tickets 0725, 0798). A Frame is already a start on the Pattern. The Homepage's demo has none:
 * nothing shows there that the tour didn't make (ticket 0797). */
const emptyProject = computed(() => !demo && !!activeProject.value && !frameOf(activeProject.value) && !hasProjectBeads(activeProject.value))
/** The save ring shows over the editor's drawing area only, at its top-right under Export (SaveReminder card, ticket
 * 1111), and the toasts start under it; never in the Homepage's demo, which saves nothing (ticket 0797). */
const ringShown = computed(() => !demo && onEditor.value && !!activeProject.value && saveRing.value.shown)
const drawingStyle = computed(() => {
  const color = canvasBackground.background.value?.color
  if (!color) return undefined
  return { '--canvas-bg': color }
})
</script>

<template>
  <!--
    The canvas box (ticket 141): all the width right of the left column and the full height of the main area. The
    page never scrolls; the Project scrolls inside the box.
  -->
  <div class="app-shell__canvas-column">
    <div
      class="app-shell__canvas"
      :style="expandedPhone && { '--phone-foot': `${expandedContent!.chrome.bottom}px` }"
      :class="[{ 'app-shell__canvas--pan': spaceHeld, 'app-shell__canvas--panning': spacePanning }, expandedPhone && `app-shell__canvas--phone-${expandedPhone.bar}`]"
      data-testid="app-canvas"
    >
      <!--
        The canvas box's header strip (ticket 143, ADR 0046, 0073): Menu, the Brand and the canvas controls (Rulers, Undo,
        Redo, zoom, Fit). The strip never scrolls, zooms or rotates with the Project below it.
      -->
      <CanvasStrip
        v-show="!expandedPhone"
        class="app-shell__canvas-strip"
        :page="page"
        :demo="demo"
        :expand="demoExpand"
        :project="onEditor ? activeProject : undefined"
        :rulers="showRulers"
        :frame-expanded="frameExpanded"
        :reference-image="onEditor && activeProject ? referenceState : undefined"
        :save-note="onEditor && saveNoteDocked"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :open-panel="openPanel === 'export' && exportOpener !== 'strip-export' ? null : openPanel"
        :zoom-percent="onEditor ? stripZoomPercent : undefined"
        @select-panel="onSelectPanel"
        @toggle-expand="onToggleDemoExpand"
        @close="page === 'library' ? onCloseLibrary() : onCloseConvertImage()"
        @rotate-canvas="onRotateCanvas"
        @toggle-rulers="toggleRulers"
        @open-shelf="onOpenShelf"
        @toggle-reference-image="referenceImage.toggleShown"
        @pick-reference-image="referenceImage.pick($event, 'strip')"
        @undo="onUndo"
        @redo="onRedo"
        @zoom-in="zoomIn"
        @zoom-out="zoomOut"
        @reset="resetZoom"
        @report-translation="onOpenFeedback('translation')"
      />

      <!-- The page's one main landmark (ticket 0856, ScreenReaders card): the box under the strip, the strip being the
        banner; laid out as if it weren't there. The Homepage's demo is a region in the Homepage's main, so a plain box. -->
      <component :is="demo ? 'div' : 'main'" class="app-shell__main">
        <!-- The drawing area: the rest of the box, measured for the fit zoom (it doesn't grow with the Project). -->
        <div
          :ref="bindDrawing"
          class="app-shell__drawing"
          :class="{ 'app-shell__drawing--behind': !onEditor }"
          :style="drawingStyle"
          :inert="!onEditor || undefined"
          data-testid="app-drawing-area"
          :data-zooms-table="activeProject ? '' : undefined"
          @wheel="onTableWheel"
        >
          <!-- The save ring (tickets 0796, 1111; SaveReminder card): top-right under Export, after the strip and before
            the drawing in Tab order. -->
          <SaveReminder
            v-if="ringShown"
            :beads="saveRing.beads"
            :last-file-at="saveRing.lastFileAt"
            :label-open="saveRing.labelOpen"
            @save="onSaveProjectFile"
            @hold="onHoldSaveRing"
          />

          <!-- How to move the canvas and its shortcuts: top-centre, only while the Project has no beads,
            not on a phone (CanvasHint card). -->
          <CanvasHint v-if="emptyProject" />

          <!-- Where Projects are kept (tickets 0725, 0798, FirstRunHints card): over an empty Project, gone with
            the first bead. -->
          <Transition name="first-run-hints">
            <FirstRunHints v-if="emptyProject" :installed-hint="installedApart && projects.length + sealed.length <= 1" />
          </Transition>

          <div class="app-shell__canvas-row">
            <div :ref="bindCanvasScroll" class="app-shell__canvas-scroll" data-no-scroll data-testid="canvas-scroll" :class="{ 'app-shell__canvas-scroll--empty': !activeProject }">
              <ProjectSurface
                v-if="activeProject"
                ref="surfaceRef"
                :project="shownProject!"
                :tools="surfaceTools"
                :frame-tooltips="frameTooltips"
                :setting-frames="settingFrames"
                :expanded-frame="expandedFrame"
                :selection-tooltip="selectionSummary"
                :area-tooltip="mirrorBar?.summary"
                :zoom="zoom"
                :scroll="scroll"
                :orientation="canvasOrientation"
                :twist="twistPhase"
                :show-rulers="showRulers"
                :stroking="stroking"
                :row-press="rowPress"
                :frame-turns="frameTurns"
                :frame-turned="frameTurned"
                :input-mode="surfaceInputMode"
                :handedness="handedness"
                :preview-cells="previewCells"
                :preview-stamp="previewStamp"
                :preview-color="previewColor"
                :outlined-cell="radialToolbox.pressed.value"
                :mirror="mirrorOn ? mirrorSetting : undefined"
                :selection="selection"
                :carried-piece="carriedPiece"
                :selection-refusals="selectionRefusals"
                :fill-refusals="fillRefusals"
                :label="projectLabel"
                :reference="pictureBar.previewProject.value ? undefined : referenceImage.drawn.value"
                :expanded="expandedContent"
                @surface-view="surfaceView = $event"
                @cell-primary-down="onCellPrimaryDown"
                @cell-primary-move="onCellPrimaryMove"
                @cells-primary-move="onCellsPrimaryMove"
                @cell-hover="onCellHover"
                @hover-end="onHoverEnd"
                @pan="panBy"
                @carry="carryBy"
                @scroll="scrollBy"
                @zoom-by="(factor, anchor) => setZoom(zoom * factor, anchor)"
                @frame-press="onFramePress"
                @frame-drag="onFrameDrag"
                @frame-release="onFrameRelease"
                @frame-cancel="onFrameCancel"
                @selection-press="onSelectionPress"
                @selection-drag="onSelectionDrag"
                @selection-release="onSelectionRelease"
                @selection-resume="onSelectionResume"
                @selection-anchor="selectionAnchor = $event"
                @mirror-anchor="mirrorAnchor = $event"
                @frame-anchor="frameAnchor = $event"
                @frame-anchors="frameAnchors = $event"
                @pressing="surfacePressing = $event"
                :hold-opens="radialToolbox.canOpen.value"
                :hold-ends="radialToolbox.holdEnds.value"
                :toolbox-open="radialToolbox.open.value"
                @close-toolbox="radialToolbox.close"
                @hold="radialToolbox.hold"
                @drop-press="onDropPress"
                @open-toolbox="radialToolbox.openAt"
                @drawn="onSurfaceDrawn"
              />
              <!-- What Set Frame around the picture and Convert to beads would make, under the picture's handles (ticket 0883). -->
              <ReferencePreviews
                v-if="pictureOnEditor && (pictureLayout.framePreview.value || pictureLayout.convertPreview.value)"
                :frame="pictureLayout.framePreview.value"
                :convert="pictureLayout.convertPreview.value"
              />
              <!-- The reference image's handles over the drawing whenever it is shown (tickets 0790, 0799, 1118), outside its
                image role. -->
              <ReferenceAdjust
                v-if="handled"
                :place="referenceImage.place.value ?? handled.image.place"
                :aspect="handled.aspect"
                :limits="handled.limits"
                :crop="referenceImage.crop.value"
                :cropping="referenceImage.cropping.value"
                :picture="handled.image.picture"
                :bead="handled.bead"
                :opacity="handled.image.opacity"
                :view="handled.view"
                @preview="referenceImage.preview"
                @commit="referenceImage.commit"
                @preview-crop="referenceImage.previewCrop"
                @commit-crop="referenceImage.commitCrop"
                @leave-crop="referenceImage.endCrop"
                :size="referenceSize"
                :sheet="frameAnchor?.sheet"
                :bar="pictureLayout.bar.value"
                @pressing="referencePressing = $event"
              />
              <EmptyCanvas v-else-if="!activeProject" :deleted="deletedProjectName" :quiet="openPanel !== null" @library="onOpenLibrary()">
                <div class="app-shell__empty-actions" data-testid="phone-project-bar">
                  <AppButton variant="primary" icon="plus" :action="newProjectAction" data-testid="phone-bar-new-project" @click="openMenuOnForm" />
                  <ProjectImport compact testid-prefix="phone-bar-" @file="onImportFile" />
                </div>
              </EmptyCanvas>
              <!-- The picture bar over the shown reference image's top edge, and Convert to beads beside it (ticket 0883). -->
              <ReferencePictureBar
                v-if="barShown && handled"
                ref="pictureBarRef"
                :place="handled.image.place"
                :aspect="handled.aspect"
                :crop="referenceImage.crop.value"
                :cropping="referenceImage.cropping.value"
                :picture="pictureLayout.picture.value!"
                :bar-height="pictureLayout.barHeight.value"
                :sheet="frameAnchor?.sheet"
                :view="handled.view"
                :bead="handled.bead"
                :limits="handled.limits"
                :opacity="handled.image.opacity"
                :frame-body="barTooltips.frame"
                :frame-off="barTooltips.frameOff"
                :convert-body="barTooltips.convert"
                :convert-off="barTooltips.convertOff"
                :converting="pictureBar.converting.value"
                :over="referenceImage.over.value"
                @preview="referenceImage.preview"
                @commit="referenceImage.commit"
                @width="pictureBarWidth = $event"
                @crop="referenceImage.toggleCrop"
                @frame-preview="framePreviewOn = $event"
                @frame="pictureBar.frameAround"
                @convert="pictureBar.converting.value ? pictureBar.close() : pictureBar.open()"
                @opacity="referenceImage.setOpacity"
                @over="referenceImage.setOver"
                @replace="referenceImage.pick($event, 'bar')"
                @remove="referenceImage.requestRemove"
              />
              <ConvertToBeadsPopover
                v-if="pictureOnEditor && pictureBar.converting.value && pictureBar.size.value && surfaceView"
                :picture="pictureLayout.picture.value!"
                :bar-top="pictureLayout.barTop.value"
                :viewport="surfaceView.viewport"
                :size="pictureBar.size.value"
                :source="pictureBar.source.value"
                :catalogs="pictureBar.catalogs.value"
                :bead-size="pictureBar.bead.value.size"
                :finish-options="pictureBar.finishOptions.value"
                :codes-left="pictureBar.codesLeft.value"
                :finishes-short="pictureBar.finishesShort.value"
                :colors="pictureBar.colors.value"
                :colors-max="pictureBar.colorsMax.value"
                :colors-capped="pictureBar.colorsCapped.value"
                :swatches="pictureBar.conversion.value?.colors ?? []"
                :convert-label="pictureBar.convertLabel.value"
                :replaced-label="pictureBar.replacedLabel.value"
                :ready="!!pictureBar.conversion.value"
                :reducing="pictureBar.reducing.value"
                @close="closeConvert"
                @source="pictureBar.setSource"
                @colors="pictureBar.setColors"
                @toggle-finish="pictureBar.toggleFinish"
                @all-finishes="pictureBar.clearFinishes()"
                @all-settings="pictureBar.allSettings"
                @convert="pictureBar.convert"
              />
            </div>

          </div>

          <!-- The Tool pill (ticket 439, ADR 0046): floats over the drawing, outside the zoom transform. -->
          <ToolPill
            v-if="activeProject"
            v-model:position="shownPillPosition"
            v-model:popover-open="toolPillPopoverOpen"
            :mirror-on="mirrorOn"
            :mirror-marking="mirrorMarking"
            :picking="colorPick?.picking.value"
            :active-tool="activeTool"
            :has-clipboard="hasClipboard()"
            :paste-armed="pasteProjectionActive"
            :color-hex="colorHex"
            :color-name="colorLabel"
            :recents-in-pill="expandedPhone ? [] : recentsInPill"
            :pinned="expandedPhone && (expandedPhone.sideways ? 'start' : 'center')"
            :selected-color-id="selectedColorId"
            :custom-color="customColor"
            :off-body="openElsewhere ? t.storage.toolsOff : undefined"
            @select-tool="onSelectTool"
            @paste-mode="onPasteMode"
            @turn-paste="onTurnPaste"
            @mirror-tile="onMirrorTile"
            @tile-tap="onPillTileTap"
            @pick-recent="pickRecent"
            @select-color="onSelectColor"
            @select-custom-color="onSelectCustomColor"
            :style="pillInsetStyle"
            :flank="pillFlank"
            :beside="pillPattern"
            @rect="onPillRect"
          />
          <!-- The Radial toolbox (ticket 1064) sits in the app shell as the pill's popovers do (StackingOrder card):
            over the bars, outside the canvas's zoom, never clipped by the canvas box. -->
          <Teleport v-if="activeProject" defer :to="teleportTo">
            <RadialToolbox
              :open="radialToolbox.open.value"
              :center="radialToolbox.center.value"
              :active-tool="litTool"
              :can-undo="canUndo"
              :can-redo="canRedo"
              :recents="recentsInPill"
              :picking="colorPick?.picking.value"
              :moves-on="surfaceOpensToolbox"
              @select-tool="radialToolbox.selectTool"
              @pick-recent="radialToolbox.pickRecent"
              @pick-color="radialToolbox.pickColor"
              @shelf="radialToolbox.openShelf"
              @undo="radialToolbox.undo"
              @redo="radialToolbox.redo"
              @close="radialToolbox.close"
            />
            <!-- The hairline a hold draws while it is timed (ticket 1065), where the ring's hole will be. -->
            <HoldHairline :at="radialToolbox.holdAt.value" />
          </Teleport>
        </div>

        <!-- Convert image fills the same cell as the drawing area, which stays laid out beneath it (ADR 0086). -->
        <ConvertImageWizard
          v-if="page === 'convert-image' && convertSession"
          :wizard="convertSession"
          :step-info="convertStepInfo"
          :read-clipboard-image="readClipboardImage"
          class="app-shell__page app-shell__page--to-bottom"
          @close="onCloseConvertImage"
          @create="onCreateConvertImage"
        />

        <!-- The Projects library fills it the same way, to the bottom (ticket 1314). -->
        <LibraryPage
          v-if="page === 'library'"
          :projects="projects"
          :sealed="sealed"
          :active-project-id="activeProject?.id"
          :shelf="shelf"
          :add-frame="activeProject ? { off: framesFull(activeProject) ? framesFullReason(t, locale) : undefined } : undefined"
          :deleted="deletedItems"
          :view="libraryView"
          :linked-files="libraryLinkedFiles"
          :sort="projectSort"
          :sort-reversed="projectSortReversed"
          :project-bytes="librarySize.projectBytes.value"
          :motif-bytes="librarySize.motifBytes.value"
          :library-bytes="librarySize.total.value"
          :deleted-bytes="librarySize.deletedBytes.value"
          :persisted="librarySize.persisted.value"
          :pressed="librarySize.pressed.value"
          :activity="activityLog"
          :activity-since="activitySince ?? undefined"
          :activity-open="activityOpen"
          :maker-name="deviceMakerName"
          @save-maker-name="onSaveDeviceMakerName"
          :drawn-elsewhere-id="openElsewhere ? activeProject?.id : undefined"
          class="app-shell__page app-shell__page--to-bottom"
          @update:view="onSetLibraryView"
          @update:sort="onSetProjectSort"
          @update:sort-reversed="onSetProjectSortReversed"
          @update:activity-open="activityOpen = $event"
          @close="onCloseLibrary"
          @select="onSelectProjectFromLibrary"
          @remove="onRequestRemove"
          @duplicate="onDuplicateProject"
          @rename="onRenameLibraryProject"
          @save-project-file="onSaveLibraryProjectFile"
          @save-projects-file="onSaveProjectsFile"
          @delete-projects="onDeleteProjects"
          @new-project="onNewProjectFromLibrary"
          @convert-image="onConvertImageFromLibrary"
          @import-file="onImportFile"
          @export-all="onExportLibraryFile"
          @delete-all="onRequestDeleteAllProjects"
          @paste-motif="onPasteMotif"
          @remove-motif="onRemoveMotif"
          @save-motif-file="onSaveMotifFile"
          @make-project="onMakeProjectFromLibrary"
          @add-motif-frame="onAddMotifAsFrame"
          @save-shelf="onSaveShelfFile"
          @rename-motif="onRenameMotif"
          @move-motif="onMoveMotif"
          @restore-deleted="onRestoreDeleted"
          @delete-now="onDeleteNow"
          @empty-deleted="onEmptyDeleted"
          @save-and-delete="onSaveAndDelete"
        />

        <!-- Short-lived results (ticket 76, 429): top-right of the canvas box, under the strip, stacking downward. -->
        <ToastRegion
          :toasts="toasts"
          :under-ring="ringShown"
          :clear-of-panel="openPanel !== null"
          @dismiss="dismissToast"
        />

        <!--
          Row progress has no bar along the canvas box's bottom now: each Frame's strip on its margin sheet holds it (ticket
          1223). What is left is the home indicator's safe-area inset, kept clear under the drawing; Convert image runs over it.
        -->
        <div
          class="app-shell__footer"
          :class="{ 'app-shell__footer--behind': (page === 'convert-image' && convertSession) || page === 'library' }"
          data-bottom-bar
          data-testid="canvas-footer"
        />

        <!--
          The Selection bar comes last in the page order (ADR 0075: Tab reaches the Progress bar first), so it sits in a
          layer laid over the drawing area, which keeps the bar's coordinates the drawing area's own. The margin sheet's
          tools ride in it after the bar: the order of ADR 0075 has no place for them.
        -->
        <div v-if="activeProject" v-show="onEditor" class="app-shell__selection-layer" :style="selectionLayerStyle" data-testid="selection-layer" data-zooms-table @wheel="onTableWheel">
          <!-- The bars' box: the drawing area's, or, the Frame expanded, the window its rows are seen in (ticket 1260). -->
          <div class="app-shell__bars" :style="rowsInsetStyle">
          <!--
            The Selection bar (tickets 168, 415, 0808, 0812; ContextBar card): above a rectangle Selection's Area sheet, its
            move grip handing a press on to the canvas; above a Piece's shape it floats too, clamped inside the canvas box while
            it stays beside it (ticket 0779), clear of the Tool pill. It shrinks to its readout in a gesture only while
            the Mirror's Area isn't the one resized or moved.
          -->
          <ContextBar
            :selection-summary="selectionSummary"
            :selection="selection"
            :anchor="inRows(selectionAnchor)"
            :gesturing="surfacePressing"
            :size-only="!mirrorAdjusting"
            :paste-armed="pasteProjectionActive"
            :has-clipboard="hasClipboard()"
            :project="activeProject"
            :can-remove-line="canRemoveSelectedLine"
            :has-paint-color="hasPaintColor()"
            :select-active="activeTool === 'select'"
            :obstacle="barObstacle"
            @copy="onCopy"
            @cut="onCut"
            @paste="onPasteMode"
            :shelf-refusal="shelfRefusal"
            @add-to-shelf="onAddToShelf"
            @fill="onFillSelection"
            @frame="onFrameFromSelection"
            @clear-selection="onClearSelection"
            @rotate="onRotate"
            @mirror-selection="onMirrorSelection"
            @export-selection="onExportSelection"
            @select-all="onSelectAll"
            @remove-line="onRemoveSelectedLine"
            @move-press="(event, area) => surfaceRef?.pressAreaGrip(event, area)"
            @move-key="onAreaKey"
          />
          <!--
            The Mirror bar (tickets 0750, 0809; ContextBar card): shown whenever the Mirror is on, a Selection or not,
            above a Canvas Area's sheet or above the whole Frame's. Right after the Selection bar in the page order, so
            Tab reaches it next (ADR 0075); drawn under the Selection bar where the two meet, as its sheet is.
          -->
          <ContextBar
            :gesturing="surfacePressing"
            :paste-armed="pasteProjectionActive"
            :project="activeProject"
            :can-remove-line="false"
            :obstacle="barObstacle"
            :mirror="mirrorBar"
            :mirror-anchor="inRows(mirrorAnchor)"
            :mirror-size-only="mirrorAdjusting"
            @update:mirror="onMirrorChange"
            @close-mirror="onCloseMirror"
            @move-press="(event, area) => surfaceRef?.pressAreaGrip(event, area)"
            @move-key="onAreaKey"
          />
          </div>

          <!-- The Frame's tools on its margin sheet (ticket 0657, MarginSheet card): Expand the Frame, the Move bar and the
            tools in its top band, the title block in its bottom-left corner as seen with Row progress under it (ticket
            1176), following the Frame. -->
          <!-- Expanded, that Frame's sheet is the rails round its rows (ticket 1260), over every other Frame. -->
          <component
            :is="sheetPart(id)"
            v-for="(anchor, id) in shownSheets"
            :key="id"
            :project="activeProject"
            :frame="id"
            :anchor="anchor"
            :editing="settingFrames.includes(id)"
            :pressing="surfacePressing"
            :row-highlight="rowMarksOn(activeProject, id)"
            :row-press="rowPress"
            :export-open="openPanel === 'export' && exportOpener === 'margin-export' && exportFrame === id"
            :selection="selectionAnchor?.box"
            :mirror-on-frame="mirrorOnFrame(id)"
            :placing="!viewPlaced"
            :exporting="expandedFrame === id ? exporting : undefined"
            :under-ring="expandedFrame === id ? ringShown : undefined"
            :pill-edge="expandedFrame === id ? shownPillPosition : undefined"
            :tablet="expandedFrame === id ? expandedContent?.tablet : undefined"
            :popover-asked="framePopoverAsked === id"
            :layout="expandedFrame === id ? expandedPhone : undefined"
            :pill-width="expandedFrame === id && expandedPhone ? pillPlaced?.width : undefined"
            :can-undo="expandedFrame === id && expandedPhone ? canUndo : undefined"
            :can-redo="expandedFrame === id && expandedPhone ? canRedo : undefined"
            @undo="onUndo"
            @redo="onRedo"
            @step="(edge, step) => onStepFrameEdge(edge, step, id)"
            @resize="(columns, rows) => onResizeFrame(columns, rows, id)"
            @set-settings="onSetFrameSettings($event, id)"
            @set-background="onSetFrameBackground(id, $event)"
            @settle-settings="onSettleFrameSettings"
            @popover-opened="onFramePopoverOpened"
            @toggle-expand="onToggleFrameExpand(id)"
            @measured="onExpandedMeasured"
            @export-png="onExportPng"
            @export-pdf="onExportPdf"
            @save-motif-file="onSaveFrameMotif(id)"
            @mirror="onMirrorWholeFrame(id)"
            @rotate="onRotateFrame(id)"
            @toggle-edit="onEditFrame(id)"
            @export="onOpenExport($event, id)"
            @add-to-shelf="onAddFrameToShelf(id)"
            @remove="onRemoveFrame(id)"
            @move-press="surfaceRef?.pressMoveHandle($event, id)"
            @key="onFrameKey($event, id)"
            @move-row="onMoveRow($event, id)"
            @reset-progress="onResetProgress(id)"
            @toggle-row-highlight="toggleRowHighlight(id)"
            @rename="onRenameFrame($event, id)"
            @set-technique="onSetFrameTechnique($event, id)"
            @set-setting="(setting: string, value: number) => onSetFrameSetting(setting, value, id)"
            @save-maker-name="onSaveMakerName"
            @replace-bead="onRequestFrameBead($event, id)"
            @set-letters="onSetLetters($event, id)"
          />
        </div>
      </component>
    </div>
  </div>
</template>

<style scoped>
/* New Project and the import icons, under the empty canvas's message (they were a bar in the Progress bar's place,
   ticket 439). */
.app-shell__empty-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
  /* Narrow enough that New Project and both imports fit a 320px screen in Russian. */
  width: min(100%, var(--tooltip-wide));
}

/* New Project grows to take the remaining width; the import icons sit at a fixed square size beside it. */
.app-shell__empty-actions :deep(.app-button) {
  flex: 1 1 0;
}

/* The canvas box's cell: the rest of the width, the full height. */
.app-shell__canvas-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* The canvas box (ticket 141, ADR 0085): right of the left column, full body height; three rows: the strip, the page's
 * content, the Progress bar. The editor's drawing area and Convert image share the middle one. The canvas moves under its
 * own view (ADR 0026), so nothing scrolls natively; the strip is a sibling of the scroller, so it never scrolls, zooms or
 * rotates with the Project. */
.app-shell__canvas {
  position: relative;
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  overflow: hidden;
  overflow: clip;
  background: var(--box);
  border-radius: var(--canvas-box-radius);
}

.app-shell__canvas-strip {
  grid-row: 1;
}

/* An expanded Frame on a phone has no strip (ticket 1290): the toasts start under its corner buttons and the save ring
 * stands under them. */
.app-shell__canvas--phone-row {
  --strip-height: var(--margin-phone-gutter);
}

.app-shell__canvas--phone-sides {
  --strip-height: calc(3 * var(--margin-phone-gutter));
}

.app-shell__canvas--phone-row :deep(.save-ring),
.app-shell__canvas--phone-sides :deep(.save-ring) {
  top: calc(var(--strip-height) + var(--save-ring-inset-top));
}

/* The toasts end over its foot, so none covers the Tool pill or Row progress. */
.app-shell__canvas--phone-row :deep(.toast-region),
.app-shell__canvas--phone-sides :deep(.toast-region) {
  bottom: calc(var(--phone-foot) + var(--bar-bottom-inset, 0px) + var(--space-8));
}

/* The main landmark draws no box: its parts are the canvas box's grid items and positioned against it. */
.app-shell__main {
  display: contents;
}

/* The drawing area (ticket 143): the box under the strip, sized for the fit zoom, never the Project's size. Its
 * children are positioned, so they stack in order. Behind Convert image it keeps its size, so the fit zoom holds. */
.app-shell__drawing {
  position: relative;
  background: var(--canvas-bg, transparent);
  display: flex;
  grid-row: 2;
  flex-direction: column;
  min-height: 0;
  /* Clip, not hidden: a hidden box can still be scrolled, which slid the drawing away from its overlays (ticket 1107). */
  overflow: hidden;
  overflow: clip;
}

.app-shell__drawing--behind {
  visibility: hidden;
}

/* An App page other than the editor takes the drawing area's cell (ADR 0085). */
.app-shell__page {
  z-index: 1;
  grid-row: 2;
  grid-column: 1;
}

/* The footer holds only the home indicator's safe-area inset (`--bar-bottom-inset`, ticket 0788): the Frame's strip
 * stands on its sheet, not along the box's bottom (ticket 1223). */
.app-shell__footer {
  grid-row: 3;
  min-height: var(--bar-bottom-inset, 0px);
}

/* Convert image takes the footer's row too (ticket 0896), and the editor's waits beneath it. */
.app-shell__page--to-bottom {
  grid-row: 2 / 4;
}

.app-shell__footer--behind {
  visibility: hidden;
}

/* The Selection bar's layer: the drawing area's box, taking no pointer itself. Its overflow clips like the drawing
 * area's, and never scrolls to show a bar partly out of view with its Area (ticket 0779) when focus lands in it. */
.app-shell__selection-layer {
  position: absolute;
  overflow: hidden;
  overflow: clip;
  pointer-events: none;
}

/* The bars take the pointer; ContextBar has two roots (the bar and Rotate's copy), so its bar is reached by `:deep`. */
.app-shell__bars > :deep(.context-bar) {
  pointer-events: auto;
}

/* Laid over the layer, or inset to the expanded rows' window; it takes no press of its own. */
.app-shell__bars {
  position: absolute;
  inset: 0;
}

/** Space+drag panning (ticket 95): grab cursor while Space is held, grabbing once the drag starts (BeadHover card);
 * wins over the bead marker. */
.app-shell__canvas--pan,
.app-shell__canvas--pan :deep(*) {
  cursor: grab;
}

.app-shell__canvas--panning,
.app-shell__canvas--panning :deep(*) {
  cursor: grabbing;
}

/*
 * The row takes the whole drawing area; the surface inside it fills it, so the Canvas has no box of its own to centre.
 * It is the drawing area's one child in the flow and positions itself (relative, the canvas scroll laid over it): what
 * floats over the drawing (the save ring, the hints, the Tool pill) sets its own `position: absolute`,
 * so a new overlay touches only its own component (ticket 0800).
 */
.app-shell__canvas-row {
  position: relative;
  flex: 1 1 auto;
  align-self: stretch;
  min-height: 0;
}

/* Fills the drawing area: the Canvas's surface is laid over all of it. It stays a scroller for `overscroll-behavior`,
 * which keeps a trackpad swipe from going Back, but never scrolls: `data-no-scroll` puts it back (ticket 1107). */
.app-shell__canvas-scroll {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  min-width: 0;
  overflow: auto;
  overscroll-behavior: none;
}

/* When no Project is open the scroll panel stretches to fill the whole row so the dot board covers it edge to edge. */
.app-shell__canvas-scroll--empty {
  align-self: stretch;
  width: 100%;
  overflow: hidden;
}

</style>
