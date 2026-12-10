import { describe, expect, it } from 'vitest'
import { frameIdIn } from '../testUtils/frameId'
import { recordingContext, shadowRecording } from '../testUtils/recordingContext'
import { withLayers } from '../testUtils/layerFields'
import { withColors } from '../domain/canvas'
import { changeFrame } from '../domain/changeFrame'
import { createProject } from '../domain/createProject'
import { withFrameSheet } from '../domain/frameSheet'
import { canvasOf, frameOf, quarterTurnOf } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { moveToRow, rowProgressPosition } from '../domain/rowProgress'
import type { Technique } from '../domain/weave'
import { DARK_THEME, PROJECT_THEMES, type DrawingContext } from './beadLook'
import { renderOverlay } from './overlayRenderer'
import { renderProject, type RenderInput } from './projectRenderer'
import { spaceOf } from './space'
import { displayedExtentPx } from './surfaceView'

// The done rows' shadow, drawn with the Frame's beads from the done area's outline (tickets 1251, 1266, ADR 0104).

type Calls = ReturnType<typeof recordingContext>['calls']

/** A Project whose whole Frame holds beads, `done` passes of it done. */
function projectOf(technique: Technique, columns: number, rows: number, done: number, quarterTurns: 0 | 1 | 3 = 0): Project {
  const made = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const cells = Array.from({ length: columns * rows }, (_, at) => ({ row: Math.floor(at / columns), column: at % columns }))
  const beads = withColors({}, cells.map((cell) => ({ ...cell, color: '#e63746' })))
  const filled = withLayers(made, { frame: { ...frameOf(made)!, quarterTurns, beads } })
  return moveToRow(filled, done, frameIdIn(filled))
}

/** A Triangle `size` rounds across with `done` of them done. */
function triangle(done: number, size = 4): Project {
  const open = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  const sheet = withFrameSheet(open, undefined, { frame: frameIdIn(open) })
  const placed = changeFrame(sheet, { custom: { shape: 'triangle', size, centre: { row: 20, column: 20 } } }, frameIdIn(sheet))
  if (placed.kind !== 'changed') throw new Error('expected a Triangle')
  return moveToRow(placed.project, done, frameIdIn(placed.project))
}

function inputOf(project: Project, more: Partial<RenderInput> = {}): RenderInput {
  const { width, height } = displayedExtentPx(canvasOf(project).technique, frameOf(project)!.columns, frameOf(project)!.rows, 1, quarterTurnOf(project))
  return { project, space: spaceOf(project, true, frameIdIn(project)), region: { x: -40, y: -40, width: width + 4000, height: height + 6000 }, zoom: 1, rowMarks: true, theme: DARK_THEME, ...more }
}

function drawn(project: Project, more: Partial<RenderInput> = {}) {
  const recording = shadowRecording()
  renderProject(recording.context, inputOf(project, more))
  return recording
}

/** Where the last call before `end` that `is` one lies. */
function lastBefore(calls: Calls, end: number, is: (call: Calls[number]) => boolean): number {
  let at = end - 1
  while (at >= 0 && !is(calls[at]!)) at -= 1
  return at
}

/** The points of the path the done area is cut by, past the outer rectangle: a list for each loop. */
function cutLoops(calls: Calls): number[][][] {
  const clip = lastBefore(calls, calls.length, (call) => call.name === 'clip' && call.args[0] === 'evenodd')
  const begin = lastBefore(calls, clip, (call) => call.name === 'beginPath')
  const loops: number[][][] = []
  for (const { name, args } of calls.slice(begin, clip)) {
    if (name === 'moveTo') loops.push([args as number[]])
    else if (name === 'lineTo') loops.at(-1)!.push(args as number[])
  }
  return loops.slice(1)
}

