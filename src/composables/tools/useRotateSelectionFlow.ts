import { computed, type Ref } from 'vue'
import { rotateLayerSelection, type TurnRun } from '../../domain/rotate'
import { beadsOfLayer } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { selectionInFinishedRows, selectionLayer, type PastedStagger, type Selection } from '../../domain/selection'
import { plural } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import type { MessageTone, Toast } from '../ui/useToasts'
import type { EditFn } from '../project/useEdit'

export interface RotateSelectionFlowDeps {
  edit: EditFn
  currentProject: () => Project | undefined
  /** The Select tool's Selection: Rotate turns it, and the turned rectangle takes its place. */
  selection: Ref<Selection | undefined>
  /** What the last Paste left for a quarter turn to line up with (spec 1374). */
  pasted?: () => PastedStagger | undefined
  announce: (message: string) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: Toast['action']) => void
  onUndo: () => void
  messages: () => Translations
  /** The language a counted Message is worded in. */
  locale: () => Locale
}

// Rotate (CONTEXT.md, ADR 0052): a quarter turn of the Selection's beads about its centre as one drawing Edit, held back
// where the Selection reaches into finished rows and trimmed where it lands on them (ticket 0647). The turned rectangle
// becomes the Selection; a Message says when it covered beads, with Undo, or how many a Custom frame dropped (0594).
export function useRotateSelectionFlow(deps: RotateSelectionFlowDeps) {
  /** The turns running on one Selection, worked out from its beads as first selected (spec 1374). */
  let run: TurnRun | undefined

  /** Whether the Selection reaches into finished rows, so Rotate shows disabled and saying why. */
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
