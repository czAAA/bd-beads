<script setup lang="ts">
import { computed, proxyRefs, ref, shallowRef, watch } from 'vue'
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
import ReplaceColorStrip from '../palette/ReplaceColorStrip.vue'
import ToolPill from '../tools/ToolPill.vue'
import MarginPhone from './MarginPhone.vue'
import MarginExpanded from './MarginExpanded.vue'
import type { SheetCorners } from './sheetCorners'
import MarginSheet from './MarginSheet.vue'
import type { FrameActions } from './frameActions'
import EmptyCanvas from './EmptyCanvas.vue'
import ProjectSurface from './ProjectSurface.vue'
import RowNeedle from './RowNeedle.vue'
import { NEEDLE_HIT_PX, type NeedleAnchor } from './needleAnchor'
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
import { overlapsSelectionHandles, type FrameAnchor, type SelectionAnchor } from '../../composables/tools/selectionBarPlacement'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { expandedPattern, litPillTool, turnedAbout, type Insets, type PillPosition, type PillRect } from '../../domain/toolPill'
import { expandedSides } from '../../rendering/expandedSheet'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { useShellScope } from '../../composables/ui/shellScope'
import { seenSelectionSize, selectionLayer } from '../../domain/selection'
import { toolCapabilities } from '../../domain/tool'
import { hasProjectBeads } from '../../domain/layerBeads'
import { beadOfLayer, frameById, frameIdOf, frameOf, framesOf, layerOf, rowMarksOn } from '../../domain/layerRecord'
import type { FrameId } from '../../domain/grid'
import { placeFrame } from '../../domain/mirror'
import { passStartOf } from '../../domain/passStart'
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
  readClipboardImage,
  onClosePage,
  onOpenLibrary,
  activeProject,
  holdsOneProject,
  openElsewhere,
  projectLabel,
  bindCanvasScroll,
  showRulers,
  toggleRulers,
  onOpenShelf,
  referenceImage,
  pictureBar,
  toggleRowHighlight,
  setColorCounts,
  setBeadOrder,
  onClearSelection,
  onFillSelection,
  hasPaintColor,
  onSelectCustomColor,
  locale,
  onFrameKey,
  onSettleFrameSettings,
  frameDraftProject,
  demo,
  demoExpand,
  onToggleDemoExpand,
  surfaceProbe,
  onToggleFrameExpand,
  radialToolbox,
  onDropPress,
  appPage,
  convertImage,
  overlays,
  importFile,
  deleteProject,
  shelfFlow,
  toastFlow,
  saveReminder,
  sinceFile,
  exportFlow,
  safeStart,
  canvasView,
  gesture,
  paintStroke,
  toolAndColor,
  rowOps,
  rowThread,
  rotateFrameFlow,
  undoHistory,
  selectModes,
  feedback,
  fitFlow,
  spacePan,
  canvasPointer,
  rotateCanvasFlow,
  toolPill,
  mirror,
  pillTileNames,
  removeLine,
  frameFlow,
  backgroundFlow,
  penInput,
  replaceBead,
  replaceColor,
} = useCanvasContext()

const { installedApart } = useInstallApp()

const newProjectAction = controlAction('new-project')

/** The editor stays mounted behind Convert image and the library, so leaving them lands on the Project as it was. */
const onEditor = computed(() => appPage.page === 'editor')

/** Whenever the empty canvas appears (nothing open, and no page over it), Menu opens on its New Project form. */
watch(
  () => !activeProject.value && appPage.page === 'editor',
  (empty) => {
    if (empty) overlays.openMenuOnForm()
  },
  { immediate: true },
)

const colorHex = computed(() => toolAndColor.selectedColorHex() ?? undefined)
const palette = usePalette()
const beadColors = useBeadColorsList()
loadCatalogsOf(beadColors, () => [palette.value.byId(toolAndColor.selectedColorId)])
const colorLabel = computed(() => {
  const id = toolAndColor.selectedColorId
  const color = palette.value.byId(id)
  if (id) return codeName(t.value, color, catalogOfColor(beadColors, color))
  return toolAndColor.customColor ? colorName(t.value, undefined) : undefined
})

const pillRect = ref<PillRect>()

const colorPick = useColorPick()
const picking = computed(() => colorPick?.picking.value)

const teleportTo = useShellScope().teleportTo
const litTool = computed(() =>
  litPillTool({ activeTool: toolAndColor.activeTool, picking: picking.value, pasteArmed: gesture.pasteProjectionActive, hasClipboard: gesture.hasClipboard(), mirrorMarking: mirror.marking }),
)

const surfaceTools = computed(() =>
  toolCapabilities(toolAndColor.activeTool, { picking: picking.value, spaceHeld: spacePan.spaceHeld, settingFrame: frameFlow.settingFrame, pasteArmed: gesture.pasteProjectionActive, markingArea: mirror.marking }),
)

const referenceState = computed(() => {
  const image = referenceImage.image
  return image ? (image.shown ? 'shown' : 'hidden') : 'none'
})
const surfaceView = shallowRef<SurfaceView>()
const handled = computed(() => {
  const image = referenceImage.image
  const limits = referenceImage.limits
  const project = activeProject.value
  if (!onEditor.value || !referenceImage.drawn || !image || !limits || !project || !surfaceView.value) return undefined
  const weave = canvasWeave(project)
  return { image, limits, aspect: image.picture.height / image.picture.width, bead: cellSizePx(weave.technique, weave.cell).width, view: surfaceView.value }
})

const shownProject = computed(() => pictureBar.previewProject ?? frameDraftProject.value)

