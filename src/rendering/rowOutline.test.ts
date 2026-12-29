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
const rim = [marker, markerCase, marker]

/** The fills that lay the bed and the lines inside pale or dark beads, each with its shown beads' boxes. */
function beds({ calls }: Pick<ReturnType<typeof drawn>, 'calls'>) {
  let boxes: number[][] = []
  return calls.flatMap(({ name, args, fillStyle }) => {
    if (name === 'beginPath') boxes = []
    if (name === 'roundRect') boxes.push((args as number[]).map((value) => Math.round(value * 100) / 100))
    return name === 'fill' && args[0] === 'evenodd' ? [{ color: fillStyle, boxes }] : []
  })
}

describe('the current row\'s one rim (ticket 1546)', () => {
  it('goes once round the whole row whatever its colors, an empty stretch included, in three lines', () => {
    const { strokes, boxes } = drawn('loom', 'rrb..www')

    expect(colors(strokes)).toEqual(rim)
    expect(strokes.map(({ shapes }) => shapes.length)).toEqual([1, 1, 1])
    expect(boxes).toEqual([[0, 20, 160, 20]])
  })

  it('goes round peyote\'s first line as one and round each bead of a later one, with no tie', () => {
    expect(drawn('peyote', 'rrrbbb', { current: 0 }).strokes.map(({ shapes }) => shapes.length)).toEqual([1, 1, 1])

    const later = drawn('peyote', 'rrrrbbbb')
    expect(colors(later.strokes)).toEqual(rim)
    expect(later.boxes).toHaveLength(4)
  })

  it('shows each bead 1px inside its cell on a bed of the case color, so every gap is the same', () => {
    const [bed] = beds(drawn('loom', 'rrbb'))

    expect(bed!.color).toBe(markerCase)
    expect(bed!.boxes.map(([x, y, width, height]) => [x, y, width, height])).toEqual([0, 20, 40, 60].map((x) => [x + 1, 21, 18, 18]))
  })

  it('keeps the gap to the rim that between beads past 125%, where the rim no longer widens', () => {
    for (const zoom of [1, 2.5, 4]) {
      const scene = drawn('loom', 'rrbb', { zoom })
      const inner = scene.strokes[2]!.shapes[0]!.map(([x]) => x)
      // From the inner line's inner edge to the first bead, against the two insets between beads, on the screen.
      const [x] = beds(scene)[0]!.boxes[0]!
      const toRim = (x! - (Math.min(...inner) + (1.3 / 2) * (Math.min(1.25, zoom) / zoom))) * zoom
      expect(toRim).toBeCloseTo(2 * Math.min(1.25, zoom), 1)
    }
  })

  it('lines a bead under 1.5:1 against the case color just inside its edge, in its own color darkened or lightened', () => {
    const own = beds(drawn('loom', 'wwrr'))
    expect(own).toHaveLength(1)

    const { context, calls } = recordingContext()
    const at = (column: number, color: string) => ({ x: column * 20, y: 0, width: 20, height: 20, color, position: { row: 0, column } })
    drawRowOutline(context, [at(0, markerCase), at(1, '#e63746')], undefined, { weave: { technique: 'loom' }, zoom: 1, theme })
    const [, line, ...more] = beds({ calls })

    expect(more).toEqual([])
    expect(line!.color).not.toBe(markerCase)
    expect(line!.boxes.map((box) => box.slice(0, 4))).toEqual([[1, 1, 18, 18], [2, 2, 16, 16]])
  })

  it('goes once round a brick stitch Drop, and joins the beads of each stitch with thread', () => {
    const { strokes, boxes } = drawn('brick', 'rrbb', { settings: { brickDrop: 2 } })

    expect(boxes.map(([, , width, height]) => [width, height])).toEqual([[80, 40]])
    expect(colors(strokes)).toEqual([...rim, markerCase, thread])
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

  it('has only its rim under 14px a bead: no bed and no stitch line', () => {
    expect(beds(drawn('loom', 'rrbbww', { zoom: 0.7 }))).toHaveLength(1)
    expect(beds(drawn('loom', 'rrbbww', { zoom: 0.69 }))).toEqual([])
    expect(colors(drawn('brick', 'rrbb', { settings: { brickDrop: 2 }, zoom: 0.69 }).strokes)).toEqual(rim)
  })

  it('reaches the same few px past the beads from 75% to 125%, and no further at any zoom', () => {
    const past = (zoom: number) => rowEdgePx({ technique: 'loom' }, zoom) - zoom

    expect(past(1)).toBeCloseTo(4.1)
    // The rim counts from the bead's inset outside the cell, 1px at 100%.
    expect(rowEdgePx({ technique: 'loom' }, 0.75)).toBeCloseTo(0.75 * 5.1)
    expect(rowEdgePx({ technique: 'loom' }, 1.25)).toBeCloseTo(1.25 * 5.1)
    expect(rowEdgePx({ technique: 'loom' }, 4)).toBeCloseTo(1.25 * 5.1)
    // A tiny bead's rim thins with it, so its color still shows.
    expect(rowEdgePx({ technique: 'loom' }, 0.3)).toBeLessThan(3)
  })
})

describe('the rim\'s corners (ticket 1546)', () => {
  /** Each stroke's corner radii, the least first. */
  const radii = (row: string, beadId: string, technique: Technique = 'loom') => {
    let own: number[] = []
    return drawn(technique, row, { beadId, current: 0 }).calls.flatMap(({ name, args }) => {
      if (name === 'beginPath') own = []
      if (name === 'arcTo') own.push(Math.round((args[4] as number) * 100) / 100)
      return name === 'stroke' ? [[...new Set(own)].sort((a, b) => a - b)] : []
    })
  }
  /** A corner pointing out: the shown bead's, grown by each line's distance from its edge by `share`. */
  const out = (corner: number, share: number) => [3.45, 2.05, 0.65].map((d) => [Math.round((corner + (2 + d) * share) * 100) / 100])

  it('are as square as a cube on every line, pointing out and in', () => {
    expect(radii('rrrr', 'toho-cube-1.5mm')).toEqual(out(1.2, 0))
    expect(radii('rrrr', 'toho-cube-1.5mm', 'peyote')).toEqual(out(1.2, 0))
  })

  it('run concentric round a round bead', () => {
    // A touching round bead's corner is 0.3 of its 20px.
    expect(radii('rrrr', 'toho-round-11-0')).toEqual(out(6, 1))
    // One that points in is never more than one that points out on the same line.
    radii('rrrr', 'toho-round-11-0', 'peyote').forEach((line, at) => expect(Math.max(...line)).toBeLessThanOrEqual(out(6, 1)[at]![0]!))
  })

  it('point in at 6 less the line\'s distance out, where the edges are long enough', () => {
    const { context, calls } = recordingContext()
    const at = (column: number, y: number) => ({ x: column * 100, y, width: 100, height: 100, color: COLORS.r!, position: { row: 0, column } })
    drawRowOutline(context, [at(0, 0), at(1, 50)], undefined, { weave: { technique: 'loom', cell: { aspect: 1, roundness: 0.5 } }, zoom: 1, theme })
    const drawnRadii = new Set(calls.filter(({ name }) => name === 'arcTo').map(({ args }) => Math.round((args[4] as number) * 100) / 100))

    for (const d of [3.45, 2.05, 0.65]) expect(drawnRadii).toContain(Math.round((6 - d) * 100) / 100)
  })

  it('grow by a third of the distance round a Delica', () => {
    // A Delica's corner is 2px of its cell, its short side 20px.
    const [outer] = radii('rrrr', 'miyuki-delica-11-0')

    expect((outer![0]! - 2) / 5.45).toBeCloseTo(1 / 3, 1)
  })

  it('shrink by the same share where an edge is too short for two of them', () => {
    const { context, calls } = recordingContext()
    const at = (x: number, y: number) => ({ x, y, width: 20, height: 20, color: COLORS.r!, position: { row: 0, column: x / 20 } })
    drawRowOutline(context, [at(0, 0), at(20, 3)], undefined, { weave: { technique: 'loom', cell: { aspect: 1, roundness: 0.5 } }, zoom: 1, theme })
    const drawnRadii = calls.filter(({ name }) => name === 'arcTo').map(({ args }) => args[4] as number)

    // A step of 3px between a corner that points out and one that points in: neither may run past it.
    expect(Math.min(...drawnRadii)).toBeGreaterThanOrEqual(0)
    expect(drawnRadii.some((radius) => radius > 0 && radius < 3)).toBe(true)
  })
})
