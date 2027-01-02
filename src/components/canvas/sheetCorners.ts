/** What a tablet's controls show and run, in the corners of the expanded sheet: each a second trigger of the Canvas
 * strip's, away meanwhile. */
export interface SheetCorners {
  canUndo: boolean
  canRedo: boolean
  /** None in the Homepage's demo, whose strip has no zoom and no Language. */
  zoomPercent?: number
  /** Beads since the last Project file, from the save ring's threshold on. */
  unsaved?: number
  undo: () => void
  redo: () => void
  zoomIn: () => void
  zoomOut: () => void
  fit: () => void
  save: () => void
  reportTranslation: () => void
}
