import { expect, it } from 'vitest'
import { createProject } from '../../domain/createProject'
import { withCanvas } from '../../domain/layerRecord'
import { moveToRow } from '../../domain/rowProgress'
import { mountAt } from '../../testUtils/browserFit'
import { frameIdIn } from '../../testUtils/frameId'
import RowProgressControls from './RowProgressControls.vue'

/** Clockwise from the icon as drawn, as the page computes it. */
function drawnTurn(root: HTMLElement, control: string): number {
  const icon = root.querySelector(`[data-testid="strip-${control}"] svg`)!
  const { a, b } = new DOMMatrix(getComputedStyle(icon).transform)
  return Math.round((Math.atan2(b, a) * 180) / Math.PI)
}

// The class alone proves nothing: a rule can miss a button inside its Tooltip's wrapper (ticket 1504).
it.each([
  ['loom', 0, 0],
  ['loom', 90, 90],
  ['peyote', 0, -90],
  ['brick', 0, 180],
] as const)('draws a new %s Frame\'s arrows, the Table at %i°, turned by %i°, on a button enabled or not, with words or without', async (technique, tableTurn, turn) => {
  const project = withCanvas(createProject({ technique, beadId: 'miyuki-delica-11-0', size: { width: 6, height: 12, unit: 'beads' } }), { tableTurn })
  const frame = frameIdIn(project)
  for (const pass of [0, 1, 999]) {
    for (const form of [{ drop: 0 }, { drop: 3 }, { drop: 3, phone: 'upright' }]) {
      const { root, unmount } = await mountAt(RowProgressControls, { project: moveToRow(project, pass, frame), frame, testid: 'strip', ...form }, { locale: 'en', width: 768 })
      for (const control of ['previous', 'next']) expect(drawnTurn(root, control), `${control}, pass ${pass}, ${JSON.stringify(form)}`).toBe(turn)
      unmount()
    }
  }
})
