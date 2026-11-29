import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type EmitFn, type Ref, type ShortEmitsToObject } from 'vue'
import { ownLength, ownPoint } from '../../../composables/ui/cssZoom'
import { pressBecomes, type CanvasPress, type CanvasPressStep } from '../../../domain/canvasPress'
import { layerAt } from '../../../domain/layers'
import { coversOf, tablePointOfCanvas } from '../../../domain/sheets'
import type { TablePoint } from '../../../domain/table'
import { frameAllows } from '../../../domain/frameShape'
import { inMargin, mayPlace } from '../../../domain/margin'
import { isFrameLayer, type FrameId, type GridPosition, type Layer, type PreviewCell, type Rotation } from '../../../domain/grid'
import { CANVAS_HOLD_MS } from '../../../domain/hold'
import { pointerDraws, type Handedness, type InputMode } from '../../../domain/inputMode'
import { beadColorAt } from '../../../domain/layerBeads'
import { finishedRowsOfFrames } from '../../../domain/rowProgress'
import type { Project } from '../../../domain/project'
import { selectionFrame, selectionHasHandles, selectionLayer, selectionMask, stampCells, type PasteStamp, type Selection } from '../../../domain/selection'
import type { ToolCapabilities } from '../../../domain/tool'
import { AREA_SHEET_OUTSET, areaPressAt, frameHandleIdAt, framePressAt, handleIdAt, HANDLE_CURSORS, pointInBox, type FramePress, type HandleId } from '../../../rendering/frameHandles'
import type { SheetArea } from '../../../composables/tools/selectionBarPlacement'
import type { Scroll, SurfaceView, ViewLayer } from '../../../rendering/surfaceView'
import { CELL_SIZE_PX, type Size } from '../../../rendering/cellSize'
import type { TableTurnView } from '../../../rendering/tableTurnView'
import { edgeScrollStep } from '../../../composables/canvas/edgeScroll'
import { EYEDROPPER_CURSOR, EYEDROPPER_IMAGE } from '../eyedropperCursor'
import { toolPointer, toolPointerImage } from '../toolCursors'
import { REFUSED_PRESS_MS } from './useSurfaceOverlay'
import { frameById, framesOf, quarterTurnOf, firstFrameId } from '../../../domain/layerRecord'
import type { MirrorSetting } from '../../../domain/mirror'
import type { FrameEdge } from '../../../domain/frame'
import type { SelectionDragKind } from '../../../composables/tools/useSelectionGesture'

/** How near the canvas box's edge a Select drag by a finger or a Pencil must end to have slid off the glass, and how
 * near it, and how soon, the finger coming back must land to pick the drag back up (ticket 0805). */
const OFF_THE_GLASS_PX = 24
const BACK_ON_THE_GLASS_PX = 48
const BACK_ON_THE_GLASS_MS = 1000

/** What a press, a drag, the hover and the wheel on the Drawing surface tell the canvas panel. */
export interface SurfacePointerEvents {
  'cell-primary-down': [row: number, column: number, layer?: Layer]
  'cell-primary-move': [row: number, column: number, layer?: Layer]
  /** The beads a stroke crossed since the last pointer move, in order, every one on the line (ticket 0674): one move
   * of the pointer, which the browser sends once a frame, is one stroke step. */
  'cells-primary-move': [cells: GridPosition[]]
  'cell-hover': [row: number, column: number, layer?: Layer]
  'hover-end': []
  /** The canvas was dragged by this many px (the Hand tool, the middle button, a right-button drag). */
  pan: [dx: number, dy: number]
  /** A drag held near the edge carried the canvas this many px along (the edge scroll): not a move by hand. */
  carry: [dx: number, dy: number]
  /** The wheel or a trackpad scrolled the canvas by this many px. */
  scroll: [dx: number, dy: number]
  /** Ctrl/⌘ + wheel (or a trackpad pinch) asked to change the zoom by this factor about a point of the viewport. */
  'zoom-by': [factor: number, anchor: Scroll]
  /** Edit Frame: a press grabbed a handle, the inside of the Frame or the Canvas, at this bead position. */
  'frame-press': [target: FramePress, cell: GridPosition, frame: FrameId, at: TablePoint]
  /** Edit Frame: the pointer moved with the press held, over this bead position. */
  'frame-drag': [cell: GridPosition, at: TablePoint]
  /** Edit Frame: the press ended. */
  'frame-release': []
  /** The Selection's handles or inside were pressed (ticket 414), at this bead position; or the move grip of an
   * area's bar, which names the area it moves (ticket 0808). */
  'selection-press': [target: FramePress, cell: GridPosition, area?: SheetArea]
  /** The pointer moved with that press held, over this bead position. */
  'selection-drag': [cell: GridPosition]
  /** That press ended. */
  'selection-release': []
  /** A finger or a Pencil that comes back onto the glass picks up the drag that slid off it (ticket 0805): marking out the
   * Selection, or resizing it. A release ends it again as usual. */
  'selection-resume': [kind: SelectionDragKind]
  /** Edit Frame: a second finger landed, so the press was a pinch, not a drag: drop what was dragged. */
  'frame-cancel': []
  /** Whether a pointer is down on the surface (a gesture, pan or pinch is running): the Selection bar steps aside
   * meanwhile. */
  pressing: [pressing: boolean]
  /** A right click asked for the Radial toolbox (ticket 1064): where it was pressed, in client px, and the bead position
   * under it, none between positions or off the grid. */
  'open-toolbox': [at: { x: number; y: number }, position?: GridPosition]
  /** A hold is being timed at this point, in client px (ticket 1065): the hairline is drawn round it. With no point it
   * stopped: the pointer moved or lifted, a second finger landed, or the hold is up and the ring opens. */
  hold: [at?: { x: number; y: number }]
  /** A hold is up: drop what its press started, as a pinch's first finger is dropped. `open-toolbox` follows. */
  'drop-press': []
  /** A press that opens the ring landed while it is open (ticket 1147): the ring closes at once, to open again where
   * this press says, at its lift or its hold. */
  'close-toolbox': []
  /** The pointer whose hold opened the ring, still down and armed (moved the drag slop since), is at this point, in
   * client px (ticket 1077). With no point its press ended away from the ring (cancelled). */
  slide: [at?: { x: number; y: number }]
  /** That armed pointer lifted at this point, in client px: the ring's rule says what it picks. */
  'slide-lift': [at: { x: number; y: number }]
}

/** What the pointer reads: the surface's props, its root and layout, and the margin cue it sets off. */
export interface SurfacePointerDeps {
  props: {
    project: Project
    zoom: number
    scroll: Scroll
    tools: ToolCapabilities
    previewCells?: PreviewCell[]
    previewStamp?: PasteStamp
    previewColor?: string | null
    selection?: Selection
    inputMode?: InputMode
    handedness?: Handedness
    /** How many Fill presses Fill reach has refused (ticket 0715): each shows the not-allowed pointer for a moment. */
    fillRefusals?: number
    /** The Mirror (ADR 0082): in Mirror mode its Canvas Area's handles take a press as the Selection's do. */
    mirror?: MirrorSetting
    /** Whether a hold with the drawing pointer opens the Radial toolbox (ticket 1065): it is timed only then. */
    holdOpens?: boolean
    /** How many holds a pinch has ended: the surface never hears the second finger of one (usePinchPan). */
    holdEnds?: number
    /** Whether the Radial toolbox is open: a press that opens it then moves it here and is no tool's (ticket 1147). */
    toolboxOpen?: boolean
    /** The Frames whose handles are on (Edit Frame, ticket 1220): each takes presses on its own handles. */
    settingFrames?: readonly FrameId[]
  }
  emit: EmitFn<ShortEmitsToObject<SurfacePointerEvents>>
  root: Ref<HTMLElement | undefined>
  /** The pick chip as drawn, measured so a bead color's code and name, longer than a hex, flips at the edge too (ticket
   * 1148). */
  pickChipEl: Readonly<Ref<HTMLElement | null | undefined>>
  /** The surface's size on screen. */
  size: Ref<Size>
  /** The view of the drawing, at the Canvas's quarter turn: a point is turned onto it from the screen first. */
  surface: Ref<SurfaceView>
  /** How the Table turn lays the drawing off its quarter turn on screen (ticket 0672). */
  tableView: Ref<TableTurnView>
  /** A Frame's own surface where it is drawn otherwise than the Canvas (tickets 1188, 1220): its view and quarter
   * turn, which its handles are pressed on. None while it is drawn as the Canvas is. */
  frameViewOf?: (frame: FrameId) => { surface: SurfaceView; rotation: Rotation } | undefined
  /** Whether the Row progress look is drawn: a press on a finished row then toggles its dimming (ticket 352). */
  marksShown: Ref<boolean>
  /** Shows the margin's outline for a moment: a press there was refused. */
  refuse: () => void
  /** Whether a point of the surface on screen lies under the expanded sheet (ticket 1259): its rails, the Tool pill's
   * place or the paper under its held numbers. No bead there is hovered or pressed. */
  underSheet: (point: { x: number; y: number }) => boolean
}

