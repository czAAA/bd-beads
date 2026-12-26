import { firstFrameId } from '../../domain/layerRecord'
import { isFrameLayer, type FrameRef } from '../../domain/grid'
import { computed } from 'vue'
import type { Project } from '../../domain/project'
import { removeLineQuestion, removeLineRefusal, removeSelectedLine, type RemoveLineQuestion } from '../../domain/removeLine'
import type { Selection } from '../../domain/selection'
import { fillBlanks } from '../../domain/fillBlanks'
import { rowLabel } from '../../domain/rowNumbers'
import { plural } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import type { EditFn } from './useEdit'
import type { FlowDeps } from '../shell/flowDeps'

export interface RemoveLineFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'dialogs'> {
  edit: EditFn
  selection: () => Selection | undefined
}

function promptFor(asked: RemoveLineQuestion, t: Translations, locale: Locale): { title: string; message: string } {
  const words = t.removeLine
  if (asked.kind === 'across-rows') {
    return { title: words.columnTitle, message: plural(locale, asked.rows, words.acrossRows) }
  }
  if (asked.kind === 'progress-reset') {
    return { title: words.columnTitle, message: t.frame.techniqueAsk.message }
  }
  const several = asked.rows.last > asked.rows.first
  const finished = fillBlanks(several ? words.finishedRows : words.finishedRow, { number: rowLabel(asked.rows), backTo: asked.backTo })
  return { title: words.rowTitle, message: asked.shifts ? `${finished} ${words.rowsShift}` : finished }
}

function lineFrame(project: Project | undefined, selection: Selection | undefined): FrameRef {
  return selection && isFrameLayer(selection.layer) ? selection.layer : firstFrameId(project)
}

// One Edit, resetting Selection. Where the line touches finished rows the domain has a question, asked first. Deps are
// lazy.
export function useRemoveLineFlow(deps: RemoveLineFlowDeps) {
  const canRemoveSelectedLine = computed(() => {
    const project = deps.currentProject()
    return !!project && !removeLineRefusal(project, deps.selection(), lineFrame(project, deps.selection()))
  })

  /** The line it asks about waits in `pending`. */
  const question = deps.dialogs.question<RemoveLineQuestion>('remove-line')
  let pending: Selection | undefined

  function remove(selection: Selection | undefined) {
    deps.edit('frame', (project) => removeSelectedLine(project, selection, lineFrame(project, selection)))
  }

  function onRemoveSelectedLine() {
    const selection = deps.selection()
    const project = deps.currentProject()
    const asked = project && removeLineQuestion(project, selection, lineFrame(project, selection))
    if (asked) {
      pending = selection
      question.value = asked
      return
    }
    remove(selection)
  }

  /** Any finished passes the line held go with it, as one Undo step. */
  function confirmRemoveLine() {
    const selection = pending
    pending = undefined
    question.value = undefined
    remove(selection)
  }

  function cancelRemoveLine() {
    pending = undefined
    question.value = undefined
  }

  const removeLinePrompt = computed(() => question.value && promptFor(question.value, deps.messages(), deps.locale()))

  return { canRemoveSelectedLine, onRemoveSelectedLine, removeLinePrompt, confirmRemoveLine, cancelRemoveLine }
}
