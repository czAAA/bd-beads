import type { Bead } from './beads'
import type { BeadMap, FrameSheet } from './canvas'
import type { Weave } from './weave'
import type { PaletteIds, PaletteCodes } from './palette'
import type { SwatchLetters } from './swatchLetters'
import type { MirrorSetting } from './mirror'
import type { ReferenceImage } from './referenceImage'

// The record and `touch` alone; the operations live by concern in their own modules.

export interface Cell {
  color: string | null
}

/** Not what a Project stores (it stores `beads`), but what Convert image produces and what older Projects were saved
 * as. */
export type Grid = Cell[][]


/** A numbered position in the theme's list, 1 to 3, kept across light and dark, or a Custom color as `#rrggbb`, one
 * for both themes. */
export type Background = number | string

export interface LayerFields extends Weave {
  /** Unique within the Project. */
  id: string
  beadId: string
  /** Saved in the file so the layer opens, draws and is sized the same whatever the catalog later does (ADR 0072).
   * Absent only for an id the catalog never had; a file without one gets it on open. */
  bead?: Bead
  /** A view saved with the layer. Absent on one saved before it had one, which shows the device's last pick. */
  background?: Background
  /** By the layer's own positions. */
  beads: BeadMap
  /** Prints each bead's Swatch letter on the Frame, the PNG and the PDF. Absent means off. */
  letters?: boolean
  /** The dimming of finished rows and the current-row ring. Absent means on; only a Frame's switch shows. */
  rowMarks?: false
  /** Absent means on; only a Frame's switch shows. */
  colorCounts?: false
  /** Absent means off; only a Frame's switch shows. */
  beadOrder?: true
}

export interface CanvasLayer extends LayerFields {
  /** The Project's name, and the file's: one value. */
  name: string
  /** Its own quarter turn on the Table: 0, 90, 180 or 270 degrees clockwise. Only Rotate canvas turns it, and no
   * other layer follows it. A view, never a data transform. */
  orientation: number
  /** In mm on the Table: Rotate canvas moves it with the middle of the view it turns about. A view of this session,
   * never saved: a file's Frames are placed from the Canvas's origin. Absent, at the Table's origin. */
  origin?: { x: number; y: number }
  /** How far the whole Table, every layer together, is shown turned on screen, in degrees clockwise, any angle. A
   * view saved with the Project, never an Undo step and in no export. Absent: upright. */
  tableTurn?: number
}

export interface FrameLayer extends LayerFields, FrameSheet {
  /** Its own quarter turn on the Table: 0, 90, 180 or 270 degrees clockwise, whatever any other layer's.
   * `quarterTurns` is read from it (layerRecord's frameById). */
  angle: number
  /** Its centre on the Table, in mm: nothing snaps it to the Canvas's lattice. */
  centre: { x: number; y: number }
  /** The pass of the Frame's Row order the weaver is on, 0 the first; one past the last means every pass is done. */
  rowProgress: number
}

/** The Canvas first, then its Frames. */
type Layers = [CanvasLayer, ...FrameLayer[]]

export interface Project {
  id: string
  /** Read and written through layerRecord.ts. */
  layers: Layers
  /** The id of every swatch in slot order, default and added, each section's together. Shared by every layer and
   * following none of their Beads (ADR 0103). */
  palette: PaletteIds
  /** By the swatch's hex: what puts it in that catalog's section. Painted cells keep only their hex. Absent when no
   * swatch has a code. */
  paletteCodes?: PaletteCodes
  /** By the swatch's hex. Only missing in a file from before letters, which opening fills in Palette order. */
  paletteLetters?: SwatchLetters
  /** Printed on exports and the background watermark. Absent: no name printed. */
  makerName?: string
  /** Absent on a Project saved before Mirror, which reads as off. */
  mirror?: MirrorSetting
  /** A view saved with the Project; the picture's bytes are kept beside the library (ADR 0089). */
  referenceImage?: ReferenceImage
  /** Absent until a Frame is edited, or once that Frame is gone: read it through `lastEditedFrameId`. */
  lastEditedFrame?: string
  createdAt: number
  updatedAt: number
  /** When the Project last reached this device's storage. Absent on older Projects, whose updatedAt stands in
   * (`lastSaved`). */
  savedAt?: number
}

/** Stamps the Project as just-edited. */
export function touch(project: Project, changes: Partial<Project>): Project {
  return { ...project, ...changes, updatedAt: Date.now() }
}
