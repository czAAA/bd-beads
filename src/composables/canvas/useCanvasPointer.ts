import { firstFrameId } from '../../domain/layerRecord'
import { computed, ref, type Ref } from 'vue'
import type { GridPosition, PreviewCell } from '../../domain/grid'
import type { Layer } from '../../domain/layers'
import { beadColorAt } from '../../domain/layerBeads'
import { finishedRowsOfFrames } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import { pasteAimAtBead, type PasteStamp } from '../../domain/selection'
import { mirroredOnCanvas, type MirrorSetting } from '../../domain/mirror'
import type { Tool } from '../../domain/tool'
import type { FlowDeps } from '../shell/flowDeps'

/** What pointer input on the canvas needs from the app shell: the open Project and tool, the paint color, and the
 * paint/selection gestures it drives. */
export interface CanvasPointerDeps extends Pick<FlowDeps, 'currentProject'> {
  activeTool: () => Tool
  /** Whether Space is held: Space+drag pans the canvas, never paints. */
  spaceHeld: () => boolean
  strokeMode: () => 'paint' | 'erase' | null
  selectedColorHex: () => string | null
  pastePreviewCells: (project: Project, hovered: GridPosition) => PreviewCell[]
  /** The block Paste would stamp on a grid, aimed at the hovered cell (ticket 0675). */
  pastePreviewStamp: (project: Project, hovered: GridPosition) => PasteStamp | undefined
  /** The beads a Fill pressed at the hovered bead in a color would change (ticket 1153): the whole region, or none. */
  fillPreviewCells: (project: Project, hovered: GridPosition, color: string) => PreviewCell[]
  beginSelectPress: (row: number, column: number, layer?: Layer) => void
  extendSelection: (row: number, column: number, layer?: Layer) => void
  /** The Piece tool's tap on a bead (ticket 414): selects its Piece's rectangle, or clears the Selection on empty
   * space. */
  tapPiece: (row: number, column: number, layer?: Layer) => void
  beginOrCommitPress: (mode: 'paint' | 'erase', color: string | null, row: number, column: number, layer?: Layer) => void
  /** Paints (or with a null color erases) the beads a stroke crossed, as one stroke step (ticket 0674). */
  paintStrokeCells: (cells: GridPosition[], color: string | null) => void
  /** Pastes at a cell; true when something was pasted. */
  pasteAt: (cell: GridPosition | undefined) => boolean
  /** Pick color from canvas (ticket 398): true when it is on and took this press. */
  pickColorAt: (row: number, column: number, layer?: Layer) => boolean
  /** The Mirror setting (ticket 0703): the hover preview shows every counterpart of the hovered bead under Paint and
   * the Eraser; a Fill is not mirrored (ticket 1025). */
  mirror: () => MirrorSetting
  /** Whether the Canvas takes no press (open in another tab, ticket 0937): no tool acts, and no preview shows. */
  readOnly?: () => boolean
  /** Hears a press the read-only Canvas took no notice of, to say why. */
  onReadOnlyPress?: () => void
}

/** Mouse, touch and pen input on the Project (tickets 22-25, 31, 33, 92, 95, 176, 206; ADR 0020): hover preview and
 * what a press and drag does under each tool. */