/** How long after the last wheel event a wheel or trackpad scroll or zoom counts as over, so the bar comes back
 * (ticket 415). */
const WHEEL_IDLE_MS = 150
/** How far up and left of the tip the hovering Pencil's pointer is drawn, in px, so the Pencil's own tip does not
 * cover the hot spot. */
const PEN_POINTER_NUDGE = 2
/** How far up, and to the side away from the writing hand, of a hovering Pencil's tip the marker stands, in px, clear
 * of the hand resting below and beside it. */
const PEN_MARKER_OFFSET_PX = 18
/** The room the pick chip needs right of and below the tip, in px: its width with a full hex, until it is measured, and
 * its height, plus the offset. */
const PICK_CHIP_ROOM = { x: 110, y: 40 }
/** How far right of and below the tip the pick chip stands, in px (its `--space-16` offset). */
const PICK_CHIP_OFFSET = 16
/** How far apart, in px, a swipe is sampled for beads: finer than the smallest bead on screen. */
const STROKE_SAMPLE_PX = 2

function isSameBead(a: GridPosition | undefined, b: GridPosition | undefined): boolean {
  return a?.row === b?.row && a?.column === b?.column && a?.layer === b?.layer
}

// A finger has no true hover: its "hover" arrives glued to a press or drag, flashing a preview of what a same-instant
// paint shows. Suppressed there (`responsive.md`, "no hover paint preview" for coarse pointers); a Pencil keeps its
// hover, a mouse was never touch.
function hoversFor(event: PointerEvent): boolean {
  return event.pointerType !== 'touch'
}

/** The Drawing surface's pointer and cursor (ticket 0619): it reads presses, drags, hover and the wheel (ticket 60:
 * pointer events, so mouse, touch and pen work alike) into bead positions and gestures, and picks the cursor, the bead
 * marker, the hovering Pencil's pointer and the pick chip that show for them. */
