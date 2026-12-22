import { ref, watch, type Ref } from 'vue'
import type { Rect } from '../../domain/canvas'
import { fillBlanks } from '../../domain/fillBlanks'
import type { FrameId, GridPosition } from '../../domain/grid'
import { frameOf } from '../../domain/layerRecord'
import type { Layer } from '../../domain/layers'
import { selectionFrame } from '../../domain/selection'
import type { Tool } from '../../domain/tool'
import type { FramePress } from '../../rendering/frameHandles'
import type { FlowDeps } from '../shell/flowDeps'
import type { SheetArea } from './selectionBarPlacement'
import type { MirrorFlow } from './useMirrorFlow'
import type { SelectionGesture } from './useSelectionGesture'

/** The panel whose Select a frame armed the framing drag. */
type FramingFrom = 'frame' | 'export'

/** The rows and columns an arrow moves an area by. */
const ARROW_STEPS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

export interface SelectModesDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'showToast'> {
  dismissToast: (id: string) => void
  announce: (message: string) => void
  touch: Readonly<Ref<boolean>>
  gesture: SelectionGesture
  mirror: MirrorFlow
  activeTool: Readonly<Ref<Tool>>
  /** Lights a tool and nothing else; `onSelectTool` is what a maker's pick of one goes through. */
  selectTool: (tool: Tool) => void
  endColorPick: () => void
  undo: () => void
  rotateSelection: () => void
  /** Makes a Frame of the rectangle; it may be refused. */
  setFrame: (frame: Rect) => void
  openExport: () => void
}

/** What happens between the Select tool's modes: marking out a Selection, Mirror mode (ADR 0082), framing (the next
 * Selection becomes a Frame) and paste mode (ADR 0016). */
