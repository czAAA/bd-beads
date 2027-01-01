import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameOf } from '../domain/layerRecord'
import { placedFrame } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { moveToRow } from '../domain/rowProgress'
import { threadPathOf } from '../domain/threadPath'
import type { Technique } from '../domain/weave'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { recordingContext } from '../testUtils/recordingContext'
import { DARK_THEME } from './beadLook'
import { OPEN_SPACE } from './space'
import { surfaceView } from './surfaceView'
import { drawThread, needleOnThread, THREAD_PX, threadHead, threadLine } from './threadRun'

function painted(technique: Technique, rows: number, columns: number): Project {
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const beads = Object.fromEntries(Array.from({ length: rows }, (_, row) => [row, Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, '#e63746']))]))
  return moveToRow(withLayers(base, { frame: { ...frameOf(base)!, beads, quarterTurns: undefined, angle: 0 }, rowProgress: 0 }), 1, frameIdIn(base))
}

function lineOf(project: Project, zoom = 1) {
  const ref = frameIdIn(project)
  const { technique, cell } = frameOf(project)!
  const surface = surfaceView({ space: OPEN_SPACE, technique, cell, frame: placedFrame(project, ref)!, frameLayer: ref, rotation: 0, zoom, scroll: { x: -500, y: -500 } })
  return { surface, ref, line: threadLine(project, ref, surface, threadPathOf(project, ref)!, 1) }
}

describe('the needle running through the current row (ticket 1519)', () => {
  it('starts outside the row and goes along its beads as they lie on screen', () => {
    const { surface, ref, line } = lineOf(painted('peyote', 4, 6), 1.5)
    const [first, next] = [surface.beadToPoint({ row: 2, column: 5 }, ref), surface.beadToPoint({ row: 3, column: 4 }, ref)]
    const start = threadHead(line, 0)
    expect(start.x).toBeGreaterThan(first.x + 15)
    expect(start.y).toBeCloseTo(first.y)
    // Half a bead and what stands out at the edge, then over that bead and the one it goes on through.
    const heights = line.stretches[0]!.filter(({ x }) => Math.abs(x - next.x) < 15.1).map(({ y }) => y)
    expect(heights.some((y) => Math.abs(y - next.y) < 0.01)).toBe(true)
  })

  it('points the needle the way the thread goes on, its point a needle ahead of the thread', () => {
    const { line } = lineOf(painted('peyote', 4, 6))
    const { tip, along } = needleOnThread(line, 0, 1)
    expect(along.x).toBeCloseTo(-1)
    expect(threadHead(line, 0).x - tip.x).toBeCloseTo(THREAD_PX.lead)
    expect(needleOnThread(line, 1, 1).along.x).toBeCloseTo(-1)
  })

  it('goes once across on loom, the needle leaving past the row\'s far end', () => {
    const { surface, ref, line } = lineOf(painted('loom', 3, 6))
    const { tip, along } = needleOnThread(line, 1, 1)
    expect(along.x).toBeCloseTo(-1)
    expect(tip.x).toBeLessThan(surface.beadToPoint({ row: 1, column: 0 }, ref).x - 10)
  })

  it('stops with the needle\'s point at the way\'s end where the thread ends within the beads', () => {
    const project = painted('loom', 3, 6)
    const { surface, ref } = lineOf(project)
    const path = threadPathOf(project, ref)!
    const line = threadLine(project, ref, surface, { ...path, endsWithin: true }, 1)
    expect(needleOnThread(line, 1, 1).tip.x).toBeCloseTo(line.stretches[0]!.at(-1)!.x)
  })

  it('draws the thread only as far as the needle has gone, in the thread\'s color over a case', () => {
    const { line } = lineOf(painted('loom', 3, 6))
    const drawn = (share: number) => {
      const context = recordingContext()
      drawThread(context.context as never, line, share, 1, DARK_THEME)
      const strokes = context.named('stroke').map(({ strokeStyle }) => strokeStyle)
      const xs = context.named('lineTo').filter(({ strokeStyle }) => strokeStyle === DARK_THEME.thread).map(({ args }) => args[0] as number)
      return { strokes: strokes.slice(0, 2), reach: Math.min(...xs) }
    }
    expect(drawn(0.25).strokes).toEqual([DARK_THEME.markerCase, DARK_THEME.thread])
    expect(drawn(0.25).reach).toBeCloseTo(threadHead(line, 0.25).x)
    expect(drawn(1).reach).toBeLessThan(drawn(0.25).reach - 40)
  })

  it('keeps threads through one bead a thread apart, however large the bead is shown (ticket 1556)', () => {
    const project = painted('brick', 3, 5)
    const gap = (zoom: number) => {
      const { surface, ref, line } = lineOf(project, zoom)
      // The row's second bead, as it goes back from the right.
      const middle = surface.beadToPoint({ row: 1, column: 3 }, ref)
      const through = line.stretches[0]!.flatMap((to, at, points) => {
        const from = points[at - 1]
        return from && Math.abs(from.x - to.x) < 0.01 && (from.y - middle.y) * (to.y - middle.y) < 0 && Math.abs(to.x - middle.x) < 8 ? [Math.round((to.x - middle.x) * 100) / 100] : []
      })
      return [...new Set(through)].sort((a, b) => a - b)
    }
    // A thread and the case it shares with the next.
    const apart = THREAD_PX.width + THREAD_PX.case
    expect(gap(1)).toEqual([-apart, 0, apart])
    expect(gap(3)).toEqual([-apart, 0, apart])
  })

  it('draws brick stitch pass by pass, so a later one lies on top with its own case (ticket 1556)', () => {
    const strokes = (technique: Technique) => {
      const context = recordingContext()
      const { line } = lineOf(painted(technique, 3, 5))
      drawThread(context.context as never, line, 1, 1, DARK_THEME)
      const colors = context.named('stroke').map(({ strokeStyle }) => strokeStyle)
      return { colors, pieces: (line.cuts?.length ?? 2) - 1 }
    }
    const { colors, pieces } = strokes('brick')
    expect(pieces).toBeGreaterThan(10)
    expect(colors.slice(0, pieces * 2)).toEqual(Array.from({ length: pieces }, () => [DARK_THEME.markerCase, DARK_THEME.thread]).flat())
    expect(strokes('peyote').pieces).toBe(1)
  })
})
