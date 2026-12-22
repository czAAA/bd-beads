import { frameIdIn } from './frameId'
import { beadColorAt } from '../domain/layerBeads'
import { frameOf } from '../domain/layerRecord'
import { placeOf as placeOfFrame } from './placeOf'
import type { Project } from '../domain/project'
import { DEMO_COLORS, PEACOCK_COLORS } from '../homepage/inside/demoProjects'
import type { PeacockDrawing } from '../homepage/inside/peacock'

/** The demo's own: a barb is the eye's green, the ground deep green. */
const COLORS: Record<string, string> = Object.fromEntries(Object.entries(PEACOCK_COLORS).map(([part, color]) => [part, DEMO_COLORS[color]]))

/** In the Frame's own rows and columns, and the Canvas position it starts on. */
export function placeOf(project: Project) {
  const { rows, columns } = frameOf(project)!
  const { row, column } = placeOfFrame(project)
  return { row, column, rows, columns }
}

/** A line for each column, a part for each bead along. A bead of another color reads `?`, an empty one a space. */
export function linesOf(project: Project): string[] {
  const { rows, columns } = frameOf(project)!
  const part = (color: string | null) => (color ? (Object.keys(COLORS).find((key) => COLORS[key] === color.toLowerCase()) ?? '?') : ' ')
  return Array.from({ length: columns }, (_, line) => Array.from({ length: rows }, (_, along) => part(beadColorAt(project, along, line, frameIdIn(project)))).join(''))
}

/** Barbs read as the green they are painted in. */
export function painted(drawing: PeacockDrawing): string[] {
  return drawing.rows.map((line) => line.replaceAll('g', 'G'))
}