export function useSurfacePointer({ props, emit, root: rootEl, pickChipEl, size, surface, tableView, frameViewOf, marksShown, refuse: refusePress, underSheet }: SurfacePointerDeps) {
  /** Whether the chosen Tool moves the canvas right now: the Hand tool. */
  const handMoves = computed(() => props.tools.moves)
  /** Whether the pointer is the eyedropper (ticket 403): picking, unless the canvas is being moved (Hand, Space). */
  const eyedropperShown = computed(() => props.tools.picking && !props.tools.markerHidden && !handMoves.value)

  // The surface is one element, so the bead is worked out from the position (the Surface view's pointToBead), and only
  // a change of bead is news. Touch/pen keep implicit capture on the surface.
  const overBead = ref(false)
  /** Whether the pointer is over the Frame's margin with a tool that cannot place beads there. */
  const overRefusedMargin = ref(false)
  const dragging = ref(false)
  /** Whether the Selection's handles or inside are held (ticket 414). */
  const adjusting = ref(false)
  /** Whether a Frame gesture is in progress (a press that grabbed the Frame or drew a new one). */
  const framing = ref(false)
  /** The resize cursor over one of the Selection's handles, while the pointer hovers one. */
  const handleCursor = ref<string>()
  /** The Frame's handle under the pointer, or the one a drag holds: Edit Frame grows it (MarginSheet card, ticket 0657). */
  const hotHandle = ref<HandleId>()
  /** The Frame that handle belongs to (ticket 1220): only that Frame draws it grown. */
  const hotFrame = ref<FrameId>()
  /** The handle of a rectangle Selection or a Canvas Area under the pointer, or the one a drag holds: grown as the
   * Frame's is (ContextBar card, Area sheet, ticket 0807). */
  const hotAreaHandle = ref<HandleId>()
  /** Whether the last pointer was a finger: its Frame handles are the four larger corner ones. */
  const touchInput = ref(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
  let lastBead: GridPosition | undefined
  let lastPoint = { x: 0, y: 0 }
  /** Whether a Fill press was just refused (ticket 0715): the not-allowed pointer shows where it was, for a moment. */
  const fillRefused = ref(false)
  let fillRefusedTimer: ReturnType<typeof setTimeout> | undefined
  watch(() => props.fillRefusals, (now, before) => {
    if (now === undefined || now === before) return
    fillRefused.value = true
    clearTimeout(fillRefusedTimer)
    fillRefusedTimer = setTimeout(() => (fillRefused.value = false), REFUSED_PRESS_MS)
  })

  /** The tool's own pointer (ticket 542): not while the eyedropper, Space or a canvas move by another button
   * (the system's grab and grabbing) or the Frame's margin (not-allowed) has the pointer. Hand closes its hand while
   * it pans. */
  const toolCursor = computed(() => {
    const { tool, picking, markerHidden } = props.tools
    if (!tool || picking || markerHidden || overRefusedMargin.value || fillRefused.value) return undefined
    if (dragging.value && !handMoves.value) return undefined
    return toolPointer(tool, { color: props.previewColor, dragging: dragging.value })
  })

  /** The surface's cursor classes: the bead marker in place of the OS pointer, the eyedropper, the margin refused, and
   * the open and closed hand. */
  const surfaceClass = computed(() => {
    const { tool, picking, selects } = props.tools
    return {
      'project-surface--over-bead': overBead.value && !tool && !handMoves.value && !picking && !selects,
      'project-surface--picking': eyedropperShown.value,
      'project-surface--refused': (overRefusedMargin.value || fillRefused.value) && !handMoves.value,
      'project-surface--moving': handMoves.value,
      'project-surface--dragging': dragging.value,
    }
  })

  /** The CSS cursor that wins over the classes': the eyedropper, a handle's resize cursor, or the Tool pointer. */
  const cursorStyle = computed(() =>
    eyedropperShown.value ? { cursor: EYEDROPPER_CURSOR } : handleCursor.value ? { cursor: handleCursor.value } : toolCursor.value ? { cursor: toolCursor.value } : undefined,
  )

  /** Where a Pencil hovers (ticket 546), in client px, and whether it is the pointer that moves the canvas in the
   * input mode. None for a mouse, a finger or a Pencil in contact. */
  const penAt = ref<{ clientX: number; clientY: number; moves: boolean }>()

  /** The Tool pointer drawn for a hovering Pencil, which Safari shows no CSS cursor for: hot spot at the tip, nudged
   * `PEN_POINTER_NUDGE` up and left. Not where the CSS cursor is not the tool's (Set Frame, a handle, Space) or the tool
   * is refused (the Frame's margin, also when the canvas moves under a still Pencil). */
  const penPointer = computed(() => {
    const { tool, picking, markerHidden, settingFrame } = props.tools
    if (!penAt.value || settingFrame || markerHidden || handleCursor.value || refusesMargin(beadUnder(penAt.value)) || onRefusingSheet(pointInDrawing(penAt.value))) return undefined
    // The pointer that moves the canvas in the input mode shows the Hand, whatever the tool; the others their own.
    const image = penAt.value.moves ? toolPointerImage('hand')
      : eyedropperShown.value ? EYEDROPPER_IMAGE
      : tool && !picking ? toolPointerImage(tool, { color: props.previewColor })
      : undefined
    const point = pointOnScreen(penAt.value)
    return image && { url: image.url, x: point.x - image.hotSpot[0] - PEN_POINTER_NUDGE, y: point.y - image.hotSpot[1] - PEN_POINTER_NUDGE }
  })

  function placePen(event: PointerEvent): void {
    const hovering = event.pointerType === 'pen' && event.buttons === 0 && !dragging.value && !framing.value && !adjusting.value
    penAt.value = hovering ? { clientX: event.clientX, clientY: event.clientY, moves: movesCanvas(event) } : undefined
  }

  /** The pointers down on the surface now: the Selection bar returns when the last one lifts (ticket 415). */
  const activePointers = new Set<number>()
  let wheeling = false
  let wheelTimer: ReturnType<typeof setTimeout> | undefined

  function onPress(event: PointerEvent) {
    // The right button holds the Selection bar away only once its drag is a pan (ticket 1074).
    if (event.button === 2) return
    holdBarAway(event.pointerId)
  }

  function holdBarAway(pointerId: number) {
    const was = activePointers.size > 0
    activePointers.add(pointerId)
    if (!was) emit('pressing', true)
  }

  /** The wheel is a pan or pinch with no press to end it: it holds the bar away until it has been quiet for
   * WHEEL_IDLE_MS. */
  function noteWheel() {
    if (!wheeling && activePointers.size === 0) emit('pressing', true)
    wheeling = true
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => {
      wheeling = false
      if (activePointers.size === 0) emit('pressing', false)
    }, WHEEL_IDLE_MS)
  }

  function releasePointer(event?: PointerEvent) {
    if (activePointers.size === 0) return
    if (event) activePointers.delete(event.pointerId)
    else activePointers.clear()
    if (activePointers.size === 0 && !wheeling) emit('pressing', false)
  }

  /** Capture lost or the window blurred: no pointer is down any more, so the bar must not stay away (ticket 503). */
  function dropPressedPointers() {
    releasePointer()
  }

  /** A press ends wherever its pointer lifts or is cancelled, on the surface or not (a press that starts off the beads
   * or the Selection is not captured): the window hears it, so no path can leave the bar away (ticket 503). */
  function onWindowPointerEnd(event: PointerEvent) {
    releasePointer(event)
  }

  /** Whether finished rows show their normal color (ticket 352): while hovered by mouse/Pencil, or toggled by a tap.
   * View only, not saved or Undo. */
  const hovered = ref(false)
  const finishedRestored = ref(false)
  const showFinished = computed(() => hovered.value || finishedRestored.value)
  /** Where a mouse or a Pencil last was over the surface, so the hover can be asked again when the Project moves under
   * it. */
  let hoverPoint: Pick<PointerEvent, 'clientX' | 'clientY'> | undefined

  function hoversFinishedRow(bead: GridPosition | undefined): boolean {
    return bead !== undefined && finishedRowsOfFrames(props.project)(bead)
  }

  // Where the bead-shaped marker stands for the pointer (ticket 353), in px from the surface's top-left: over beads,
  // for a mouse or hovering pen (OS pointer hidden). None with a canvas-moving tool, while the Frame is set, or for a
  // finger (no hover).
  const markerAt = ref<{ x: number; y: number; layer: ViewLayer; screen: { x: number; y: number } }>()
  /** Whether the pointer last seen over the surface is one that draws and hovers: not a finger, not the one the input
   * mode keeps for moving the canvas. */
  let hoverDraws = false
  /** Whether that pointer is a hovering Pencil, whose marker stands off the tip so the hand does not cover it. */
  let hoverPen = false

  /** Puts the marker where the hovering pointer is, if it is over a bead it may place; asked again when the canvas
   * moves under a still pointer. */
  function placeMarker(): void {
    const bead = hoverPoint && hoverDraws && !dragging.value && !framing.value ? beadUnder(hoverPoint) : undefined
    if (!hoverPoint || !bead || refusesMargin(bead)) {
      markerAt.value = undefined
      return
    }
    const { x, y } = pointInDrawing(hoverPoint)
    const offset = hoverPen ? PEN_MARKER_OFFSET_PX : 0
    const side = props.handedness === 'left' ? 1 : -1
    const on = pointOnScreen(hoverPoint)
    // `screen` is where it stands on screen, for a Frame drawn on a drawing of its own to lay it there (ticket 1220).
    markerAt.value = { x: x + side * offset, y: y - offset, layer: layerAt(props.project, bead), screen: { x: on.x + side * offset, y: on.y - offset } }
  }

  /** Takes the marker away, and keeps it away until the pointer moves again. */
  function hideMarker(): void {
    hoverDraws = false
    markerAt.value = undefined
  }

  // What is under a still pointer changes when the canvas moves or zooms, or the weaver's row does (Undo, the Progress
  // bar).
  watch([() => props.project, () => props.zoom, () => props.scroll], () => {
    placeMarker()
    if (hoverPoint) {
      hovered.value = hoversFinishedRow(beadUnder(hoverPoint))
    }
  })

  function beadUnder(event: Pick<PointerEvent, 'clientX' | 'clientY'>): GridPosition | undefined {
    if (!rootEl.value || underSheet(pointOnScreen(event))) {
      return undefined
    }
    const point = pointInDrawing(event)
    // The Select tool marks out a rectangle of a Custom frame's cells on screen, between its beads too (ticket 0594).
    return (props.tools.selectsAnywhere ? surface.value.frameCellAt(point) : undefined) ?? surface.value.pointToHit(point)
  }

  /** The color chip beside the eyedropper (ticket 403): what a press would take, live over beads (ProjectSurface names
   * it); none over an empty cell or for a finger. */
  const pickChip = ref<{ x: number; y: number; hex: string; flipX: boolean; flipY: boolean }>()
  let pickChipRoom = PICK_CHIP_ROOM.x

  function placePickChip(event: PointerEvent, bead: GridPosition | undefined): void {
    const shown = eyedropperShown.value && bead && event.pointerType !== 'touch' && !movesCanvas(event)
    const hex = shown ? beadColorAt(props.project, bead.row, bead.column, bead.layer) : null
    if (!hex || !rootEl.value) {
      pickChip.value = undefined
      return
    }
    const { x, y } = pointOnScreen(event)
    // Near the right or bottom edge the chip goes to the other side of the tip instead of being cut off.
    pickChip.value = { x, y, hex, flipX: x > size.value.width - pickChipRoom, flipY: y > size.value.height - PICK_CHIP_ROOM.y }
  }

  // Once drawn with its text, the chip's own width decides the flip, before the frame is painted.
  watch(
    pickChip,
    (chip) => {
      const width = pickChipEl.value?.offsetWidth
      if (!chip || !width) return
      pickChipRoom = width + PICK_CHIP_OFFSET
      const flipX = chip.x > size.value.width - pickChipRoom
      if (flipX !== chip.flipX) pickChip.value = { ...chip, flipX }
    },
    { flush: 'post' },
  )

  // A zoom, scroll or end of the pick leaves the chip showing a bead that is no longer under the pointer.
  watch(
    () => [eyedropperShown.value, props.zoom, props.scroll.x, props.scroll.y],
    () => {
      pickChip.value = undefined
    },
  )

  /** Whether a Selecting tool is in hand and the bead lies in the margin, which a Selection cannot start in (ticket
   * 428). */
  function refusesSelectionStart(bead: GridPosition): boolean {
    if (!props.tools.selects) return false
    // A Frame whose kind offers no Selection refuses one as the margin does (a Custom frame, ticket 0592), and so does
    // any Frame in Mirror mode: it mirrors whole (ADR 0082).
    const layer = layerAt(props.project, bead)
    return inMargin(coversOf(props.project), bead) || (isFrameLayer(layer) && (props.tools.marksArea || !frameAllows(props.project, 'select', layer)))
  }

  function refusesMargin(bead: GridPosition | undefined): boolean {
    if (bead === undefined) return false
    if (refusesSelectionStart(bead)) return true
    return props.tools.blocksMargin && !mayPlace(props.project, bead)
  }

  /** Whether a refused press at a bead shows the margin's outline (ticket 276): one on the margin, or where a Selection
   * cannot start. A row marked done refuses too, but the not-allowed pointer alone says it (ticket 1264). */
  function flashesMargin(bead: GridPosition): boolean {
    return refusesSelectionStart(bead) || (props.tools.blocksMargin && inMargin(coversOf(props.project), bead))
  }

  /** A bead's row and column for an event, and its layer where it is a Frame's (its own row and column, which only the
   * layer names, ADR 0066), or where the position alone would name the other one. */
  function cellArguments(bead: GridPosition): [row: number, column: number, layer?: Layer] {
    const named = bead.layer
    return named && (isFrameLayer(named) || named !== layerAt(props.project, { row: bead.row, column: bead.column })) ? [bead.row, bead.column, named] : [bead.row, bead.column]
  }

  /** Whether this pointer is the one that moves the canvas in the input mode (ticket 325): Pen mode's finger and
   * mouse, Mouse mode's pen. */
  function movesCanvas(event: PointerEvent): boolean {
    return props.inputMode !== undefined && !pointerDraws(props.inputMode, event.pointerType)
  }

  /** A press that moves the canvas instead of drawing: the Hand tool (or Space), the middle button on any tool
   * (ticket 541), or the pointer the input mode keeps for moving. The right button's waits first (`rightPress`). */
  function startsDrag(event: PointerEvent): boolean {
    return handMoves.value || event.button === 1 || movesCanvas(event)
  }

  /** The right-button press in progress, under any tool (ticket 1074): where it went down, on screen, and what it is
   * so far by `pressBecomes`. It waits, then a drag is the middle button's pan and a click opens the Radial toolbox. */
  let rightPress: { id: number; x: number; y: number; is: CanvasPress } | undefined

  /** The drawing pointer's press while its hold is timed (ticket 1065), by `pressBecomes`: where and when (the event's
   * own time) it went down, and the hold's timer and frame. Once the hold has opened the ring it is `sliding`, then
   * `armed`, and no tool hears it; its moves are then measured from `opened`, where it was at the opening (1077). */
  let heldPress:
    | {
        id: number
        x: number
        y: number
        is: CanvasPress
        since: number
        timer: ReturnType<typeof setTimeout>
        frame?: number
        at: { x: number; y: number }
        opened?: { x: number; y: number }
      }
    | undefined

  /** Starts timing a press's hold; the hairline shows where. */
  function timeHold(event: PointerEvent): void {
    stopTimingHold()
    const at = { x: event.clientX, y: event.clientY }
    heldPress = { id: event.pointerId, ...at, is: 'held', since: event.timeStamp, timer: setTimeout(() => decideHoldAfterFrames(), CANVAS_HOLD_MS), at }
    emit('hold', { x: event.clientX, y: event.clientY })
  }

  function stopTimingHold(): void {
    clearTimeout(heldPress?.timer)
    if (heldPress?.frame !== undefined) cancelAnimationFrame(heldPress.frame)
  }

  /** A busy page runs the timer before it has heard the moves made meanwhile, so the hold is decided at a frame after
   * it: the second, as WebKit sends the moves it merged only once the one before them is handled (ticket 1267). */
  function decideHoldAfterFrames(frames = 2): void {
    if (!heldPress) return
    if (frames === 0 || typeof requestAnimationFrame !== 'function') return completeHold()
    heldPress.frame = requestAnimationFrame(() => decideHoldAfterFrames(frames - 1))
  }

  /** The held pointer's moves, each by its own place and time, those the browser merged into this one too (ticket
   * 1267). A slide is told where the pointer is now. */
  function hearHeldMove(event: PointerEvent): void {
    const merged = event.getCoalescedEvents?.() ?? []
    for (const move of merged.length > 0 ? merged : [event]) {
      const press = heldPress
      if (!press) return
      const movedFrom = (from: { x: number; y: number }) => Math.hypot(move.clientX - from.x, move.clientY - from.y)
      const heard = { type: 'move', moved: movedFrom(press), at: move.timeStamp - press.since } as const
      if (press.is === 'held' && pressBecomes(press.is, heard) === 'sliding') completeHold()
      press.at = { x: move.clientX, y: move.clientY }
      stepHold({ type: 'move', moved: movedFrom(press.opened ?? press) })
    }
    if (heldPress?.is === 'armed') emit('slide', heldPress.at)
  }

  /** What happened to the held press; once its hold is no longer timed the timer and the hairline go. */
  function stepHold(step: Exclude<CanvasPressStep, { type: 'down' }>): void {
    if (!heldPress) return
    const was = heldPress.is
    heldPress.is = pressBecomes(was, step)
    if (was === 'held' && heldPress.is !== 'held') {
      stopTimingHold()
      emit('hold')
    }
    if (heldPress.is === 'nothing') heldPress = undefined
  }

  /** The hold is up: what the press started is dropped here and above, and the ring opens where it was pressed. The
   * pointer, still down, stays captured (the slide, ticket 1077). */
  function completeHold(): void {
    // The ring would no longer open (the Canvas turned read-only meanwhile): the press goes on as it was.
    if (!props.holdOpens) return stepHold({ type: 'finger' })
    stepHold({ type: 'time', held: CANVAS_HOLD_MS })
    if (heldPress?.is !== 'sliding') return
    heldPointer = undefined
    stroke = undefined
    selectDrag = false
    dragging.value = false
    // An area held by its inside (ticket 1084) is let go here, so the lift is no release of it; above, its move is dropped.
    adjusting.value = false
    emit('drop-press')
    openToolbox(heldPress)
    heldPress.opened = heldPress.at
    if (!rootEl.value?.hasPointerCapture?.(heldPress.id)) rootEl.value?.setPointerCapture?.(heldPress.id)
  }
  watch(() => props.holdEnds, () => stepHold({ type: 'finger' }))

  /** What a press is as its button goes down, by `pressBecomes`. */
  function pressDown(event: PointerEvent): CanvasPress | undefined {
    return pressBecomes(undefined, { type: 'down', button: event.button, pointerType: event.pointerType, inputMode: props.inputMode })
  }

  /** Whether a press times a hold (ticket 1065): the drawing pointer's, where the ring would open. Not a second
   * finger's, nor the press Pick color from Canvas waits for, which takes its colour at once. */
  function timesHoldFor(event: PointerEvent, press: CanvasPress | undefined): boolean {
    return press === 'held' && !!props.holdOpens && !props.tools.picking && !(event.pointerType === 'touch' && !event.isPrimary)
  }

  /** The press the ring opens on, on this surface (ticket 1147): the right button's, or the drawing pointer's whose hold
   * is timed. While the ring is open the overlay lets this one press through to here, which moves the ring to it. */
  function opensToolbox(event: PointerEvent): boolean {
    if (!(event.target instanceof Node) || !rootEl.value?.contains(event.target)) return false
    const press = pressDown(event)
    return press === 'waits' || timesHoldFor(event, press)
  }

  /** The bead a pointer is over, none under the expanded sheet's paper. */
  function beadUnderPointer(event: Pick<PointerEvent, 'clientX' | 'clientY'>): GridPosition | undefined {
    return underSheet(pointOnScreen(event)) ? undefined : surface.value.pointToHit(pointInDrawing(event))
  }

  /** Asks for the Radial toolbox at a point on screen, on the bead position under it whatever the tool. */
  function openToolbox(at: { x: number; y: number }): void {
    const hit = beadUnderPointer({ clientX: at.x, clientY: at.y })
    const [row, column, layer] = hit ? cellArguments(hit) : []
    emit('open-toolbox', { x: at.x, y: at.y }, ...(row === undefined || column === undefined ? [] : [{ row, column, ...(layer ? { layer } : {}) }]))
  }

  /** The canvas follows the pointer from `from` (on screen) until the press ends; the hover and the marker go. */
  function startPan(from: { x: number; y: number }): void {
    dragging.value = true
    lastPoint = { x: from.x, y: from.y }
    lastBead = undefined
    overBead.value = false
    overRefusedMargin.value = false
    hideMarker()
  }

  /** The point of the viewport a pointer is at, in the surface's own px from its top-left corner (ticket 1071: the
   * Homepage draws its demo larger with CSS zoom). */
  function pointOnScreen(event: Pick<PointerEvent, 'clientX' | 'clientY'>): { x: number; y: number } {
    return ownPoint(rootEl.value, event)
  }

  /** The point of the drawing a pointer is at: on screen, turned back by the Table turn (ticket 0672). */
  function pointInDrawing(event: Pick<PointerEvent, 'clientX' | 'clientY'>): { x: number; y: number } {
    return tableView.value.toDrawn(pointOnScreen(event))
  }

  /** Whether the Project has a Frame to press on. */
  const hasFrame = () => framesOf(props.project).length > 0

  /** The layer whose geometry a held press is measured in (ticket 492): the Frame's for its resize handles and a
   * Selection on it, the Canvas's for the Move handle and anything else. */
  let gestureLayer: ViewLayer = 'canvas'

  /** The bead position nearest a pointer, wherever it is: dragging needs one even between beads. In the layer's own count. */
  function cellNear(event: PointerEvent, layer: ViewLayer = gestureLayer): GridPosition {
    return surface.value.pointToCell(pointInDrawing(event), layer)
  }

  /** The point of the Table a point of the drawing lies over, in mm: where the Move handle carries a Frame to (spec 1234). */
  function tableAt(point: { x: number; y: number }): TablePoint {
    const grid = surface.value.pointToGrid(point)
    return tablePointOfCanvas(props.project, { x: grid.x / CELL_SIZE_PX, y: grid.y / CELL_SIZE_PX })
  }

  /** Whether the Mirror's Canvas Area's handles take a press (no Selection holds them): under any tool that draws, so
   * a Paint or Fill press on one moves the Area, places no bead. Inside it is the tool's, but in Mirror mode (Select)
   * the whole Area grabs (ADR 0082). */
  const areaGrab = computed(() => {
    const { moves, picking, settingFrame } = props.tools
    return !props.selection && props.mirror?.place?.layer === 'canvas' && !moves && !picking && !settingFrame
  })

  /** What the handles grab: the Selection, or else the Mirror's Canvas Area. */
  const grabbed = computed<Selection | undefined>(() => {
    if (props.selection || !areaGrab.value || props.mirror?.place?.layer !== 'canvas') return props.selection
    const { row, column, rows, columns } = props.mirror.place.area
    return { top: row, left: column, rows, columns, layer: 'canvas' }
  })

  /** Whether the held handles are the Mirror's Area's, outside Mirror mode: only its handles take a press. */
  const areaHandlesOnly = computed(() => areaGrab.value && !props.tools.marksArea)

  // A Selection cleared or an Area closed takes its hot corner with it, so the next one starts plain.
  watch(() => grabbed.value === undefined, (gone) => {
    if (gone) hotAreaHandle.value = undefined
  })

  /** Whether the pointer is on one of the beads of the Piece the Piece tool selected: a press there drags the Piece
   * with its beads, as its bar's move grip does. Under Select a press on it marks out a new Selection instead. */
  function onHeldPiece(event: Pick<PointerEvent, 'clientX' | 'clientY'>, held: Selection): boolean {
    if (!held.cells || props.tools.tool !== 'piece') return false
    const bead = beadUnder(event)
    if (!bead || (bead.layer ?? layerAt(props.project, bead)) !== selectionLayer(held)) return false
    return selectionMask(held)?.(bead.row, bead.column) === true
  }

  /** The layer a Selection acts on, for measuring a press on its handles. */
  function selectionViewLayer(): ViewLayer {
    return grabbed.value ? selectionLayer(grabbed.value) : 'canvas'
  }

  /** What a press grabs of the Frame's chrome (ticket 452): a resize handle, only while edit is on; nothing otherwise,
   * so the tool gets the press. The Move handle's own press comes through `pressMoveHandle`. */
  function framePress(event: PointerEvent, touch = touchInput.value): { target: FramePress; frame: FrameId } | undefined {
    if (!props.tools.settingFrame) return undefined
    // Each Frame being set takes a press on its own handles (ticket 1220).
    for (const frame of props.settingFrames ?? [firstFrameId(props.project)]) {
      const { view, point, rotation } = frameHandlesAt(event, frame)
      const target = framePressAt(frameById(props.project, frame), view, rotation, point, touch)
      if (target.kind === 'handle') return { target, frame }
    }
    return undefined
  }

  /** Where the Frame's handles stand and a pointer is among them: on the Frame's own surface where it is drawn otherwise
   * than the Canvas (ticket 1188), the point turned onto that drawing by its own lean; else on the Canvas's. */
  function frameHandlesAt(event: Pick<PointerEvent, 'clientX' | 'clientY'>, frame: FrameId): { view: SurfaceView; point: { x: number; y: number }; rotation: Rotation } {
    const own = frameViewOf?.(frame)
    if (own) return { view: own.surface, point: tableView.value.toDrawn(pointOnScreen(event)), rotation: own.rotation }
    return { view: surface.value, point: pointInDrawing(event), rotation: quarterTurnOf(props.project) }
  }

  /** The Frame's handle under a pointer, as `frameHandlesAt` finds the handles. */
  function frameHandleUnder(event: Pick<PointerEvent, 'clientX' | 'clientY'>, touch: boolean, frame: FrameId): HandleId | undefined {
    const { view, point } = frameHandlesAt(event, frame)
    return frameHandleIdAt(frameById(props.project, frame), view, point, touch)
  }

  /** Whether a point of the drawing is on a margin sheet that refuses the tool there (ticket 1188): the sheet of a Frame
   * drawn on its own surface, at any angle, as the keep-out margin refuses beside a Frame on the Canvas's grid. */
  function onRefusingSheet(point: { x: number; y: number }): boolean {
    return (props.tools.blocksMargin || props.tools.selects) && surface.value.onMarginSheet(point)
  }

  /** A Select drag in progress (ticket 505): every move reports the nearest bead position, over a bead or not, in the
   * geometry of the layer it began on. */
  let selectDrag = false
  let selectLayer: ViewLayer = 'canvas'

  /** How far the middle of the bead a Frame drag was pressed on is from the press, in viewport pixels (ticket 0977):
   * a resize drag reads its beads from there, so an edge moves once the pointer has gone half a bead, not as soon as a
   * press on the line between two beads wobbles across it. Nothing for the Move handle. */
  let frameGrip = { x: 0, y: 0 }

  /** The bead position a move was pressed on (a Selection's, or the Frame's by its Move handle), where the press was
   * in grid space, and whether it goes by whole stagger cycles, as a Piece does (ticket 1150): the move is as far as
   * the pointer has gone, so it keeps its line across staggered columns or rows. None while a handle resizes. */
  let carryGrip: { from: GridPosition; pressed: { x: number; y: number }; byCycles: boolean } | undefined

  /** Begins a move at the press, by whole stagger cycles for a Piece's shape; returns the position pressed. */
  function beginCarry(event: PointerEvent, byCycles = false): GridPosition {
    const from = cellNear(event, gestureLayer)
    carryGrip = { from, pressed: surface.value.pointToGrid(pointInDrawing(event)), byCycles }
    return from
  }

  /** Reports the cell at `point` to whichever drag is held: a Frame's, a Selection's adjust or a Select drag. */
  function followHeldDrag(point: { x: number; y: number }): void {
    const carried = carryGrip && surface.value.carriedCell(carryGrip.from, carryGrip.pressed, point, gestureLayer, carryGrip.byCycles)
    if (framing.value) emit('frame-drag', surface.value.pointToCell({ x: point.x + frameGrip.x, y: point.y + frameGrip.y }, gestureLayer), tableAt(point))
    else if (adjusting.value) emit('selection-drag', carried ?? surface.value.pointToCell(point, gestureLayer))
    else if (selectDrag) {
      const near = surface.value.pointToCell(point, selectLayer)
      emit('cell-primary-move', near.row, near.column)
    }
  }

  /** Whether a pointer is a finger or a Pencil: on a tablet it cannot go past the canvas box's edge, the glass's
   * (ticket 0805). */
  function onGlass(pointerType: string): boolean {
    return pointerType === 'touch' || pointerType === 'pen'
  }

  /** A Select drag by a finger or a Pencil that ended at the edge of the glass (ticket 0805): iPadOS ends a touch that
   * slides onto the bezel, and one sliding back on is a new press, which would land inside the Selection and move it.
   * A press of the same pointer kind at the same edge soon after picks the drag back up instead. */
  let offTheGlass: { kind: SelectionDragKind; pointerType: string; edges: FrameEdge[]; at: number; layer: ViewLayer; selection: Selection } | undefined
  /** Whether the Selection press in progress grabbed a handle: a resize, which can be picked back up. */
  let resizing = false
  /** The Selection when the press in progress began: a drag that leaves it as it was made nothing (a stamp in paste
   * mode, a refused one) and is not picked back up. */
  let selectionAtPress: Selection | undefined

  /** The edges of the canvas box a point is within `px` of. */
  function edgesNear(event: Pick<PointerEvent, 'clientX' | 'clientY'>, px: number): FrameEdge[] {
    const { x, y } = pointOnScreen(event)
    const { width, height } = size.value
    const distances: Record<FrameEdge, number> = { left: x, top: y, right: width - x, bottom: height - y }
    return (Object.keys(distances) as FrameEdge[]).filter((edge) => distances[edge] <= px)
  }

  /** Notes a Select drag ending where the finger left the glass; anything else forgets one. */
  function noteOffTheGlass(): void {
    const kind: SelectionDragKind | undefined = selectDrag ? 'mark' : adjusting.value && resizing ? 'resize' : undefined
    const edges = heldPointer && onGlass(heldPointer.pointerType) ? edgesNear(heldPointer, OFF_THE_GLASS_PX) : []
    offTheGlass =
      kind && heldPointer && edges.length > 0 && props.selection && props.selection !== selectionAtPress
        ? { kind, pointerType: heldPointer.pointerType, edges, at: performance.now(), layer: kind === 'mark' ? selectLayer : gestureLayer, selection: props.selection }
        : undefined
  }

  /** Picks the drag that slid off the glass back up, if this press is its finger coming back; returns whether it did. */
  function resumeOffTheGlass(event: PointerEvent): boolean {
    const left = offTheGlass
    offTheGlass = undefined
    const back =
      left !== undefined &&
      event.button === 0 &&
      event.isPrimary &&
      event.pointerType === left.pointerType &&
      performance.now() - left.at <= BACK_ON_THE_GLASS_MS &&
      props.selection === left.selection &&
      props.tools.selects &&
      (left.kind === 'resize' || props.tools.selectsAnywhere) &&
      !startsDrag(event) &&
      edgesNear(event, BACK_ON_THE_GLASS_PX).some((edge) => left.edges.includes(edge))
    if (!back) return false
    if (left.kind === 'mark') {
      selectDrag = true
      selectLayer = left.layer
    } else {
      adjusting.value = true
      resizing = true
      carryGrip = undefined
      gestureLayer = left.layer
    }
    hideMarker()
    rootEl.value?.setPointerCapture?.(event.pointerId)
    emit('selection-resume', left.kind)
    dragTo(event)
    event.preventDefault()
    return true
  }

  /** While a Frame or a Selection is dragged with the pointer at the edge (ticket 0660), the view scrolls toward it
   * each frame and the drag follows (the pointer is still, so no move event would say so). */
  let heldPointer: Pick<PointerEvent, 'clientX' | 'clientY' | 'pointerType'> | undefined
  let edgeScrollFrame = 0
  function edgeScrollTick(): void {
    edgeScrollFrame = 0
    if (!framing.value && !adjusting.value && !selectDrag) {
      heldPointer = undefined
      return
    }
    if (!heldPointer) return
    const point = pointInDrawing(heldPointer)
    const { dx, dy } = edgeScrollStep(pointOnScreen(heldPointer), size.value, onGlass(heldPointer.pointerType))
    if (dx !== 0 || dy !== 0) {
      emit('carry', -dx, -dy)
      // After the parent has applied the pan, so the cell under the still pointer is the new one.
      void nextTick(() => followHeldDrag(point))
    }
    edgeScrollFrame = requestAnimationFrame(edgeScrollTick)
  }

  /** Moves a held drag to the pointer and keeps the edge scroll following it, starting the frame loop if it isn't
   * running. */
  function dragTo(event: Pick<PointerEvent, 'clientX' | 'clientY' | 'pointerType'>): void {
    heldPointer = { clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType }
    if (!edgeScrollFrame && typeof requestAnimationFrame === 'function') edgeScrollFrame = requestAnimationFrame(edgeScrollTick)
    followHeldDrag(pointInDrawing(event))
  }

  /** A press on the Move handle's button over the canvas (ticket 455): the same grab as a press on the handle itself. */
  function pressMoveHandle(event: PointerEvent, frame: FrameId): void {
    if (!frameById(props.project, frame) || event.button !== 0) return
    touchInput.value = event.pointerType === 'touch'
    onPress(event)
    framing.value = true
    hideMarker()
    rootEl.value?.setPointerCapture?.(event.pointerId)
    gestureLayer = frame
    carryGrip = undefined
    frameGrip = { x: 0, y: 0 }
    emit('frame-press', { kind: 'move' }, cellNear(event), frame, tableAt(pointInDrawing(event)))
    event.preventDefault()
  }

  /** A press on the move grip of an area's bar (ticket 0808): the drag a press inside the area starts, whatever
   * the tool, with no tap at its end. A Piece's shape has the grip too, and its beads go with it (ticket 1013). */
  function pressAreaGrip(event: PointerEvent, area: SheetArea): void {
    const place = props.mirror?.place
    const layer = area === 'selection' ? props.selection && selectionLayer(props.selection) : place?.layer === 'canvas' && 'canvas'
    if (!layer || event.button !== 0) return
    touchInput.value = event.pointerType === 'touch'
    onPress(event)
    adjusting.value = true
    resizing = false
    selectionAtPress = props.selection
    hideMarker()
    rootEl.value?.setPointerCapture?.(event.pointerId)
    gestureLayer = layer
    emit('selection-press', { kind: 'inside' }, beginCarry(event, area === 'selection' && !!props.selection?.cells), area)
    event.preventDefault()
  }

  /** The press-to-release stroke (ticket 504): holes and empty background neither end it nor need a bead to resume. */
  let stroke: { from: { x: number; y: number }; last: GridPosition | undefined } | undefined

  function onPointerDown(event: PointerEvent): void {
    penAt.value = undefined
    touchInput.value = event.pointerType === 'touch'
    // A pinch moves the view itself: the edge scroll stops following the first finger.
    if (event.pointerType === 'touch' && !event.isPrimary) {
      heldPointer = undefined
      stepHold({ type: 'finger' })
    }
    if (hasFrame() && event.pointerType === 'touch' && !event.isPrimary) {
      // A second finger is a pinch (usePinchPan): whatever the first was dragging is let go, uncommitted.
      if (framing.value) {
        framing.value = false
        emit('frame-cancel')
      }
      return
    }
    // The right button's press waits to be a pan or a click (ticket 1074): no tool or handle gets it.
    const press = pressDown(event)
    // With the ring open, the press it opens on moves it (ticket 1147): the ring closes now and opens again where a right
    // click lifts or a hold is up. A held press is then only timed: no tool or handle hears it, so a tap draws nothing.
    if (props.toolboxOpen && opensToolbox(event)) {
      emit('close-toolbox')
      if (press === 'held') {
        timeHold(event)
        rootEl.value?.setPointerCapture?.(event.pointerId)
        event.preventDefault()
        return
      }
    }
    if (press === 'waits') {
      rightPress = { id: event.pointerId, x: event.clientX, y: event.clientY, is: press }
      rootEl.value?.setPointerCapture?.(event.pointerId)
      event.preventDefault()
      return
    }
    if (resumeOffTheGlass(event)) return
    selectionAtPress = props.selection
    if (hasFrame() && !startsDrag(event) && event.button === 0) {
      const grabbed = framePress(event)
      if (grabbed) {
        const { target, frame } = grabbed
        framing.value = true
        hotHandle.value = frameHandleUnder(event, touchInput.value, frame)
        hotFrame.value = frame
        hideMarker()
        rootEl.value?.setPointerCapture?.(event.pointerId)
        gestureLayer = frame
        carryGrip = undefined
        const pressed = cellNear(event, gestureLayer)
        const point = pointInDrawing(event)
        const middle = surface.value.beadToPoint(pressed, gestureLayer)
        frameGrip = { x: middle.x - point.x, y: middle.y - point.y }
        emit('frame-press', target, pressed, frame, tableAt(point))
        event.preventDefault()
        return
      }
    }
    const timesHold = timesHoldFor(event, press)
    const held = grabbed.value
    if ((props.tools.selects || areaGrab.value) && held && event.button === 0 && !(event.pointerType === 'touch' && !event.isPrimary) && !startsDrag(event)) {
      // A Selection too small for handles (ticket 435) has none to grab: a press inside it only moves it. A shape
      // (ticket 547) has no handles: only a Piece-tool press on one of its beads grabs it.
      const box = surface.value.beadBox(selectionFrame(held), selectionViewLayer())
      const point = pointInDrawing(event)
      const found: FramePress = held.cells
        ? { kind: onHeldPiece(event, held) ? 'inside' : 'outside' }
        : selectionHasHandles(held)
          ? areaPressAt(box, quarterTurnOf(props.project), point, touchInput.value, AREA_SHEET_OUTSET)
          : { kind: pointInBox(box, point) ? 'inside' : 'outside' }
      const target: FramePress = areaHandlesOnly.value && found.kind !== 'handle' ? { kind: 'outside' } : found
      if (target.kind !== 'outside') {
        adjusting.value = true
        resizing = target.kind === 'handle'
        hotAreaHandle.value = resizing ? handleIdAt(box, point, touchInput.value, AREA_SHEET_OUTSET) : undefined
        hideMarker()
        rootEl.value?.setPointerCapture?.(event.pointerId)
        gestureLayer = selectionViewLayer()
        carryGrip = undefined
        const pressed = resizing ? cellNear(event) : beginCarry(event, !!held.cells)
        emit('selection-press', target, pressed, ...(areaHandlesOnly.value ? ['mirror' as const] : []))
        // A handle's press is the handle's and is never timed; the inside's is, while its move starts (ticket 1084).
        if (target.kind === 'inside' && timesHold) timeHold(event)
        event.preventDefault()
        return
      }
    }
    // No handle took the press: the drawing pointer's hold is timed while its tool starts (ticket 1065).
    if (timesHold) timeHold(event)
    if (startsDrag(event)) {
      startPan({ x: event.clientX, y: event.clientY })
      rootEl.value?.setPointerCapture?.(event.pointerId)
      event.preventDefault()
      return
    }

    // A press on the expanded sheet's paper reaches no bead under it, the nearest one neither (ticket 1259).
    if (underSheet(pointOnScreen(event))) {
      lastBead = undefined
      return
    }

    // A ruler number is display-only (ticket 447): the press goes to the active tool at that spot.
    const bead = beadUnder(event)
    overBead.value = bead !== undefined
    const offShape = !bead && (surface.value.offShapeAt(pointInDrawing(event)) || onRefusingSheet(pointInDrawing(event)))
    overRefusedMargin.value = refusesMargin(bead) || offShape
    // A Custom frame's Seams and Off-shape hold no bead (ticket 0592): a press there is refused, as on the margin, and
    // so is one on the margin sheet of a Frame off the Canvas's grid (ticket 1188).
    if (offShape) {
      lastBead = undefined
      if (event.button === 0) refusePress()
      return
    }
    if (!bead) {
      lastBead = undefined
      // A press on empty background still opens the stroke (ticket 504); Fill lands on the nearest bead instead.
      if (event.button === 0) {
        if (props.tools.nearestOnPress || props.tools.selectsAnywhere) {
          const near = cellNear(event, 'canvas')
          if (props.tools.selectsAnywhere) {
            selectDrag = true
            selectLayer = 'canvas'
            rootEl.value?.setPointerCapture?.(event.pointerId)
          }
          emit('cell-primary-down', near.row, near.column)
        } else {
          stroke = { from: pointInDrawing(event), last: undefined }
        }
      }
      return
    }
    if (event.button === 0) {
      stroke = { from: pointInDrawing(event), last: bead }
    }
    // A press also lands where the pasted block under the pointer goes (the preview cells). A Fill's preview is its
    // region, already clear of the margin (ticket 1153), so its maybe thousands of beads are not asked again.
    const previewed = props.tools.tool === 'fill' ? [] : (props.previewCells ?? [])
    const pasted = [...previewed, ...(props.previewStamp ? stampCells(props.previewStamp) : [])]
    if (event.button === 0 && (refusesMargin(bead) || pasted.some((cell) => refusesMargin(cell)))) {
      if ([bead, ...pasted].some(flashesMargin)) refusePress()
      if (refusesSelectionStart(bead)) return
    }

    // A touch has not been over the bead before it lands on it: the hover comes first, as the bead's pointerenter did.
    if (!isSameBead(bead, lastBead)) {
      lastBead = bead
      if (hoversFor(event)) emit('cell-hover', ...cellArguments(bead))
    }

    if (event.button === 0) {
      // A press that starts a Selection is captured, so its release is delivered even off the canvas (ticket 503).
      if (props.tools.selects) rootEl.value?.setPointerCapture?.(event.pointerId)
      selectDrag = props.tools.selectsAnywhere
      selectLayer = bead.layer ?? 'canvas'
      // A press on a finished row never draws (the lock), and, while its dimming shows, toggles the finished rows
      // between dimmed and normal.
      if (marksShown.value && finishedRowsOfFrames(props.project)(bead) && !(event.pointerType === 'touch' && !event.isPrimary)) {
        finishedRestored.value = !finishedRestored.value
      }
      emit('cell-primary-down', ...cellArguments(bead))
    }
  }

  // Reports the hover for the preview, plus a drag move when the primary button is held, which continues a paint/fill
  // stroke (ticket 24). `buttons` is 1 for touch/pen in contact, so one branch covers all three input kinds.
  function onPointerMove(event: PointerEvent): void {
    placePen(event)
    if (rightPress?.is === 'waits' && event.pointerId === rightPress.id) {
      rightPress.is = pressBecomes(rightPress.is, { type: 'move', moved: Math.hypot(event.clientX - rightPress.x, event.clientY - rightPress.y) })
      // The pan starts from where the button went down, so the bead pressed stays under the pointer.
      if (rightPress.is === 'pan') {
        holdBarAway(rightPress.id)
        startPan(rightPress)
      }
    }
    if (event.pointerId === heldPress?.id) {
      hearHeldMove(event)
      // The ring is open under a pointer still down: its moves are not the tool's but the slide's, once armed.
      if (heldPress?.opened) return
    }
    if (adjusting.value) {
      dragTo(event)
      return
    }
    const held = grabbed.value
    if ((props.tools.selects || areaGrab.value) && held && event.pointerType !== 'touch' && selectionHasHandles(held)) {
      const id = handleIdAt(surface.value.beadBox(selectionFrame(held), selectionViewLayer()), pointInDrawing(event), false, AREA_SHEET_OUTSET)
      hotAreaHandle.value = id
      handleCursor.value = id ? HANDLE_CURSORS[id] : undefined
    } else if (held && event.pointerType === 'mouse' && onHeldPiece(event, held)) {
      // A mouse only: a hovering Pencil keeps the Piece tool's drawn pointer, which a CSS cursor would hide.
      hotAreaHandle.value = undefined
      handleCursor.value = 'grab'
    } else if (hasFrame() && event.pointerType !== 'touch' && !framing.value) {
      hotAreaHandle.value = undefined
      const grabbed = framePress(event)
      hotHandle.value = grabbed && frameHandleUnder(event, false, grabbed.frame)
      hotFrame.value = hotHandle.value ? grabbed?.frame : undefined
      handleCursor.value = hotHandle.value ? HANDLE_CURSORS[hotHandle.value] : undefined
    } else {
      hotAreaHandle.value = undefined
      handleCursor.value = undefined
    }
    if (framing.value) {
      dragTo(event)
      return
    }
    if (dragging.value) {
      emit('pan', ownLength(rootEl.value, event.clientX - lastPoint.x), ownLength(rootEl.value, event.clientY - lastPoint.y))
      lastPoint = { x: event.clientX, y: event.clientY }
      return
    }
    // A finger has no true hover: only a mouse or a Pencil restores the finished rows, and only by being over one of
    // them.
    const bead = beadUnder(event)
    hoverPoint = event.pointerType === 'touch' ? undefined : { clientX: event.clientX, clientY: event.clientY }
    hovered.value = hoverPoint !== undefined && hoversFinishedRow(bead)
    hoverDraws = hoversFor(event) && !movesCanvas(event)
    hoverPen = event.pointerType === 'pen'
    // The Hand tool never hovers: it changes no bead, so there is nothing to preview. Nor does the pointer that only
    // moves the canvas.
    if (handMoves.value || movesCanvas(event)) {
      overBead.value = false
      overRefusedMargin.value = false
      hideMarker()
      return
    }

    overBead.value = bead !== undefined
    overRefusedMargin.value = refusesMargin(bead) || (!bead && (surface.value.offShapeAt(pointInDrawing(event)) || onRefusingSheet(pointInDrawing(event))))
    placeMarker()
    placePickChip(event, bead)
    if (selectDrag && event.buttons & 1) {
      dragTo(event)
      return
    }
    selectDrag = false
    continueStroke(event)
    if (isSameBead(bead, lastBead)) {
      return
    }
    lastBead = bead
    if (!bead) {
      return
    }

    if (hoversFor(event)) emit('cell-hover', ...cellArguments(bead))
  }

  /** Reports every bead on the straight line from the stroke's last sample to the pointer, found in position space,
   * all in one report (ticket 0674). */
  function continueStroke(event: PointerEvent): void {
    if (!stroke) return
    if (!(event.buttons & 1)) {
      stroke = undefined
      return
    }
    const to = pointInDrawing(event)
    const { x, y } = stroke.from
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - x, to.y - y) / STROKE_SAMPLE_PX))
    const crossed: GridPosition[] = []
    for (let step = 1; step <= steps; step++) {
      const sample = { x: x + ((to.x - x) * step) / steps, y: y + ((to.y - y) * step) / steps }
      // The expanded sheet is level, so a point of its drawing is the same point on screen.
      const bead = underSheet(sample) ? undefined : surface.value.pointToHit(sample)
      if (!bead || isSameBead(bead, stroke.last)) continue
      const first = stroke.last === undefined
      stroke.last = bead
      if (first) emit('cell-primary-down', ...cellArguments(bead))
      else {
        const [row, column, layer] = cellArguments(bead)
        crossed.push(layer ? { row, column, layer } : { row, column })
      }
    }
    stroke.from = to
    if (crossed.length > 0) emit('cells-primary-move', crossed)
  }

  function onPointerEnd(event?: PointerEvent): void {
    // A lift made after the hold was up, heard before the frame that would have decided it (ticket 1267).
    if (event?.type === 'pointerup' && heldPress?.is === 'held' && event.pointerId === heldPress.id) {
      if (pressBecomes('held', { type: 'time', held: event.timeStamp - heldPress.since }) === 'sliding') completeHold()
    }
    if (selectDrag || adjusting.value) noteOffTheGlass()
    if (!event || event.pointerId === rightPress?.id) {
      // A right click (lifted while it waited) opens the Radial toolbox where it was pressed (ticket 1064).
      if (event?.type === 'pointerup' && rightPress && pressBecomes(rightPress.is, { type: 'lift' }) === 'ring') openToolbox(rightPress)
      rightPress = undefined
    }
    // Capturing the sliding pointer takes it from the element it went down on: that loss is not its lift.
    const recaptured = event?.type === 'lostpointercapture' && !!heldPress?.opened
    if (!event || (event.pointerId === heldPress?.id && !recaptured)) {
      // An armed lift lands on the ring, which says what it picks (ticket 1077); cancelled, it only ends the slide.
      if (heldPress?.is === 'armed' && event?.type === 'pointerup') emit('slide-lift', { x: event.clientX, y: event.clientY })
      else if (heldPress?.is === 'armed') emit('slide')
      stepHold({ type: 'lift' })
    }
    heldPointer = undefined
    resizing = false
    carryGrip = undefined
    stroke = undefined
    selectDrag = false
    releasePointer(event)
    dragging.value = false
    if (adjusting.value) {
      adjusting.value = false
      // A finger has no hover to keep a handle hot once it lifts.
      if (event?.pointerType === 'touch') hotAreaHandle.value = undefined
      emit('selection-release')
    }
    if (framing.value) {
      framing.value = false
      // A finger has no hover to keep a handle hot once it lifts.
      if (event?.pointerType === 'touch') hotHandle.value = undefined
      emit('frame-release')
    }
  }

  /** A cancelled pointer is a pen gone out of range or a gesture taken over: it has no marker to show. */
  function onPointerCancel(): void {
    penAt.value = undefined
    hotAreaHandle.value = undefined
    onPointerEnd()
    hideMarker()
  }

  function onPointerLeave(): void {
    penAt.value = undefined
    if (!framing.value) hotHandle.value = undefined
    if (!adjusting.value) hotAreaHandle.value = undefined
    hovered.value = false
    hoverPoint = undefined
    lastBead = undefined
    overBead.value = false
    overRefusedMargin.value = false
    pickChip.value = undefined
    hideMarker()
    emit('hover-end')
  }

  /** The wheel's distance in px whichever unit the device reports it in. */
  function wheelPx(delta: number, mode: number): number {
    return mode === 1 ? delta * 16 : mode === 2 ? delta * size.value.height : delta
  }

  /** Ctrl/⌘ + wheel zooms (a trackpad's pinch arrives the same way); the wheel on its own moves the canvas, Shift
   * turning a vertical wheel sideways. */
  function onWheel(event: WheelEvent): void {
    event.preventDefault()
    noteWheel()
    const dx = wheelPx(event.deltaX, event.deltaMode)
    const dy = wheelPx(event.deltaY, event.deltaMode)
    if (event.ctrlKey || event.metaKey) {
      const step = Math.max(-30, Math.min(30, dy))
      emit('zoom-by', Math.exp(-step * 0.01), pointOnScreen(event))
      return
    }
    const sideways = event.shiftKey && dx === 0
    // A wheel in px moves the drawing as far on screen; one in lines or pages, by the surface's own lines or pages.
    const own = (delta: number) => (event.deltaMode === 0 ? ownLength(rootEl.value, delta) : delta)
    emit('scroll', own(sideways ? dy : dx), own(sideways ? 0 : dy))
  }

  onMounted(() => {
    window.addEventListener('blur', dropPressedPointers)
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerEnd)
  })

  onBeforeUnmount(() => {
    clearTimeout(fillRefusedTimer)
    clearTimeout(wheelTimer)
    stopTimingHold()
    if (edgeScrollFrame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(edgeScrollFrame)
    window.removeEventListener('blur', dropPressedPointers)
    window.removeEventListener('pointerup', onWindowPointerEnd)
    window.removeEventListener('pointercancel', onWindowPointerEnd)
  })

  return {
    /** The root's handlers, bound by the template. */
    handlers: { onPress, onPointerDown, onPointerMove, onPointerEnd, onPointerCancel, onPointerLeave, onWheel },
    surfaceClass,
    cursorStyle,
    penPointer,
    pickChip,
    markerAt,
    framing,
    touchInput,
    hotHandle,
    hotFrame,
    hotAreaHandle,
    showFinished,
    pressMoveHandle,
    pressAreaGrip,
    opensToolbox,
  }
}