const pictureBarRef = ref<InstanceType<typeof ReferencePictureBar>>()
function closeConvert() {
  pictureBar.close()
  pictureBarRef.value?.focusConvert()
}
/** The picture's bar hides while a handle is pressed. */
const referencePressing = ref(false)
const framePreviewOn = ref(false)
/** As it last measured itself: kept while a press hides the bar, so the Turn handle keeps clear of where it comes
 * back. */
const pictureBarWidth = ref(0)
const pictureLayout = proxyRefs(usePictureBarLayout({
  project: () => activeProject.value,
  view: () => surfaceView.value,
  place: () => referenceImage.place,
  crop: () => referenceImage.crop,
  covered: () => pictureBar.box,
  framed: () => pictureBar.frameBox,
  sheet: () => frameAnchor.value?.sheet,
  barWidth: () => pictureBarWidth.value,
  framePreviewOn,
  converting: () => pictureBar.converting,
  messages: () => t.value,
}))
/** Convert to beads' popover and preview stay through a corner drag, which updates them live; the bar hides while a
 * handle is dragged. */
const pictureOnEditor = computed(() => !!handled.value && !!pictureLayout.picture)
const barShown = computed(() => pictureOnEditor.value && !referencePressing.value)
watch(barShown, (shown) => shown || (framePreviewOn.value = false))
/** "28×19 beads" over its measure, while a corner is dragged. */
const referenceSize = computed(() => {
  const size = pictureBar.size
  const words = t.value.referenceImage.bar
  return size && { beads: fillBlanks(words.sizeBeads, { size: size.grid }), measure: fillBlanks(words.sizeMeasure, { measure: size.measure }) }
})
const barTooltips = computed(() => {
  const words = t.value.referenceImage
  const size = pictureBar.size?.grid ?? ''
  const project = activeProject.value
  const off = pictureBar.convertOff
  const framed = pictureBar.frameBox
  return {
    frame: fillBlanks(words.frameAround.body, { size: framed ? `${framed.columns}×${framed.rows}` : size }),
    frameOff: framesFull(project) ? framesFullReason(t.value, locale.value) : !pictureBar.box ? words.convert.tooSmall : undefined,
    convert: fillBlanks(words.convert.body, { size }),
    convertOff: off === 'too-small' ? words.convert.tooSmall : off === 'too-big' ? words.convert.tooBig : undefined,
  }
})

