import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Layer, Rotation } from '../domain/grid'
import type { Rect } from '../domain/canvas'
import type { Region } from './surfaceView'
import { createProject } from '../domain/createProject'
import { findBead } from '../domain/beads'
import { replaceBead } from '../domain/projectBead'
import { moveToRow } from '../domain/rowProgress'
import { changeFrame } from '../domain/changeFrame'
import { frameLayoutOf } from '../domain/frameShape'
import { frameGeometryOf, layerSheet, onLayer } from '../domain/layers'
import { paintCells } from '../domain/drawing'
import type { Project } from '../domain/project'
import type { Selection } from '../domain/selection'
import { DARK_THEME, DEFAULT_THEME, PROJECT_THEMES, flatLook } from './beadLook'
import { GLINT_COLOR, ROW_MOTION } from './rowMotion'
import { beadRoundness, type Technique } from '../domain/weave'
import { recordingContext, shadowRecording } from '../testUtils/recordingContext'
import { renderOverlay as renderOverlayWith } from './overlayRenderer'
import { AREA_SHEET_OUTSET } from './frameHandles'
import { tileColorOf } from './tonalTiles'
import { spaceOf } from './space'
import { CELL_SIZE_PX } from './cellSize'
import { BEAD_GAP_PX, brighten, CURRENT_ROW_BRIGHTNESS } from './beadLook'
import { displayedExtentPx, surfaceView } from './surfaceView'
import { rulerLayout } from './rulers'
import { canvasOf, frameOf, quarterTurnOf, withCanvas } from '../domain/layerRecord'
import { withFrameSheet } from '../domain/frameSheet'
import { withLayers } from '../testUtils/layerFields'
import { type BeadMap } from '../domain/canvas'
import { MIRROR_OFF, type MirrorSetting } from '../domain/mirror'

/** The rings round the current beads (ticket 375): the rounded rectangles of the first stroked path. */
function ringRects(calls: ReturnType<typeof recordingContext>['calls']): ReturnType<typeof recordingContext>['calls'] {
  const stroke = calls.findIndex((call) => call.name === 'stroke')
  const begin = calls.slice(0, stroke).map((call) => call.name).lastIndexOf('beginPath')
  return calls.slice(begin, stroke).filter((call) => call.name === 'roundRect')
}

/** The `canvas` lines inside the rings (ticket 1031): the rounded rectangles of the second stroked path. */
function caseRects(calls: ReturnType<typeof recordingContext>['calls']): ReturnType<typeof recordingContext>['calls'] {
  const first = calls.findIndex((call) => call.name === 'stroke')
  return ringRects(calls.slice(first + 1))
}

/** A test Project that draws no Row progress says `marks: false` on its Frame; the wrapper below hands that to the renderer as `rowMarks`, as an export does. */
type Unmarked = Project & { marks?: boolean }
/** The pass a test's Row progress is on, and whether it draws. */
type OwnTestProgress = { currentRow?: number; marks?: boolean }

function renderOverlay(context: Parameters<typeof renderOverlayWith>[0], input: Parameters<typeof renderOverlayWith>[1]): void {
  renderOverlayWith(context, { rowMarks: (input.project as Unmarked).marks !== false, ...input })
}

/** A Project whose whole Frame holds beads, since only a cell with a bead is marked (ticket 411). */
/** The Project in a Bead this device does not know, drawn in its Technique's own cell (rounded in peyote), not a cube's. */
const ownCell = (project: Project): Project => withLayers(project, { bead: undefined })

function projectOf(technique: Technique, columns: number, rows: number, { marks, ...own }: OwnTestProgress, rotation: Rotation = 0, filled = true): Project {
  const project = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const beads: BeadMap = {}
  for (let row = 0; filled && row < rows; row += 1) {
    beads[row] = Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, '#e63746']))
  }
  // The Canvas turned alone: a Frame stays as it lies (spec 1234).
  const { quarterTurns: _turned, ...upright } = frameOf(project)!
  const made = withLayers(withCanvas(project, { orientation: rotation }), { frame: { ...upright, beads }, rowProgress: own.currentRow ?? 0 })
  return marks === false ? ({ ...made, marks } as Unmarked) : made
}

/** A recording context that also follows the transform in force, so each `fillRect` says the box it lays on the grid
 * (`laid`: its corners carried through the transform, the view's own `setTransform` left out). */
function transformedContext() {
  const recording = recordingContext()
  type Matrix = [number, number, number, number, number, number]
  let matrix: Matrix = [1, 0, 0, 1, 0, 0]
  const stack: Matrix[] = []
  const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f]
  const apply = (by: Matrix) => (matrix = times(matrix, by))
  const laid: Region[] = []
  const at = (x: number, y: number) => ({ x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5] })
  const base = recording.context as unknown as Record<string, (...args: number[]) => void>
  const wrap = (name: string, also: (...args: number[]) => void) => {
    const original = base[name]!
    base[name] = (...args: number[]) => {
      also(...args)
      original(...args)
    }
  }
  wrap('save', () => stack.push(matrix))
  wrap('restore', () => (matrix = stack.pop() ?? [1, 0, 0, 1, 0, 0]))
  wrap('setTransform', () => (matrix = [1, 0, 0, 1, 0, 0]))
  wrap('translate', (x, y) => apply([1, 0, 0, 1, x!, y!]))
  wrap('scale', (x, y) => apply([x!, 0, 0, y!, 0, 0]))
  wrap('rotate', (angle) => apply([Math.cos(angle!), Math.sin(angle!), -Math.sin(angle!), Math.cos(angle!), 0, 0]))
  wrap('transform', (a, b, c, d, e, f) => apply([a!, b!, c!, d!, e!, f!]))
  wrap('fillRect', (x, y, width, height) => {
    const corners = [at(x!, y!), at(x! + width!, y! + height!)]
    laid.push({ x: Math.min(corners[0]!.x, corners[1]!.x), y: Math.min(corners[0]!.y, corners[1]!.y), width: Math.abs(corners[0]!.x - corners[1]!.x), height: Math.abs(corners[0]!.y - corners[1]!.y) })
  })
  const named = (name: string) => {
    let fill = 0
    return recording.calls.flatMap((call) => {
      const index = call.name === 'fillRect' ? fill++ : -1
      return call.name === name ? [{ ...call, laid: laid[index]! }] : []
    })
  }
  return { ...recording, named }
}

/** The box round several boxes. */
function boundsOf(boxes: readonly Region[]): Region {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y }
}

function whole(project: Project, zoom = 1) {
  const { width, height } = displayedExtentPx(canvasOf(project).technique, frameOf(project)!.columns, frameOf(project)!.rows, zoom, quarterTurnOf(project))
  return { x: 0, y: 0, width, height }
}