export function useSelectModesFlow(deps: SelectModesDeps) {
  const { gesture, mirror, activeTool, touch, selectTool } = deps
  const { selection } = gesture

  /** Set while the next Selection becomes the Frame. */
  const framingFrom = ref<FramingFrom>()
  let toolBeforeMirror: Tool = 'paint'

  function endFraming() {
    if (framingFrom.value) deps.dismissToast('select-frame')
    framingFrom.value = undefined
  }

  function onSelectTool(tool: Tool) {
    deps.endColorPick()
    endFraming()
    mirror.marking.value = false
    // Piece keeps what Select held, so paste mode is left here; touch has no Escape, so a second tap on Select leaves it.
    if (tool !== 'select' || (touch.value && activeTool.value === 'select')) gesture.dismissPaste()
    selectTool(tool)
  }

  /** Paste mode has been armed: it runs under Select, out of Mirror mode. */
  function pasteUnderSelect() {
    mirror.marking.value = false
    selectTool('select')
  }

  /** On touch it also leaves paste mode: touch has no Escape. */
  function onUndo() {
    if (touch.value) gesture.dismissPaste()
    deps.undo()
  }

  function onCopy() {
    if (gesture.copy()) selectTool('select')
  }

  function onCut() {
    if (gesture.cut()) selectTool('select')
  }

  function onPasteMode() {
    if (gesture.armPaste()) pasteUnderSelect()
  }

  /** Whether it pasted. */
  function pasteAt(cell: GridPosition | undefined): boolean {
    if (!gesture.pasteAt(cell)) return false
    pasteUnderSelect()
    return true
  }

  /** On touch a toast says it: with no hover there is no preview to show the turn until the tap. */
  function onTurnPaste() {
    if (!gesture.pasteProjectionActive.value) return
    const message = fillBlanks(deps.messages().tools.pasteTurnedMessage, { angle: gesture.turnCopy() * 90 })
    if (touch.value) deps.showToast('paste-turned', message, 'info')
    else deps.announce(message)
  }

  /** In paste mode there is no Selection to turn, so it turns the copy. */
  function onRotate() {
    if (gesture.pasteProjectionActive.value) onTurnPaste()
    else deps.rotateSelection()
  }

  function onSelectAll() {
    if (gesture.selectAll()) onSelectTool('select')
  }

  function onFrameFromSelection() {
    if (selection.value) deps.setFrame(selectionFrame(selection.value))
  }

  function onSelectFrame(from: FramingFrom = 'frame') {
    const { selectFrameHint, selectFrameTouchHint } = deps.messages().frame
    onSelectTool('select')
    framingFrom.value = from
    deps.showToast('select-frame', touch.value ? selectFrameTouchHint : selectFrameHint, 'info')
  }

  function onSelectPieceFrame(from: FramingFrom = 'frame') {
    const { selectPieceFrameHint, selectPieceFrameTouchHint } = deps.messages().frame
    onSelectTool('piece')
    framingFrom.value = from
    deps.showToast('select-frame', touch.value ? selectPieceFrameTouchHint : selectPieceFrameHint, 'info')
  }

  function finishFraming() {
    const from = framingFrom.value
    if (!from || !selection.value) return
    endFraming()
    onFrameFromSelection()
    gesture.clearSelection()
    if (from === 'export' && frameOf(deps.currentProject())) deps.openExport()
  }

  function beginPress(row: number, column: number, layer?: Layer) {
    gesture.beginPress(row, column, layer, mirror.marking.value)
  }

  /** The end of a Select press: what the finished Selection becomes. */
  function endPress() {
    gesture.endPress()
    if (!mirror.marking.value || !selection.value) {
      finishFraming()
      return
    }
    const marked = gesture.lastMarked()
    const area = marked?.asked ?? selectionFrame(selection.value)
    gesture.clearSelection()
    // A drag out and back to its bead asks one bead, which makes no Area, however big it would stick.
    if (area.rows * area.columns <= 1) return
    mirror.makeFrom(area, marked?.from)
    onSelectTool(toolBeforeMirror)
  }

  // A tap of the Piece tool made the Selection: framing it needs no drag to end.
  watch(selection, () => {
    if (activeTool.value === 'piece') finishFraming()
  })

  // Not every change of tool is a pick of one: a colour picked goes to Paint too.
  watch(activeTool, (tool) => {
    if (tool !== 'select') mirror.marking.value = false
  })

  function enterMirrorMode() {
    if (!mirror.marking.value) toolBeforeMirror = activeTool.value
    onSelectTool('select')
    gesture.dismissPaste()
    gesture.clearSelection()
    mirror.marking.value = true
  }

  /** Escape in Mirror mode falls to Paint, the Mirror kept; whether it was on. */
  function leaveMirrorMode(): boolean {
    if (!mirror.marking.value) return false
    onSelectTool('paint')
    return true
  }

  function onMirrorTile() {
    if (!leaveMirrorMode()) enterMirrorMode()
  }

  function onMirrorWholeFrame(frame: FrameId) {
    if (mirror.onFrameOf(frame)) {
      mirror.close()
      return
    }
    mirror.placeWholeFrame(frame)
    enterMirrorMode()
  }

  function onMirrorSelection() {
    if (!selection.value) return
    mirror.makeFrom(selectionFrame(selection.value))
    gesture.clearSelection()
  }

  /** Escape under Select; whether there was anything to end. */
  function backOutOfSelect(): boolean {
    const wasFraming = framingFrom.value !== undefined
    endFraming()
    return gesture.cancel() || wasFraming
  }

  /** A press on an area's handles or inside: the Selection's, or with none in Mirror mode the Mirror's. A bar's move grip
   * names its `area`, and moves it whatever the tool, with no tap. */
  function onSelectionPress(target: FramePress, cell: GridPosition, area?: SheetArea) {
    if (area === 'mirror' || (!area && !selection.value && mirror.marking.value)) mirror.pressArea(target, cell)
    else gesture.beginAdjust(target, cell, area ? undefined : activeTool.value === 'piece' ? 'piece' : 'select')
  }

  function onSelectionDrag(cell: GridPosition) {
    if (mirror.holding()) mirror.dragArea(cell)
    else gesture.dragAdjust(cell)
  }

  function onSelectionRelease() {
    mirror.releaseArea()
    gesture.endAdjust()
  }

  /** An arrow on an area's bar's move grip; the page doesn't scroll for it. */
  function onAreaKey(event: KeyboardEvent, area: SheetArea) {
    const step = ARROW_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    if (area === 'mirror') mirror.moveAreaBy(...step)
    else gesture.moveSelectionBy(...step)
  }

  return {
    onSelectTool,
    pasteUnderSelect,
    onUndo,
    onCopy,
    onCut,
    onPasteMode,
    pasteAt,
    onTurnPaste,
    onRotate,
    onSelectAll,
    onFrameFromSelection,
    onSelectFrame,
    onSelectPieceFrame,
    beginPress,
    endPress,
    leaveMirrorMode,
    onMirrorTile,
    onMirrorWholeFrame,
    onMirrorSelection,
    backOutOfSelect,
    onSelectionPress,
    onSelectionDrag,
    onSelectionRelease,
    onAreaKey,
  }
}
