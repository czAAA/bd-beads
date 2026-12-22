import { computed, type Ref } from 'vue'
import { rotateLayerSelection, type TurnRun } from '../../domain/rotate'
import { beadsOfLayer } from '../../domain/layerRecord'
import { selectionInFinishedRows, selectionLayer, type PastedStagger, type Selection } from '../../domain/selection'
import { plural } from '../../i18n/plural'
import type { EditFn } from '../project/useEdit'
import type { FlowDeps } from '../shell/flowDeps'

export interface RotateSelectionFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'showToast'> {
  edit: EditFn
  selection: Ref<Selection | undefined>
  /** What the last Paste left for a quarter turn to line up with. */
  pasted?: () => PastedStagger | undefined
  announce: (message: string) => void
  onUndo: () => void
}

// One drawing Edit about the Selection's centre (ADR 0052), held back where the Selection reaches into finished rows
// and trimmed where it lands on them.
export function useRotateSelectionFlow(deps: RotateSelectionFlowDeps) {
  /** The turns running on one Selection, worked out from its beads as first selected. */
  let run: TurnRun | undefined

  const heldBack = computed(() => {
    const selection = deps.selection.value
    const project = deps.currentProject()
    return !!selection && !!project && selectionInFinishedRows(project, selection)
  })

  function onRotate(): void {
    const selection = deps.selection.value
    const before = deps.currentProject()
    // Shift+R reaches here without asking the control, so the rule is checked here too.
    if (!selection || !before || heldBack.value) {
      return
    }

    let turnedSelection = selection
    let turnedCovered = 0
    let turnedDropped = 0
    let turnedRun: TurnRun | undefined
    const outcome = deps.edit('drawing', (project) => {
      const turned = rotateLayerSelection(project, selection, { run, pasted: deps.pasted?.() })
      turnedRun = turned.run
      turnedSelection = turned.selection
      turnedCovered = turned.covered
      turnedDropped = turned.dropped
      return turned.project
    })
    deps.selection.value = turnedSelection
    // The beads as the Edit left them, which may be fewer than the turn put down.
    const after = deps.currentProject()
    run = turnedRun && after && { ...turnedRun, beads: beadsOfLayer(after, selectionLayer(turnedSelection))! }

    const covered = outcome.kind === 'applied' ? turnedCovered : 0
    const dropped = outcome.kind === 'applied' ? turnedDropped : 0
    const t = deps.messages()
    if (dropped > 0) {
      deps.showToast('selection-rotated', plural(deps.locale(), dropped, t.tools.droppedOnShapeMessage), 'info', { label: t.palette.undoButton, run: deps.onUndo })
    } else if (covered > 0) {
      deps.showToast('selection-rotated', t.frame.rotateCoveredMessage, 'info', { label: t.palette.undoButton, run: deps.onUndo })
    } else {
      deps.announce(t.frame.announceSelectionRotated)
    }
  }

  return { onRotate, heldBack }
}
