import { beadsFromColors } from '../../../domain/canvas'
import { createProject } from '../../../domain/createProject'
import { firstFrameId, withLayer } from '../../../domain/layerRecord'
import type { Project } from '../../../domain/project'
import type { Hand } from '../../../homepage/inside/hand'
import { DEMO_TECHNIQUE } from '../../../homepage/inside/demoProjects'
import { SEA_GLASS } from '../../seaGlass'

/** The Article's own band: as wide as its even one, 23 passes long as its thread formula. */
const BAND = { columns: 6, rows: 12 }

const PASSES = 5
/** Long enough to see the marks move on, in ms. */
const LOOK = 1100

/** The stripe of the Article's first drawing, climbing from the first row. */
function colorAt(row: number, column: number): string {
  const half = 2 * (BAND.rows - 1 - row) + (column % 2 === 0 ? 1 : 0)
  return (column + half) % 6 === 1 ? SEA_GLASS.second.hex : SEA_GLASS.base.hex
}

export function project(): Project {
  const created = createProject({ technique: DEMO_TECHNIQUE, beadId: 'miyuki/delica/11-0', size: { unit: 'beads', width: BAND.columns, height: BAND.rows }, background: 1 })
  const beads = Array.from({ length: BAND.rows }, (_, row) => Array.from({ length: BAND.columns }, (_, column) => colorAt(row, column)))
  return withLayer(created, firstFrameId(created), { beads: beadsFromColors(beads) })
}

export default async function rowDone(hand: Hand): Promise<void> {
  await hand.wait(LOOK)
  for (let pass = 0; pass < PASSES; pass++) {
    await hand.press('margin-progress-next')
    await hand.wait(LOOK)
  }
}
