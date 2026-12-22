import { FIRST_CONVERT_CHOICES } from './convertChoices'
import { createProjectFromImage } from './createProject'
import { namedDefaults } from './defaultColors'
import type { Project } from './project'

/** The Step info demo's sample picture is the same every time, never the person's. */
const COLUMNS = 40
const ROWS = 3

/** A black one, a little left of the middle. */
export const GRID_DEMO_BEAD = { row: 1, column: 12 } as const

/** Yellow with black diamonds, in the Delica catalog's own black and yellow. */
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