export function useCanvasPointer(deps: CanvasPointerDeps) {
  /** The cell the cursor is over, for the hover paint preview (ticket 23); cleared when the cursor leaves the
   * canvas. */
  const hoveredCell: Ref<GridPosition | undefined> = ref()

  function cellsUnderCursor(project: Project, hovered: GridPosition): PreviewCell[] {
    const tool = deps.activeTool()
    if (tool === 'hand') {
      return []
    }
    if (tool === 'piece') {
      return []
    }
    // Paste's preview lists its counterparts itself (useSelectionGesture).
    if (tool === 'select') {
      return deps.pastePreviewCells(project, hovered)
    }
    // With no color a Fill press fills nothing: the bead alone, as Paint shows it.
    if (tool === 'fill') {
      return [hovered]
    }
    const cells = mirroredOnCanvas(project, deps.mirror(), [hovered], firstFrameId(project))
    if (tool !== 'erase') {
      return cells
    }
    // The Eraser previews only what it would remove (ticket 1014): an empty position shows nothing.
    return cells.filter((cell) => beadColorAt(project, cell.row, cell.column, cell.layer) !== null).map((cell) => ({ ...cell, erases: true as const }))
  }

  // The hover preview: the block Paste would stamp (ticket 31), the cell Paint would touch (tickets 22/23), the region a
  // Fill would flood (ticket 1153). Beads in rows already woven are left out (ticket 33).
  const previewCells = computed<PreviewCell[]>(() => {
    const project = deps.currentProject()
    if (!project || !hoveredCell.value || deps.readOnly?.()) {
      return []
    }
    // A Fill shows the region it would flood (ticket 1153), unmirrored (ticket 1025), rows woven already left out by
    // Edit's own rules; kept as made, so a hover within it hands the overlay the same list.
    const color = deps.selectedColorHex()
    if (deps.activeTool() === 'fill' && color) {
      return deps.fillPreviewCells(project, hoveredCell.value, color)
    }
    const finished = finishedRowsOfFrames(project)
    return cellsUnderCursor(project, hoveredCell.value).filter((cell) => !finished(cell))
  })

  // A block pasted on a grid, as its stamp (ticket 0675): it moves with the pointer without listing its beads, and leaves
  // out those in rows already woven as the cells above do.
  const previewStamp = computed<PasteStamp | undefined>(() => {
    const project = deps.currentProject()
    if (!project || !hoveredCell.value || deps.activeTool() !== 'select' || deps.readOnly?.()) {
      return undefined
    }
    const stamp = deps.pastePreviewStamp(project, hoveredCell.value)
    if (!stamp) {
      return undefined
    }
    const finished = finishedRowsOfFrames(project)
    return { ...stamp, lands: (row, column) => stamp.lands(row, column) && !finished({ row, column, layer: stamp.layer }) }
  })

  function onCellHover(row: number, column: number, layer?: Layer) {
    hoveredCell.value = { row, column, ...(layer ? { layer } : {}) }
  }

  function onHoverEnd() {
    hoveredCell.value = undefined
  }

  // Ctrl/Cmd+V (ticket 92): pastes at the hovered cell under any tool. Claims the chord from the browser only when
  // something was pasted, so a no-op leaves the browser's own handling alone.
  function pasteAtPointer(event: KeyboardEvent) {
    if (deps.readOnly?.()) return
    const hovered = hoveredCell.value
    const project = deps.currentProject()
    // Select hovers cells; every other tool hovers beads, which a Custom frame names by round and place (ticket 0594).
    const aim = hovered && project && deps.activeTool() !== 'select' ? pasteAimAtBead(project, hovered) : hovered
    if (deps.pasteAt(aim)) {
      event.preventDefault()
    }
  }

  function onCellPrimaryDown(row: number, column: number, layer?: Layer) {
    if (deps.spaceHeld()) {
      // Space+drag pans the canvas (ticket 95): never a paint/fill/erase/select, regardless of the active tool.
      return
    }

    if (!deps.currentProject()) {
      return
    }

    if (deps.readOnly?.()) {
      deps.onReadOnlyPress?.()
      return
    }

    if (deps.pickColorAt(row, column, layer)) {
      return
    }

    const tool = deps.activeTool()
    // The Hand tool moves the canvas (the surface handles the drag) and never changes a bead.
    if (tool === 'hand') {
      return
    }
    if (tool === 'select') {
      deps.beginSelectPress(row, column, layer)
      return
    }
    // Piece never drags: a tap selects the bead's Piece (ticket 414).
    if (tool === 'piece') {
      deps.tapPiece(row, column, layer)
      return
    }

    // Eraser (ticket 176): single-bead erase by default, so it works on touch.
    if (tool === 'erase') {
      deps.beginOrCommitPress('erase', null, row, column, layer)
      return
    }

    const color = deps.selectedColorHex()
    if (!color) {
      return
    }

    deps.beginOrCommitPress('paint', color, row, column, layer)
  }

  function onCellPrimaryMove(row: number, column: number, layer?: Layer) {
    onCellsPrimaryMove([layer ? { row, column, layer } : { row, column }])
  }

  /** The beads a drag crossed since the last move, in order (ticket 0674): Select follows the last, a stroke paints
   * them all in one step. */
  function onCellsPrimaryMove(cells: GridPosition[]) {
    const last = cells.at(-1)
    if (deps.spaceHeld() || !last || deps.readOnly?.()) {
      return
    }

    if (deps.activeTool() === 'select') {
      deps.extendSelection(last.row, last.column, last.layer)
      return
    }

    const mode = deps.strokeMode()
    if (mode === 'erase') {
      deps.paintStrokeCells(cells, null)
      return
    }

    if (mode !== 'paint') {
      return
    }

    const color = deps.selectedColorHex()
    if (!color) {
      return
    }

    deps.paintStrokeCells(cells, color)
  }

  return {
    hoveredCell,
    previewCells,
    previewStamp,
    onCellHover,
    onHoverEnd,
    pasteAtPointer,
    onCellPrimaryDown,
    onCellPrimaryMove,
    onCellsPrimaryMove,
  }
}