describe('renderOverlay', () => {
  it('clears the layer, and draws nothing else while Row progress is off', () => {
    const project = projectOf('loom', 4, 4, { marks: false })
    const { context, calls } = recordingContext()

    renderOverlay(context, { project, region: whole(project), zoom: 1 })

    expect(calls.map((call) => call.name)).toEqual(['setTransform', 'clearRect'])
  })

  it('clears the whole backing store, at the pixel ratio', () => {
    const project = projectOf('loom', 4, 3, { marks: false })
    const { context, named } = recordingContext()

    renderOverlay(context, { project, region: whole(project), zoom: 1, pixelRatio: 2 })

    expect(named('clearRect')[0]!.args).toEqual([0, 0, 160, 120])
  })

  describe('the row being woven (rows along the grid\'s rows)', () => {
    it('strokes one ring path round the beads of the row a line, `marker` then `canvas`, and no line joins them (tickets 352, 376, 1031)', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 2 })
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(named('stroke').map((call) => call.strokeStyle)).toEqual([DEFAULT_THEME.marker, DEFAULT_THEME.markerCase])
      expect(ringRects(calls)).toHaveLength(4)
      expect(caseRects(calls)).toHaveLength(4)
    })

    it('lays the `marker` line on the raised bead\'s edge, 1px outside the cell, and the `canvas` line directly inside it (tickets 1031, 1032)', () => {
      // The raised bead's corner is the bead's own, 1px rounder.
      const R = beadRoundness('peyote') * CELL_SIZE_PX + 1
      const project = ownCell(projectOf('peyote', 5, 3, { currentRow: 0 }))
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      const [ring, line] = [ringRects(calls)[0]!.args, caseRects(calls)[0]!.args]
      // Peyote 5 wide is woven from its first row, here y 0..20 (ticket 1488).
      expect(ring).toEqual([0, 0, 20, 20, R - 1])
      expect(line).toEqual([1.5, 1.5, 17, 17, R - 2.5])
    })

    it('rings every bead of the row on its raised edge, so two touching beads share one 2px `marker` line (tickets 375, 376, 1032)', () => {
      const project = projectOf('loom', 3, 3, { currentRow: 1 })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      const outline = ringRects(calls)
      // Row 1 of a 3-wide loom: beads at x 0, 20, 40 and y 20, raised to -1..21 and so on, each line centred 1px inside that: the 2px lines of two neighbours both cover 19..21.
      expect(outline.map((call) => call.args)).toEqual([[0, 20, 20, 20, 0], [20, 20, 20, 20, 0], [40, 20, 20, 20, 0]])
    })

    it('rings the painted beads alone, an empty edge column left out (ticket 1506)', () => {
      const project = projectOf('peyote', 8, 3, { currentRow: 0 })
      const beads = Object.fromEntries([0, 1, 2].map((row) => [row, Object.fromEntries(Array.from({ length: 7 }, (_, column) => [column, '#e63746']))]))
      const { context, calls } = recordingContext()

      renderOverlay(context, { project: withLayers(project, { frame: { ...frameOf(project)!, beads } }), region: whole(project), zoom: 1 })

      expect(ringRects(calls)).toHaveLength(7)
    })

    it('rings only the peyote beads woven in the current pass (ticket 375)', () => {
      // Pass 1 is the first half of the second row woven: the beads at even positions.
      const project = projectOf('peyote', 5, 3, { currentRow: 1 })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(ringRects(calls)).toHaveLength(3)
    })

    it('lets the last row\'s rings reach 1px past the Project\'s edge, as its raised beads do', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 4 })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      // Row 4 is y 80..100, the Project's own edge: the raised bead and its ring reach 1px past it (ticket 1032).
      expect(ringRects(calls)[1]!.args).toEqual([20, 80, 20, 20, 0])
    })

    it('rings a brick stitch row where it sits, half a bead across', () => {
      const brick = projectOf('brick', 3, 4, { currentRow: 1 })
      const { context, calls } = recordingContext()
      renderOverlay(context, { project: brick, region: whole(brick), zoom: 1 })

      // Woven from the last of 4 rows: pass 1 is row 2, an unshifted one.
      expect(ringRects(calls)[0]!.args.slice(0, 2)).toEqual([0, 40])
    })

    it('rings each peyote bead with its raised corner radius, less the half stroke', () => {
      // The raised bead's corner is 1px rounder, its ring's centre 1px in: the bead's own radius.
      const R = beadRoundness('peyote') * CELL_SIZE_PX
      const project = ownCell(projectOf('peyote', 5, 3, { currentRow: 0 }))
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(ringRects(calls).map((call) => call.args[4])).toEqual([R, R, R, R, R])
    })

    it('marks the whole row, its empty positions too (ticket 1251)', () => {
      const base = projectOf('loom', 3, 3, { currentRow: 1 })
      const project = withLayers(base, { frame: { ...frameOf(base)!, beads: { 0: { 1: '#e63746' }, 1: { 0: '#e63746', 2: '#e63746' } } } })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(ringRects(calls).map((call) => call.args.slice(0, 2))).toEqual([[0, 20], [20, 20], [40, 20]])
    })

    it("rings a round bead's empty position in the painted one's shape (ticket 1252)", () => {
      const made = createProject({ technique: 'loom', beadId: 'toho-round-11-0', size: { width: 3, height: 3, unit: 'beads' } })
      const project = withLayers(made, { frame: { ...frameOf(made)!, beads: { 0: { 2: '#e63746' }, 1: { 0: '#e63746' } } }, rowProgress: 1 })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      const radii = ringRects(calls).map((call) => call.args[4])
      expect(radii).toHaveLength(3)
      expect(new Set(radii).size).toBe(1)
    })

    it('marks a pass with no beads (ticket 1251)', () => {
      const project = projectOf('loom', 3, 3, { currentRow: 1 }, 0, false)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(named('stroke')).toHaveLength(2)
    })

    it('rings nothing for a row that is not there', () => {
      const project = projectOf('loom', 4, 4, { currentRow: 9 })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      expect(named('stroke')).toHaveLength(0)
    })
  })

  describe('the raised pass (BeadBoard card, ticket 1032)', () => {
    /** The inside of each lifted bead in `color`, as the flat look fills it: the bead's box less its gap and rim. */
    const insides = (named: ReturnType<typeof recordingContext>['named'], color: string) => named('fillRect').filter((call) => call.fillStyle === color).map((call) => call.args)
    const [lifted, inset] = [brighten('#e63746', CURRENT_ROW_BRIGHTNESS), BEAD_GAP_PX / 2 + 0.75]

    it('draws each bead of the pass 1px larger on every side, its Letter at the bead\'s own size', () => {
      const project = projectOf('loom', 3, 3, { currentRow: 1 })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, theme: flatLook(DEFAULT_THEME), letters: { '#e63746': 'A' } })

      expect(insides(named, lifted)).toEqual([-1, 19, 39].map((x) => [x + inset, 19 + inset, 22 - 2 * inset, 22 - 2 * inset]))
      // The Letter is centred on the bead's own 20px box and sized by it, as before.
      expect(named('translate').slice(-3).map((call) => call.args)).toEqual([[10, 30], [30, 30], [50, 30]])
      expect(new Set(named('fillText').map((call) => call.args[2]))).toEqual(new Set([20 * 0.56 / (0.62 + 0.38) * 0.04]))
    })

    it('glints the pass just finished at its own size, under the raised pass', () => {
      const project = projectOf('loom', 4, 3, { currentRow: 2 })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, theme: flatLook(DEFAULT_THEME), rowMotion: { glints: [{ pass: 1, elapsed: 0.35 * ROW_MOTION.glint }] } })

      // The raised pass is in the same color as the glinted one now, told apart by size: 20px its own, 22px raised.
      const sizes = insides(named, '#e63746').map((box) => box.slice(2))
      expect(sizes).toEqual([...Array(4).fill([20 - 2 * inset, 20 - 2 * inset]), ...Array(4).fill([22 - 2 * inset, 22 - 2 * inset])])
    })

    /** Each hard shadow filled: its color, how far down the device's pixels it lies and how many shapes it holds. */
    const hardShadows = (calls: ReturnType<typeof recordingContext>['calls']) =>
      calls.flatMap((call, at) => {
        if (call.name !== 'fill' || !/^rgba\(0, 0, 0, 0\.\d+\)$/.test(String(call.fillStyle))) return []
        const begin = calls.slice(0, at).map(({ name }) => name).lastIndexOf('beginPath')
        const shapes = calls.slice(begin, at).filter(({ name }) => name === 'roundRect').length
        return [{ color: call.fillStyle, down: calls[begin - 1]!.args[5], shapes }]
      })

    it('fills one hard shadow under the pass, a row\'s touching beads one shape: black, no blur (ticket 1271), 2px down, 24% in light and 72% in dark, following the zoom', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 0 })
      const light = shadowRecording()
      renderOverlay(light.context, { project, region: whole(project), zoom: 1, pixelRatio: 2 })
      const dark = shadowRecording()
      renderOverlay(dark.context, { project, region: whole(project, 3), zoom: 3, theme: DARK_THEME })

      expect(hardShadows(light.calls)).toEqual([{ color: 'rgba(0, 0, 0, 0.24)', down: 4, shapes: 1 }])
      expect(hardShadows(dark.calls)).toEqual([{ color: 'rgba(0, 0, 0, 0.72)', down: 6, shapes: 1 }])
      expect([...light.shadows, ...dark.shadows]).toEqual([])
    })

    it('fills the shadow from the raised beads\' own shape, moved down alone', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 0 })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      // The row's run, raised and less the gap: x -0.5 to 80.5.
      const run = calls.find((call) => call.name === 'roundRect')!.args as number[]
      expect(run.slice(0, 4)).toEqual([-0.5, -0.5, 81, 21])
    })

    it('lays the shadow 2px down the screen however the Project is turned, the pass still one shape', () => {
      const falls = ([90, 180, 270] as const).map((rotation) => {
        const project = projectOf('loom', 4, 5, { currentRow: 0 }, rotation)
        const { context, calls } = recordingContext()
        renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)) })
        return hardShadows(calls).map(({ down, shapes }) => ({ down, shapes }))
      })

      expect(falls).toEqual(Array(3).fill([{ down: 2, shapes: 1 }]))
    })

    it('moves the layer\'s own transform down and keeps the rest of it', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 0 })
      const { context, calls } = recordingContext()
      context.getTransform = () => ({ a: 0, b: 2, c: -2, d: 0, e: 80, f: 6 }) as DOMMatrix

      renderOverlay(context, { project, region: whole(project, 2), zoom: 2 })

      const shadow = calls.findIndex(({ name, fillStyle }) => name === 'fill' && fillStyle === 'rgba(0, 0, 0, 0.24)')
      const moved = calls.slice(0, shadow).filter(({ name }) => name === 'setTransform').at(-1)!
      expect(moved.args).toEqual([0, 2, -2, 0, 80, 10])
    })

    it('casts no shadow in high contrast, in the draft look or with Row highlight off, and keeps the growth and the ring in the draft look', () => {
      const project = projectOf('loom', 4, 5, { currentRow: 2 })
      const contrast = recordingContext()
      renderOverlay(contrast.context, { project, region: whole(project), zoom: 1, theme: PROJECT_THEMES.contrast })
      const draft = recordingContext()
      renderOverlay(draft.context, { project, region: whole(project, 0.1), zoom: 0.1 })
      const off = recordingContext()
      renderOverlay(off.context, { project, region: whole(project), zoom: 1, rowMarks: false })

      expect([contrast, draft, off].map(({ calls }) => hardShadows(calls))).toEqual([[], [], []])
      expect(ringRects(draft.calls)[0]!.args.slice(0, 4)).toEqual([0, 40, 20, 20])
      expect(off.calls.map((call) => call.name)).toEqual(['setTransform', 'clearRect'])
    })
  })

  describe('the glint of a pass just finished (BeadBoard card, ticket 0730)', () => {
    const glinted = (calls: ReturnType<typeof recordingContext>['calls']) => calls.filter((call) => call.name === 'fill' && call.fillStyle === GLINT_COLOR && call.globalAlpha > 0)
    const plainRed = (calls: ReturnType<typeof recordingContext>['calls']) => calls.filter((call) => call.fillStyle === '#e63746')

    it('washes each bead of the pass in white and shows it at full color until the dim delay', () => {
      const project = projectOf('loom', 4, 3, { currentRow: 2 })
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, region: whole(project), zoom: 1, rowMotion: { glints: [{ pass: 1, elapsed: 0.35 * ROW_MOTION.glint }] } })
      expect(glinted(calls)).toHaveLength(4)
      expect(plainRed(calls).length).toBeGreaterThan(0)
    })

    it('washes only the beads that pass adds on peyote', () => {
      const project = projectOf('peyote', 5, 3, { currentRow: 2 })
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, region: whole(project), zoom: 1, rowMotion: { glints: [{ pass: 1, elapsed: 0.35 * ROW_MOTION.glint }] } })
      expect(glinted(calls)).toHaveLength(3)
    })

    it('leaves the pass to its finished look after the dim delay, and draws nothing of it with Row highlight off', () => {
      const project = projectOf('loom', 4, 3, { currentRow: 2 })
      const later = recordingContext()
      renderOverlay(later.context, { project, region: whole(project), zoom: 1, rowMotion: { glints: [{ pass: 1, elapsed: ROW_MOTION.dimDelay }] } })
      expect(glinted(later.calls)).toEqual([])

      const off = recordingContext()
      renderOverlay(off.context, { project, region: whole(project), zoom: 1, rowMarks: false, rowMotion: { glints: [{ pass: 1, elapsed: 0.35 * ROW_MOTION.glint }] } })
      expect(glinted(off.calls)).toEqual([])
    })
  })

  describe('the pass being woven on a Custom frame (ticket 0594)', () => {
    it('rings each bead of the current round turned to its panel\'s angle, empty ones too', () => {
      const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
      const placed = changeFrame(open, { custom: { shape: 'triangle', size: 4, centre: { row: 20, column: 20 } } }, frameIdIn(open))
      if (placed.kind !== 'changed') throw new Error('expected a Triangle')
      const round = frameLayoutOf(frameOf(placed.project)!)!.positions.filter(({ row }) => row === 1)
      const painted = onLayer(placed.project, FRAME_ID, (view) => paintCells(view, round.slice(0, 4), '#e63746'))
      const project = moveToRow(painted, 1, frameIdIn(painted))
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)) })

      expect(named('rotate').map((call) => call.args[0])).toEqual(expect.arrayContaining(round.map(({ angle }) => angle)))
      // Each ring turned with its bead has both its lines (ticket 1031).
      expect(named('stroke').map((call) => call.strokeStyle)).toEqual(Array(round.length).fill([DEFAULT_THEME.marker, DEFAULT_THEME.markerCase]).flat())
      // Each turned bead is raised in its own box, centred on its place: its `marker` line 1px outside it (ticket 1032).
      // Its box turned in its points (ticket 1265): the line, 10px each way from the middle, starts and ends mid top side.
      const marker = calls.filter((call, at) => call.name === 'lineTo' && calls[at + 1]?.name === 'stroke' && calls[at + 1]!.strokeStyle === DEFAULT_THEME.marker)
      const tops = round.map((position) => {
        const { box, angle } = frameGeometryOf(project, frameIdIn(project)).place(position)!
        const centre = { x: (box.x + box.width / 2) * CELL_SIZE_PX, y: (box.y + box.height / 2) * CELL_SIZE_PX }
        return [centre.x + 10 * Math.sin(angle), centre.y - 10 * Math.cos(angle)]
      })
      const sorted = (points: unknown[][]) => points.map((point) => point.map((value) => Math.round((value as number) * 100) / 100).join()).sort()
      expect(sorted(marker.map((call) => call.args))).toEqual(sorted(tops))
    })

    it('glints the round just finished one bead at a time in its Row order, each turned to its panel (ticket 0730)', () => {
      const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
      const placed = changeFrame(open, { custom: { shape: 'triangle', size: 4, centre: { row: 20, column: 20 } } }, frameIdIn(open))
      if (placed.kind !== 'changed') throw new Error('expected a Triangle')
      const round = frameLayoutOf(frameOf(placed.project)!)!.positions.filter(({ row }) => row === 1)
      const project = moveToRow(onLayer(placed.project, FRAME_ID, (view) => paintCells(view, round.slice(0, 4), '#e63746')), 2, frameIdIn(onLayer(placed.project, FRAME_ID, (view) => paintCells(view, round.slice(0, 4), '#e63746'))))
      const washed = (elapsed: number) => {
        const { context, calls } = recordingContext()
        renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), rowMotion: { glints: [{ pass: 1, elapsed }] } })
        return calls.filter((call) => call.name === 'fill' && call.fillStyle === GLINT_COLOR && call.globalAlpha > 0)
      }

      // The first bead has started and the next not yet; a little later all four are washing.
      expect(washed(ROW_MOTION.glintStep / 2)).toHaveLength(1)
      expect(washed(4 * ROW_MOTION.glintStep)).toHaveLength(4)
    })
  })

  describe('a turned Frame, and a Custom frame, drawn without the slow path (ticket 1265)', () => {
    const SHAPES = ['roundRect', 'rect', 'moveTo', 'lineTo', 'arcTo', 'arc']
    const TRANSFORMS = ['setTransform', 'translate', 'rotate', 'scale', 'transform']

    /** The changes of transform made while a path holds shapes: between its begin and its fill, clip or stroke. */
    function turnedMidPath(calls: ReturnType<typeof recordingContext>['calls']): string[] {
      const found: string[] = []
      let holds = false
      for (const { name } of calls) {
        if (name === 'beginPath' || name === 'fill' || name === 'clip' || name === 'stroke') holds = false
        else if (SHAPES.includes(name)) holds = true
        else if (holds && TRANSFORMS.includes(name)) found.push(name)
      }
      return found
    }

    const turned = (project: Project, quarterTurns: 1 | 2 | 3) => withLayers(project, { frame: { ...frameOf(project)!, quarterTurns } })
    const drawn = (project: Project, more: Partial<Parameters<typeof renderOverlayWith>[1]> = {}) => {
      const recording = recordingContext()
      renderOverlay(recording.context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), ...more })
      return recording
    }
    /** A Triangle four rounds across, its second round the current one. */
    function triangle(): Project {
      const open = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
      const sheet = withFrameSheet(open, undefined, { frame: frameIdIn(open) })
      const placed = changeFrame(sheet, { custom: { shape: 'triangle', size: 4, centre: { row: 20, column: 20 } } }, frameIdIn(sheet))
      if (placed.kind !== 'changed') throw new Error('expected a Triangle')
      return moveToRow(placed.project, 2, frameIdIn(placed.project))
    }

    it.each([1, 2, 3] as const)('changes no transform while a path is built on a Frame turned %i quarters with Row progress started', (quarterTurns) => {
      const project = turned(projectOf('peyote', 6, 8, { currentRow: 5 }), quarterTurns)
      const { calls } = drawn(project, { rowMotion: { glints: [{ pass: 4, elapsed: 0.35 * ROW_MOTION.glint }] } })

      expect(turnedMidPath(calls)).toEqual([])
    })

    it('changes none on a Custom frame either: its rings, shadows, glints and hover preview', () => {
      const project = triangle()
      const preview = { cells: frameLayoutOf(frameOf(project)!)!.positions.slice(0, 3).map(({ row, column }) => ({ row, column, layer: frameIdIn(project) })), color: '#e63746' }
      for (const color of [preview.color, null]) {
        const { calls } = drawn(project, { preview: { ...preview, color }, rowMotion: { glints: [{ pass: 1, elapsed: 0.35 * ROW_MOTION.glint }] } })

        expect(calls.filter((call) => call.name === 'arcTo').length).toBeGreaterThan(0)
        expect(turnedMidPath(calls)).toEqual([])
      }
    })

    it('empties the path once the shadow is filled, so no later turn moves it', () => {
      const project = turned(projectOf('peyote', 6, 8, { currentRow: 5 }), 1)
      const { calls } = drawn(project)

      // The current pass's shadow is the overlay's only fill of a path in a see-through black.
      const after = calls.flatMap((call, at) => (call.name === 'fill' && String(call.fillStyle).startsWith('rgba(0, 0, 0,') ? [calls[at + 1]!.name] : []))
      expect(after).toEqual(['beginPath'])
    })

    it('joins a turned Frame\'s current pass into lines, as an upright Frame\'s', () => {
      // Three passes of 5 beads done and the fourth being woven, on a Frame lying a quarter turned.
      const project = turned(projectOf('loom', 5, 8, { currentRow: 3 }), 1)
      const { calls } = drawn(project)

      expect(ringRects(calls).map((call) => call.args.slice(2, 4))).toEqual(Array(5).fill([20, 20]))
      // Only the raised beads themselves are still drawn turned.
      expect(calls.filter((call) => call.name === 'rotate')).toHaveLength(5)
    })
  })

  it('draws through the same transform as the cells: zoom and a quarter turn', () => {
    const project = projectOf('loom', 3, 2, { currentRow: 0 }, 90)
    const { context, named } = recordingContext()

    renderOverlay(context, { project, region: whole(project, 2), zoom: 2 })

    // The same matrix renderProject sets for this Project, so the marker lands on its own bead.
    expect(named('setTransform')[1]!.args).toEqual([0, 2, -2, 0, 80, -0])
  })

  describe('the hover preview', () => {
    const noProgress = { marks: false }

    it('shows the paint color faintly on the bead, inside its rim', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 1, column: 2 }], color: '#e63746' } })

      expect(named('fillRect').map((call) => [call.fillStyle, call.globalAlpha, ...call.args])).toEqual([['#e63746', 0.6, 40.5, 20.5, 19, 19]])
      expect(context.globalAlpha).toBe(1)
    })

    it('shows each bead of a block in its own color, where it has one', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, {
        project,
        region: whole(project),
        zoom: 1,
        preview: { cells: [{ row: 0, column: 0, color: '#2f6fed' }, { row: 0, column: 1 }], color: '#e63746' },
      })

      expect(named('fillRect').map((call) => call.fillStyle)).toEqual(['#2f6fed', '#e63746'])
    })

    it('fades a bead the Eraser would remove toward its empty position, with no outline (ticket 1014)', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 1, column: 2, erases: true }], color: '#e63746' } })

      expect(named('fillRect').map((call) => [call.fillStyle, call.globalAlpha, ...call.args])).toEqual([[tileColorOf(DEFAULT_THEME.canvas), 0.6, 40.5, 20.5, 19, 19]])
      expect(named('fill')).toHaveLength(0)
    })

    it('fades it toward the empty bead of the Frame\'s own theme where that draws no tiles (ticket 1014)', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()
      const frameTheme = { ...flatLook(DEFAULT_THEME), tonalTiles: false, emptyBead: '#b3afa8' }

      renderOverlay(context, { project, region: whole(project), zoom: 1, frameTheme, preview: { cells: [{ row: 1, column: 2, erases: true }], color: null } })

      expect(named('fillRect').map((call) => call.fillStyle)).toEqual(['#b3afa8'])
    })

    it('outlines the bead in the dark ink when there is no color to show', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 0, column: 0 }], color: null } })

      expect(named('fill')).toHaveLength(1)
      expect(named('fill')[0]!.fillStyle).toBe(DEFAULT_THEME.outline)
      expect(named('fill')[0]!.args).toEqual(['evenodd'])
      expect(named('fillRect')).toHaveLength(0)
    })

    it('covers a touching round bead\'s whole cell, its corner 30% of the short side, and keeps the pill in high contrast (ticket 1252)', () => {
      const project = createProject({ technique: 'loom', beadId: 'toho-round-11-0', size: { width: 3, height: 3, unit: 'beads' } })
      const preview = { cells: [{ row: 0, column: 0 }], color: null }
      const screen = recordingContext()
      renderOverlay(screen.context, { project, region: whole(project), zoom: 1, preview, rowMarks: false })
      const contrast = recordingContext()
      renderOverlay(contrast.context, { project, region: whole(project), zoom: 1, preview, rowMarks: false, theme: PROJECT_THEMES.contrast })

      expect(screen.named('roundRect')[0]!.args).toEqual([0, 0, 20, expect.closeTo(26.67, 1), 6])
      expect(contrast.named('roundRect')[0]!.args).toEqual([0.5, 0.5, 19, expect.closeTo(25.67, 1), 9.5])
    })

    it('rings a touching round bead by its own corner, not as a pill (ticket 1252)', () => {
      const made = createProject({ technique: 'loom', beadId: 'toho-round-11-0', size: { width: 3, height: 3, unit: 'beads' } })
      const painted = onLayer(made, frameIdIn(made), (view) => paintCells(view, [{ row: 0, column: 0 }, { row: 1, column: 0 }], '#e63746'))
      const project = moveToRow(painted, 1, frameIdIn(painted))
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1 })

      // The raised bead is 22 wide: 30% of that, less the ring line's 1px to its centre.
      expect(ringRects(calls)[0]!.args[4]).toBeCloseTo(5.6)
    })

    it('follows a shifted peyote column and rounds its outline (ticket 0734)', () => {
      const project = ownCell(projectOf('peyote', 4, 3, noProgress))
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 1, column: 1 }], color: null } })

      // Column 1: one bead across (20) and half a bead down (10) on top of its row's 20; the color goes inside the 1px rim.
      const outline = named('roundRect').map((call) => call.args as number[])
      expect(outline.map((args) => args.slice(0, 4))).toEqual([[20.5, 30.5, 19, 19], [22.5, 32.5, 15, 15]])
      // Rounded at 22% of the bead less its gap, and 2px less inside.
      expect(outline[0]![4]).toBeCloseTo(3.9)
      expect(outline[1]![4]).toBeCloseTo(1.9)
    })

    it('fills a peyote bead\'s preview in its color (ticket 0734)', () => {
      const project = projectOf('peyote', 4, 3, noProgress)
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 1, column: 1 }], color: '#e63746' } })

      expect(calls.some((call) => (call.name === 'fill' || call.name === 'fillRect') && call.fillStyle === '#e63746')).toBe(true)
    })

    it('leaves a bead on the last peyote row whole, and a loom bead too', () => {
      const peyote = projectOf('peyote', 4, 3, noProgress)
      const last = recordingContext()
      renderOverlay(last.context, { project: peyote, region: whole(peyote), zoom: 1, preview: { cells: [{ row: 2, column: 1 }], color: '#e63746' } })
      expect(last.named('clip')).toHaveLength(0)

      const loom = projectOf('loom', 4, 3, noProgress)
      const stacked = recordingContext()
      renderOverlay(stacked.context, { project: loom, region: whole(loom), zoom: 1, preview: { cells: [{ row: 0, column: 1 }], color: '#e63746' } })
      expect(stacked.named('clip')).toHaveLength(0)
    })

    it('leaves out a bead that is not in the Project', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 5, column: 0 }, { row: 0, column: -1 }, { row: 0, column: 4 }], color: '#e63746' } })

      expect(named('fillRect')).toHaveLength(0)
    })

    it('is drawn under the Row progress marker, which is lifted above the beads', () => {
      const project = projectOf('loom', 4, 3, { currentRow: 1 })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [{ row: 1, column: 1 }], color: '#e63746' } })

      // The row's own beads are lifted first (ticket 375); the preview goes over them, then nothing but the marker.
      const styles = named('fillRect').map((call) => call.fillStyle)
      const previewAt = styles.indexOf('#e63746')
      expect(previewAt).toBeGreaterThan(0)
      expect(styles.slice(previewAt + 1).every((style) => style === DEFAULT_THEME.marker)).toBe(true)
    })

    it('clears the layer when it is gone, so a hover leaves nothing behind', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, preview: { cells: [], color: '#e63746' } })

      expect(calls.some((call) => call.name === 'clearRect')).toBe(true)
      expect(calls.some((call) => call.name === 'fillRect')).toBe(false)
    })
  })

  describe('the Selection', () => {
    const noProgress = { marks: false }
    const selected = { top: 1, left: 1, rows: 3, columns: 4 }

    it('is drawn as the rectangle\'s outer border, 2px thick inside its edge, with no wash on its beads (ticket 414)', () => {
      const project = projectOf('loom', 6, 5, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, selection: selected })

      // Beads 1..3 down and 1..4 across: a box from (20, 20) that is 80 wide and 60 tall.
      const strips = named('fillRect')
      expect(strips.map((call) => call.args)).toEqual([
        [20, 20, 80, 2],
        [20, 78, 80, 2],
        [20, 20, 2, 60],
        [98, 20, 2, 60],
      ])
      expect(strips.every((call) => call.fillStyle === DEFAULT_THEME.marker && call.globalAlpha === 1)).toBe(true)
      expect(named('drawImage')).toHaveLength(0)
    })

    it('runs round its own rows and columns in a turned Frame as upright, turned with its beads (tickets 1269, 1279)', () => {
      const upright = projectOf('brick', 4, 6, noProgress)
      const { rows, columns } = frameOf(upright)!
      /** The outline's strips of a Selection on the Frame, where they lie in grid px. */
      const outline = (project: Project, selection: Selection) => {
        const { context, named } = transformedContext()
        renderOverlay(context, { project, region: { x: 0, y: 0, width: 400, height: 400 }, zoom: 1, selection })
        return named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.marker).map((call) => call.laid)
      }
      for (const quarterTurns of [1, 2, 3] as const) {
        const project = withLayers(upright, { frame: { ...frameOf(upright)!, quarterTurns } })
        const [a, b, c, d, e, f] = layerSheet(project, FRAME_ID).geometry.ownToLaid!
        const turned = ({ x, y }: { x: number; y: number }) => ({ x: a * x + c * y + e * CELL_SIZE_PX, y: b * x + d * y + f * CELL_SIZE_PX })
        for (const selection of [{ top: 1, left: 1, rows: 2, columns: 3, layer: FRAME_ID }, { top: 0, left: 0, rows, columns, layer: FRAME_ID }]) {
          const expected = boundsOf(outline(upright, selection).map((box) => boundsOf([{ ...turned(box), width: 0, height: 0 }, { ...turned({ x: box.x + box.width, y: box.y + box.height }), width: 0, height: 0 }])))
          const drawn = boundsOf(outline(project, selection))
          for (const key of ['x', 'y', 'width', 'height'] as const) expect(drawn[key]).toBeCloseTo(expected[key], 5)
        }
      }
    })

    it('runs round the whole beads on brick stitch, stepping with its rows, so the cut halves lie outside it', () => {
      const brick = projectOf('brick', 6, 5, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project: brick, region: whole(brick), zoom: 1, selection: { top: 1, left: 0, rows: 2, columns: 2 } })

      // Row 1 is half a bead across, row 2 is back at the left: the top edge starts at 10, the bottom edge at 0.
      const edges = named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.marker).map((call) => call.args)
      expect(edges).toContainEqual([10, 20, 40, 2])
      expect(edges).toContainEqual([0, 58, 40, 2])
    })

    it('covers the half positions its edge cuts with `canvas` at 45%: brick\'s rows (ContextBar card, ticket 0807)', () => {
      const brick = projectOf('brick', 6, 5, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project: brick, region: whole(brick), zoom: 1, selection: { top: 1, left: 0, rows: 2, columns: 2 } })

      // Row 1 starts half a bead in, so the half before it is cut; row 2 ends half a bead short of the box.
      const covers = named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas)
      expect(covers.map((call) => call.args)).toEqual([
        [0, 20, 10, 20],
        [40, 40, 10, 20],
      ])
      expect(covers.every((call) => call.globalAlpha === 0.45)).toBe(true)
    })

    it('washes those cut halves in the area\'s colour at the band\'s 16%, over the cover, so they read as outside it (ticket 1149)', () => {
      const brick = projectOf('brick', 6, 5, noProgress)
      const { context, calls } = recordingContext()

      renderOverlay(context, { project: brick, region: whole(brick), zoom: 1, selection: { top: 1, left: 0, rows: 2, columns: 2 } })

      const halves = calls.filter((call) => call.name === 'fillRect' && (call.fillStyle === DEFAULT_THEME.canvas || call.globalAlpha === 0.16))
      expect(halves.map((call) => [call.fillStyle, call.globalAlpha, call.args])).toEqual([
        [DEFAULT_THEME.canvas, 0.45, [0, 20, 10, 20]],
        [DEFAULT_THEME.marker, 0.16, [0, 20, 10, 20]],
        [DEFAULT_THEME.canvas, 0.45, [40, 40, 10, 20]],
        [DEFAULT_THEME.marker, 0.16, [40, 40, 10, 20]],
      ])
    })

    it('covers the half positions above and below on peyote\'s columns, and none on loom', () => {
      const peyote = projectOf('peyote', 6, 5, noProgress)
      const cut = recordingContext()
      renderOverlay(cut.context, { project: peyote, region: whole(peyote), zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 2 } })
      const covers = cut.named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas)
      // One column ends half a bead short of the box, the other starts half a bead down it.
      expect(covers).toHaveLength(2)
      expect(covers.every((call) => (call.args[2] as number) > (call.args[3] as number))).toBe(true)

      const loom = projectOf('loom', 6, 5, noProgress)
      const plain = recordingContext()
      renderOverlay(plain.context, { project: loom, region: whole(loom), zoom: 1, selection: selected })
      expect(plain.named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas)).toHaveLength(0)
    })

    it('covers the cut halves of an area whose first and last lines lie alike, the other block of its Drop between them (ticket 1467)', () => {
      const brick = projectOf('brick', 6, 8, noProgress)
      const project = withLayers(brick, { frame: { ...frameOf(brick)!, techniqueSettings: { brickDrop: 2 } } })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, selection: { top: 0, left: 0, rows: 6, columns: 2, layer: FRAME_ID } })

      // Rows 2 and 3 reach half a bead further right, so they are cut at the left and the other four at the right.
      expect(named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas).map((call) => call.args)).toEqual([
        [40, 0, 10, 20],
        [40, 20, 10, 20],
        [0, 40, 10, 20],
        [0, 60, 10, 20],
        [40, 80, 10, 20],
        [40, 100, 10, 20],
      ])
    })

    it('covers nothing round a Piece\'s shape Selection', () => {
      const brick = projectOf('brick', 6, 5, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project: brick, region: whole(brick), zoom: 1, selection: { top: 1, left: 0, rows: 2, columns: 2, cells: [{ row: 1, column: 0 }, { row: 2, column: 1 }] } })

      expect(named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas)).toHaveLength(0)
    })

    it('is a staircase on peyote too, with work only for the columns in view however big the Selection is', () => {
      const project = projectOf('peyote', 250, 250, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, {
        project,
        region: { x: 0, y: 0, width: 100, height: 60 },
        zoom: 1,
        selection: { top: 0, left: 0, rows: 250, columns: 250 },
      })

      expect(named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.marker).length).toBeLessThan(60)
      // A column's cut half at the top or the bottom, for the few columns 100px shows.
      expect(named('fillRect').filter((call) => call.fillStyle === DEFAULT_THEME.canvas).length).toBeLessThan(10)
    })

    it('clips a Selection that reaches past the Project', () => {
      const project = projectOf('loom', 4, 3, noProgress)
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, selection: { top: 1, left: 2, rows: 9, columns: 9 } })

      // Down to the last row (2) and across to the last column (3): a 40 wide, 40 tall box from (40, 20).
      expect(named('fillRect')[0]!.args).toEqual([40, 20, 40, 2])
      expect(named('fillRect')[3]!.args).toEqual([78, 20, 2, 40])
    })

    it('is drawn under the hover preview and the Row progress marker', () => {
      const project = projectOf('loom', 6, 5, { currentRow: 2 })
      const { context, calls } = recordingContext()

      renderOverlay(context, {
        project,
        region: whole(project),
        zoom: 1,
        selection: selected,
        preview: { cells: [{ row: 1, column: 1 }], color: '#e63746' },
      })

      const order = calls
        .filter((call) => call.name === 'fillRect' || call.name === 'stroke')
        .map((call) => (call.name === 'stroke' ? 'marker' : call.fillStyle === '#e63746' ? 'preview' : 'border'))
      // Beads of the row are lifted before all of it (ticket 375), so look from the first border strip on.
      const fromBorder = order.slice(order.indexOf('border'))
      expect(fromBorder.indexOf('border')).toBeLessThan(fromBorder.indexOf('preview'))
      expect(fromBorder.indexOf('preview')).toBeLessThan(fromBorder.indexOf('marker'))
    })

    it('shows the Frame\'s hot corners round it in `marker` when the surface is known: four brackets and four edge bars, the brackets alone on touch (tickets 414, 0807)', () => {
      const project = projectOf('loom', 6, 5, noProgress)
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: { width: 200, height: 160 } })

      for (const [touch, bars] of [[false, 4], [true, 0]] as const) {
        const { context, named } = recordingContext()
        renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), selection: selected, selectionHandles: { surface, touch } })

        expect(named('stroke').map((call) => call.strokeStyle)).toEqual(Array(4).fill(DEFAULT_THEME.marker))
        expect(named('roundRect').map((call) => call.fillStyle)).toEqual(Array(bars).fill(DEFAULT_THEME.marker))
      }
    })

    it('grows the hot corner on its disc and shows the size Tooltip beside it, as the Frame\'s (ticket 0807)', () => {
      const project = projectOf('loom', 6, 5, noProgress)
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: { width: 200, height: 160 } })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), selection: selected, selectionHandles: { surface, touch: false, hot: 'bottom-right', tooltip: '4 × 3' } })

      expect(named('arc')).toHaveLength(1)
      expect(named('fill').map((call) => [call.fillStyle, call.globalAlpha])).toContainEqual([DEFAULT_THEME.marker, 0.18])
      expect(named('fillText').map((call) => call.args[0])).toEqual(['4 × 3'])
    })

    it('shows the Frame\'s size Tooltip while it is dragged or stepped with the Rulers off too (ticket 1012)', () => {
      const project = projectOf('loom', 6, 5, noProgress)
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: { width: 200, height: 160 } })
      const { context, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), rulers: { layout: rulerLayout(project, surface, { fontPx: 11, numbers: false }, frameIdIn(project)), surface }, frameEditing: { touch: false, tooltip: '6 × 5', hot: 'bottom-right' } })

      expect(named('fillText').map((call) => call.args[0])).toContain('6 × 5')
    })

    it('shows no handles on a Selection of fewer than five beads, the same size rulers need (ticket 435)', () => {
      const project = projectOf('loom', 6, 5, noProgress)
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: { width: 200, height: 160 } })

      for (const [rows, columns, count] of [[1, 1, 0], [2, 2, 0], [1, 5, 8], [2, 3, 8]] as const) {
        const { context, named } = recordingContext()
        renderOverlay(context, { project, region: whole(project), zoom: 1, space: spaceOf(project, true, frameIdIn(project)), selection: { top: 0, left: 0, rows, columns }, selectionHandles: { surface, touch: false } })

        expect(named('stroke')).toHaveLength(count / 2)
      }
    })
  })

  /** The lines stroked, as [from, to] in the layer's px. */
  const lines = (calls: ReturnType<typeof recordingContext>['calls']) => {
    const moves = calls.filter((call) => call.name === 'moveTo' || call.name === 'lineTo')
    return moves.flatMap((call, index) => (call.name === 'moveTo' ? [[call.args, moves[index + 1]!.args]] : []))
  }
  const WHOLE_FRAME = { layer: 'frame' } as const
  const inArea = (row: number, column: number, rows: number, columns: number) => ({ layer: 'canvas' as const, area: { row, column, rows, columns } })

  describe('the whole-Frame Mirror\'s Axis lines (tickets 0703, 0750)', () => {
    const on = (axes: Partial<MirrorSetting['axes']>, counts: Partial<MirrorSetting['counts']> = {}): MirrorSetting => ({ ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, ...axes }, counts: { ...MIRROR_OFF.counts, ...counts }, place: WHOLE_FRAME })

    it('ends at the Frame\'s line on a brick Frame whose rows all lie alike, the shift\'s half bead included (ticket 1467)', () => {
      const brick = projectOf('brick', 4, 2, { marks: false })
      const project = withLayers(brick, { frame: { ...frameOf(brick)!, techniqueSettings: { brickDrop: 2 } } })
      const { context, named } = recordingContext()
      renderOverlay(context, { project, region: whole(project), zoom: 1, mirror: on({ topBottom: true }) })

      expect([named('moveTo')[0]!.args, named('lineTo')[0]!.args]).toEqual([[0, 20], [90, 20]])
    })

    it('draws N dashed mirror lines cutting the Frame into N + 1 equal strips, in screen px at any zoom, with the Frame alone', () => {
      const project = projectOf('loom', 6, 4, { marks: false })
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project, region: whole(project, 2), zoom: 2, mirror: on({ leftRight: true, topBottom: true }, { leftRight: 2 }) })

      expect(lines(calls)).toEqual([
        [[40, 0], [40, 80]],
        [[80, 0], [80, 80]],
        [[0, 40], [120, 40]],
      ])
      expect(named('setLineDash')[0]!.args[0]).toEqual([2.5, 2])
      const stroke = calls.find((call) => call.name === 'stroke')!
      expect(stroke.strokeStyle).toBe(DEFAULT_THEME.mirror)
    })

    it('lies across the box round a peyote Frame\'s beads on the open Canvas, each Axis where it maps from the unshifted columns\' corner', () => {
      const project = withLayers(projectOf('peyote', 4, 4, { marks: false }), { frame: { technique: 'peyote' as const, row: 5, column: 6, rows: 4, columns: 5, beads: {} } })
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 400, height: 400 }, zoom: 1, mirror: on({ leftRight: true, topBottom: true }) })

      // Its own surface is drawn from its first position's corner (ticket 0734).
      expect(named('translate').map((call) => call.args)).toContainEqual([0, 0])
      // The box round 5 peyote columns is 5 × 20px wide, 4 × 20 + 10px tall (the shifted columns). Top–bottom reflects
      // about 2 beads down from the unshifted top, not halfway down that box (ticket 0775).
      expect(lines(calls)).toEqual([[[50, 0], [50, 90]], [[0, 40], [100, 40]]])
    })

    it('draws no Left–right Axis on an even-width peyote Frame, which the half-bead shift has no mirror image across (ticket 0775)', () => {
      const project = projectOf('peyote', 4, 4, { marks: false })
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, region: whole(project, 1), zoom: 1, mirror: on({ leftRight: true }) })

      expect(lines(calls)).toEqual([])
    })

    it('draws nothing while the Mirror is off or no Axis is on', () => {
      const project = projectOf('loom', 4, 4, { marks: false })
      const off = recordingContext()
      renderOverlay(off.context, { project, region: whole(project), zoom: 1, mirror: MIRROR_OFF })
      expect(off.named('stroke')).toHaveLength(0)
      expect(off.named('moveTo')).toHaveLength(0)
      const noAxis = recordingContext()
      renderOverlay(noAxis.context, { project, region: whole(project), zoom: 1, mirror: on({}) })
      expect(noAxis.named('stroke')).toHaveLength(0)
    })
  })

  describe('a Canvas Area (ticket 0750, ContextBar card\'s Mirror bar)', () => {
    const on = (axes: Partial<MirrorSetting['axes']>, place = inArea(2, 3, 2, 2)): MirrorSetting => ({ ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, ...axes }, place })
    const fills = (calls: ReturnType<typeof recordingContext>['calls']) => calls.filter((call) => call.name === 'fillRect').map((call) => call.args)
    const open = () => (changeFrame(projectOf('loom', 6, 5, { marks: false }), { remove: true }, frameIdIn(projectOf('loom', 6, 5, { marks: false }))) as { project: Project }).project

    it('draws the Area as the Selection\'s rectangle round its cells with its Axes inside it, and the hot corners in `mirror` when the view is known', () => {
      const project = open()
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: { width: 200, height: 160 } })
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, mirror: on({ leftRight: true }), mirrorArea: { surface, touch: false } })

      // The Axis line first; the brackets' arms after it, in the viewport's px.
      expect(lines(calls)[0]).toEqual([[80, 40], [80, 80]])
      expect(fills(calls)).toEqual([[60, 40, 40, 2], [60, 78, 40, 2], [60, 40, 2, 40], [98, 40, 2, 40]])
      expect(calls.find((call) => call.name === 'fillRect')!.fillStyle).toBe(DEFAULT_THEME.mirror)
      // The Axis line, then four brackets; and the four edge bars.
      expect(named('stroke').map((call) => call.strokeStyle)).toEqual(Array(5).fill(DEFAULT_THEME.mirror))
      expect(named('roundRect').map((call) => call.fillStyle)).toEqual(Array(4).fill(DEFAULT_THEME.mirror))
    })

    it('reads apart from a Selection on screen with it: the Selection\'s line `marker`, the Area\'s `mirror` (ticket 0806)', () => {
      const project = open()
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, selection: { top: 0, left: 0, rows: 1, columns: 2 }, mirror: on({ leftRight: true }) })

      const strips = calls.filter((call) => call.name === 'fillRect')
      expect(strips.slice(0, 4).every((call) => call.fillStyle === DEFAULT_THEME.marker)).toBe(true)
      expect(strips.slice(4).every((call) => call.fillStyle === DEFAULT_THEME.mirror)).toBe(true)
      expect(strips).toHaveLength(8)
    })

    it('draws Mirror mode\'s rubber band in `mirror`, the Area it makes, and a Selection otherwise in `marker` (ticket 0806)', () => {
      const project = open()
      const band = { top: 1, left: 1, rows: 2, columns: 3 }
      const marking = recordingContext()
      renderOverlay(marking.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, selection: band, marksArea: true })
      expect(marking.named('fillRect').map((call) => call.fillStyle)).toEqual(Array(4).fill(DEFAULT_THEME.mirror))

      const selecting = recordingContext()
      renderOverlay(selecting.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, selection: band })
      expect(selecting.named('fillRect').map((call) => call.fillStyle)).toEqual(Array(4).fill(DEFAULT_THEME.marker))
    })

    it('outlines the hover preview\'s beads inside the Area in `mirror`, 1.5px, over their color, and leaves one outside it as it was (ticket 0806)', () => {
      const project = open()
      const inside = { row: 2, column: 3 }
      const outside = { row: 0, column: 0 }
      const painting = recordingContext()
      renderOverlay(painting.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, mirror: on({ leftRight: true }), preview: { cells: [inside, outside], color: '#e63746' } })

      // The fill of each bead, then the one ring, round the bead inside the Area, its inner edge 1.5px in.
      const rings = painting.named('fill').filter((call) => call.args[0] === 'evenodd')
      expect(rings).toHaveLength(1)
      expect(rings[0]!.fillStyle).toBe(DEFAULT_THEME.mirror)
      expect(painting.named('fillRect').filter((call) => call.fillStyle === '#e63746')).toHaveLength(2)
      const [outer, inner] = painting.named('roundRect').map((call) => call.args as number[])
      expect(inner![0]! - outer![0]!).toBe(1.5)

      const erasing = recordingContext()
      renderOverlay(erasing.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, mirror: on({ leftRight: true }), preview: { cells: [inside, outside], color: null } })
      expect(erasing.named('fill').map((call) => call.fillStyle)).toEqual([DEFAULT_THEME.mirror, DEFAULT_THEME.outline])
    })

    it('washes the half positions its edge cuts on peyote in `mirror`, as a Selection\'s are in its colour (ticket 1149)', () => {
      const project = (changeFrame(projectOf('peyote', 6, 5, { marks: false }), { remove: true }, frameIdIn(projectOf('peyote', 6, 5, { marks: false }))) as { project: Project }).project
      const { context, calls } = recordingContext()

      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, mirror: on({ leftRight: true }) })

      const covers = calls.filter((call) => call.name === 'fillRect' && call.fillStyle === DEFAULT_THEME.canvas).map((call) => call.args)
      const washes = calls.filter((call) => call.name === 'fillRect' && call.fillStyle === DEFAULT_THEME.mirror && call.globalAlpha === 0.16).map((call) => call.args)
      expect(covers).toHaveLength(2)
      expect(washes).toEqual(covers)
    })

    it('draws no line in a direction one bead across, its chip being off', () => {
      const project = open()
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1, mirror: on({ leftRight: true, topBottom: true }, inArea(2, 3, 1, 2)) })
      expect(lines(calls)).toEqual([[[80, 40], [80, 60]]])
    })

    it('turns Radial about the Area\'s centre, its ring and rays there, in Repeat mode too', () => {
      const project = open()
      const { context, calls, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 400, height: 300 }, zoom: 1, mirror: { ...on({ radial: true }, inArea(0, 2, 3, 3)), mode: 'repeat', fold: 2 } })

      expect(named('arc')[0]!.args.slice(0, 3)).toEqual([70, 30, 8])
      const drawn = lines(calls)
      expect(drawn).toHaveLength(2)
      expect(drawn.every(([from]) => from![0] === 70 && from![1] === 30)).toBe(true)
    })

    it('draws no Area while the Mirror is off', () => {
      const project = open()
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 200, height: 160 }, zoom: 1 })
      expect(named('fillRect')).toHaveLength(0)
    })
  })

  describe('the Area sheet round a Selection and a Canvas Area (ContextBar card, ticket 0808)', () => {
    const open = (technique: Technique = 'loom') => {
      const framed = projectOf(technique, 6, 5, { marks: false })
      return (changeFrame(framed, { remove: true }, frameIdIn(framed)) as { project: Project }).project
    }
    const region = { x: 0, y: 0, width: 200, height: 160 }
    const outset = AREA_SHEET_OUTSET
    const mirror: MirrorSetting = { ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, leftRight: true }, place: inArea(2, 3, 2, 2) }
    /** The bands: an even-odd fill round each box, in its colour. */
    const bands = (named: ReturnType<typeof recordingContext>['named']) => named('fill').filter((call) => call.args[0] === 'evenodd')

    it('runs a band round each, the Mirror\'s first so the Selection\'s lies over it, at 16% with a 55% edge, 40px over the top and 10px round the rest', () => {
      const project = open()
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: region })
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 2 }, mirror, areaSheet: { surface, outset } })

      expect(bands(named).map((call) => [call.fillStyle, call.globalAlpha])).toEqual([[DEFAULT_THEME.mirror, 0.16], [DEFAULT_THEME.marker, 0.16]])
      // The Area's 2 × 2 beads at (60, 40), 20px each: its sheet from 10px left of it and 10px over it, radius 8.
      expect(named('roundRect')[0]!.args).toEqual([50, 30, 60, 60, 8])
      expect(named('stroke').filter((call) => call.globalAlpha === 0.55)).toHaveLength(2)
    })

    it('lies on the outline of a single brick row, with no half bead between them (ticket 1467)', () => {
      const project = open('brick')
      const space = spaceOf(project, true, frameIdIn(project))
      const surface = surfaceView({ technique: 'brick', space, rotation: 0, zoom: 1, viewport: region })
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space, region, zoom: 1, selection: { top: 1, left: 0, rows: 1, columns: 5 }, areaSheet: { surface, outset } })

      // Row 1's beads run from 10 to 110; the band reaches 10px round them.
      expect(named('roundRect')[0]!.args).toEqual([0, 10, 120, 40, 8])
    })

    it('runs a Mirror Area of one shifted brick row\'s Axis through the row\'s middle, from edge to edge of its beads (ticket 1467)', () => {
      const project = open('brick')
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, mirror: { ...mirror, place: inArea(1, 0, 1, 5) } })

      // Row 1's beads run from 10 to 110 across and 20 to 40 down.
      expect([named('moveTo')[0]!.args, named('lineTo')[0]!.args]).toEqual([[60, 20], [60, 40]])
    })

    it('is the same in screen px at every zoom', () => {
      const project = open()
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 2, viewport: region })
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 2, mirror, areaSheet: { surface, outset } })

      const [x, y, width, height] = named('roundRect')[0]!.args as number[]
      const box = surface.areaBox(mirror.place!.layer === 'canvas' ? mirror.place!.area : { row: 0, column: 0, rows: 0, columns: 0 }, 'canvas')
      expect([box.x - x!, box.y - y!, width! - box.width, height! - box.height]).toEqual([10, 10, 20, 20])
    })

    it('is drawn round a rectangle Selection whatever the tool, not round a Piece\'s shape, and never without the surface (an export)', () => {
      const project = open()
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: region })
      const shape = recordingContext()
      renderOverlay(shape.context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 2, cells: [{ row: 0, column: 0 }, { row: 1, column: 1 }] }, areaSheet: { surface, outset } })
      expect(bands(shape.named)).toHaveLength(0)
      const exported = recordingContext()
      renderOverlay(exported.context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 2 }, mirror })
      expect(bands(exported.named)).toHaveLength(0)
    })

    it('carries the hot corners on its outer edge', () => {
      const project = open()
      const surface = surfaceView({ technique: 'loom', space: spaceOf(project, true, frameIdIn(project)), rotation: 0, zoom: 1, viewport: region })
      const { context, named } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, mirror, mirrorArea: { surface, touch: false }, areaSheet: { surface, outset } })

      // The top and bottom edges' bars, 12 × 4, centred on the sheet's edges at (80, 30) and (80, 90), just outside them.
      const edgeBars = named('roundRect').slice(1).map((call) => call.args as number[])
      expect(edgeBars).toContainEqual([74, 26, 12, 4, 2])
      expect(edgeBars).toContainEqual([74, 90, 12, 4, 2])
    })
  })

  describe('Radial on the whole Frame (tickets 0705, 0750)', () => {
    const radial = (fold: number, mode: MirrorSetting['mode']): MirrorSetting => ({ ...MIRROR_OFF, mode, axes: { ...MIRROR_OFF.axes, radial: true }, fold, place: WHOLE_FRAME })
    const strokes = (calls: ReturnType<typeof recordingContext>['calls']) => calls.filter((call) => call.name === 'stroke')

    it('in Mirror mode draws the ring at the Frame\'s centre and the Fold\'s mirror lines through it, the first vertical and full, the others soft, clipped to the Frame', () => {
      const project = projectOf('loom', 6, 6, { marks: false })
      const { context, calls, named } = recordingContext()
      renderOverlay(context, { project, region: whole(project, 2), zoom: 2, mirror: radial(4, 'mirror') })

      const ring = named('arc')[0]!
      expect(ring.args.slice(0, 3)).toEqual([60, 60, 4])
      expect(ring.strokeStyle).toBe(DEFAULT_THEME.mirror)
      expect(named('rect').map((call) => call.args)).toContainEqual([0, 0, 120, 120])
      expect(named('clip')).toHaveLength(1)
      const drawn = lines(calls)
      expect(drawn).toHaveLength(4)
      const [[from, to]] = drawn as [number[], number[]][]
      expect([from![0], to![0]]).toEqual([60, 60])
      expect(from![1]).toBeLessThan(60)
      expect(to![1]).toBeGreaterThan(60)
      // The second line leans 45°: as far across as down.
      const [[from2, to2]] = drawn.slice(1) as [number[], number[]][]
      expect(Math.abs((to2![0] - from2![0]) / (to2![1] - from2![1]))).toBeCloseTo(1, 6)
      expect(strokes(calls).map((call) => call.globalAlpha)).toEqual([1, 0.45, 0.45, 0.45, 1])
    })

    it('in Repeat mode draws the Fold\'s sector rays from the centre, the first straight up, all full, and no straight Axis line: a Fold 3 as the square Frame maps it, 4', () => {
      const project = projectOf('loom', 6, 6, { marks: false })
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, region: whole(project, 2), zoom: 2, mirror: { ...radial(3, 'repeat'), axes: { leftRight: true, topBottom: false, radial: true } } })

      const drawn = lines(calls)
      expect(drawn).toHaveLength(4)
      expect(drawn.every(([from]) => from![0] === 60 && from![1] === 60)).toBe(true)
      expect(drawn[0]![1]![0]).toBe(60)
      expect(drawn[0]![1]![1]).toBeLessThan(60)
      expect(strokes(calls).every((call) => call.globalAlpha === 1)).toBe(true)
    })

    /** A Star Frame of three rounds a square, drawn alone; where its layout's centre is, in the Frame's px at zoom 1. */
    const star = () => {
      const blank = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
      const placed = changeFrame(blank, { custom: { shape: 'star', size: 3, centre: { row: 20, column: 20 } } }, frameIdIn(blank))
      if (placed.kind !== 'changed') throw new Error('expected a Star')
      const { centre } = frameGeometryOf(placed.project, frameIdIn(placed.project)).symmetry!()
      return { project: placed.project, centre: { x: centre.x * CELL_SIZE_PX, y: centre.y * CELL_SIZE_PX } }
    }
    const leans = ([from, to]: [number[], number[]]) => Math.abs((to[0]! - from[0]!) / (to[1]! - from[1]!))

    it('on a Star Frame turns about the layout\'s centre with the shape\'s five sides as the Fold: in Mirror mode five mirror lines from the Seam between two arms, 36° apart, through the ring (ticket 0706)', () => {
      const { project, centre } = star()
      const { context, calls, named } = recordingContext()
      renderOverlay(context, { project, rowMarks: false, region: whole(project), zoom: 1, mirror: radial(2, 'mirror') })

      const ring = named('arc')[0]!
      expect(ring.strokeStyle).toBe(DEFAULT_THEME.mirror)
      expect(strokes(calls).every((call) => call.strokeStyle === DEFAULT_THEME.mirror)).toBe(true)
      expect(ring.args[0]).toBeCloseTo(centre.x, 6)
      expect(ring.args[1]).toBeCloseTo(centre.y, 6)
      const drawn = lines(calls) as [number[], number[]][]
      expect(drawn).toHaveLength(5)
      // The first line leans 36° off the vertical, the Seam between the first two arms, and runs through the centre.
      expect(leans(drawn[0]!)).toBeCloseTo(Math.tan(Math.PI / 5), 6)
      const [from, to] = drawn[0]!
      expect((from[0]! + to[0]!) / 2).toBeCloseTo(centre.x, 6)
      expect((from[1]! + to[1]!) / 2).toBeCloseTo(centre.y, 6)
      expect(strokes(calls).map((call) => call.globalAlpha)).toEqual([1, 0.45, 0.45, 0.45, 0.45, 1])
    })

    it('on a Star Frame in Repeat mode draws five rays along the Seams between the arms, 72° apart, and the shape\'s own Radial whatever straight Axes the setting holds', () => {
      const { project, centre } = star()
      const repeat = recordingContext()
      renderOverlay(repeat.context, { project, rowMarks: false, region: whole(project), zoom: 1, mirror: radial(2, 'repeat') })
      const rays = lines(repeat.calls) as [number[], number[]][]
      expect(rays).toHaveLength(5)
      expect(rays.every(([from]) => Math.abs(from[0]! - centre.x) < 1e-6 && Math.abs(from[1]! - centre.y) < 1e-6)).toBe(true)
      expect(leans(rays[0]!)).toBeCloseTo(Math.tan(Math.PI / 5), 6)
      expect(rays[0]![1][0]).toBeGreaterThan(centre.x)
      expect(rays[0]![1][1]).toBeLessThan(centre.y)

      const straight = recordingContext()
      renderOverlay(straight.context, { project, rowMarks: false, region: whole(project), zoom: 1, mirror: { ...MIRROR_OFF, mode: 'mirror', axes: { leftRight: true, topBottom: true, radial: false }, place: WHOLE_FRAME } })
      expect(lines(straight.calls)).toHaveLength(5)
      expect(straight.named('arc')).toHaveLength(1)
    })

    it('outlines the hover preview on the whole-Frame Area in `mirror`, a Custom frame\'s turned beads too (ticket 0806)', () => {
      const square = projectOf('loom', 6, 6, { marks: false })
      const grid = recordingContext()
      renderOverlay(grid.context, { project: square, region: whole(square), zoom: 1, mirror: radial(4, 'mirror'), preview: { cells: [{ row: 0, column: 0 }], color: null } })
      expect(grid.named('fill').map((call) => call.fillStyle)).toEqual([DEFAULT_THEME.mirror])

      const { project } = star()
      const { row, column } = frameLayoutOf(frameOf(project)!)!.positions[0]!
      const turned = recordingContext()
      renderOverlay(turned.context, { project, rowMarks: false, region: whole(project), zoom: 1, mirror: radial(2, 'mirror'), preview: { cells: [{ row, column, layer: FRAME_ID }], color: null } })
      expect(turned.named('fill').map((call) => call.fillStyle)).toEqual([DEFAULT_THEME.mirror])
    })
  })

  describe('the Frame margin outline (ticket 276)', () => {
    const framed = withLayers(projectOf('loom', 4, 4, { marks: false }), { frame: { technique: 'loom' as const, row: 5, column: 5, rows: 4, columns: 4, beads: {} } })

    it('strokes a dashed 1px outline round the margin at the given opacity', () => {
      const { context, calls, named } = recordingContext()

      renderOverlay(context, { project: framed, space: spaceOf(framed, true, frameIdIn(framed)), region: { x: 0, y: 0, width: 400, height: 400 }, zoom: 2, marginOutline: 0.5 })

      expect(named('setLineDash')[0]!.args[0]).toEqual([2, 1.5])
      const stroke = calls.find((call) => call.name === 'stroke')!
      expect(stroke.globalAlpha).toBe(0.5)
    })

    // The Frame's own drawing starts at its first bead, wherever it lies on the Table; the sizes are worked out here from
    // the bead geometry (CELL_SIZE_PX 20, a margin of 4 positions), not from `projectExtentPx`.
    const outline = (technique: Technique, frame: Rect & { quarterTurns?: 1 }) => {
      const project = withLayers(projectOf(technique, 4, 4, { marks: false }), { frame: { technique, ...frame, beads: {} } })
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 400, height: 400 }, zoom: 1, marginOutline: 1 })
      const [x, y, width, height] = calls.find((call) => call.name === 'roundRect')!.args as number[]
      return { x, y, width, height }
    }
    const frame = { row: 5, column: 5, rows: 4, columns: 4 }

    it.each([
      ['loom', { width: 240, height: 240 }],
      ['peyote', { width: 240, height: 250 }], // shifted columns add half a bead down
      ['brick', { width: 250, height: 240 }], // shifted rows add half a bead across
    ] as const)('wraps the %s margin as drawn, not as a full-bead grid', (technique, size) => {
      expect(outline(technique, frame)).toEqual({ x: -80, y: -80, ...size })
    })

    it('stays round its own Frame wherever that lies on the Canvas (ticket 1264)', () => {
      expect(outline('peyote', { ...frame, row: 40, column: 23 })).toEqual({ x: -80, y: -80, width: 240, height: 250 })
    })

    it('lies as a turned Frame does (ticket 1264)', () => {
      expect(outline('loom', { ...frame, rows: 6, quarterTurns: 1 })).toEqual({ x: -80, y: -80, width: 280, height: 240 })
    })

    it('draws nothing while it is faded out', () => {
      const { context, calls } = recordingContext()

      renderOverlay(context, { project: framed, space: spaceOf(framed, true, frameIdIn(framed)), region: { x: 0, y: 0, width: 400, height: 400 }, zoom: 1, marginOutline: 0 })

      expect(calls.some((call) => call.name === 'stroke')).toBe(false)
    })
  })
})