/** "13×13 ≈ 2.1 × 2.1 cm". */
function frameTooltipOf(project: Project, ref: FrameId): string {
  const frame = frameById(project, ref)
  if (!frame) return ''
  const bead = layerOf(project, ref)?.bead
  const estimate = bead ? formatSizeMm(estimatedSizeMm(frame, bead, frame.technique), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return fillBlanks(t.value.frame.sizeTooltip, { ...seenSize(frame), estimate })
}
const frameTooltips = computed(() => {
  const project = shownProject.value
  return project ? Object.fromEntries(framesOf(project).map((frame) => [frame.id, frameTooltipOf(project, frameIdOf(frame))])) : {}
})

/** "12×8 ≈ 4.2 × 2.6 cm", through the Bead of the layer the Selection is on. */
const selectionSummary = computed(() => {
  const project = activeProject.value
  const current = gesture.selection
  if (!project || !current) return undefined
  const layer = selectionLayer(current)
  const { bead } = beadOfLayer(project, layer)
  // Columns and rows as seen: a turned Frame's own lie across.
  const frame = frameById(project, layer)
  const estimate = bead ? formatSizeMm(seenMm(frame, estimatedSizeMm(current, bead, layerWeave(project, layer).technique)), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return fillBlanks(t.value.frame.sizeTooltip, { ...seenSelectionSize(project, current), estimate })
})

/** Its readout is the Area's size through the Bead of the layer it is on, or the whole Frame's own, a Custom frame's
 * shape named first. */
const mirrorBar = computed<MirrorBarState | undefined>(() => {
  const project = activeProject.value
  const setting = mirror.setting
  const rect = mirror.rect
  if (!project || !mirror.on || !rect) return undefined
  if (setting.place?.layer === 'frame') {
    const mirrored = placeFrame(project, setting.place)
    const shape = frameById(project, mirrored)?.shape
    const size = frameTooltipOf(shownProject.value ?? project, mirrored as FrameId)
    return { setting, rect, fit: mirror.fit, shape: mirror.shape, summary: shape ? `${t.value.frame.shapes[shape]} · ${size}` : size }
  }
  // A Canvas Area is hidden with the Canvas while a Frame is expanded, its bar too.
  if (canvasView.frameExpanded) return undefined
  const { bead } = beadOfLayer(project, 'canvas')
  const estimate = bead ? formatSizeMm(estimatedSizeMm(rect, bead, layerWeave(project, 'canvas').technique), { mm: t.value.form.unitMm, cm: t.value.form.unitCm }, locale.value) : ''
  return { setting, rect, fit: mirror.fit, summary: fillBlanks(t.value.frame.sizeTooltip, { columns: rect.columns, rows: rect.rows, estimate }) }
})

const selectionAnchor = ref<SelectionAnchor>()
const mirrorAnchor = ref<SelectionAnchor>()
const frameAnchor = ref<FrameAnchor>()
const frameAnchors = ref<Readonly<Record<string, FrameAnchor>>>({})
const sheetAnchors = computed(() => (activeProject.value ? Object.fromEntries(framesOf(activeProject.value).flatMap((frame) => (frameAnchors.value[frame.id] ? [[frame.id, frameAnchors.value[frame.id]]] : []))) : {}) as Record<FrameId, FrameAnchor>)
/** Every Frame's, or the expanded one's alone, its rails covering the rest. */
const shownSheets = computed(() => {
  const id = canvasView.expandedFrame
  const anchor = id && sheetAnchors.value[id]
  return id && anchor ? ({ [id]: anchor } as Record<FrameId, FrameAnchor>) : sheetAnchors.value
})
/** Round the row's first bead, whichever side of it the needle stands. */
const NEEDLE_ROOM_PX = 64
const needleAnchors = ref<Readonly<Record<string, NeedleAnchor>>>({})
function underSelection({ x, y }: NeedleAnchor): boolean {
  const selected = selectionAnchor.value?.box
  return !!selected && overlapsSelectionHandles({ left: x - NEEDLE_HIT_PX / 2, top: y - NEEDLE_HIT_PX / 2, width: NEEDLE_HIT_PX, height: NEEDLE_HIT_PX }, selected)
}
/** In the box the bars stand in, which cuts one off at the expanded rows' window. */
const needles = computed(() => {
  const chrome = canvasView.expandedContent?.chrome
  const [left, top] = [chrome?.left ?? 0, chrome?.top ?? 0]
  return Object.entries(needleAnchors.value).map(([id, anchor]) => ({
    frame: id as FrameId,
    anchor: { ...anchor, x: anchor.x - left, y: anchor.y - top },
    yields: frameFlow.settingFrames.includes(id as FrameId) || underSelection(anchor),
  }))
})
/** The view goes to the needle the keyboard has reached. */
function revealNeedle(frame: FrameId) {
  canvasView.bringIntoView(
    (surface) => {
      const start = activeProject.value && passStartOf(activeProject.value, frame)
      const at = start && surface.beadToPoint(start.position, frame)
      return at && { x: at.x - NEEDLE_ROOM_PX, y: at.y - NEEDLE_ROOM_PX, width: 2 * NEEDLE_ROOM_PX, height: 2 * NEEDLE_ROOM_PX }
    },
    { frame },
  )
}
/** Bars are placed in the whole drawing area, or, the Frame expanded, in the window its rows are seen in. */
function inRows<A extends { box: { left: number; top: number }; viewport: { width: number; height: number } }>(anchor: A | undefined): A | undefined {
  const chrome = canvasView.expandedContent?.chrome
  if (!anchor || !chrome) return anchor
  const { width, height } = anchor.viewport
  return { ...anchor, box: { ...anchor.box, left: anchor.box.left - chrome.left, top: anchor.box.top - chrome.top }, viewport: { width: width - chrome.left - chrome.right, height: height - chrome.top - chrome.bottom } }
}
/** A press on the Move handle's button is handed to the surface as a press on the canvas. */
const surfaceRef = ref<InstanceType<typeof ProjectSurface>>()
watch(surfaceRef, (shown) => (surfaceProbe.value = shown ?? undefined))
/** A press outside the open ring may be the Canvas's press that opens it, so it moves the ring there. */
const surfaceOpensToolbox = (event: PointerEvent) => surfaceRef.value?.opensToolbox(event) ?? false
const surfacePressing = ref(false)
const onTableWheel = useTableWheel(() => surfaceRef.value)

/** The device's last pick with no Project open. */
const canvasBackground = useCanvasBackground(() => activeProject.value)

const drawingEl = ref<HTMLElement>()
function bindDrawing(el: unknown) {
  canvasView.bindCanvasArea(el)
  drawingEl.value = el instanceof HTMLElement ? el : undefined
}
const drawingSize = useElementSize(drawingEl)
// Nothing in the drawing area scrolls the drawn Canvas away from what sits on it.
useDrawingScrollGuard(drawingEl)
/** Kept until Back to the Canvas, the device's own edge left as it is. */
const expandedPillMove = ref<PillPosition>()
watch(() => canvasView.frameExpanded, (expanded) => expanded || (expandedPillMove.value = undefined))
/** Its own edge, or the free side of an expanded Frame: under a wide one, left of a long one. */
const expandedPillOwn = computed<PillPosition>(() => {
  if (canvasView.expandedContent?.phone) return 'bottom'
  const form = canvasView.expandedContent?.form
  return form ? (form === 'wide' ? 'bottom' : 'left') : toolPill.toolPillPosition
})
/** None off a phone: there the pill is held in the sheet's foot. */
const expandedPhone = computed(() => canvasView.expandedContent?.phone)
/** On a phone and a tablet the sheet has the strip's controls it needs. */
const stripAway = computed(() => !!expandedPhone.value || !!canvasView.expandedContent?.corners)
const sheetCorners = computed<SheetCorners | undefined>(() =>
  canvasView.expandedContent?.corners
    ? {
        canUndo: undoHistory.canUndo,
        canRedo: undoHistory.canRedo,
        zoomPercent: demo ? undefined : canvasView.stripZoomPercent,
        unsaved: !demo && saveReminder.shown ? sinceFile.current.beads : undefined,
        undo: selectModes.onUndo,
        redo: undoHistory.onRedo,
        zoomIn: canvasView.zoomIn,
        zoomOut: canvasView.zoomOut,
        fit: fitFlow.onFit,
        save: exportFlow.onSave,
        reportTranslation: () => feedback.onOpenFeedback('translation'),
      }
    : undefined,
)
const sheetPart = (id: unknown) => (canvasView.expandedFrame !== id ? MarginSheet : expandedPhone.value ? MarginPhone : MarginExpanded)
/** Bound once: a new object each render would draw the sheet's parts again with every pan. */
const boundActions: Record<FrameId, FrameActions> = {}
const actionsOf = (frame: FrameId): FrameActions =>
  (boundActions[frame] ??= {
    mirror: () => selectModes.onMirrorWholeFrame(frame),
    rotate: () => rotateFrameFlow.onRotateFrame(frame),
    toggleEdit: () => frameFlow.toggleHandles(frame),
    addToShelf: () => shelfFlow.addFrame(frame),
    remove: () => frameFlow.remove(frame),
    toggleExpand: () => onToggleFrameExpand(frame),
    openExport: (opener) => overlays.onOpenExport(opener, frame),
    exportPng: (part) => exportFlow.onExportPng(undefined, part),
    exportPdf: (part) => exportFlow.onExportPdf(undefined, part),
    saveMotifFile: () => shelfFlow.saveFrame(frame),
    rename: (name) => frameFlow.rename(name, frame),
    saveMakerName: exportFlow.onSaveMakerName,
    setTechnique: (technique) => frameFlow.setTechnique(technique, frame),
    setSetting: (id, value) => frameFlow.setWeaveSetting(frame, id, value),
    replaceBead: (beadId) => replaceBead.onRequestReplaceBead(frame, beadId),
    setLetters: (on) => exportFlow.onSetLetters(on, frame),
    setColorCounts: (on) => setColorCounts(on, frame),
    setBeadOrder: (on) => setBeadOrder(on, frame),
    setBackground: (background) => backgroundFlow.setBackground(frame, background),
    step: (edge, step) => frameFlow.stepEdge(edge, step, frame),
    resize: (columns, rows) => frameFlow.resizeTo(columns, rows, frame),
    setSettings: (change) => frameFlow.setSettings(change, frame),
    settleSettings: onSettleFrameSettings,
    moveRow: (delta) => rowOps.onMoveRow(delta, frame),
    resetProgress: () => rowOps.onResetProgress(frame),
    toggleRowHighlight: () => toggleRowHighlight(frame),
  })
const shownPillPosition = computed<PillPosition>({
  get: () => expandedPillMove.value ?? expandedPillOwn.value,
  set: (position) => {
    if (canvasView.frameExpanded) expandedPillMove.value = position
    else toolPill.toolPillPosition = position
  },
})
const insetStyle = (sides: Insets | undefined) => (sides ? { top: `${sides.top}px`, right: `${sides.right}px`, bottom: `${sides.bottom}px`, left: `${sides.left}px` } : undefined)
/** Inside the rails, over Row progress and clear of the Tool pill's place. */
const rowsInsetStyle = computed(() => insetStyle(canvasView.expandedContent?.chrome))
const pillInsetStyle = computed(() => insetStyle(canvasView.expandedContent?.round))
/** The expanded Frame as it is seen, in the drawing area's px. */
const expandedFrameBox = computed(() => {
  const anchor = frameAnchor.value
  return canvasView.expandedContent?.form && anchor ? turnedAbout(anchor.box, anchor.tilt ?? 0, anchor.viewport) : undefined
})
/** In the box the pill docks round. */
const pillPattern = computed(() => {
  const content = canvasView.expandedContent
  const frame = expandedFrameBox.value
  if (!content || !frame) return undefined
  const sides = expandedSides(content)
  const inset = MARGIN_PX.expanded.inset[content.compact ? 'compact' : 'full']
  const numbers = { left: content.numbers.left ? sides.left - inset : 0, top: content.numbers.top ? sides.top - MARGIN_PX.expanded.numbers : 0, right: sides.right - inset, bottom: sides.bottom - inset }
  return expandedPattern(frame, numbers, content.chrome, content.round, { width: drawingSize.width.value, height: drawingSize.height.value })
})
/** The same in the drawing area: the needle past a row's end is the Frame's too. */
const expandedPatternBox = computed(() => {
  const round = canvasView.expandedContent?.round
  const pattern = pillPattern.value
  return round && pattern && { ...pattern, left: pattern.left + round.left, top: pattern.top + round.top }
})
/** As it last measured itself, in the box it docks round. */
const pillPlaced = ref<PillRect>()
/** The Selection bar and a Fit on the Canvas keep clear of it; an expanded Frame's sheet keeps its place for it
 * itself. */
function onPillRect(rect: PillRect | undefined) {
  pillPlaced.value = rect
  const round = canvasView.expandedContent?.round
  pillRect.value = rect && round ? { ...rect, left: rect.left + round.left, top: rect.top + round.top } : rect
  const el = drawingEl.value
  if (el && !round) canvasView.onToolPillPlaced(rect, { width: el.clientWidth, height: el.clientHeight }, shownPillPosition.value)
}
/** In the bars' box's px. */
const barObstacle = computed(() => {
  const rect = pillRect.value
  const chrome = canvasView.expandedContent?.chrome
  return rect && chrome ? { ...rect, left: rect.left - chrome.left, top: rect.top - chrome.top } : rect
})
// The rails measure themselves after the pill does: its place is counted again in them.
watch(pillInsetStyle, () => onPillRect(pillPlaced.value), { flush: 'post' })
const selectionLayerStyle = computed(() => {
  const el = drawingEl.value
  if (!el) return undefined
  return { left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${drawingSize.width.value}px`, height: `${drawingSize.height.value}px` }
})
/** No beads and no Frame, as even an empty Frame is a start on the Pattern. Never in the Homepage's demo: nothing
 * shows there that the tour didn't make. */
const emptyProject = computed(() => !demo && !!activeProject.value && !frameOf(activeProject.value) && !hasProjectBeads(activeProject.value))
const ringShown = computed(() => !demo && onEditor.value && !!activeProject.value && saveReminder.onCanvas && !sheetCorners.value)
const drawingStyle = computed(() => {
  const color = canvasBackground.background.value?.color
  if (!color) return undefined
  return { '--canvas-bg': color }
})
</script>

<template>
  <div class="app-shell__canvas-column">
    <div
      class="app-shell__canvas"
      :style="stripAway && { '--phone-foot': `${canvasView.expandedContent!.chrome.bottom}px` }"
      :class="[{ 'app-shell__canvas--pan': spacePan.spaceHeld, 'app-shell__canvas--panning': spacePan.panning }, expandedPhone && `app-shell__canvas--phone-${expandedPhone.bar}`, sheetCorners && 'app-shell__canvas--corners']"
      data-testid="app-canvas"
    >
      <CanvasStrip
        v-show="!stripAway"
        class="app-shell__canvas-strip"
        :page="appPage.page"
        :demo="demo"
        :expand="demoExpand"
        :project="onEditor ? activeProject : undefined"
        :rulers="showRulers"
        :frame-expanded="canvasView.frameExpanded"
        :reference-image="onEditor && activeProject ? referenceState : undefined"
        :save-note="onEditor && saveReminder.inPanel"
        :can-undo="undoHistory.canUndo"
        :can-redo="undoHistory.canRedo"
        :open-panel="overlays.openPanel === 'export' && overlays.exportOpener !== 'strip-export' ? null : overlays.openPanel"
        :zoom-percent="onEditor ? canvasView.stripZoomPercent : undefined"
        @select-panel="overlays.onSelectPanel"
        @toggle-expand="onToggleDemoExpand"
        @close="onClosePage"
        @rotate-canvas="rotateCanvasFlow.onRotateCanvas"
        @toggle-rulers="toggleRulers"
        @open-shelf="onOpenShelf"
        @toggle-reference-image="referenceImage.toggleShown"
        @pick-reference-image="referenceImage.pick($event, 'strip')"
        @undo="selectModes.onUndo"
        @redo="undoHistory.onRedo"
        @zoom-in="canvasView.zoomIn"
        @zoom-out="canvasView.zoomOut"
        @reset="fitFlow.onFit"
        @report-translation="feedback.onOpenFeedback('translation')"
      />

      <!-- The page's one main landmark, laid out as if it weren't there. The Homepage's demo is a region in the
           Homepage's main, so a plain box. -->
      <component :is="demo ? 'div' : 'main'" class="app-shell__main">
        <!-- Measured for the fit zoom: it doesn't grow with the Project. -->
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
          <!-- After the strip and before the drawing in Tab order. -->
          <SaveReminder
            v-if="ringShown"
            :beads="sinceFile.current.beads"
            :last-file-at="sinceFile.current.lastFileAt"
            :label-open="saveReminder.labelOpen"
            @save="exportFlow.onSave"
            @hold="saveReminder.hold"
          />

          <CanvasHint v-if="emptyProject" />

          <Transition name="first-run-hints">
            <FirstRunHints v-if="emptyProject" :installed-hint="installedApart && holdsOneProject" />
          </Transition>

          <div class="app-shell__canvas-row">
            <div :ref="bindCanvasScroll" class="app-shell__canvas-scroll" data-no-scroll data-testid="canvas-scroll" :class="{ 'app-shell__canvas-scroll--empty': !activeProject }">
              <ProjectSurface
                v-if="activeProject"
                ref="surfaceRef"
                :project="shownProject!"
                :tools="surfaceTools"
                :frame-tooltips="frameTooltips"
                :setting-frames="frameFlow.settingFrames"
                :held-frame="frameFlow.heldFrame"
                :expanded-frame="canvasView.expandedFrame"
                :selection-tooltip="selectionSummary"
                :area-tooltip="mirrorBar?.summary"
                :zoom="canvasView.zoom"
                :scroll="canvasView.scroll"
                :orientation="canvasView.orientation"
                :twist="canvasView.twistPhase"
                :show-rulers="showRulers"
                :stroking="paintStroke.strokeMode !== null"
                :row-press="rowOps.rowPress"
                :thread="rowThread.shown"
                :frame-turns="rotateFrameFlow.frameTurns"
                :frame-turned="rotateFrameFlow.frameTurned"
                :input-mode="penInput.surfaceInputMode"
                :preview-cells="canvasPointer.previewCells"
                :preview-stamp="canvasPointer.previewStamp"
                :preview-color="toolAndColor.previewColor"
                :outlined-cell="radialToolbox.pressed"
                :mirror="mirror.on ? mirror.setting : undefined"
                :replace-look="replaceColor.look"
                :selection="gesture.selection"
                :carried-piece="gesture.carriedPiece"
                :selection-refusals="gesture.refusals"
                :fill-refusals="paintStroke.fillRefusals"
                :label="projectLabel"
                :reference="pictureBar.previewProject ? undefined : referenceImage.drawn"
                :expanded="canvasView.expandedContent"
                @surface-view="surfaceView = $event"
                @cell-primary-down="canvasPointer.onCellPrimaryDown"
                @cell-primary-move="canvasPointer.onCellPrimaryMove"
                @cells-primary-move="canvasPointer.onCellsPrimaryMove"
                @cell-hover="canvasPointer.onCellHover"
                @hover-end="canvasPointer.onHoverEnd"
                @pan="canvasView.panBy"
                @carry="canvasView.carryBy"
                @scroll="canvasView.scrollBy"
                @zoom-by="(factor, anchor) => canvasView.setZoom(canvasView.zoom * factor, anchor)"
                @frame-press="frameFlow.press"
                @frame-drag="frameFlow.drag"
                @frame-release="frameFlow.release"
                @frame-cancel="frameFlow.cancel"
                @selection-press="selectModes.onSelectionPress"
                @selection-drag="selectModes.onSelectionDrag"
                @selection-release="selectModes.onSelectionRelease"
                @selection-resume="gesture.resume"
                @selection-anchor="selectionAnchor = $event"
                @mirror-anchor="mirrorAnchor = $event"
                @frame-anchor="frameAnchor = $event"
                @frame-anchors="frameAnchors = $event"
                @needle-anchors="needleAnchors = $event"
                @pressing="surfacePressing = $event"
                :hold-opens="radialToolbox.canOpen"
                :hold-ends="radialToolbox.holdEnds"
                :toolbox-open="radialToolbox.open"
                @close-toolbox="radialToolbox.close"
                @hold="radialToolbox.hold"
                @drop-press="onDropPress"
                @open-toolbox="radialToolbox.openAt"
                @drawn="safeStart.onDrawn"
              />
              <ReferencePreviews
                v-if="pictureOnEditor && (pictureLayout.framePreview || pictureLayout.convertPreview)"
                :frame="pictureLayout.framePreview"
                :convert="pictureLayout.convertPreview"
              />
              <!-- Outside the drawing's image role. -->
              <ReferenceAdjust
                v-if="handled"
                :place="referenceImage.place ?? handled.image.place"
                :aspect="handled.aspect"
                :limits="handled.limits"
                :crop="referenceImage.crop"
                :cropping="referenceImage.cropping"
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
                :bar="pictureLayout.bar"
                @pressing="referencePressing = $event"
              />
              <EmptyCanvas v-else-if="!activeProject" :deleted="deleteProject.deletedName" :quiet="overlays.openPanel !== null" @library="onOpenLibrary()">
                <div class="app-shell__empty-actions" data-testid="phone-project-bar">
                  <AppButton variant="primary" icon="plus" :action="newProjectAction" data-testid="phone-bar-new-project" @click="overlays.openMenuOnForm" />
                  <ProjectImport compact testid-prefix="phone-bar-" @files="importFile.onFiles" />
                </div>
              </EmptyCanvas>
              <ReferencePictureBar
                v-if="barShown && handled"
                ref="pictureBarRef"
                :place="handled.image.place"
                :aspect="handled.aspect"
                :crop="referenceImage.crop"
                :cropping="referenceImage.cropping"
                :picture="pictureLayout.picture!"
                :bar-height="pictureLayout.barHeight"
                :sheet="frameAnchor?.sheet"
                :view="handled.view"
                :bead="handled.bead"
                :limits="handled.limits"
                :opacity="handled.image.opacity"
                :frame-body="barTooltips.frame"
                :frame-off="barTooltips.frameOff"
                :convert-body="barTooltips.convert"
                :convert-off="barTooltips.convertOff"
                :converting="pictureBar.converting"
                :over="referenceImage.over"
                @preview="referenceImage.preview"
                @commit="referenceImage.commit"
                @width="pictureBarWidth = $event"
                @crop="referenceImage.toggleCrop"
                @frame-preview="framePreviewOn = $event"
                @frame="pictureBar.frameAround"
                @convert="pictureBar.converting ? pictureBar.close() : pictureBar.open()"
                @opacity="referenceImage.setOpacity"
                @over="referenceImage.setOver"
                @replace="referenceImage.pick($event, 'bar')"
                @remove="referenceImage.requestRemove"
              />
              <ConvertToBeadsPopover
                v-if="pictureOnEditor && pictureBar.converting && pictureBar.size && surfaceView"
                :picture="pictureLayout.picture!"
                :bar-top="pictureLayout.barTop"
                :viewport="surfaceView.viewport"
                :size="pictureBar.size"
                :source="pictureBar.source"
                :catalogs="pictureBar.catalogs"
                :bead-size="pictureBar.bead.size"
                :finish-options="pictureBar.finishOptions"
                :codes-left="pictureBar.codesLeft"
                :finishes-short="pictureBar.finishesShort"
                :colors="pictureBar.colors"
                :colors-max="pictureBar.colorsMax"
                :colors-capped="pictureBar.colorsCapped"
                :swatches="pictureBar.conversion?.colors ?? []"
                :convert-label="pictureBar.convertLabel"
                :replaced-label="pictureBar.replacedLabel"
                :ready="!!pictureBar.conversion"
                :reducing="pictureBar.reducing"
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

          <ToolPill
            v-if="activeProject"
            v-model:position="shownPillPosition"
            v-model:popover-open="toolPill.toolPillPopoverOpen"
            :away="!!replaceColor.replacing && shownPillPosition === 'bottom'"
            :mirror-on="mirror.on"
            :mirror-marking="mirror.marking"
            :picking="picking"
            :active-tool="toolAndColor.activeTool"
            :has-clipboard="gesture.hasClipboard()"
            :paste-armed="gesture.pasteProjectionActive"
            :color-hex="colorHex"
            :color-name="colorLabel"
            :recents-in-pill="expandedPhone ? [] : toolPill.recentsInPill"
            :pinned="expandedPhone && (expandedPhone.sideways ? 'start' : 'center')"
            :selected-color-id="toolAndColor.selectedColorId"
            :custom-color="toolAndColor.customColor"
            :off-body="openElsewhere ? t.storage.toolsOff : undefined"
            @select-tool="selectModes.onSelectTool"
            @paste-mode="selectModes.onPasteMode"
            @turn-paste="selectModes.onTurnPaste"
            @mirror-tile="selectModes.onMirrorTile"
            @tile-tap="pillTileNames.onPillTileTap"
            @pick-recent="toolPill.pickRecent"
            @select-color="toolAndColor.onSelectColor"
            @select-custom-color="onSelectCustomColor"
            :style="pillInsetStyle"
            :beside="pillPattern"
            :corner="canvasView.expandedContent?.corner"
            @rect="onPillRect"
          />
          <!-- In the app shell: over the bars, outside the canvas's zoom, never clipped by the canvas box. -->
          <Teleport v-if="activeProject" defer :to="teleportTo">
            <RadialToolbox
              :open="radialToolbox.open"
              :center="radialToolbox.center"
              :active-tool="litTool"
              :can-undo="undoHistory.canUndo"
              :can-redo="undoHistory.canRedo"
              :recents="toolPill.recentsInPill"
              :picking="picking"
              :pressed-color="radialToolbox.pressedColor"
              :moves-on="surfaceOpensToolbox"
              @select-tool="radialToolbox.selectTool"
              @pick-recent="radialToolbox.pickRecent"
              @pick-color="radialToolbox.pickColor"
              @replace-color="radialToolbox.replaceColor"
              @shelf="radialToolbox.openShelf"
              @undo="radialToolbox.undo"
              @redo="radialToolbox.redo"
              @close="radialToolbox.close"
            />
            <HoldHairline :at="radialToolbox.holdAt" />
          </Teleport>
        </div>

        <!-- Fills the drawing area's cell; the drawing stays laid out beneath it (ADR 0086). -->
        <ConvertImageWizard
          v-if="appPage.page === 'convert-image' && convertImage.session"
          :wizard="convertImage.session"
          :step-info="convertImage.stepInfo"
          :read-clipboard-image="readClipboardImage"
          class="app-shell__page app-shell__page--to-bottom"
          @close="onClosePage"
          @create="convertImage.onCreate"
        />

        <LibraryPage v-if="appPage.page === 'library'" class="app-shell__page app-shell__page--to-bottom" />

        <ToastRegion
          :toasts="toastFlow.toasts"
          :under-ring="ringShown"
          :clear-of-panel="overlays.openPanel !== null"
          @dismiss="toastFlow.dismiss"
        />

        <!-- Only the home indicator's safe-area inset, kept clear under the drawing. -->
        <div
          class="app-shell__footer"
          :class="{ 'app-shell__footer--behind': (appPage.page === 'convert-image' && convertImage.session) || appPage.page === 'library' }"
          data-bottom-bar
          data-testid="canvas-footer"
        />

        <!-- Last in the page order (ADR 0075: Tab reaches Row progress first), so the bar sits in a layer laid over
             the drawing area, which keeps its coordinates the drawing area's own. -->
        <div v-if="activeProject" v-show="onEditor" class="app-shell__selection-layer" :style="selectionLayerStyle" data-testid="selection-layer" data-zooms-table @wheel="onTableWheel">
          <div class="app-shell__bars" :style="rowsInsetStyle">
          <!-- It shrinks to its readout in a gesture only while the Mirror's Area isn't the one resized or moved. -->
          <ContextBar
            :selection-summary="selectionSummary"
            :selection="gesture.selection"
            :anchor="inRows(selectionAnchor)"
            :gesturing="surfacePressing"
            :size-only="!mirror.adjusting"
            :paste-armed="gesture.pasteProjectionActive"
            :has-clipboard="gesture.hasClipboard()"
            :project="activeProject"
            :can-remove-line="removeLine.canRemoveSelectedLine"
            :has-paint-color="hasPaintColor()"
            :select-active="toolAndColor.activeTool === 'select'"
            :replacing="replaceColor.replacing?.opener === 'selection'"
            :obstacle="barObstacle"
            @replace-color="gesture.selection && replaceColor.openSelection(gesture.selection)"
            @copy="selectModes.onCopy"
            @cut="selectModes.onCut"
            @paste="selectModes.onPasteMode"
            :shelf-refusal="shelfFlow.refusal"
            @add-to-shelf="shelfFlow.add"
            @fill="onFillSelection"
            @frame="selectModes.onFrameFromSelection"
            @clear-selection="onClearSelection"
            @rotate="selectModes.onRotate"
            @mirror-selection="selectModes.onMirrorSelection"
            @export-selection="overlays.onOpenSelectionExport"
            @select-all="selectModes.onSelectAll"
            @remove-line="removeLine.onRemoveSelectedLine"
            @move-press="(event, area) => surfaceRef?.pressAreaGrip(event, area)"
            @move-key="selectModes.onAreaKey"
          />
          <!-- Right after the Selection bar in the page order, so Tab reaches it next (ADR 0075); drawn under the
               Selection bar where the two meet. -->
          <ContextBar
            :gesturing="surfacePressing"
            :paste-armed="gesture.pasteProjectionActive"
            :project="activeProject"
            :can-remove-line="false"
            :obstacle="barObstacle"
            :mirror="mirrorBar"
            :mirror-anchor="inRows(mirrorAnchor)"
            :mirror-size-only="mirror.adjusting"
            @update:mirror="mirror.update"
            @close-mirror="mirror.close"
            @move-press="(event, area) => surfaceRef?.pressAreaGrip(event, area)"
            @move-key="selectModes.onAreaKey"
          />
          </div>

          <!-- Under the sheets' own controls, and before them in the page order. -->
          <div class="app-shell__bars app-shell__needles" :style="rowsInsetStyle">
            <RowNeedle
              v-for="needle in needles"
              :key="needle.frame"
              :anchor="needle.anchor"
              :threaded="rowThread.shown?.frame === needle.frame"
              :yields="needle.yields"
              @press="rowThread.toggle(needle.frame)"
              @reveal="revealNeedle(needle.frame)"
            />
          </div>

          <!-- Expanded, that Frame's sheet is the rails round its rows, over every other Frame. -->
          <component
            :is="sheetPart(id)"
            v-for="(anchor, id) in shownSheets"
            :key="id"
            :project="activeProject"
            :frame="id"
            :actions="actionsOf(id)"
            :anchor="anchor"
            :under="frameFlow.heldFrame && frameFlow.heldFrame.frame !== id ? shownSheets[frameFlow.heldFrame.frame]?.sheet : undefined"
            :editing="frameFlow.settingFrames.includes(id)"
            :pressing="surfacePressing"
            :row-highlight="rowMarksOn(activeProject, id)"
            :row-press="rowOps.rowPress"
            :export-open="overlays.openPanel === 'export' && overlays.exportOpener === 'margin-export' && overlays.exportFrame === id"
            :selection="selectionAnchor?.box"
            :mirror-on-frame="mirror.onFrameOf(id)"
            :placing="!canvasView.viewPlaced"
            :under-ring="canvasView.expandedFrame === id ? ringShown : undefined"
            :pill-edge="canvasView.expandedFrame === id ? shownPillPosition : undefined"
            :form="canvasView.expandedFrame === id ? canvasView.expandedContent?.form : undefined"
            :window="canvasView.expandedFrame === id ? canvasView.expandedContent?.chrome : undefined"
            :frame-box="canvasView.expandedFrame === id ? expandedPatternBox : undefined"
            :pill-box="canvasView.expandedFrame === id && sheetCorners ? pillRect : undefined"
            :corners="canvasView.expandedFrame === id ? sheetCorners : undefined"
            :popover-asked="frameFlow.popoverAsked === id"
            :layout="canvasView.expandedFrame === id ? expandedPhone : undefined"
            :pill-width="canvasView.expandedFrame === id && expandedPhone ? pillPlaced?.width : undefined"
            :can-undo="canvasView.expandedFrame === id && expandedPhone ? undoHistory.canUndo : undefined"
            :can-redo="canvasView.expandedFrame === id && expandedPhone ? undoHistory.canRedo : undefined"
            @undo="selectModes.onUndo"
            @redo="undoHistory.onRedo"
            @popover-opened="frameFlow.popoverAsked = undefined"
            @measured="canvasView.onExpandedMeasured"
            @parts="canvasView.onExpandedParts"
            @move-press="surfaceRef?.pressMoveHandle($event, id)"
            @key="onFrameKey($event, id)"
          />
        </div>

        <ReplaceColorStrip v-if="replaceColor.replacing" :key="`${replaceColor.replacing.opener} ${replaceColor.replacing.colors[0]!.color.id}`" :replacing="replaceColor.replacing" />
      </component>
    </div>
  </div>
</template>

<style scoped>
.app-shell__empty-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
  /* Narrow enough that New Project and both imports fit a 320px screen in Russian. */
  width: min(100%, var(--tooltip-wide));
}

.app-shell__empty-actions :deep(.app-button) {
  flex: 1 1 0;
}

.app-shell__canvas-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* The canvas moves under its own view (ADR 0026), so nothing scrolls natively; the strip is a sibling of the
   drawing, so it never scrolls, zooms or rotates with the Project. */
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

/* An expanded Frame on a phone or a tablet has no strip: the toasts start under its corner buttons and the save ring
   stands under them. */
.app-shell__canvas--corners,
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

/* So none covers the Tool pill or Row progress. */
.app-shell__canvas--corners :deep(.toast-region),
.app-shell__canvas--phone-row :deep(.toast-region),
.app-shell__canvas--phone-sides :deep(.toast-region) {
  bottom: calc(var(--phone-foot) + var(--bar-bottom-inset, 0px) + var(--space-8));
}

/* The main landmark draws no box: its parts are the canvas box's grid items and positioned against it. */
.app-shell__main {
  display: contents;
}

/* Never the Project's size. Its children are positioned, so they stack in order. Behind Convert image it keeps its
   size, so the fit zoom holds. */
.app-shell__drawing {
  position: relative;
  background: var(--canvas-bg, transparent);
  display: flex;
  grid-row: 2;
  flex-direction: column;
  min-height: 0;
  /* Clip, not hidden: a hidden box can still be scrolled, which slides the drawing away from its overlays. */
  overflow: hidden;
  overflow: clip;
}

.app-shell__drawing--behind {
  visibility: hidden;
}

.app-shell__page {
  z-index: 1;
  grid-row: 2;
  grid-column: 1;
}

.app-shell__footer {
  grid-row: 3;
  min-height: var(--bar-bottom-inset, 0px);
}

.app-shell__page--to-bottom {
  grid-row: 2 / 4;
}

.app-shell__footer--behind {
  visibility: hidden;
}

/* Takes no pointer itself. Its overflow clips like the drawing area's, and never scrolls to show a bar partly out of
   view when focus lands in it. */
.app-shell__selection-layer {
  position: absolute;
  overflow: hidden;
  overflow: clip;
  pointer-events: none;
}

/* ContextBar has two roots (the bar and Rotate's copy), so its bar is reached by `:deep`. */
.app-shell__bars > :deep(.context-bar) {
  pointer-events: auto;
}

/* Laid over the layer, or inset to the expanded rows' window; it takes no press of its own. */
.app-shell__bars {
  position: absolute;
  inset: 0;
}

/* The paper round an expanded Frame's rows covers them. */
.app-shell__needles {
  overflow: hidden;
  overflow: clip;
}

.app-shell__canvas--pan,
.app-shell__canvas--pan :deep(*) {
  cursor: grab;
}

.app-shell__canvas--panning,
.app-shell__canvas--panning :deep(*) {
  cursor: grabbing;
}

/* The drawing area's one child in the flow, positioned itself: what floats over the drawing sets its own `position:
   absolute`, so a new overlay touches only its own component. */
.app-shell__canvas-row {
  position: relative;
  flex: 1 1 auto;
  align-self: stretch;
  min-height: 0;
}

/* A scroller for `overscroll-behavior`, which keeps a trackpad swipe from going Back, but it never scrolls:
   `data-no-scroll` puts it back. */
.app-shell__canvas-scroll {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  min-width: 0;
  overflow: auto;
  overscroll-behavior: none;
}

.app-shell__canvas-scroll--empty {
  align-self: stretch;
  width: 100%;
  overflow: hidden;
}

</style>
