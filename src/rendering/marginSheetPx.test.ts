import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers, withPictureTurned } from '../testUtils/layerFields'
import { marginSheetPx } from './projectRenderer'

describe('the Margin sheet\'s box round its Frame (ticket 1558)', () => {
  const project = withLayers(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 8, height: 8, unit: 'beads' } }), { frame: { technique: 'loom', row: 0, column: 0, rows: 6, columns: 4, beads: {} } })

  it.each([[0, 'top'], [90, 'left'], [180, 'bottom'], [270, 'right']] as const)('is five beads deep on the side a drawing turned %i° brings to the top, four on the others, its scale by the four', (turn, side) => {
    const turned = withPictureTurned(project, turn)
    const { sheet, footprint, band } = marginSheetPx(turned, frameIdIn(turned))!
    const beads = { top: footprint.y - sheet.y, left: footprint.x - sheet.x, bottom: sheet.y + sheet.height - footprint.y - footprint.height, right: sheet.x + sheet.width - footprint.x - footprint.width }
    for (const [each, px] of Object.entries(beads)) expect(px / 20, each).toBeCloseTo(each === side ? 5 : 4, 9)
    expect(band).toBe(80)
  })
})