describe('the overlay of a Frame woven in its own Technique (ticket 492)', () => {
  /** A peyote Frame of 3 × 3 at row 2, column 3 of a loom Canvas, every bead painted, the first pass the current one. A Frame
   * in another Technique than the Canvas's starts anywhere: its own first column is unshifted. */
  function mixed(): Project {
    const base = projectOf('loom', 3, 3, { currentRow: 1 })
    return withLayers(base, { frame: { ...frameOf(base)!, technique: 'peyote', row: 2, column: 3 } })
  }

  it('rings the current pass in the Frame\'s Weave, drawn from its own first position\'s corner', () => {
    const project = mixed()
    const { context, calls } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1 })

    expect(calls.find((call) => call.name === 'translate')?.args).toEqual([0, 0])
    // 3 wide, so woven from the first row: pass 1 is row 1's two edge beads, in the columns not shifted.
    const rings = ringRects(calls).map((call) => call.args as number[])
    expect(rings.map(([x, y]) => [x!, y!])).toEqual([[0, 20], [40, 20]])
  })

  it('outlines a Selection of the Frame inside the Frame\'s layer and one of the Canvas outside it', () => {
    const project = { ...mixed(), marks: false } as Unmarked
    const draw = (layer: Layer, top: number, left: number) => {
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, selection: { top, left, rows: 1, columns: 1, layer } })
      return calls
    }

    // The Frame's cell by its own row and column: row 1, column 0 of a Frame.
    const inFrame = draw(frameIdIn(project), 1, 0)
    expect(inFrame.find((call) => call.name === 'translate')?.args).toEqual([0, 0])
    expect(inFrame.filter((call) => call.name === 'fillRect')[0]?.args).toEqual([0, 20, 20, 2])
    const onCanvas = draw('canvas', 9, 3)
    expect(onCanvas.findIndex((call) => call.name === 'fillRect')).toBeLessThan(onCanvas.findIndex((call) => call.name === 'translate'))
    expect(onCanvas.filter((call) => call.name === 'fillRect')[0]?.args).toEqual([60, 180, 20, 2])
  })
})

