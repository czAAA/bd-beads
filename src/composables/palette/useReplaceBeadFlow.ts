import { computed } from 'vue'
import { beadPitchMm, findBead, type Bead } from '../../domain/beads'
import { isFrameLayer, type Layer } from '../../domain/grid'
import { relaidInBead } from '../../domain/changeFrame'
import { fringeStyleOf } from '../../domain/frameShape'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import { replaceBead } from '../../domain/projectBead'
import { estimatedSizeMm, formatSizeInMm } from '../../domain/projectSize'
import type { EditFn } from '../project/useEdit'
import { fillBlanks } from '../../domain/fillBlanks'
import type { FlowDeps } from '../shell/flowDeps'

export interface ReplaceBeadFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'dialogs'> {
  edit: EditFn
}

/** Picked in a layer's own Layer settings, so it never asks which layer. Deps are read lazily. */
export function useReplaceBeadFlow(deps: ReplaceBeadFlowDeps) {
  const pending = deps.dialogs.question<{ layer: Layer; beadId: string }>('replace-bead')

  const pendingBead = computed(() => {
    const id = pending.value?.beadId
    return id ? findBead(id) : undefined
  })

  /** Says that the design and bead count stay. A Looped fringe's loops take as many of the new Bead as fit, and it
   * says so. */
  const confirmMessage = computed(() => {
    const project = deps.currentProject()
    const bead = pendingBead.value
    const layer = pending.value?.layer
    const frame = project && layer && isFrameLayer(layer) ? frameById(project, layer) : undefined
    const own = project && layer && (layer === 'canvas' || frame) ? beadOfLayer(project, layer).bead : undefined
    if (!bead || !layer || !own) {
      return ''
    }

    const t = deps.messages()
    const mm = (size: { widthMm: number; heightMm: number }) => formatSizeInMm(size, t.form.unitMm, deps.locale())
    // A Bead's size as it lies in the work, its width with the correction the Estimated size counts too.
    const beadSize = (of: Bead) => mm({ widthMm: beadPitchMm(of), heightMm: of.heightMm })
    const sizes = { old: beadSize(own), new: beadSize(bead) }
    if (layer === 'canvas' || !frame) {
      return fillBlanks(t.replaceBead.canvasMessage, sizes)
    }
    return fillBlanks(fringeStyleOf(frame) === 'looped' ? t.replaceBead.frameLoopsMessage : t.replaceBead.frameMessage, {
      ...sizes,
      newSize: mm(estimatedSizeMm(frame, bead, frame.technique)),
      oldSize: mm(estimatedSizeMm(frame, own, frame.technique)),
    })
  })

  function onRequestReplaceBead(layer: Layer, beadId: string) {
    if (deps.currentProject()) {
      pending.value = { layer, beadId }
    }
  }

  function onCancelReplaceBead() {
    pending.value = undefined
  }

  /** One undo step, exempt from the lock as it draws nothing; a Custom frame's rectangle follows its new layout in
   * it. The Palette and its codes stay (ADR 0103). */
  function onConfirmReplaceBead() {
    const bead = pendingBead.value
    const chosen = pending.value?.layer
    pending.value = undefined
    if (!bead || !chosen) return
    deps.edit('exempt', (project) => {
      const replaced = replaceBead(project, bead, chosen)
      return isFrameLayer(chosen) ? relaidInBead(project, replaced, chosen) : replaced
    })
  }

  return {
    replaceBeadPendingBead: pendingBead,
    replaceBeadConfirmMessage: confirmMessage,
    onRequestReplaceBead,
    onCancelReplaceBead,
    onConfirmReplaceBead,
  }
}
