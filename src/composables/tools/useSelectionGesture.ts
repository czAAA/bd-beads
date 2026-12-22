import { computed, ref, shallowRef } from 'vue'
import { frameGeometryOf, layerAt, type Layer } from '../../domain/layers'
import { isFrameLayer, type GridPosition, type PreviewCell } from '../../domain/grid'
import { beadColorAt } from '../../domain/layerBeads'
import type { Project } from '../../domain/project'
import { pastedCrosswise, type PastedStagger, selectionLayer,
  selectAllSelection,
  copyLayerSelection,
  frameSelectionArea,
  movedSelection,
  paintLayerSelection,
  pasteLostCount,
  pasteOnLayer,
  pastedCellsOnLayer,
  pasteStampOnLayer,
  pieceSelectionOnLayer,
  selectionBetween,
  selectionFrame,
  selectionWithEdges,
  type CopiedBlock,
  type PasteLoss,
  type PasteStamp,
  type Selection,
} from '../../domain/selection'
import { moveLayerSelection, pieceCarry, selectionAfterMove, stepMove, wholeMove, type PieceCarry } from '../../domain/moveSelection'
import { frameAllows } from '../../domain/frameShape'
import { beadsOfLayer, frameById, layerOf, firstFrameId } from '../../domain/layerRecord'
import type { FrameEdge } from '../../domain/frame'
import { ownStep } from '../../domain/frameOrientation'
import type { Rect } from '../../domain/canvas'
import type { EditFn } from '../project/useEdit'
import { canvasMirrors, fittedCanvasArea, isMirrorOn, MIRROR_OFF, mirroredOnCanvas, type FitAnchor, type MirrorSetting } from '../../domain/mirror'
import type { FramePress } from '../../rendering/frameHandles'
import { quarters, type BlockTurn } from '../../domain/pasteTurn'
import type { FlowDeps } from '../shell/flowDeps'

/** The drags a finger that comes back from the bezel can pick back up. */
export type SelectionDragKind = 'mark' | 'resize'

/** How a block that came from no Selection (a Motif) lands. */
export interface PasteRule {
  /** What Paste mode names it. */
  name: string
  /** What a stamp on that layer waits for, nothing once it may go at once. */
  ready: (project: Project, layer: Layer) => Promise<void> | undefined
  /** One Edit; `put` lays a block down as Paste does. */
  paste: (project: Project, block: CopiedBlock, layer: Layer, put: (project: Project, block: CopiedBlock) => Project) => Project
}

