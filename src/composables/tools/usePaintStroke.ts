import { ref } from 'vue'
import { layerAt, onLayer, type Layer, type OnLayerOptions } from '../../domain/layers'
import { isFillRefusal, type FillRefusal } from '../../domain/fill'
import { fillPressed, fillPreview, inFilledRegion, type FillPress, type FillPressReach } from '../../domain/fillPress'
import { paintCells } from '../../domain/drawing'
import { canvasMirrors, counterparts, type MirrorSetting } from '../../domain/mirror'
import type { GridPosition, PreviewCell } from '../../domain/grid'
import type { Project } from '../../domain/project'
import type { Tool } from '../../domain/tool'
import type { Edit } from '../project/useEdit'
import { sameFrame, type Rect } from '../../domain/canvas'
import type { FlowDeps } from '../shell/flowDeps'

export interface PaintStrokeDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'showToast'> {
  edit: Pick<Edit, 'edit' | 'beginStroke' | 'strokeStep' | 'endStroke' | 'cancelStroke'>
  activeTool: () => Tool
  /** A Select press ends on the same mouseup as a stroke does. */
  endSelectPress: () => void
  /** The first finger of a pinch was never a Select press either: it is forgotten, not taken for a tap. */
  cancelSelectPress: () => void
  /** A Fill is not mirrored, though on the Canvas the Mirror Area's edge is the flood's border. */
  mirror: () => MirrorSetting
  /** Bounds a Fill; nothing until the view is measured. */
  onScreen: () => Rect | undefined
  /** At the Fill's lift. */
  colorUsed: (hex: string) => void
}

// Cells touched during a stroke update the live Project directly, its save deferred to the end. Deps are read lazily.
export function usePaintStroke(deps: PaintStrokeDeps) {
  const strokeMode = ref<'paint' | 'erase' | null>(null)
  /** The stroke stays on the layer it began on, however far the pointer goes (ADR 0066). */
  let strokeLayer: Layer = 'canvas'
  /** Counts the Fill presses refused: the canvas shows the not-allowed cue each time it grows. */
  const fillRefusals = ref(0)
  /** Waits for the press's lift (ADR 0098). */
  let pendingFill: FillPress | undefined

  function beginStroke(mode: 'paint' | 'erase', layer: Layer) {
    strokeMode.value = mode
    strokeLayer = layer
    deps.edit.beginStroke()
  }

  // Bound to mouseup/pointerup on the whole app shell since a drag can end anywhere, and to pointercancel so an
  // OS-interrupted touch/pen stroke doesn't leave strokeMode stuck.
  function endStroke() {
    deps.endSelectPress()

    strokeMode.value = null

    // A no-op when the mouseup wasn't ending a stroke at all.
    deps.edit.endStroke()

    commitFill()
  }

  /** A cancelled pointer ends its stroke as a lift does, but a Fill waiting for its lift is dropped. */
  function endCancelledStroke() {
    pendingFill = undefined
    endStroke()
  }

  /** The first finger of a pinch was never a stroke, nor is a press a hold takes over: what it painted is dropped,
   * and a Fill still waiting. */
  function cancelStroke() {
    pendingFill = undefined
    deps.cancelSelectPress()
    strokeMode.value = null
    deps.edit.cancelStroke()
  }

  // Defers its save: a stroke touches hundreds of cells a second.
  function paintStrokeCell(row: number, column: number, color: string | null, layer?: Layer) {
    paintStrokeCells([layer ? { row, column, layer } : { row, column }], color)
  }

  /** Each bead is kept or refused by the rules as if it came alone, and the lot lands in the library, and on screen,
   * once. */
  function paintStrokeCells(cells: GridPosition[], color: string | null) {
    // The pointer is over the other layer, where this one's positions are not (ADR 0066): nothing lands.
    const landing = cells.filter((cell) => (cell.layer ?? 'canvas') === strokeLayer)
    if (landing.length === 0) {
      return
    }
    deps.edit.strokeStep(
      ...landing.map((cell) => (project: Project) => {
        const sources = [{ row: cell.row, column: cell.column }]
        // The Frame holds only its own positions: a stroke that began in it leaves nothing where the pointer goes outside.
        return onLayer(project, strokeLayer, (sheet) => paintCells(sheet, counterparts(sheet, deps.mirror(), sources).positions, color), counterpartsThrough(() => sources))
      }),
    )
  }

  /** While the Mirror is on the Canvas, a counterpart lands under the Frame's footprint, hidden; the command's own
   * sources, and everything otherwise, the Frame keeps untouched. */
  function counterpartsThrough(sources: () => readonly GridPosition[]): OnLayerOptions {
    if (!canvasMirrors(deps.mirror())) return {}
    return { underFrame: (position) => !sources().some((source) => source.row === position.row && source.column === position.column) }
  }

  /** A Fill lands when the press lifts, wherever the pointer is by then (ADR 0098), so a press that is dropped
   * leaves nothing behind. */
  function beginOrCommitPress(mode: 'paint' | 'erase', color: string | null, row: number, column: number, named?: Layer) {
    const project = deps.currentProject()
    if (!project) {
      return
    }

    const layer = layerAt(project, { row, column, ...(named ? { layer: named } : {}) })
    if (deps.activeTool() === 'fill') {
      pendingFill = { color, row, column, layer }
      return
    }

    beginStroke(mode, layer)
    paintStrokeCell(row, column, color, layer)
  }

  /** Not mirrored: the flood lands where it was pressed. */
  function commitFill() {
    const pending = pendingFill
    pendingFill = undefined
    if (!pending || !deps.currentProject()) {
      return
    }
    let refused: FillRefusal | undefined
    if (pending.color) deps.colorUsed(pending.color)
    deps.edit.edit('drawing', (current) => {
      const made = fillPressed(current, pending, fillReach())
      if (!isFillRefusal(made)) return made
      // Refused, it lands nowhere: the beads as they were leave no Undo step, nothing saved.
      refused = made
      return current
    })
    if (refused) {
      fillRefusals.value += 1
      const t = deps.messages().tools
      deps.showToast('fill-refused', refused === 'open' ? t.fillOpenMessage : t.fillTooBigMessage, 'info')
    }
  }

  function fillReach(): FillPressReach {
    return { mirror: deps.mirror(), onScreen: deps.onScreen() }
  }

  /** Kept with what it was made from: a hover anywhere in the last preview's region floods nothing again. */
  let lastPreview: { project: Project; color: string; layer: Layer; reach: FillPressReach; region: Project; cells: PreviewCell[] } | undefined

  /** By the press's own command and rules, so the hover preview shows what the press would do. */
  function fillPreviewCells(project: Project, hovered: GridPosition, color: string): PreviewCell[] {
    const layer = layerAt(project, hovered)
    const reach = fillReach()
    const last = lastPreview
    if (last && last.project === project && last.color === color && last.layer === layer && sameReach(last.reach, reach) && inFilledRegion(project, last.region, layer, hovered)) {
      return last.cells
    }
    const { cells, region } = fillPreview(project, { row: hovered.row, column: hovered.column, layer, color }, reach)
    lastPreview = { project, color, layer, reach, region, cells }
    return cells
  }

  return { strokeMode, fillRefusals, fillPreviewCells, beginStroke, endStroke, endCancelledStroke, cancelStroke, paintStrokeCell, paintStrokeCells, beginOrCommitPress }
}

function sameReach(a: FillPressReach, b: FillPressReach): boolean {
  return a.mirror === b.mirror && sameFrame(a.onScreen, b.onScreen)
}
