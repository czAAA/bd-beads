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

export interface CanvasPointerDeps extends Pick<FlowDeps, 'currentProject'> {
  activeTool: () => Tool
  spaceHeld: () => boolean
  strokeMode: () => 'paint' | 'erase' | null
  selectedColorHex: () => string | null
  pastePreviewCells: (project: Project, hovered: GridPosition) => PreviewCell[]
  pastePreviewStamp: (project: Project, hovered: GridPosition) => PasteStamp | undefined
  /** The whole region a Fill would change, or none. */
  fillPreviewCells: (project: Project, hovered: GridPosition, color: string) => PreviewCell[]
  beginSelectPress: (row: number, column: number, layer?: Layer) => void
  extendSelection: (row: number, column: number, layer?: Layer) => void
  tapPiece: (row: number, column: number, layer?: Layer) => void
  beginOrCommitPress: (mode: 'paint' | 'erase', color: string | null, row: number, column: number, layer?: Layer) => void
  /** A null color erases. One call is one stroke step. */
  paintStrokeCells: (cells: GridPosition[], color: string | null) => void
  /** True when something was pasted. */
  pasteAt: (cell: GridPosition | undefined) => boolean
  /** True when Pick color is on and took this press. */
  pickColorAt: (row: number, column: number, layer?: Layer) => boolean
  mirror: () => MirrorSetting
  /** Open in another tab: no tool acts, and no preview shows. */
  readOnly?: () => boolean
  /** Hears a press the read-only Canvas took no notice of, to say why. */
  onReadOnlyPress?: () => void
}

export function useCanvasPointer(deps: CanvasPointerDeps) {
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
    // The Eraser previews only what it would remove.
    return cells.filter((cell) => beadColorAt(project, cell.row, cell.column, cell.layer) !== null).map((cell) => ({ ...cell, erases: true as const }))
  }

  const previewCells = computed<PreviewCell[]>(() => {
    const project = deps.currentProject()
    if (!project || !hoveredCell.value || deps.readOnly?.()) {
      return []
    }
    // Unmirrored, as a Fill is; kept as made, so a hover within the region hands the overlay the same list.
    const color = deps.selectedColorHex()
    if (deps.activeTool() === 'fill' && color) {
      return deps.fillPreviewCells(project, hoveredCell.value, color)
    }
    const finished = finishedRowsOfFrames(project)
    return cellsUnderCursor(project, hoveredCell.value).filter((cell) => !finished(cell))
  })

  // As a stamp, a pasted block moves with the pointer without listing its beads.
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

  // Claims the chord from the browser only when something was pasted, so a no-op leaves the browser's own handling
  // alone.
  function pasteAtPointer(event: KeyboardEvent) {
    if (deps.readOnly?.()) return
    const hovered = hoveredCell.value
    const project = deps.currentProject()
    // Select hovers cells; every other tool hovers beads, which a Custom frame names by round and place.
    const aim = hovered && project && deps.activeTool() !== 'select' ? pasteAimAtBead(project, hovered) : hovered
    if (deps.pasteAt(aim)) {
      event.preventDefault()
    }
  }

  function onCellPrimaryDown(row: number, column: number, layer?: Layer) {
    if (deps.spaceHeld()) {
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
    if (tool === 'hand') {
      return
    }
    if (tool === 'select') {
      deps.beginSelectPress(row, column, layer)
      return
    }
    // Piece never drags.
    if (tool === 'piece') {
      deps.tapPiece(row, column, layer)
      return
    }

    // A tap erases one bead, so the Eraser works on touch.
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

  /** The beads a drag crossed since the last move, in order: Select follows the last, a stroke paints them all in
   * one step. */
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