// Never reads the active tool. Escape precedence stays in the shell, which calls cancel() last.
export function useSelectionGesture(
  currentProject: FlowDeps['currentProject'],
  edit: EditFn,
  /** How many beads a Paste lost: clipped to the Frame, or on a Custom frame's Seams and Off-shape. */
  onClipped: (count: number, loss: PasteLoss) => void,
  mirror: () => MirrorSetting = () => MIRROR_OFF,
) {
  /** Held shallowly: it is only ever replaced, and a Piece's shape is read cell by cell. */
  const selection = shallowRef<Selection | undefined>()
  /** Counts the refusals where the pointer cannot show one (a key or a tap): the canvas shows the not-allowed cue
   * each time it grows. */
  const refusals = ref(0)
  /** Where the last Paste lies crosswise: what Rotate turns those beads by. */
  let pasted: PastedStagger | undefined

  // Cleared only by a new Copy or a new Selection, not by a tool or Project switch or cancelling (ADR 0016). Held
  // shallowly, as the Selection is.
  const copiedBlock = shallowRef<CopiedBlock | undefined>()
  /** A new copy starts with none. */
  const copyTurns = shallowRef<BlockTurn>(0)
  /** The clipboard's own block where the copy has not been turned, so four turns are the original. */
  const landingBlock = computed(() => {
    const block = copiedBlock.value
    return block && copyTurns.value ? { ...block, turned: copyTurns.value } : block
  })
  // Leaves paste mode without touching copiedBlock (ADR 0016). A new Copy or Ctrl/Cmd+V re-arms it; switching back to
  // Select alone does not.
  const pasteDismissed = ref(false)
  const pasteProjectionActive = computed(() => !!copiedBlock.value && !pasteDismissed.value)

  // A handle resizes, the inside moves the outline, neither touches a bead; on a Piece's shape it carries the beads. A
  // press inside that never moves is a tap, so it does what the tool taps do; the bar's move grip names no tool, so it
  // never taps.
  let adjust:
    | { kind: 'resize'; edges: FrameEdge[]; start: Selection }
    | { kind: 'move'; origin: GridPosition; start: Selection; moved: boolean; tool?: 'select' | 'piece' }
    | { kind: 'carry'; origin: GridPosition; start: Selection; held?: PieceCarry | null; refused?: { rows: number; columns: number } }
    | undefined

  /** The Project as the release will leave it, which the canvas shows meanwhile. The open Project is untouched until
   * the release. */
  const carried = shallowRef<{ rows: number; columns: number; project: Project; piece?: CarriedPiece } | undefined>()

  // Dragging marks a new Selection; a click in place stamps the copy, or with none drops the Selection. So the press
  // only records its anchor here and endPress decides which it was.
  const selectPress = ref<{ anchor: GridPosition; focus: GridPosition; layer: Layer; moved: boolean; marking: boolean } | null>(null)

  /** Kept while the Selection is still the one the drag made, so a finger that comes back from the tablet's bezel
   * can pick it up (see resume). */
  let lastDrag:
    | { kind: 'mark'; press: NonNullable<typeof selectPress.value>; made: Selection }
    | { kind: 'resize'; adjust: Extract<NonNullable<typeof adjust>, { kind: 'resize' }>; made: Selection }
    | undefined

  /** A Custom frame offers no Selection, and any Frame mirrors whole (ADR 0082), so a Mirror-mode drag can't start
   * on one. The margin is the Canvas's, where a drag may start. */
  function refusesSelection(project: Project, at: GridPosition, marking = false): boolean {
    return isFrameLayer(layerAt(project, at)) && (marking || !frameAllows(project, 'select', firstFrameId(project)))
  }

  /** The Selection a Piece tap replaced, until its press ends: a press that was never a tap gives it back. */
  let beforeTap: { selection: Selection | undefined } | undefined

  const rules = new WeakMap<CopiedBlock, PasteRule>()

  /** `marking` for Mirror mode's: the same drag marks out the Mirror's Area, which the shell takes from the
   * Selection on release, and leaves the clipboard alone. */
  function beginPress(row: number, column: number, named?: Layer, marking = false) {
    const project = currentProject()
    if (!project) {
      return
    }
    const at = { row, column, ...(named ? { layer: named } : {}) }
    lastDrag = undefined

    // Nothing begins (the pointer shows the cue itself, a key asks extendPress's caller to).
    if (refusesSelection(project, at, marking)) {
      return
    }
    // Nothing is marked yet: a press that never leaves its bead is a tap, so the marquee appears only once the drag
    // reaches another bead, and a one-bead Selection takes a drag out and back.
    selectPress.value = { anchor: at, focus: at, layer: layerAt(project, at), moved: false, marking }
  }

  // A drag replaces the previous Selection and the copy with it. A move still on the press's own bead is a finger's
  // wobble, not a drag. Returns false when no Selection grew, which a key step takes as a refusal.
  function extendPress(row: number, column: number): boolean {
    const project = currentProject()
    const press = selectPress.value
    if (!project || !press || (!press.moved && row === press.anchor.row && column === press.anchor.column)) {
      return false
    }

    press.moved = true
    // In paste mode a drag is still one stamp at the press point and never selects (ADR 0016).
    if (pasteProjectionActive.value) return false
    if (!press.marking) dropClipboard()
    // The rectangle follows the pointer anywhere; the Selection stays on the layer the drag began on, and selects only
    // what that layer shows.
    press.focus = { row, column }
    const marked = press.marking ? markedArea(press) : undefined
    selection.value = marked ? stuckSelection(fittedCanvasArea(project, marked.asked, marked.from).area, press.layer) : selectionBetween(press.anchor, press.focus, press.layer)
    return true
  }

  /** The press's corner is kept where it is as the Area sticks to a Fitting size. */
  function markedArea(press: NonNullable<typeof selectPress.value>): MarkedArea {
    const asked = selectionFrame(selectionBetween(press.anchor, press.focus))
    const from: FitAnchor = { leftRight: press.focus.column < press.anchor.column ? 'last' : 'first', topBottom: press.focus.row < press.anchor.row ? 'last' : 'first' }
    return { asked, from }
  }

  /** For the shell to make the Area from on release; none for any other drag. */
  function lastMarked(): MarkedArea | undefined {
    return lastDrag?.kind === 'mark' && lastDrag.press.marking ? markedArea(lastDrag.press) : undefined
  }

  /** In paste mode, click or drag, one stamp at the press point; otherwise a drag has already updated the Selection
   * as it went, and a tap drops it. */
  function endPress() {
    const project = currentProject()
    const press = selectPress.value
    selectPress.value = null
    beforeTap = undefined
    if (press && !press.moved && !pasteProjectionActive.value) selection.value = undefined
    if (press) lastDrag = press.moved && !pasteProjectionActive.value && selection.value ? { kind: 'mark', press, made: selection.value } : undefined

    if (!project || !press || !pasteProjectionActive.value) {
      return
    }

    const block = copiedBlock.value!
    stamp(block, press.anchor)
  }

  /** The first finger of a pinch or a hold that opened the Radial toolbox: unlike a tap it leaves the Selection, and
   * unlike a release it stamps nothing. A Piece tap, which selects at the press, gives back the Selection it
   * replaced. */
  function cancelPress() {
    selectPress.value = null
    lastDrag = undefined
    if (beforeTap) selection.value = beforeTap.selection
    beforeTap = undefined
  }

  function stamp(block: CopiedBlock, at: GridPosition) {
    const project = currentProject()!
    const rule = rules.get(block)
    const layer = layerAt(project, at)
    if (rule) {
      const waiting = rule.ready(project, layer)
      if (waiting) {
        void waiting.then(() => {
          if (copiedBlock.value === block && currentProject()?.id === project.id) stamp(block, at)
        })
        return
      }
    }
    const laid = landingBlock.value!
    const lost = pasteLostCount(project, laid, at)
    // A part of another Technique or bead direction takes none of the block: no Edit, only the why.
    if (lost.loss === 'kind') {
      onClipped(lost.count, lost.loss)
      return
    }
    const put = (from: Project, painted: CopiedBlock) => pasteOnLayer(from, painted, at, mirror())
    const outcome = edit('drawing', (current) => (rule ? rule.paste(current, laid, layer, put) : put(current, laid)))
    if (outcome.kind !== 'applied') return
    if (lost.count > 0) onClipped(lost.count, lost.loss)
    const crosswise = rule ? undefined : pastedCrosswise(project, laid, at)
    pasted = crosswise && { ...crosswise, beads: beadsOfLayer(currentProject()!, crosswise.layer)! }
  }

  /** On the tapped bead's side of the Frame's margin; tapping empty space clears the Selection, and a tap in the
   * margin is refused. */
  function tapPiece(row: number, column: number, named?: Layer) {
    const project = currentProject()
    if (!project) {
      return
    }
    const at = { row, column, ...(named ? { layer: named } : {}) }
    // A Custom frame's beads are named by round and place, not Pieces of a Grid (ticket 0594): the Piece tool refuses it.
    const layer = layerAt(project, at)
    const custom = isFrameLayer(layer) && !frameGeometryOf(project, layer).inRows
    const picked = custom ? undefined : pieceSelectionOnLayer(project, at)
    if (custom || refusesSelection(project, at) || (!picked && beadColorAt(project, row, column, named))) {
      refusals.value += 1
      return
    }
    dropClipboard()
    beforeTap = { selection: selection.value }
    selection.value = picked
  }

  /** The Frame's inside, or without a Frame the rectangle round every placed bead. Returns false, changing nothing,
   * on an empty canvas with no Frame. */
  function selectAll(): boolean {
    const project = currentProject()
    // A Frame that offers no Selection leaves Select all the Canvas's beads.
    const all = project ? selectAllSelection(layerOf(project, 'canvas').beads, frameAllows(project, 'select', firstFrameId(project)) ? frameSelectionArea(project, firstFrameId(project)) : undefined, firstFrameId(project)) : undefined
    if (!all) {
      return false
    }
    dropClipboard()
    selection.value = all
    return true
  }

  /** `tool` is left out for the move grip; `cell` is the bead position under the press. */
  function beginAdjust(target: FramePress, cell: GridPosition, tool?: 'select' | 'piece') {
    const start = selection.value
    lastDrag = undefined
    if (!start) {
      return
    }
    if (target.kind === 'handle') {
      adjust = { kind: 'resize', edges: target.edges, start }
    } else if (target.kind === 'inside') {
      adjust = start.cells ? { kind: 'carry', origin: cell, start } : { kind: 'move', origin: cell, start, moved: false, tool }
      // A Canvas Piece is lifted out at the press, so the first step of the drag draws nothing the press did not (ticket 1151).
      const project = currentProject()
      if (adjust.kind === 'carry' && project) {
        adjust.held = pieceCarry(project, start) ?? null
        if (adjust.held) carried.value = { rows: 0, columns: 0, project: adjust.held.lifted, piece: { project: adjust.held.piece, from: { row: start.top, column: start.left } } }
      }
    }
  }

  /** Each step is worked out from the Project at the press, so what the Piece passes over shows again. A place it
   * can't lie whole is passed over, the Piece waiting at the last one it could. */
  function carryTo(held: Extract<NonNullable<typeof adjust>, { kind: 'carry' }>, cell: GridPosition) {
    const project = currentProject()
    if (!project) return
    const by = wholeMove(project, held.start, cell.row - held.origin.row, cell.column - held.origin.column)
    if (by.rows === (carried.value?.rows ?? 0) && by.columns === (carried.value?.columns ?? 0)) return
    // A place it was refused is not worked out again while the pointer stays in it.
    if (by.rows === held.refused?.rows && by.columns === held.refused?.columns) return
    // A Piece on the Canvas was lifted out of the Project at the press, and the canvas moves it as a bitmap of its own:
    // each step only asks whether it can lie there. Any other is the Project as the release will leave it.
    const own = held.held
    if (by.rows === 0 && by.columns === 0) {
      carried.value = own && carried.value ? { ...carried.value, ...by } : undefined
      selection.value = held.start
      return
    }
    if (own) {
      if (!own.lands(by.rows, by.columns)) {
        held.refused = by
        return
      }
      carried.value = { ...by, project: own.lifted, piece: { project: own.piece, from: { row: held.start.top, column: held.start.left } } }
      selection.value = selectionAfterMove(project, held.start, by.rows, by.columns)
      return
    }
    const moved = moveLayerSelection(project, held.start, by.rows, by.columns, { cover: true })
    if (!moved) {
      held.refused = by
      return
    }
    carried.value = { ...by, project: moved.project }
    selection.value = moved.selection
  }

  /** One Edit; the Selection stays where the move was not made. With `cover`, a drag's move covers the beads it is
   * let go over. */
  function landMove(start: Selection, rows: number, columns: number, { cover = false }: { cover?: boolean } = {}): boolean {
    let landed: Selection | undefined
    const outcome = edit('drawing', (current) => {
      const moved = moveLayerSelection(current, start, rows, columns, { cover })
      landed = moved?.selection
      return moved?.project ?? current
    })
    selection.value = outcome.kind === 'applied' && landed ? landed : start
    return outcome.kind === 'applied'
  }

  function dragAdjust(cell: GridPosition) {
    if (!adjust) {
      return
    }
    // Neither stops at the Frame or its margin (ticket 0659): the Selection keeps its layer wherever it goes.
    if (adjust.kind === 'resize') {
      selection.value = selectionWithEdges(adjust.start, adjust.edges, cell)
      return
    }
    if (adjust.kind === 'carry') {
      carryTo(adjust, cell)
      return
    }
    const rows = cell.row - adjust.origin.row
    const columns = cell.column - adjust.origin.column
    adjust.moved ||= rows !== 0 || columns !== 0
    selection.value = movedSelection(adjust.start, rows, columns)
  }

  /** A press inside that never moved was a tap, so the tool's own tap happens: Piece's selects the bead's Piece,
   * Select's drops the Selection. A tap on a handle keeps the Selection. */
  function endAdjust() {
    const done = adjust
    adjust = undefined
    if (done) lastDrag = done.kind === 'resize' && selection.value ? { kind: 'resize', adjust: done, made: selection.value } : undefined
    if (done?.kind === 'carry') {
      const held = carried.value
      carried.value = undefined
      if (held) landMove(done.start, held.rows, held.columns, { cover: true })
      return
    }
    if (done?.kind !== 'move' || done.moved || !done.tool) {
      return
    }
    if (done.tool === 'piece') tapPiece(done.origin.row, done.origin.column)
    else selection.value = undefined
  }

  /** A press whose hold opened the Radial toolbox: unlike a release it runs no tap and lands no move, and the
   * Selection is where it was at the press. */
  function dropAdjust() {
    const held = adjust
    adjust = undefined
    carried.value = undefined
    if (held) selection.value = held.start
  }

  /** As if the last drag had never ended: iPadOS ends a touch that slides off the glass, and one sliding back on is
   * a new press. Only while the Selection is still the one that drag made; returns whether it was picked up. */
  function resume(kind: SelectionDragKind): boolean {
    const last = lastDrag
    if (last?.kind !== kind || selection.value !== last.made) return false
    if (last.kind === 'mark') selectPress.value = { ...last.press }
    else adjust = last.adjust
    return true
  }

  /** Only a new Selection or a new Copy clears the clipboard (ADR 0016). */
  function dropClipboard() {
    copiedBlock.value = undefined
    pasteDismissed.value = false
  }

  function hold(block: CopiedBlock) {
    copiedBlock.value = block
    copyTurns.value = 0
  }

  /** Returns the quarter the copy now lies at. */
  function turnCopy(): BlockTurn {
    copyTurns.value = quarters(copyTurns.value + 1)
    return copyTurns.value
  }

  // A click means Paste only while a projection is active. copiedBlock is left alone so Ctrl/Cmd+V still pastes.
  function dismissPaste() {
    pasteDismissed.value = true
  }

  // Escape backs out one step: an active paste projection first, else the Selection. Returns whether there was anything
  // to back out of, so Escape can fall through to selecting Paint.
  function cancel(): boolean {
    if (pasteProjectionActive.value) {
      dismissPaste()
      return true
    }
    if (!selection.value) return false
    selection.value = undefined
    return true
  }

  // Unlike cancel(), forgets the clipboard too: one outliving its marquee would be invisible state, and back in Select
  // a click would stamp from nowhere. A Selection survives switching between Select and Piece, so the shell calls this
  // only on leaving both.
  function leaveSelectTool() {
    selection.value = undefined
    dismissPaste()
  }

  /** False, changing nothing, when the Selection holds no drawn bead. */
  function snapshotSelection(): boolean {
    const project = currentProject()
    if (!project || !selection.value) return false
    const block = copyLayerSelection(project, selection.value)
    if (!block) return false
    hold(block)
    return true
  }

  // Clears the Selection and arms paste mode, so one stamp lands the first drawn bead on the clicked cell (ADR 0016).
  // Returns false for a Selection with no drawn bead.
  function copy(): boolean {
    if (!snapshotSelection()) return false
    selection.value = undefined
    pasteDismissed.value = false
    return true
  }

  // Empties the Selection as one Undo step, then arms paste as Copy does. With no drawn bead nothing is copied and the
  // Selection stays; returns whether anything was cut.
  function cut(): boolean {
    if (!selection.value) return false
    const copied = snapshotSelection()
    deleteSelection()
    if (copied) {
      selection.value = undefined
      pasteDismissed.value = false
    }
    return copied
  }

  /** A block that came from no Selection (a removed Frame's); arms paste mode, as Cut leaves it. */
  function copyBlock(block: CopiedBlock): void {
    hold(block)
    selection.value = undefined
    pasteDismissed.value = false
  }

  function armRuled(block: CopiedBlock, rule: PasteRule): void {
    rules.set(block, rule)
    copyBlock(block)
  }

  /** Without stamping. False with an empty clipboard. */
  function armPaste(): boolean {
    if (!copiedBlock.value) return false
    selection.value = undefined
    pasteDismissed.value = false
    return true
  }

  // Empty positions too, as one Undo step. Finished rows trim it silently, since the edit is a drawing one.
  function fill(color: string) {
    const sel = selection.value
    if (!currentProject() || !sel) return
    edit('drawing', (current) => paintLayerSelection(current, sel, color))
  }

  // Under any tool, since the shell drives `cell` from the hover position. Returns whether it pasted, so the shell can
  // claim the key event.
  function pasteAt(cell: GridPosition | undefined): boolean {
    const project = currentProject()
    if (!project || !cell || !copiedBlock.value) {
      return false
    }

    const block = copiedBlock.value
    pasteDismissed.value = false
    stamp(block, cell)
    return true
  }

  // One Undo step honouring the Row progress lock. The Selection's own rectangle is left alone.
  function deleteSelection() {
    const project = currentProject()
    const sel = selection.value
    if (!project || !sel) {
      return
    }

    edit('drawing', (current) => paintLayerSelection(current, sel, null))
  }

  // Listed bead by bead on a Custom frame only (see pastePreviewStamp); empty with no active projection, since a click
  // would then put nothing down.
  function pastePreviewCells(project: Project, hovered: GridPosition): PreviewCell[] {
    if (!pasteProjectionActive.value || pastePreviewStamp(project, hovered)) return []
    const cells = pastedCellsOnLayer(project, landingBlock.value!, hovered)
    return mirroredAt(project, hovered) ? mirroredOnCanvas(project, mirror(), cells, firstFrameId(project)) : cells
  }

  /** On the layer the Mirror is on; the preview then lists every counterpart, as a stamp cannot. */
  function mirroredAt(project: Project, hovered: GridPosition): boolean {
    if (!isMirrorOn(mirror())) return false
    const onFrame = isFrameLayer(layerAt(project, hovered))
    return canvasMirrors(mirror()) ? !onFrame : onFrame
  }

  /** The preview on a layer laid on a grid: built in a step however big the block, and read by the overlay only
   * where it shows. */
  function pastePreviewStamp(project: Project, hovered: GridPosition): PasteStamp | undefined {
    return pasteProjectionActive.value && !mirroredAt(project, hovered) ? pasteStampOnLayer(project, landingBlock.value!, hovered) : undefined
  }

  // Not the clipboard (ADR 0016): a copied block is colors, not a place. Called where the grid's dimensions may have
  // changed, after which a Selection may no longer fit.
  function clearSelection() {
    selection.value = undefined
    carried.value = undefined
  }

  /** A Piece's shape moves with its beads, one Undo step an arrow; a step it can't make shows the cue, a step onto
   * another bead too, which would eat that Piece. */
  function moveSelectionBy(down: number, across: number) {
    const current = selection.value
    const project = currentProject()
    if (!current || !project) return
    const [rows, columns] = ownStep(frameById(project, selectionLayer(current)), down, across)
    if (!current.cells) {
      selection.value = movedSelection(current, rows, columns)
      return
    }
    const step = stepMove(project, current, rows, columns)
    if (!landMove(current, step.rows, step.columns)) refusals.value += 1
  }

  return {
    pasted: () => pasted,
    selection,
    refusals,
    beginPress,
    extendPress,
    endPress,
    lastMarked,
    cancelPress,
    cancel,
    leaveSelectTool,
    copy,
    cut,
    copyBlock,
    armRuled,
    /** None when the copy is not a Motif. */
    ruledName: computed(() => (copiedBlock.value ? rules.get(copiedBlock.value)?.name : undefined)),
    armPaste,
    turnCopy,
    dismissPaste,
    fill,
    pasteAt,
    deleteSelection,
    tapPiece,
    selectAll,
    beginAdjust,
    dragAdjust,
    endAdjust,
    dropAdjust,
    resume,
    pastePreviewCells,
    pastePreviewStamp,
    clearSelection,
    moveSelectionBy,
    carriedProject: computed(() => carried.value?.project),
    /** Moved by the canvas as a bitmap over `carriedProject`, which then has the Piece lifted out. */
    carriedPiece: computed<CarriedPieceMove | undefined>(() => (carried.value?.piece ? { ...carried.value.piece, rows: carried.value.rows, columns: carried.value.columns } : undefined)),
    pasteProjectionActive,
    hasClipboard: () => copiedBlock.value !== undefined,
  }
}

/** The Project of the Piece's beads alone, and the position of its Selection's first bead, which is what the move is
 * measured from. */
export interface CarriedPiece {
  project: Project
  from: GridPosition
}

/** `rows` and `columns` are how far it has come from where it was, in beads. */
export interface CarriedPieceMove extends CarriedPiece {
  rows: number
  columns: number
}

/** The rectangle from press to pointer, and the edges it keeps. */
export interface MarkedArea {
  asked: Rect
  from: FitAnchor
}

export type SelectionGesture = ReturnType<typeof useSelectionGesture>

/** On the layer the drag began on. */
function stuckSelection(area: Rect, layer: Layer): Selection {
  return { top: area.row, left: area.column, rows: area.rows, columns: area.columns, layer }
}
