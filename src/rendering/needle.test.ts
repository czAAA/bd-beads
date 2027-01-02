import { describe, expect, it } from 'vitest'
import { changeFrame } from '../domain/changeFrame'
import { createProject } from '../domain/createProject'
import { frameLayoutOf, type FrameSettings } from '../domain/frameShape'
import { withFrameSheet } from '../domain/frameSheet'
import { frameOf } from '../domain/layerRecord'
import { placedFrame } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { frameRowOrder, moveToRow } from '../domain/rowProgress'
import type { Technique } from '../domain/weave'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { needleCovers, needleEnd } from './needle'
import { rulerLayout, rulersOf, type RulerLayout, type RulerLayoutOptions } from './rulers'
import { OPEN_SPACE } from './space'
import { surfaceView } from './surfaceView'

/** A Frame of `rows` by `columns`, every bead painted. */
function painted(technique: Technique, rows: number, columns: number, changes: Record<string, unknown> = {}): Project {
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const beads = Object.fromEntries(Array.from({ length: rows }, (_, row) => [row, Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, '#e63746']))]))
  return withLayers(base, { frame: { ...frameOf(base)!, beads, ...changes }, rowProgress: 0 })
}

function viewOf(project: Project, options: Partial<RulerLayoutOptions> = {}, zoom = 1) {
  const ref = frameIdIn(project)
  const { technique, cell } = frameOf(project)!
  const surface = surfaceView({ space: OPEN_SPACE, technique, cell, frame: placedFrame(project, ref)!, frameLayer: ref, rotation: 0, zoom, scroll: { x: -1000, y: -1000 } })
  return { surface, ref, layout: rulerLayout(project, surface, { fontPx: 11, numbers: false, ...options }, ref) }
}

const rowNumbers = (layout: RulerLayout) => layout.labels.filter((label) => label.kind === 'frame' && label.axis === 'row')

const covered = (layout: RulerLayout) => layout.labels.filter((label) => needleCovers(layout.needle!, label)).map((label) => `${label.axis} ${label.text}`)

