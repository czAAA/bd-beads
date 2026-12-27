import { nextTick } from 'vue'
import type { ExportOpener } from '../../composables/shell/openPanel'
import type { FrameEdge } from '../../domain/frame'
import type { FrameSettings } from '../../domain/frameShape'
import type { Background, Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'

/** Bound to one Frame where the margin views are mounted (CanvasPanel). A part with controls alone picks the ones it
 * uses; one that hands them on takes them all, so a new action never touches it. */
export interface FrameActions {
  /** Off while it is already on the whole Frame. */
  mirror: () => void
  rotate: () => void
  toggleEdit: () => void
  addToShelf: () => void
  remove: () => void
  toggleExpand: () => void
  openExport: (opener: ExportOpener) => void
  exportPng: (part: Project) => void
  exportPdf: (part: Project) => void
  saveMotifFile: () => void
  rename: (name: string) => void
  saveMakerName: (name: string) => void
  setTechnique: (technique: Technique) => void
  setSetting: (id: string, value: number) => void
  /** Asks first, as Reset progress does. */
  replaceBead: (beadId: string) => void
  setLetters: (on: boolean) => void
  setColorCounts: (on: boolean) => void
  setBeadOrder: (on: boolean) => void
  setBackground: (background: Background) => void
  step: (edge: FrameEdge, step: 1 | -1) => void
  resize: (columns: number, rows: number) => void
  setSettings: (change: FrameSettings) => void
  /** The size fields are gone: held steppers settle into their one Undo step. */
  settleSettings: () => void
  moveRow: (delta: number) => void
  resetProgress: () => void
  toggleRowHighlight: () => void
}

/** A popover or sheet closes before a question comes up; for Replace bead? once the picker that asked has handed its
 * focus back. */
export const closingBeforeQuestions = (actions: FrameActions, close: () => void): FrameActions => ({
  ...actions,
  resetProgress: () => {
    close()
    actions.resetProgress()
  },
  replaceBead: async (beadId) => {
    await nextTick()
    close()
    actions.replaceBead(beadId)
  },
})
