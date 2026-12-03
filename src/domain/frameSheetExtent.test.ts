// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { frameGeometryOf } from './frameGeometryOf'
import { cellWidthMm } from './layerWeave'
import { createProject } from './createProject'
import { rotateFrame } from './rotate'
import { cellUnder, coversOf, frameBoxesOf, tablePointOf } from './sheets'
import type { Project } from './project'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'

const TECHNIQUES = ['loom', 'peyote', 'brick'] as const

/** A Canvas of one Technique with a 5 × 6 Frame of another, turned `turns` quarters. */
function framed(canvas: (typeof TECHNIQUES)[number], frame: (typeof TECHNIQUES)[number], turns: number): Project {
  const base = createProject({ technique: canvas, beadId: 'toho-cube-1.5mm', size: { width: 40, height: 40, unit: 'beads' } })
  let project = withLayers(base, { beads: {}, frame: { row: 10, column: 10, rows: 5, columns: 6, beads: {}, technique: frame } })
  for (let turn = 0; turn < turns; turn += 1) project = rotateFrame(project, frameIdIn(project))!
  return project
}

describe('a Frame turned on the Table is as big as it is drawn (ticket 1241)', () => {
  it('has the upright Frame box and sheet, swapped on a quarter turn, with no half bead over', () => {
    for (const canvas of TECHNIQUES) {
      for (const frame of TECHNIQUES) {
        const size = (project: Project) => {
          const { frame: box, sheet } = frameBoxesOf(project, frameIdIn(project))!
          return [box.right - box.left, box.bottom - box.top, sheet.right - sheet.left, sheet.bottom - sheet.top]
        }
        const [width, height] = size(framed(canvas, frame, 0))
        for (const turns of [1, 2, 3]) {
          const [w, h, sw, sh] = size(framed(canvas, frame, turns))
          const swapped = turns % 2 === 1
          const label = `${frame} Frame on ${canvas} turned ${turns}`
          expect([w, h], label).toEqual(swapped ? [height, width].map((n) => expect.closeTo(n, 9)) : [width, height].map((n) => expect.closeTo(n, 9)))
          // The margin is 4 positions of the turned Frame's own step: only the Frame's size is asserted exactly.
          expect(sw - w, label).toBeGreaterThan(0)
          expect(sh - h, label).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('what a sheet hides is what lies under it (ticket 1241)', () => {
  it('hides every Canvas position whose centre is inside the sheet, and none more than 3/4 of a bead outside it', () => {
    for (const canvas of TECHNIQUES) {
      for (const frame of TECHNIQUES) {
        for (const turns of [0, 1]) {
          const project = framed(canvas, frame, turns)
          const { sheet } = frameBoxesOf(project, frameIdIn(project))!
          const { sheet: cover } = coversOf(project)[0]!
          const label = `${frame} Frame on ${canvas} turned ${turns}`
          for (let row = 0; row < 40; row += 1) {
            for (let column = 0; column < 40; column += 1) {
              const { x, y } = tablePointOf(project, { row, column })
              const under = row >= cover.row && row < cover.row + cover.rows && column >= cover.column && column < cover.column + cover.columns
              const inside = x > sheet.left + 1e-6 && x < sheet.right - 1e-6 && y > sheet.top + 1e-6 && y < sheet.bottom - 1e-6
              if (inside) expect(under, `${label} at ${row},${column}`).toBe(true)
              // shortcut: the cover is a rectangle, so a staggered edge row may hide a bead centred half a bead outside; per-row covers when a hidden half bead shows (ticket 1241).
              const near = x > sheet.left - 0.75 - 1e-6 && x < sheet.right + 0.75 + 1e-6 && y > sheet.top - 0.75 - 1e-6 && y < sheet.bottom + 0.75 + 1e-6
              if (under) expect(near, `${label} at ${row},${column}`).toBe(true)
            }
          }
        }
      }
    }
  })
})

describe('a Canvas position finds the Frame cell under it from the drawn box (ticket 1241)', () => {
  it('finds a cell whose bead centre lies within 3/4 of a bead of the position, on a Canvas of its own Weave', () => {
    for (const technique of TECHNIQUES) {
      for (const turns of [1, 2, 3]) {
        const project = framed(technique, technique, turns)
        const ref = frameIdIn(project)
        const [geometry, mm, { frame }] = [frameGeometryOf(project, ref), cellWidthMm(project, ref), frameBoxesOf(project, ref)!]
        let found = 0
        for (let row = 0; row < 40; row += 1) {
          for (let column = 0; column < 40; column += 1) {
            const cell = cellUnder(project, ref, { row, column })
            if (!cell) continue
            found += 1
            const { box } = geometry.place(cell)!
            const point = tablePointOf(project, { row, column })
            expect(Math.abs(frame.left + (box.x + box.width / 2 - geometry.drawn!.x) * mm - point.x), `${technique} turned ${turns}`).toBeLessThan(mm * 0.75)
            expect(Math.abs(frame.top + (box.y + box.height / 2 - geometry.drawn!.y) * mm - point.y), `${technique} turned ${turns}`).toBeLessThan(mm * 0.75)
          }
        }
        expect(found).toBeGreaterThan(0)
      }
    }
  })
})