/** The box round a loop: left, top, right, bottom. */
function boundsOf(loop: number[][]): number[] {
  const [xs, ys] = [loop.map(([x]) => x!), loop.map(([, y]) => y!)]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** How many rounded shapes each clipped or shadowed path holds. */
function roundedPerSlowPath(project: Project, more: Partial<RenderInput> = {}): number[] {
  const recording = recordingContext()
  const target = recording.context as unknown as Record<string, unknown>
  let rounded = 0
  const found: number[] = []
  const context = new Proxy(target, {
    get: (own, key) => {
      if (key === 'beginPath') return () => ((rounded = 0), (own.beginPath as () => void)())
      if (key === 'roundRect' || key === 'arc' || key === 'arcTo') return (...args: unknown[]) => ((rounded += 1), (own[key] as (...a: unknown[]) => void)(...args))
      if (key === 'clip' || (key === 'fill' && (own.shadowBlur as number) > 0)) {
        return (...args: unknown[]) => (found.push(rounded), (own[key as string] as (...a: unknown[]) => void)(...args))
      }
      if (key === 'restore') return () => ((own.restore as () => void)(), (own.shadowBlur = 0))
      return Reflect.get(own, key)
    },
  }) as unknown as DrawingContext
  renderProject(context, inputOf(project, more))
  return found
}

describe('the shadow under the rows marked done, drawn with the Frame\'s beads', () => {
  it('is cast once from the done area\'s outline and cut to outside it', () => {
    const { calls, shadows } = drawn(projectOf('loom', 5, 8, 3))

    expect(shadows).toEqual([{ color: 'rgba(0, 0, 0, 0.72)', blur: 10, down: 2, aside: expect.any(Number), shapes: 1 }])
    expect(cutLoops(calls).map(boundsOf)).toEqual([[0, 0, 100, 60]])
  })

  it('casts it from a shape grown by the raise less the gap, laid left of the device\'s pixels', () => {
    const { calls, shadows } = drawn(projectOf('loom', 5, 8, 3))
    const fill = lastBefore(calls, calls.length, (call) => call.name === 'fill' && call.fillStyle === '#000')
    const begin = lastBefore(calls, fill, (call) => call.name === 'beginPath')
    const cast = calls.slice(begin, fill).filter((call) => call.name === 'moveTo' || call.name === 'lineTo').map((call) => call.args as number[])

    const [left, top, right, bottom] = boundsOf(cast)
    expect(right).toBeLessThan(0)
    expect([left! + shadows[0]!.aside, top, right! + shadows[0]!.aside, bottom]).toEqual([-0.5, -0.5, 100.5, 60.5])
  })

  it('lies round a turned Frame\'s done lines as one shape', () => {
    // Three passes of 5 beads done on a Frame lying a quarter turned: three columns, touching side by side.
    const [loop, ...others] = cutLoops(drawn(projectOf('loom', 5, 8, 3, 1)).calls)

    expect(others).toEqual([])
    const [left, top, right, bottom] = boundsOf(loop!)
    expect([right! - left!, bottom! - top!]).toEqual([60, 100])
  })

  it('is drawn in the Frame\'s own px, drawn alone too', () => {
    const project = projectOf('loom', 5, 8, 3)

    expect(cutLoops(drawn(project, { space: spaceOf(project, false, frameIdIn(project)) }).calls).map(boundsOf)).toEqual([[0, 0, 100, 60]])
  })

  it('casts a Custom frame\'s done beads as straight-edged polygons, one each', () => {
    const project = triangle(2)
    const { calls, shadows } = drawn(project)
    const done = cutLoops(calls).length

    expect(done).toBeGreaterThan(1)
    expect(shadows.map(({ shapes }) => shapes)).toEqual([done])
    expect(Math.max(...roundedPerSlowPath(project))).toBe(0)
  })

  it('follows Row done, Back a row and Reset progress', () => {
    const project = projectOf('loom', 5, 8, 3)
    const height = (done: number) => cutLoops(drawn(moveToRow(project, done, frameIdIn(project))).calls).map((loop) => boundsOf(loop)[3])

    expect([height(4), height(2)]).toEqual([[80], [40]])
    expect(drawn(moveToRow(project, 0, frameIdIn(project))).shadows).toEqual([])
  })

  it('is not drawn in high contrast, in the draft look or with Row highlight off', () => {
    const project = projectOf('loom', 5, 8, 3)

    expect(drawn(project, { theme: PROJECT_THEMES.contrast }).shadows).toEqual([])
    expect(drawn(project, { zoom: 0.1, draftWhenSmall: true }).shadows).toEqual([])
    expect(drawn(project, { rowMarks: false }).shadows).toEqual([])
  })
})

describe('what Row progress costs, however many passes are done (ADR 0104)', () => {
  /** The most rounded shapes any clipped or shadowed path of the Frame's drawing may hold. */
  const MOST_ROUNDED = 4

  /** A Frame long enough for 250 passes done and more, `done` of them done. */
  function long(technique: Technique, quarterTurns: 0 | 1 | 3, done: number): Project {
    // Its long way along the passes, whichever way the Technique and the turn lay them.
    const tall = projectOf(technique, 12, 300, done, quarterTurns)
    const project = rowProgressPosition(tall, frameIdIn(tall)).total > 251 ? tall : projectOf(technique, 300, 12, done, quarterTurns)
    expect(rowProgressPosition(project, frameIdIn(project)).total).toBeGreaterThan(251)
    return project
  }

  it.each([
    ['loom', 0],
    ['peyote', 0],
    ['brick', 0],
    ['peyote', 1],
    ['loom', 3],
  ] as const)('holds no clipped or shadowed path of more rounded shapes than may be, in %s turned %i quarters', (technique, quarterTurns) => {
    for (const done of [1, 10, 250]) {
      const found = roundedPerSlowPath(long(technique, quarterTurns, done))

      expect(found.length).toBeGreaterThan(0)
      expect(Math.max(...found)).toBeLessThanOrEqual(MOST_ROUNDED)
      // Nor a shape per bead drawn straight: the done lines are one area, whatever their number.
      expect(cutLoops(drawn(long(technique, quarterTurns, done)).calls)).toHaveLength(1)
    }
  })

  it.each([
    ['loom', 0],
    ['peyote', 0],
    ['peyote', 1],
    ['brick', 3],
  ] as const)('draws the overlay again for a pan with the same calls at 10 and 250 passes done, in %s turned %i quarters', (technique, quarterTurns) => {
    const calls = (done: number) => {
      const recording = recordingContext()
      // A view over the whole long Frame, so its current pass is in it at either end.
      renderOverlay(recording.context, inputOf(long(technique, quarterTurns, done), { region: { x: -8000, y: -8000, width: 20000, height: 20000 } }))
      return recording.calls.map(({ name }) => name)
    }

    expect(calls(10)).toContain('stroke')
    expect(calls(250)).toEqual(calls(10))
  })
})

// WebKit moves the current path again at every change of transform (ADR 0104): a Custom frame's Off-shape, a shape a
// bead, must be out of it before the beads turn (ticket 1347).
describe('a Custom frame\'s Off-shape path', () => {
  it('is emptied before its beads turn', () => {
    let held = 0
    const atTurns: number[] = []
    for (const { name } of drawn(triangle(0, 9)).calls) {
      if (name === 'beginPath') held = 0
      else if (name === 'lineTo') held += 1
      else if (name === 'rotate') atTurns.push(held)
    }
    expect(atTurns.length).toBeGreaterThan(0)
    expect(Math.max(...atTurns)).toBeLessThan(20)
  })
})
