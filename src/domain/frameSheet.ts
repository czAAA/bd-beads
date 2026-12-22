import type { FrameSheet } from './canvas'
import { laidFrameSheet } from './layerRecord'
import type { FrameRef } from './grid'
import { touch, type FrameLayer, type Project } from './project'

/** Removed with no sheet; a field left out is gone. A new Frame (or `anew`) lies as the Canvas does by the sheet's
 * quarter turns; a changed one keeps its angle and, unless the sheet gives another, its centre on the Table. Keeps
 * its id, Bead, Letters and Row progress, the sheet's winning. */
export function withFrameSheet(project: Project, sheet: (FrameSheet & Partial<FrameLayer>) | undefined, laid: { anew?: boolean; frame: FrameRef }): Project {
  return laidFrameSheet(project, sheet, { anew: laid.anew, frame: laid.frame })
}

/** Stamped as just-edited: what a Frame edit commits. */
export function touchFrameSheet(project: Project, sheet: (FrameSheet & Partial<FrameLayer>) | undefined, laid: { anew?: boolean; frame: FrameRef }): Project {
  return touch(withFrameSheet(project, sheet, laid), {})
}
