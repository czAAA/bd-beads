import { FIRST_CONVERT_CHOICES } from './convertChoices'
import { createProjectFromImage } from './createProject'
import { namedDefaults } from './defaultColors'
import type { Project } from './project'

/** Grid's Step info demo (ConvertImage card, Step info; ticket 1388): its sample picture is a short peyote strip of black
 * and yellow Delicas, the same every time, never the person's picture. */
const COLUMNS = 40
const ROWS = 3

/** The bead the demo's cell settles on: a black one, a little left of the middle. */
export const GRID_DEMO_BEAD = { row: 1, column: 12 } as const

/** The strip as a Project, for the renderer: the converter's first Bead and Technique (Delica 11/0, peyote), yellow with
 * black diamonds in the Delica catalog's own black and yellow. */
export function gridDemoProject(): Project {
  const { beadId, technique } = FIRST_CONVERT_CHOICES
  const named = namedDefaults(beadId)
  const black = named?.black?.hex ?? null
  const yellow = named?.yellow?.hex ?? null
  const grid = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: COLUMNS }, (_, column) => ({ color: column % 7 === row || column % 7 === 6 - row ? black : yellow })),
  )
  return createProjectFromImage({ technique, beadId, size: { width: COLUMNS, height: ROWS, unit: 'beads' }, grid })
}