describe('the needle at the current row (ticket 1512)', () => {
  it('points at the first bead from outside the row, 2px off its rim, and is 32px long', () => {
    const project = painted('loom', 4, 6)
    const { surface, ref, layout } = viewOf(project)
    const first = surface.beadToPoint({ row: 0, column: 5 }, ref)

    // Half the 20px bead, the 1px it is raised by, the 4.1px its rim reaches past that and the 2px off.
    expect(layout.needle).toEqual({ tip: { x: first.x + 17.1, y: first.y }, along: { x: -1, y: 0 }, scale: 1 })
    expect(needleEnd(layout.needle!)).toEqual({ x: first.x + 49.1, y: first.y })
  })

  it('stands the row numbers 42.1px off the Frame, clear of it, with a line from the current one up to it', () => {
    const project = painted('loom', 12, 6)
    const { surface, ref, layout } = viewOf(project)
    const beadsLeft = surface.beadToPoint({ row: 0, column: 0 }, ref).x - 10

    // The widest number's right edge; a narrower one is centred on the same line.
    expect(Math.max(...rowNumbers(layout).map((label) => label.x + label.width / 2))).toBeCloseTo(beadsLeft - 42.1)
    expect(covered(layout)).toEqual([])
    // Loom's needle stands past the row's right end, so the line from its number reaches the row itself.
    expect(layout.numberLines).toHaveLength(1)
    expect(layout.numberLines[0]!.to).toBeCloseTo(beadsLeft - 6.1)
  })

  it('comes from the other side on peyote\'s next row, whose line from the number then reaches the row itself', () => {
    const project = painted('peyote', 8, 6, { quarterTurns: 0, angle: 0 })
    const ways = [1, 2].map((pass) => {
      const { layout } = viewOf(moveToRow(project, pass, frameIdIn(project)))
      expect(covered(layout)).toEqual([])
      return { x: layout.needle!.along.x, lines: layout.numberLines }
    })

    expect(ways.map(({ x }) => x).sort()).toEqual([-1, 1])
    const [line] = ways.find(({ x }) => x === -1)!.lines
    const { surface, ref } = viewOf(project)
    // Up to the leftmost bead of its half row, 1px short of its raised edge.
    expect(line!.to).toBeLessThan(surface.beadToPoint({ row: 6, column: 1 }, ref).x - 11)
    expect(line!.to - line!.from).toBeGreaterThan(20)
  })

  it('moves with Row done and is gone when every row is done, the numbers staying where they were', () => {
    const project = painted('loom', 4, 6)
    const ref = frameIdIn(project)
    const [first, second, done] = [0, 1, frameRowOrder(project, ref).count].map((pass) => viewOf(moveToRow(project, pass, ref)).layout)

    expect(second!.needle!.tip.y - first!.needle!.tip.y).toBe(20)
    expect(done!.needle).toBeUndefined()
    expect(done!.numberLines).toEqual([])
    expect(rowNumbers(done!).map((label) => label.x)).toEqual(rowNumbers(first!).map((label) => label.x))
  })

  it('comes from below on a Frame lying sideways, shorter, its numbers above staying put, with no line', () => {
    const project = painted('loom', 4, 6, { quarterTurns: 1 })
    const [sideways, hidden] = [project, painted('loom', 4, 6, { quarterTurns: 1, rowMarks: false })].map((each) => viewOf(each, { sheetScale: 1 }).layout)

    expect(sideways!.needle).toMatchObject({ along: { x: 0, y: -1 }, scale: 0.53 })
    expect(covered(sideways!)).toEqual([])
    expect(sideways!.numberLines).toEqual([])
    const others = (layout: RulerLayout) => rowNumbers(layout).map((label) => label.y)
    expect(others(sideways!)).toEqual(others(hidden!))
  })

  it('is its whole size on a sideways Frame expanded, which is fitted with room for it', () => {
    const { layout } = viewOf(painted('loom', 4, 6, { quarterTurns: 1 }), { expanded: true })

    expect(layout.needle!.scale).toBe(1)
    expect(covered(layout)).toEqual([])
  })

  it('follows the sheet\'s scale, and is at 1 on the expanded sheet', () => {
    const project = painted('loom', 4, 6)
    expect(viewOf(project, { sheetScale: 0.5 }, 0.5).layout.needle!.scale).toBe(0.5)
    expect(viewOf(project, { expanded: true, expandedFontPx: 24 }, 2).layout.needle!.scale).toBe(1)
  })

  it('follows the bead on a tablet\'s expanded sheet, from a sideways Frame\'s share up to whole (ticket 1563)', () => {
    // 20px a bead at zoom 1.
    for (const [zoom, scale] of [[0.3, 0.53], [0.79, 15.8 / 28], [1, 20 / 28], [1.4, 1], [3, 1]] as const) {
      for (const quarterTurns of [0, 1]) {
        const { layout } = viewOf(painted('loom', 4, 6, { quarterTurns }), { expanded: true, needleByBead: true }, zoom)
        expect(layout.needle!.scale, `${zoom}, ${quarterTurns} turns`).toBeCloseTo(scale)
      }
    }
  })

  it.each(['loom', 'peyote', 'brick'] as const)('covers no number at any of those sizes on %s, whichever end the row starts from, and none steps aside (ticket 1563)', (technique) => {
    for (const quarterTurns of [0, 1]) {
      const project = painted(technique, 12, 8, { quarterTurns })
      for (const zoom of [0.3, 0.6, 0.79, 1, 1.2, 1.5, 3]) {
        const layouts = [3, 4].map((pass) => viewOf(moveToRow(project, pass, frameIdIn(project)), { expanded: true, expandedFontPx: 12, needleByBead: true }, zoom).layout)
        for (const layout of layouts) expect(covered(layout), `${zoom}, ${quarterTurns} turns`).toEqual([])
        const line = (layout: RulerLayout) => Math.max(...rowNumbers(layout).map((label) => (quarterTurns ? label.y + label.height / 2 : label.x + label.width / 2)))
        expect(line(layouts[1]!), `${zoom}, ${quarterTurns} turns`).toBeCloseTo(line(layouts[0]!))
      }
    }
  })

  it('is not drawn with the row marks hidden, on a bare sheet, on the Homepage\'s cuff or by a Piece\'s rulers', () => {
    const project = painted('loom', 4, 6)
    for (const layout of [viewOf(painted('loom', 4, 6, { rowMarks: false })).layout, viewOf(project, { sheet: 'bare' }).layout, viewOf(project, { needle: false }).layout]) {
      expect(layout.needle).toBeUndefined()
      expect(layout.numberLines).toEqual([])
    }
    expect(rulersOf(viewOf(project).layout, 'piece').needle).toBeUndefined()
    expect(rulersOf(viewOf(project).layout, 'frame').needle).toBeDefined()
  })

  it('hangs over a strand\'s top, the strand\'s number moved above it', () => {
    const settings: FrameSettings = { topWidth: 3, topRows: 3, fringeStyle: 'straight', fringeLength: 6 }
    const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
    const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings, centre: { row: 20, column: 20 } } }, frameIdIn(base))
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    const positions = frameLayoutOf(frameOf(placed.project)!)!.positions
    const beads: Record<number, Record<number, string>> = {}
    for (const { row, column } of positions) (beads[row] ??= {})[column] = '#e63746'
    const project = withLayers(placed.project, { frame: { ...frameOf(placed.project)!, beads } })
    const ref = frameIdIn(project)
    const order = frameRowOrder(project, ref)
    const { layout } = viewOf(moveToRow(project, order.count - 1, ref))

    expect(layout.needle!.along).toEqual({ x: 0, y: 1 })
    expect(covered(layout)).toEqual([])
    // Its number is still drawn, past the needle.
    expect(layout.labels.some((label) => label.axis === 'column' && label.y < needleEnd(layout.needle!).y && label.x === layout.needle!.tip.x)).toBe(true)
  })
})