describe('a big paste preview and Piece-shaped Selection draw only what is on screen (ticket 0675)', () => {
  afterEach(() => vi.restoreAllMocks())
  const RED = '#e63746'
  /** An open Canvas with no Frame, Row progress off. */
  const canvas = (): Project => (withLayers(projectOf('loom', 4, 4, { marks: false }), { frame: undefined }))
  /** A 100 × 60 px window at zoom 1 into the middle of the Canvas, half a bead off the grid: it shows parts of 6 × 4
   * beads of 20 px. */
  const window = { x: 2010, y: 2010, width: 100, height: 60 }
  const ON_SCREEN = 24
  const block = (rows: number, columns: number, color: string | null = RED) => Array.from({ length: rows }, () => Array<string | null>(columns).fill(color))
  const stampOf = (colors: (string | null)[][], top = 0, left = 0, lands: (row: number, column: number) => boolean = () => true, layer: Layer = 'canvas') => ({ layer, colors, top, left, rows: colors.length, columns: colors[0]!.length, lands })
  const calls = (made: { args: unknown[] }[]) => made.map((call) => call.args)
  const cellsOf = (stamp: ReturnType<typeof stampOf>) =>
    stamp.colors.flatMap((row, r) => row.flatMap((color, c) => (color && stamp.lands(stamp.top + r, stamp.left + c) ? [{ row: stamp.top + r, column: stamp.left + c, color, ...(stamp.layer === 'canvas' ? {} : { layer: stamp.layer }) }] : [])))

  it('draws no more of a 300 × 300 paste preview than the beads on screen', () => {
    const project = canvas()
    const { context, named } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: window, zoom: 1, preview: { cells: [], stamp: stampOf(block(300, 300)), color: null } })

    expect(named('fillRect').length).toBeGreaterThan(0)
    expect(named('fillRect').length).toBeLessThanOrEqual(ON_SCREEN)
  })

  it('draws no more of a 300 × 300 paste preview on a Frame than the Frame\'s beads on screen', () => {
    const base = projectOf('loom', 300, 300, { marks: false })
    const project: Project = withLayers(base, { frame: { ...frameOf(base)!, row: 2, column: 3 } })
    const { context, named } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: window, zoom: 1, preview: { cells: [], stamp: stampOf(block(300, 300), 0, 0, undefined, frameIdIn(project)), color: null } })

    expect(calls(named('translate'))).toEqual([[0, 0]])
    expect(named('fillRect').length).toBeGreaterThan(0)
    expect(named('fillRect').length).toBeLessThanOrEqual(ON_SCREEN)
  })

  it('draws a 300 × 300 paste preview zoomed out as one draft image, a pixel a bead at the preview\'s opacity', () => {
    const putImageData = vi.fn()
    const scratch = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(scratch as unknown as CanvasRenderingContext2D)
    const project = canvas()
    const { context, named } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 1900, height: 1200 }, zoom: 0.2, preview: { cells: [], stamp: stampOf(block(300, 300), 0, 0), color: null } })

    expect(named('fillRect')).toHaveLength(0)
    expect(named('drawImage').map((call) => [call.globalAlpha, ...call.args.slice(1)])).toEqual([[0.6, 0, 0, 300, 300, 0, 0, 6000, 6000]])
    expect(putImageData).toHaveBeenCalledTimes(1)
  })

  it('draws no more of a Fill\'s 300 × 300 region than the beads on screen, and zoomed out as one draft image (ticket 1153)', () => {
    const putImageData = vi.fn()
    const scratch = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData }
    const project = canvas()
    const region = cellsOf(stampOf(block(300, 300))).map(({ row, column }) => ({ row, column }))
    const near = recordingContext()

    renderOverlay(near.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: window, zoom: 1, preview: { cells: region, color: RED } })
    expect(near.named('fillRect').length).toBeGreaterThan(0)
    expect(near.named('fillRect').length).toBeLessThanOrEqual(ON_SCREEN)

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(scratch as unknown as CanvasRenderingContext2D)
    const far = recordingContext()
    renderOverlay(far.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 1900, height: 1200 }, zoom: 0.2, preview: { cells: region, color: RED } })
    expect(far.named('fillRect')).toHaveLength(0)
    expect(far.named('drawImage').map((call) => [call.globalAlpha, ...call.args.slice(1)])).toEqual([[0.6, 0, 0, 300, 300, 0, 0, 6000, 6000]])
  })

  it('draws a zoomed-out preview inside the Mirror\'s Area bead by bead, keeping its outline, and one outside it as a draft image (tickets 0806, 1153)', () => {
    const scratch = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(scratch as unknown as CanvasRenderingContext2D)
    const project = canvas()
    const mirror: MirrorSetting = { ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'canvas', area: { row: 0, column: 0, rows: 4, columns: 4 } } }
    const { context, named } = recordingContext()
    const cells = [{ row: 0, column: 0 }, { row: 0, column: 3 }]

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 1900, height: 1200 }, zoom: 0.2, mirror, preview: { cells, color: RED } })

    expect(named('drawImage')).toHaveLength(0)
    // Outside the Area the same two beads are a draft image.
    const outside = recordingContext()
    renderOverlay(outside.context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 1900, height: 1200 }, zoom: 0.2, mirror, preview: { cells: cells.map(({ row, column }) => ({ row: row + 10, column })), color: RED } })
    expect(outside.named('drawImage')).toHaveLength(1)
  })

  it('draws a stamp as the same preview its cells listed one by one make, on the Canvas and on a Frame in its own Weave', () => {
    const base = projectOf('loom', 3, 3, { marks: false })
    const framed: Project = withLayers(base, { frame: { ...frameOf(base)!, technique: 'peyote', row: 2, column: 3 } })
    const colors = [[RED, null, '#2f6fed', RED], [RED, RED, null, RED], ['#2f6fed', RED, RED, RED]]
    // On the Canvas the stamp lands where it is. On the Frame it is in the Frame's own rows and columns, runs off its right
    // and bottom edges, and the Frame clips what it lands.
    const canvasStamp = stampOf(colors, 3, 4, (row, column) => !(row === 3 && column === 6))
    const frameStamp = stampOf(colors, 1, 1, (row, column) => row < 3 && column < 3 && !(row === 1 && column === 2), frameIdIn(framed))
    for (const [project, stamp] of [[canvas(), canvasStamp], [framed, frameStamp]] as const) {
      const region = { x: 0, y: 0, width: 300, height: 300 }
      const stamped = recordingContext()
      const listed = recordingContext()

      renderOverlay(stamped.context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, preview: { cells: [], stamp, color: null } })
      renderOverlay(listed.context, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, preview: { cells: cellsOf(stamp), color: null } })

      expect(stamped.calls.length).toBeGreaterThan(2)
      expect(stamped.calls).toEqual(listed.calls)
    }
  })

  it('draws a big peyote paste preview in the colors it holds (ticket 0734)', () => {
    const project: Project = withLayers(canvas(), { technique: 'peyote' })
    const { context, named } = recordingContext()
    const colors = [[RED, RED, '#2f6fed', RED], [RED, RED, RED, RED], [RED, RED, RED, RED]]

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, preview: { cells: [], stamp: stampOf(colors), color: null } })

    expect(new Set([...named('fill'), ...named('fillRect')].map((call) => call.fillStyle))).toEqual(new Set([RED, '#2f6fed']))
  })

  it('draws no more of a 300 × 300 Piece-shaped Selection\'s outline than the beads on screen', () => {
    const project = canvas()
    const cells = Array.from({ length: 300 * 300 }, (_, index) => ({ row: Math.floor(index / 300), column: index % 300 }))
    const { context, named } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { ...window, x: 10, y: 10 }, zoom: 1, selection: { top: 0, left: 0, rows: 300, columns: 300, cells } })

    expect(named('fillRect').length).toBeGreaterThan(0)
    expect(named('fillRect').length).toBeLessThanOrEqual(ON_SCREEN)
  })

  it('outlines a shape round its outside: each side of a bead that no bead of the shape lies against, closed at an inner corner', () => {
    const project = canvas()
    const { context, named } = recordingContext()
    const cells = [{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 1, column: 0 }]

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 2, cells } })

    const sides = named('fillRect').map((call) => (call.args as number[]).join(' ')).sort()
    // The line under the second bead runs on into the corner the third bead makes with the first.
    expect(sides).toEqual(['0 0 2 20', '0 0 20 2', '0 20 2 20', '0 38 20 2', '18 20 2 20', '20 0 20 2', '18 18 22 2', '38 0 2 20'].sort())
  })

  it('outlines a peyote shape whole: a side half against a neighbour is drawn half (ticket 1013)', () => {
    const project: Project = withLayers(canvas(), { technique: 'peyote' })
    const { context, named } = recordingContext()
    const cells = [{ row: 0, column: 0 }, { row: 0, column: 1 }]

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, selection: { top: 0, left: 0, rows: 1, columns: 2, cells } })

    // The second column lies half a bead lower: each bead's side against the other is drawn for its free half only, and
    // the lines across run on into the two corners the step makes.
    const sides = named('fillRect').map((call) => (call.args as number[]).join(' ')).sort()
    expect(sides).toEqual(['0 0 2 20', '0 0 20 2', '0 18 22 2', '18 0 2 10', '18 10 22 2', '20 20 2 10', '20 28 20 2', '38 10 2 20'])
  })

  it('outlines a brick stitch shape whole too, its rows half a bead apart (ticket 1013)', () => {
    const project: Project = withLayers(canvas(), { technique: 'brick' })
    const { context, named } = recordingContext()
    const cells = [{ row: 0, column: 0 }, { row: 1, column: 0 }]

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, selection: { top: 0, left: 0, rows: 2, columns: 1, cells } })

    // The second row lies half a bead to the right: the lines across stop at the step and close its two corners.
    const sides = named('fillRect').map((call) => (call.args as number[]).join(' ')).sort()
    expect(sides).toEqual(['0 0 2 20', '0 0 20 2', '0 18 12 2', '10 20 2 20', '10 38 20 2', '18 0 2 20', '18 20 12 2', '28 20 2 20'])
  })

  it('outlines a shape on the Frame inside the Frame\'s layer, in its own Weave', () => {
    const base = projectOf('loom', 3, 3, { marks: false })
    const project: Project = withLayers(base, { frame: { ...frameOf(base)!, technique: 'peyote', row: 2, column: 3 } })
    const { context, calls } = recordingContext()

    renderOverlay(context, { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, selection: { top: 1, left: 0, rows: 1, columns: 1, layer: FRAME_ID, cells: [{ row: 1, column: 0 }] } })

    expect(calls.find((call) => call.name === 'translate')?.args).toEqual([0, 0])
    expect(calls.filter((call) => call.name === 'fillRect')[0]?.args).toEqual([0, 20, 20, 2])
  })
})

describe('the overlay of a Frame in a Bead of its own (ticket 0665)', () => {
  it('draws the Frame\'s layer from its own corner at its Bead\'s size, and unscaled on its own', () => {
    const base = projectOf('loom', 3, 3, { currentRow: 1 })
    const project = replaceBead(withLayers(base, { frame: { ...frameOf(base)!, row: 2, column: 3 } }), findBead('toho/round/15-0')!)
    const draw = (open: boolean) => {
      const { context, named } = recordingContext()
      // The flat bead, whose lifted beads draw no satin light of their own to move to and scale (ticket 1003).
      const theme = flatLook(DEFAULT_THEME)
      renderOverlay(context, { project, space: spaceOf(project, open, frameIdIn(project)), region: { x: 0, y: 0, width: 300, height: 300 }, zoom: 1, theme })
      return named
    }
    const scale = 1 / findBead('toho/cube/1.5mm')!.widthMm
    expect(draw(true)('translate').map(({ args }) => args)).toEqual([[0, 0]])
    expect(draw(true)('scale').map(({ args }) => args)).toEqual([[scale, scale]])
    expect(draw(false)('scale')).toEqual([])
  })
})
