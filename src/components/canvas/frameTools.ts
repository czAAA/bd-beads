import { computed } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { frameAllows } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { BAND_ORDER, type BandToolId } from '../../rendering/marginBand'
import type { FrameActions } from './frameActions'
import type { FrameToolItem } from './framePopoverTools'

export interface FrameToolPlace {
  mirrorOn: () => boolean
  actions: () => Pick<FrameActions, 'mirror' | 'rotate' | 'toggleEdit' | 'addToShelf' | 'remove'>
  openExport: () => void
  openColor: () => void
}

/** One list for the margin sheet's band, its ··· popover and the expanded sheet's top line. */
export function useFrameTools(project: () => Project, frame: () => FrameId, { mirrorOn, actions, openExport, openColor }: FrameToolPlace) {
  const controls = {
    mirror: controlAction('mirror-frame'),
    rotate: controlAction('rotate-frame'),
    edit: controlAction('edit-frame'),
    export: controlAction('strip-export'),
    shelf: controlAction('add-frame-to-shelf'),
    color: controlAction('margin-color'),
    remove: controlAction('remove-frame'),
  }
  const run: Record<BandToolId, () => void> = {
    mirror: () => actions().mirror(),
    rotate: () => actions().rotate(),
    edit: () => actions().toggleEdit(),
    export: openExport,
    shelf: () => actions().addToShelf(),
    color: openColor,
    remove: () => actions().remove(),
  }
  /** Mirror the whole Frame and Rotate Frame only where it can be turned. Edit Frame stays offered with a row done,
   * disabled there saying why. */
  const ids = computed(() => {
    const rotatable = frameAllows(project(), 'rotate', frame())
    const offered: Record<BandToolId, boolean> = { mirror: rotatable, rotate: rotatable, edit: frameAllows(project(), 'resize', frame()), export: true, shelf: true, color: true, remove: true }
    return BAND_ORDER.filter((id) => offered[id])
  })
  const items = computed(() => ids.value.map((id): FrameToolItem => ({ id, action: controls[id], run: run[id], ...(id === 'mirror' ? { checked: mirrorOn() } : {}) })))
  return { controls, ids, items }
}
