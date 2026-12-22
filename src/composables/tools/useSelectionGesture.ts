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

/** The drags a finger that comes back from the bezel can pick back up (ticket 0805): marking out a Selection, resizing one
 * by a handle. */
export type SelectionDragKind = 'mark' | 'resize'

/** How a block that came from no Selection lands (a Motif, spec 1284): what it needs first, and what its
 * stamp changes beside the beads. */
export interface PasteRule {
  /** What Paste mode names it. */
  name: string
  /** What a stamp on that layer waits for, nothing once it may go at once. */
  ready: (project: Project, layer: Layer) => Promise<void> | undefined
  /** The Project after the stamp, one Edit; `put` lays a block down as Paste does. */
  paste: (project: Project, block: CopiedBlock, layer: Layer, put: (project: Project, block: CopiedBlock) => Project) => Project
}

// The Select tool's whole gesture (ticket 63): the Selection, in-session clipboard, the in-progress press (click vs
// drag) and the live paste preview. It never reads the active tool (see
// leaveSelectTool); Escape precedence stays in the shell, which calls cancel() last.
export function useSelectionGesture(
  currentProject: FlowDeps['currentProject'],
  edit: EditFn,
  /** Told how many beads a Paste lost: clipped to the Frame (ticket 491), or on a Custom frame's Seams and Off-shape
   * (ticket 0594). */
  onClipped: (count: number, loss: PasteLoss) => void,
  /** The Mirror setting (ticket 0703): a Paste lands at its counterparts too, and its preview shows them. */
  mirror: () => MirrorSetting = () => MIRROR_OFF,
) {
  /** The rectangle the Select tool has marked out, or none (ticket 31). Only one is ever active: a new drag replaces
   * it. Held shallowly (ticket 0675): it is only ever replaced, and a Piece's shape is read cell by cell. */
  const selection = shallowRef<Selection | undefined>()
  /** How many times a Selection has been refused where the pointer cannot show it (a key or a tap, ticket 433): the
   * canvas shows the not-allowed cue each time it grows. */
  const refusals = ref(0)
  /** The stagger of the last Paste, where it lies crosswise: what Rotate turns those beads by (spec 1374). */
  let pasted: PastedStagger | undefined

  // What Copy last snapshotted, ready to stamp (ticket 92, ADR 0016): cleared only by a new Copy or a new Selection
  // (see copy/extendPress), not by a tool or Project switch or cancelling. An editing-session aid like the undo stack,
  // but it survives a Project switch (see clearSelection()). Held shallowly, as the Selection is (ticket 0675).
  const copiedBlock = shallowRef<CopiedBlock | undefined>()
  /** The quarter turns given to the copy in paste mode (ticket 1376); a new copy starts with none. */
  const copyTurns = shallowRef<BlockTurn>(0)
  /** The copy as it lands, turned: the clipboard's own block where it has not been, so four turns are the original. */
  const landingBlock = computed(() => {
    const block = copiedBlock.value
    return block && copyTurns.value ? { ...block, turned: copyTurns.value } : block
  })
  // Leaves paste mode (live preview plus stamp, Select-only) without touching copiedBlock (ticket 92, ADR 0016): on
  // leaving Select, on Escape (see leaveSelectTool/cancel) and on touch by Undo or a second tap on Select.
  // A new Copy or Ctrl/Cmd+V re-arms it (ticket 437, ADR 0016); switching back to Select alone does not.
  const pasteDismissed = ref(false)
  /** Paste mode (ticket 437): Select shows the live paste preview and a click or drag stamps -- copiedBlock present
   * and not dismissed. */
  const pasteProjectionActive = computed(() => !!copiedBlock.value && !pasteDismissed.value)

  // A press on the Selection's handles or inside it (ticket 414): a handle resizes, the inside moves the outline,
  // neither touches a bead. A press inside that never moves is a tap, so it does what the tool taps do; the area's bar's
  // move grip (ticket 0808) names no tool, so it never taps. On a Piece's shape it carries the beads (ticket 1013).
  let adjust:
    | { kind: 'resize'; edges: FrameEdge[]; start: Selection }
    | { kind: 'move'; origin: GridPosition; start: Selection; moved: boolean; tool?: 'select' | 'piece' }
    | { kind: 'carry'; origin: GridPosition; start: Selection; held?: PieceCarry | null; refused?: { rows: number; columns: number } }
    | undefined

  /** A Piece held by its move grip (ticket 1013): how far it has come from where it was, and the Project as the release
   * will leave it, which the canvas shows meanwhile. The open Project is untouched until the release. */
  const carried = shallowRef<{ rows: number; columns: number; project: Project; piece?: CarriedPiece } | undefined>()

  // Where a Select press started and whether it has left that cell. Dragging marks a new Selection; a click in place
  // stamps the copy, or with none drops the Selection, so the press only records its anchor here and endPress decides
  // which it was.
  const selectPress = ref<{ anchor: GridPosition; focus: GridPosition; layer: Layer; moved: boolean; marking: boolean } | null>(null)

  /** The last drag that marked out or resized the Selection, kept while the Selection is still the one it made, so a
   * finger that comes back from the tablet's bezel can pick it up (ticket 0805, see resume). */
  let lastDrag:
    | { kind: 'mark'; press: NonNullable<typeof selectPress.value>; made: Selection }
    | { kind: 'resize'; adjust: Extract<NonNullable<typeof adjust>, { kind: 'resize' }>; made: Selection }
    | undefined

  /** Whether a Selection may not start here: on a Frame whose kind offers none (a Custom frame, ticket 0592), or on any
   * Frame for a Mirror-mode drag, the Frame mirroring whole (ADR 0082). The margin is the Canvas's, where a drag may
   * start (ticket 0659). */
  function refusesSelection(project: Project, at: GridPosition, marking = false): boolean {
    return isFrameLayer(layerAt(project, at)) && (marking || !frameAllows(project, 'select', firstFrameId(project)))
  }

  /** The Selection a Piece tap replaced, until its press ends: a press that was never a tap gives it back (ticket 1065). */
  let beforeTap: { selection: Selection | undefined } | undefined

  const rules = new WeakMap<CopiedBlock, PasteRule>()

  /** A Select press; `marking` for Mirror mode's (ADR 0082), the same drag marking out the Mirror's Area, which the shell
   * takes from the Selection on release and which leaves the clipboard alone. */
  function beginPress(row: number, column: number, named?: Layer, marking = false) {
    const project = currentProject()
    if (!project) {
      return
    }
    const at = { row, column, ...(named ? { layer: named } : {}) }
    lastDrag = undefined

    // A Selection cannot start on a Frame whose kind offers none (ticket 0592): nothing begins (the pointer shows the
    // cue itself, a key asks extendPress's caller to).
    if (refusesSelection(project, at, marking)) {
      return
    }
    // Nothing is marked yet (ticket 0868): a press that never leaves its bead is a tap, which drops the Selection (see
    // endPress), so the marquee appears only once the drag reaches another bead, and a one-bead Selection takes a drag
    // out and back.
    selectPress.value = { anchor: at, focus: at, layer: layerAt(project, at), moved: false, marking }
  }

  // Grows the in-progress Selection to the cell the drag reached. A drag replaces the previous Selection and the copy
  // with it (ticket 92). A move still on the press's own bead is a finger's wobble, not a drag (ticket 0868). Returns
  // false when no Selection grew, which a key step takes as a refusal.
  function extendPress(row: number, column: number): boolean {
    const project = currentProject()
    const press = selectPress.value
    if (!project || !press || (!press.moved && row === press.anchor.row && column === press.anchor.column)) {
      return false
    }

    press.moved = true
    // In paste mode a drag is still one stamp at the press point and never selects (ticket 437, ADR 0016).
    if (pasteProjectionActive.value) return false
    if (!press.marking) dropClipboard()
    // The rectangle follows the pointer anywhere, across the Frame and its margin; the Selection stays on the layer the
    // drag began on (ticket 491), and selects only what that layer shows (ticket 0659).
    press.focus = { row, column }
    const marked = press.marking ? markedArea(press) : undefined
    selection.value = marked ? stuckSelection(fittedCanvasArea(project, marked.asked, marked.from).area, press.layer) : selectionBetween(press.anchor, press.focus, press.layer)
    return true
  }

  /** What a Mirror-mode drag asks of the Area (ticket 1028): the rectangle from the press to the pointer, and the press's
   * corner kept where it is as the Area sticks to a Fitting size. */
  function markedArea(press: NonNullable<typeof selectPress.value>): MarkedArea {
    const asked = selectionFrame(selectionBetween(press.anchor, press.focus))
    const from: FitAnchor = { leftRight: press.focus.column < press.anchor.column ? 'last' : 'first', topBottom: press.focus.row < press.anchor.row ? 'last' : 'first' }
    return { asked, from }
  }

  /** The last Mirror-mode drag's ask, for the shell to make the Area from on release (ticket 1028); none for any other. */
  function lastMarked(): MarkedArea | undefined {
    return lastDrag?.kind === 'mark' && lastDrag.press.marking ? markedArea(lastDrag.press) : undefined
  }

  /** Ends a Select press: in paste mode, click or drag, one stamp at the press point (ticket 437); otherwise a drag
   * has already updated the Selection as it went, and a tap drops it, selecting nothing (ticket 0868). */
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

  /** Forgets a Select press that was never a gesture, the first finger of a pinch (ticket 0868) or a hold that opened
   * the Radial toolbox (ticket 1065): unlike a tap it leaves the Selection, and unlike a release it stamps nothing. A
   * Piece tap, which selects at the press, gives back the Selection it replaced. */
  function cancelPress() {
    selectPress.value = null
    lastDrag = undefined
    if (beforeTap) selection.value = beforeTap.selection
    beforeTap = undefined
  }

  /** One Paste as one Edit; a Message says how many beads the Frame's edge clipped (ticket 491) or a Custom frame's
   * Seams and Off-shape dropped (ticket 0594). */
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
    // A part of another Technique or bead direction takes none of the block (ticket 1370): no Edit, only the why.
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

  /** The Piece tool's tap (ticket 414): the Selection becomes the bounding rectangle of the tapped bead's Piece, on
   * the tapped bead's side of the Frame's margin (ticket 433), and tapping empty space clears it. A tap in the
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

  /** Select all (tickets 414, 428): the Selection becomes the Frame's inside, or without a Frame the rectangle round
   * every placed bead. Returns false, changing nothing, on an empty canvas with no Frame. */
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

  /** Begins resizing (a handle) or moving (the inside, or the move grip with no `tool`) the Selection (tickets 414,
   * 0808); `cell` is the bead position under the press. */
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

  /** Carries the held Piece to where the drag has reached, by whole beads of its Weave, over any bead in the way
   * (ticket 1162: each step is worked out from the Project at the press, so what it passes shows again); a place it
   * can't lie whole (`moveLayerSelection`) is passed over, the Piece waiting at the last one it could. */
  function carryTo(held: Extract<NonNullable<typeof adjust>, { kind: 'carry' }>, cell: GridPosition) {
    const project = currentProject()
    if (!project) return
    const by = wholeMove(project, held.start, cell.row - held.origin.row, cell.column - held.origin.column)
    if (by.rows === (carried.value?.rows ?? 0) && by.columns === (carried.value?.columns ?? 0)) return
    // A place it was refused is not worked out again while the pointer stays in it.
    if (by.rows === held.refused?.rows && by.columns === held.refused?.columns) return
    // A Piece on the Canvas was lifted out of the Project at the press, and the canvas moves it as a bitmap of its own
    // (ticket 1151): each step only asks whether it can lie there. Any other is the Project as the release will leave it.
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

  /** Lands a Piece's move as one Edit; the Selection goes with the beads, or stays where the move was not made. A
   * drag's covers the beads it is let go over (ticket 1162). */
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

  /** Carries the adjust on to the bead position the drag has reached. */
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

  /** Ends the adjust; a press inside that never moved was a tap on a bead, so the tool's own tap happens: Piece's
   * selects the bead's Piece, Select's drops the Selection, as a tap beside it does (ticket 0868). A handle's press
   * resizes, so a tap on one keeps the Selection. */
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

  /** Forgets a press inside the Selection whose hold opened the Radial toolbox (ticket 1084): unlike a release it runs no
   * tap and lands no move, and the Selection is where it was at the press. */
  function dropAdjust() {
    const held = adjust
    adjust = undefined
    carried.value = undefined
    if (held) selection.value = held.start
  }

  /** Picks the last drag of this kind back up, as if it had never ended (ticket 0805): iPadOS ends a touch that slides
   * off the glass, and one sliding back on is a new press. Only while the Selection is still the one that drag made;
   * returns whether it was picked up. */
  function resume(kind: SelectionDragKind): boolean {
    const last = lastDrag
    if (last?.kind !== kind || selection.value !== last.made) return false
    if (last.kind === 'mark') selectPress.value = { ...last.press }
    else adjust = last.adjust
    return true
  }

  /** A new Selection (drag or ruler click) is one of the two things that clear the clipboard (ADR 0016), the other
   * being a new Copy replacing it. */
  function dropClipboard() {
    copiedBlock.value = undefined
    pasteDismissed.value = false
  }

  function hold(block: CopiedBlock) {
    copiedBlock.value = block
    copyTurns.value = 0
  }

  /** `Shift+R` and the pill's Turn in paste mode (ticket 1376): the copy a quarter turn clockwise on. Returns the quarter
   * it now lies at. */
  function turnCopy(): BlockTurn {
    copyTurns.value = quarters(copyTurns.value + 1)
    return copyTurns.value
  }

  // Hides the paste projection (ticket 92): Select goes back to marking areas and the live preview stops (a click means
  // Paste only while a projection is active, see beginPress). copiedBlock is left alone so Ctrl/Cmd+V still pastes (see
  // pasteAt); only a new Copy or Selection re-arms the projection (see copy/extendPress).
  function dismissPaste() {
    pasteDismissed.value = true
  }

  // Escape under Select backs out one step (ticket 49): an active paste projection first (see
  // dismissPaste), else the Selection. The app shell calls this last (ticket 63). Returns whether there was anything to
  // back out of, so Escape can fall through to selecting Paint (ticket 214).
  function cancel(): boolean {
    if (pasteProjectionActive.value) {
      dismissPaste()
      return true
    }
    if (!selection.value) return false
    selection.value = undefined
    return true
  }

  // Leaving Select and Piece (ADR 0016; a Selection survives switching between them, ticket 414) forgets what it held,
  // unlike cancel(). A clipboard outliving its marquee would be invisible state: back in Select a click would stamp
  // from nowhere. The shell calls this only when the tool changes away from Select (ticket 63).
  function leaveSelectTool() {
    selection.value = undefined
    dismissPaste()
  }

  /** Snapshots the Selection's drawn beads into the clipboard; false, changing nothing, when it holds none (ticket
   * 437). */
  function snapshotSelection(): boolean {
    const project = currentProject()
    if (!project || !selection.value) return false
    const block = copyLayerSelection(project, selection.value)
    if (!block) return false
    hold(block)
    return true
  }

  // Copy (ticket 437, ADR 0016): keeps only the drawn beads, clears the Selection and arms paste mode,
  // so one stamp lands the first drawn bead on the clicked cell. Returns false for a Selection with no drawn bead,
  // which the shell turns into a Message.
  function copy(): boolean {
    if (!snapshotSelection()) return false
    selection.value = undefined
    pasteDismissed.value = false
    return true
  }

  // Cut (tickets 415, 447, Ctrl+X): copies the drawn beads, empties the Selection as one Undo step, then clears it and
  // arms paste as Copy does. With no drawn bead nothing is copied, the Selection stays (a no-op edit); returns whether
  // anything was cut, for the shell's tool change.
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

  /** Puts a block of beads that came from no Selection (a removed Frame's, ticket 1215) on the clipboard and arms paste
   * mode, as Cut leaves it. */
  function copyBlock(block: CopiedBlock): void {
    hold(block)
    selection.value = undefined
    pasteDismissed.value = false
  }

  /** A block that lands by `rule` (a Motif's, spec 1284) on the clipboard, paste mode armed with it. */
  function armRuled(block: CopiedBlock, rule: PasteRule): void {
    rules.set(block, rule)
    copyBlock(block)
  }

  /** Paste mode on again without stamping (ticket 447): the Selection bar's Paste button and the Paste tool. False
   * with an empty clipboard. */
  function armPaste(): boolean {
    if (!copiedBlock.value) return false
    selection.value = undefined
    pasteDismissed.value = false
    return true
  }

  // Fill (ticket 415): every position in the Selection, empty ones too, takes `color`, as one Undo step. Finished
  // rows trim it silently, as Paste, since the edit is a drawing one.
  function fill(color: string) {
    const sel = selection.value
    if (!currentProject() || !sel) return
    edit('drawing', (current) => paintLayerSelection(current, sel, color))
  }

  // Ctrl/Cmd+V (ticket 92): pastes the clipboard block at `cell` as a Select click does (see endPress), but under any
  // tool, since the shell drives `cell` from the hover position. Returns whether it pasted, so the shell can claim the
  // key event. A no-op with nothing copied or `cell` undefined.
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

  // Del with Select active and a Selection (ticket 90): clears the selected cells (holes) as one undo step honouring
  // the Row progress lock, via paintCells with a null color as a Paint erase does. The Selection's own
  // rectangle is left alone.
  function deleteSelection() {
    const project = currentProject()
    const sel = selection.value
    if (!project || !sel) {
      return
    }

    edit('drawing', (current) => paintLayerSelection(current, sel, null))
  }

  // The block Paste would stamp under the cursor (ticket 31): the shell's hover preview under Select, listed bead by bead
  // on a Custom frame only (see pastePreviewStamp); empty with no active (undismissed) projection, since a click would
  // then put nothing down.
  function pastePreviewCells(project: Project, hovered: GridPosition): PreviewCell[] {
    if (!pasteProjectionActive.value || pastePreviewStamp(project, hovered)) return []
    const cells = pastedCellsOnLayer(project, landingBlock.value!, hovered)
    return mirroredAt(project, hovered) ? mirroredOnCanvas(project, mirror(), cells, firstFrameId(project)) : cells
  }

  /** Whether a Paste aimed at `hovered` is mirrored: on the layer the Mirror is on (ADR 0082); its preview then lists
   * every counterpart, as a stamp cannot. */
  function mirroredAt(project: Project, hovered: GridPosition): boolean {
    if (!isMirrorOn(mirror())) return false
    const onFrame = isFrameLayer(layerAt(project, hovered))
    return canvasMirrors(mirror()) ? !onFrame : onFrame
  }

  /** The same preview on a layer laid on a grid, as the block aimed where it lands (ticket 0675): built in a step
   * however big the block, and read by the overlay only where it shows. */
  function pastePreviewStamp(project: Project, hovered: GridPosition): PasteStamp | undefined {
    return pasteProjectionActive.value && !mirroredAt(project, hovered) ? pasteStampOnLayer(project, landingBlock.value!, hovered) : undefined
  }

  // Clears just the Selection, not the clipboard (ADR 0016): a copied block is colors, not a place. Called on a Project
  // switch and by any command that changes the grid's dimensions (Frame change, row/column removal, Undo/Redo across
  // one), after which a Selection may no longer fit.
  function clearSelection() {
    selection.value = undefined
    carried.value = undefined
  }

  /** An arrow on the move grip (ticket 0808): the rectangle moves as a drag of its inside does, the way the arrow points
   * (ticket 1279). A Piece's shape moves with its beads, one Undo step an arrow (ticket 1013); a step it can't make shows
   * the cue, a step onto another bead too, which would eat that Piece (ticket 1162). */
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
    /** The name of the Motif Paste mode is armed with, if it is one (spec 1284). */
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
    /** The Project as a Piece held by its move grip will leave it (ticket 1013), for the canvas to show; none otherwise. */
    carriedProject: computed(() => carried.value?.project),
    /** A Canvas Piece held by its move grip, for the canvas to move as a bitmap over `carriedProject`, which then has it
     * lifted out (ticket 1151); none otherwise. */
    carriedPiece: computed<CarriedPieceMove | undefined>(() => (carried.value?.piece ? { ...carried.value.piece, rows: carried.value.rows, columns: carried.value.columns } : undefined)),
    /** Whether a copied block is armed to paste (ticket 168's ContextBar: "Tap where to paste" replaces the
     * Selection's own controls once this is true). */
    pasteProjectionActive,
    /** Whether a block is copied, ready for Ctrl/Cmd+V (the Paste control's enabled state). */
    hasClipboard: () => copiedBlock.value !== undefined,
  }
}

/** The Piece a carry moves as a bitmap (ticket 1151): the Project of its beads alone, and the position of its Selection's
 * first bead, which is what the move is measured from. */
export interface CarriedPiece {
  project: Project
  from: GridPosition
}

/** A carried Piece and how far it has come from where it was, in beads (ticket 1151). */
export interface CarriedPieceMove extends CarriedPiece {
  rows: number
  columns: number
}

/** What a Mirror-mode drag asks of the Area (ticket 1028): its rectangle from press to pointer, and the edges it keeps. */
export interface MarkedArea {
  asked: Rect
  from: FitAnchor
}

export type SelectionGesture = ReturnType<typeof useSelectionGesture>

/** A Canvas rectangle as the Selection a Mirror-mode drag shows (ticket 1028), on the layer the drag began on. */
function stuckSelection(area: Rect, layer: Layer): Selection {
  return { top: area.row, left: area.column, rows: area.rows, columns: area.columns, layer }
}
