import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameOf } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { pickUpOf } from '../domain/pickUp'
import type { Project } from '../domain/project'
import { rowProgressOf } from '../domain/rowProgress'
import type { Technique, Weave } from '../domain/weave'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { recordingContext } from '../testUtils/recordingContext'
import { outlinedBoxes, strokedShapes } from '../testUtils/rowOutlines'
import { PROJECT_THEMES } from './beadLook'
import { passCells } from './passCells'
import { drawRowOutline, rowEdgePx } from './rowOutline'
import { geometryDrawnAlone, spaceOf } from './space'

const theme = PROJECT_THEMES.dark
const { marker, markerCase, thread } = theme
const COLORS: Record<string, string> = { r: '#e63746', b: '#2f6fed', w: '#ffffff' }

/** `current` is the pass drawn, `row` every row's beads by their letters, a dot an empty position. */
function drawn(technique: Technique, row: string, { rows = 6, current = 1, zoom = 1, letters, settings, beadId = 'toho-cube-1.5mm' }: { beadId?: string; rows?: number; current?: number; zoom?: number; letters?: Record<string, string>; settings?: Weave['techniqueSettings'] } = {}) {
  const base = createProject({ technique, beadId, size: { width: row.length, height: rows, unit: 'beads' } })
  const line = Object.fromEntries([...row].flatMap((letter, column) => (COLORS[letter] ? [[column, COLORS[letter]]] : [])))
  const beads = Object.fromEntries(Array.from({ length: rows }, (_, at) => [at, line]))
  const project: Project = withLayers(base, { frame: { ...frameOf(base)!, beads, techniqueSettings: settings, quarterTurns: 0, angle: 0 }, rowProgress: current })
  const ref = frameIdIn(project)
  const cells = passCells(project, spaceOf(project, false, ref), geometryDrawnAlone(project, ref), [rowProgressOf(project, ref)], ref)
  const { context, calls } = recordingContext()
  drawRowOutline(context, cells, pickUpOf(project, ref), { weave: frameWeave(project, ref), zoom, theme, letters })
  return { calls, strokes: strokedShapes(calls), boxes: outlinedBoxes(calls) }
}

const colors = (strokes: ReturnType<typeof strokedShapes>) => strokes.map(({ color }) => color)

describe('the current row outlined by color (ticket 1516)', () => {
  it('goes once round each run of one color, an empty stretch on its own, in three lines with a dark core', () => {
    const { strokes, boxes } = drawn('loom', 'rrb..www')

    expect(colors(strokes)).toEqual([marker, markerCase, marker])
    expect(strokes.map(({ shapes }) => shapes.length)).toEqual([4, 4, 4])
    expect(boxes).toEqual([[0, 20, 40, 20], [40, 20, 20, 20], [60, 20, 40, 20], [100, 20, 60, 20]])
  })

  it('has an outline a bead where every bead is another color, and one where all are the same', () => {
    expect(drawn('loom', 'rbrbrb').boxes).toHaveLength(6)
    expect(drawn('loom', 'rrrrrr').boxes).toHaveLength(1)
  })

  it('joins peyote\'s first line up and down, and ties the beads of a later one, which don\'t touch', () => {
    const first = drawn('peyote', 'rrrbbb', { current: 0 })
    expect(first.boxes.map(([, , width, height]) => [width, height])).toEqual([[60, 30], [60, 30]])
    expect(colors(first.strokes)).toEqual([marker, markerCase, marker])

    const later = drawn('peyote', 'rrrrbbbb')
    expect(later.boxes).toHaveLength(4)
    expect(colors(later.strokes)).toEqual([marker, markerCase, marker, markerCase, marker])
    const ties = later.strokes[4]!.shapes
    expect(ties).toHaveLength(2)
    // The beads are 20 wide and 20 apart, raised 1px: from 2px inside one's raised edge to 2px inside the next's.
    for (const [from, to] of ties) {
      expect(to![1]).toBe(from![1])
      expect(Math.abs(to![0] - from![0])).toBeCloseTo(18 + 4)
    }
  })

  it('goes once round a brick stitch Drop, and joins the beads of each stitch with thread', () => {
    const { strokes, boxes } = drawn('brick', 'rrbb', { settings: { brickDrop: 2 } })

    expect(boxes.map(([, , width, height]) => [width, height])).toEqual([[80, 40]])
    expect(colors(strokes)).toEqual([marker, markerCase, marker, markerCase, thread])
    // A U through the first four beads is three lines; then one down each of the other two stacks.
    expect(strokes[4]!.shapes).toHaveLength(5)
    expect(drawn('brick', 'rrbb', { settings: { brickDrop: 2 }, current: 0 }).strokes[4]!.shapes).toHaveLength(4)
    expect(drawn('brick', 'rrbb', { settings: { brickDrop: 3 }, current: 0 }).strokes[4]!.shapes).toHaveLength(8)
  })

  it('stops a stitch line short of a Letter', () => {
    const long = (letters?: Record<string, string>) => {
      const [[from, to]] = drawn('brick', 'rrbb', { settings: { brickDrop: 2 }, current: 0, letters }).strokes[4]!.shapes as [[number, number], [number, number]][]
      return Math.abs(to[1] - from[1])
    }
    expect(long()).toBeCloseTo(20)
    expect(long({ [COLORS.r!]: 'A', [COLORS.b!]: 'B' })).toBeCloseTo(20 - 2 * 0.36 * 20)
  })

  it('has one outline and no stitch line under 14px a bead, peyote\'s ties kept', () => {
    expect(drawn('loom', 'rrbbww', { zoom: 0.7 }).strokes[0]!.shapes).toHaveLength(3)
    expect(drawn('loom', 'rrbbww', { zoom: 0.69 }).strokes[0]!.shapes).toHaveLength(1)
    expect(colors(drawn('brick', 'rrbb', { settings: { brickDrop: 2 }, zoom: 0.69 }).strokes)).toEqual([marker, markerCase, marker])
    expect(drawn('peyote', 'rrrrbbbb', { zoom: 0.69 }).strokes).toHaveLength(5)
  })

  it('reaches the same few px past the beads at every zoom, the line following it from 75% to 125% alone', () => {
    const past = (zoom: number) => rowEdgePx({ technique: 'loom' }, zoom) - zoom

    expect(past(1)).toBeCloseTo(2.2)
    expect(past(0.75)).toBeCloseTo(1.65)
    expect(past(0.6)).toBeCloseTo(1.65)
    expect(past(1.25)).toBeCloseTo(2.75)
    expect(past(4)).toBeCloseTo(2.75)
    // A tiny bead's line thins with it, so its color still shows.
    expect(past(0.3)).toBeLessThan(1)
  })
})

