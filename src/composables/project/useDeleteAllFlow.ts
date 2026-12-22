import { deleteAll } from '../../domain/drawing'
import type { EditFn } from './useEdit'
import type { FlowDeps } from '../shell/flowDeps'

export interface DeleteAllFlowDeps extends Pick<FlowDeps, 'currentProject' | 'dialogs'> {
  edit: EditFn
}

export function useDeleteAllFlow(deps: DeleteAllFlowDeps) {
  /** The global Escape handler defers to the modal's own while this is true, rather than also backing out of Select. */
  const deleteAllConfirmOpen = deps.dialogs.flag('delete-all')

  function onRequestDeleteAll() {
    if (deps.currentProject()) {
      deleteAllConfirmOpen.value = true
    }
  }

  function onCancelDeleteAll() {
    deleteAllConfirmOpen.value = false
  }

  /** An exempt Edit: it ignores the Row progress lock on purpose. */
  function onConfirmDeleteAll() {
    deleteAllConfirmOpen.value = false

    deps.edit('exempt', deleteAll)
  }

  return { deleteAllConfirmOpen, onRequestDeleteAll, onCancelDeleteAll, onConfirmDeleteAll }
}