describe('the outline\'s corners (ticket 1529)', () => {
  const round = { beadId: 'toho-round-11-0' }
  /** Each stroke's corner radii, the least first. */
  const radii = ({ calls }: Pick<ReturnType<typeof drawn>, 'calls'>) => {
    let own: number[] = []
    return calls.flatMap(({ name, args }) => {
      if (name === 'beginPath') own = []
      if (name === 'arcTo') own.push(Math.round((args[4] as number) * 100) / 100)
      return name === 'stroke' ? [[...new Set(own)].sort((a, b) => a - b)] : []
    })
  }

  it('are as far apart as the lines: one that points out grows outward, one that points in shrinks', () => {
    // A raised round bead's corner is 0.3 of its 22px, 6.6; the lines' middles lie 1.4 outside its edge, 0.95 and 3.25 inside.
    expect(radii(drawn('peyote', 'rrrr', { ...round, current: 0 }))).toEqual([
      [4 - 1.4, 6.6 + 1.4],
      [4 + 0.95, 6.6 - 0.95],
      [6.6 - 3.25, 4 + 3.25],
    ].map((pair) => pair.map((radius) => Math.round(radius * 100) / 100)))
  })

  it('are never under 0 on a square bead', () => {
    expect(radii(drawn('loom', 'rrrr'))).toEqual([[2.4], [0.05], [0]])
  })

  it('shrink by the same share where an edge is too short for two of them', () => {
    const { context, calls } = recordingContext()
    const at = (x: number, y: number) => ({ x, y, width: 20, height: 20, color: COLORS.r!, position: { row: 0, column: x / 20 } })
    drawRowOutline(context, [at(0, 0), at(20, 3)], undefined, { weave: { technique: 'loom', cell: { aspect: 1, roundness: 0.5 } }, zoom: 1, theme })
    const [outer] = radii({ calls })

    // A step of 3px between a corner of 8 that points out and one of 2.6 that points in.
    expect(outer).toEqual([2.6, 8].map((radius) => Math.round(((radius * 3) / 10.6) * 100) / 100).concat(8))
  })

  it('keeps a group\'s outer lines out of the next group, and needs no cut for one group', () => {
    const cuts = (row: string) => drawn('loom', row, round).calls.filter(({ name }) => name === 'clip')
    expect(cuts('rrbb').map(({ args }) => args)).toEqual([['evenodd'], ['evenodd']])
    expect(cuts('rrrr')).toEqual([])
  })

  it('keeps two groups\' inner lines as far apart on the screen past 125% as there', () => {
    const apart = (zoom: number) => {
      const [red, blue] = drawn('loom', 'rrbb', { ...round, zoom }).strokes[2]!.shapes.map((points) => points.map(([x]) => x))
      return (Math.min(...blue!) - Math.max(...red!)) * zoom
    }
    expect(apart(1.25)).toBeCloseTo(2 * (3.25 - 1) * 1.25)
    expect(apart(2.5)).toBeCloseTo(apart(1.25))
    expect(apart(4)).toBeCloseTo(apart(1.25))
  })
})
