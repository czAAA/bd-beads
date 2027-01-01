// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { withColors, type Rect } from './canvas'
import { changeCanvasWeave, changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { deleteAll } from './drawing'
import { findBead } from './beads'
import { landedClear } from './frameLanding'
import { frameMet, framesMet, roomBoxOf, stoppedMoveAt } from './frameSpacing'
import { withoutFrame } from './frame'
import type { FrameRef } from './grid'
import { withFrameCentre, withTableTurned } from './framePlacement'
import { beadCount } from './canvas'
import { canvasWeave } from './layerWeave'
import { frameById, frameIdOf, frameOf, framesOf, withFrameById } from './layerRecord'
import { rotateFrame } from './rotate'
import { layerAt, shownBeads } from './layers'
import { piecesOf } from './pieces'
import { replaceBead } from './projectBead'
import { boxesMeet, coversOf, frameBoxesOf, layerUnder } from './sheets'
import type { Project } from './project'
import { decodeProject, encodeProject } from './projectEncoding'
import { normalizeProject } from './storedProject'
import type { TablePoint } from './table'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { twoFrames, SECOND, firstOf } from '../testUtils/twoFrames'

/** One loom cube bead's width on the Table, in mm. */
const BEAD = 1.5

/** A peyote Canvas holding beads, a loom Frame turned a quarter on it, its centre off any bead grid (spec 1234). */
function turnedFrame(): Project {
  const base = createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 8, height: 8, unit: 'beads' } })
  const beads = withColors({}, [{ row: 1, column: 1, color: '#111111' }, { row: 30, column: 30, color: '#222222' }])
  const framed = withLayers(base, { beads, frame: { row: 10, column: 10, rows: 6, columns: 4, beads: {}, technique: 'brick' } })
  return withFrameCentre(rotateFrame(framed, frameIdIn(framed))!, { x: 37.3, y: 41.9 }, frameIdIn(framed))
}

describe('a Frame stays where it lies on the Table when the Canvas is edited (ticket 1237)', () => {
  const lieOf = (project: Project) => {
    const { centre, angle } = frameOf(project)!
    return { centre: { ...centre }, angle }
  }
  const before = turnedFrame()
  const same = lieOf(before)

  it('keeps a quarter turn that is not 0', () => {
    expect(same.angle).toBe(90)
  })

  it('is unmoved by the Canvas changing Technique', () => {
    expect(lieOf(changeCanvasWeave(before, { technique: 'brick' }))).toEqual(same)
    expect(lieOf(changeCanvasWeave(before, { technique: 'loom' }))).toEqual(same)
  })

  it('is unmoved by the Canvas changing its Drop', () => {
    const dropped = changeCanvasWeave(before, { techniqueSettings: { peyoteDrop: 2 } })
    expect(dropped).not.toBe(before)
    expect(lieOf(dropped)).toEqual(same)
  })

  it('is unmoved by the Canvas changing its Bead', () => {
    const other = findBead('toho-round-11-0')
    const changed = replaceBead(before, other ?? { ...findBead('toho-cube-1.5mm')!, id: 'x', widthMm: 2, heightMm: 2 }, 'canvas')
    expect(changed).not.toBe(before)
    expect(lieOf(changed)).toEqual(same)
  })

  it('is unmoved by Delete all', () => {
    const cleared = deleteAll(before)
    expect(cleared).not.toBe(before)
    expect(lieOf(cleared)).toEqual(same)
    expect(frameById(cleared, frameIdIn(cleared))!.angle).toBe(90)
  })
})

describe('a move on the Table (ticket 1237)', () => {
  const project = twoFrames({ row: 40, column: 40 })
  const [first, second] = [firstOf(project), SECOND]

  it('follows the pointer exactly, in mm, nothing snapping it to a bead', () => {
    const result = changeFrame(project, { move: { x: -2.37, y: 0.41 } }, second)
    if (result.kind !== 'changed') throw new Error('expected a change')
    const [was, now] = [frameById(project, second)!.centre, frameById(result.project, second)!.centre]
    expect(now.x).toBeCloseTo(was.x - 2.37, 9)
    expect(now.y).toBeCloseTo(was.y + 0.41, 9)
  })

  /** What no other Frame's may overlap: five positions on every side (ticket 1558). */
  const roomOf = (of: Project, ref: FrameRef) => roomBoxOf(frameBoxesOf(of, ref)!)

  it('stops at the last place allowed, five positions of each from the other, not meeting it', () => {
    const other = roomOf(project, first)
    // Straight left, far past the first Frame at the same height.
    const home = withFrameCentre(project, { x: frameById(project, second)!.centre.x, y: frameById(project, first)!.centre.y }, second)
    const delta = { x: -500, y: 0 }
    const allowed = stoppedMoveAt(home, second, delta)
    expect(allowed.y).toBeCloseTo(0, 9)
    expect(allowed.x).toBeCloseTo(other.right - roomOf(home, second).left, 9)
    // A move that would end inside the first Frame's margin.
    const result = changeFrame(home, { move: { x: allowed.x - 3, y: 0 } }, second)
    if (result.kind !== 'changed') throw new Error('expected a change')
    const [a, b] = [roomOf(result.project, second), roomOf(result.project, first)]
    expect(a.left).toBeCloseTo(b.right, 9)
    expect(boxesMeet(a, b)).toBe(false)
    expect(frameMet(result.project, second)).toBeUndefined()
  })

  it('lets margins that only touch stay clear, and meets when they overlap', () => {
    const edge = roomOf(project, first)
    const half = (roomOf(project, second).right - roomOf(project, second).left) / 2
    const y = frameById(project, first)!.centre.y
    const touching = withFrameCentre(project, { x: edge.right + half, y }, second)
    expect(frameMet(touching, second)).toBeUndefined()
    const overlapping = withFrameCentre(project, { x: edge.right + half - BEAD / 100, y }, second)
    expect(frameMet(overlapping, second)).toBe(first)
  })

  // A single large move is held at the first sheet on its way, never taken whole to a clear place beyond it.
  it('stoppedMoveAt stops a move that would pass clean through another sheet', () => {
    const home = withFrameCentre(project, { x: frameById(project, second)!.centre.x, y: frameById(project, first)!.centre.y }, second)
    expect(stoppedMoveAt(home, second, { x: -500, y: 0 }).x).toBeGreaterThan(-500)
  })

  describe('a Frame dropped (ticket 1476)', () => {
    const centreOf = (of: Project, ref: FrameRef) => frameById(of, ref)!.centre
    /** What a drag from where it lies to `at` leaves. */
    const dropped = (from: Project, at: TablePoint, ref: FrameRef = second) => changeFrame(from, { drop: { x: at.x - centreOf(from, ref).x, y: at.y - centreOf(from, ref).y } }, ref)
    const landed = (from: Project, at: TablePoint, ref: FrameRef = second) => {
      const result = dropped(from, at, ref)
      if (result.kind !== 'changed') throw new Error(`expected a change, got ${result.kind}`)
      return result.project
    }

    it('stays exactly where it was dropped on a free place, on the far side of another Frame too', () => {
      const at = { x: centreOf(project, first).x - 60.3, y: centreOf(project, first).y - 0.7 }
      const moved = landed(project, at)
      expect(centreOf(moved, second).x).toBeCloseTo(at.x, 9)
      expect(centreOf(moved, second).y).toBeCloseTo(at.y, 9)
    })

    it('lands on the nearest side of the Frame it was dropped on, touching its margin, the rest as it was', () => {
      const other = roomOf(project, first)
      const moved = landed(project, { x: centreOf(project, first).x + 5, y: centreOf(project, first).y + 0.5 })
      const own = roomOf(moved, second)
      expect(own.left).toBeCloseTo(other.right, 9)
      expect(centreOf(moved, second).y).toBeCloseTo(centreOf(project, first).y + 0.5, 9)
      expect(frameMet(moved, second)).toBeUndefined()
      expect(frameById(moved, first)).toBe(frameById(project, first))
      expect({ ...frameById(moved, second), centre: undefined }).toEqual({ ...frameById(project, second), centre: undefined })
    })

    it('changes nothing where the nearest free place is where it started', () => {
      const other = roomOf(project, first)
      const half = (roomOf(project, second).right - roomOf(project, second).left) / 2
      const beside = withFrameCentre(project, { x: other.right + half, y: centreOf(project, first).y }, second)
      expect(dropped(beside, { x: other.right + half - 1, y: centreOf(project, first).y })).toEqual({ kind: 'unchanged', project: beside })
    })

    it.each([
      ['a turned Frame', (of: Project) => withFrameById(of, second, (frame) => ({ ...frame, rows: 14, quarterTurns: 1 }))],
      ['a turned Table', (of: Project) => withTableTurned(of, 90)],
      ['a Custom frame', (of: Project) => {
        const made = changeFrame(withoutFrame(of, second), { custom: { shape: 'triangle', size: 5, centre: { row: 60, column: 60 } } }, second)
        return made.kind === 'changed' ? made.project : of
      }],
      ['four Frames', (of: Project) => [1, 2].reduce((all, at) => {
        const place = changeFrame(all, { make: { row: 0, column: 14 * at, rows: 6, columns: 4 } }, frameIdOf({ id: `more-${at}` }))
        return place.kind === 'changed' ? place.project : all
      }, withFrameCentre(of, { x: 200, y: 200 }, second))],
    ])('lands clear of every other with %s', (name, laid) => {
      const from = laid(project)
      expect(framesOf(from)).toHaveLength(name === 'four Frames' ? 4 : 2)
      const moved = landed(from, { x: centreOf(from, first).x + 1, y: centreOf(from, first).y + 1 })
      expect(framesMet(moved, second)).toEqual([])
    })
  })

  it('goes the whole way where nothing is in its path', () => {
    expect(stoppedMoveAt(project, second, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 })
  })
})

describe('Frames saved closer than five positions each (ticket 1558)', () => {
  // 8 of their own positions apart, side by side: where the app put them while the margin was four all round.
  const saved = twoFrames({ row: 0, column: 12 })
  const first = firstOf(saved)
  const gap = (project: Project) => (frameBoxesOf(project, SECOND)!.frame.left - frameBoxesOf(project, first)!.frame.right) / BEAD
  const moved = (from: Project, x: number, y = 0) => {
    const result = changeFrame(from, { move: { x: x * BEAD, y: y * BEAD } }, SECOND)
    return result.kind === 'refused' ? undefined : result.project
  }

  it('open with nothing moved', () => {
    expect(gap(saved)).toBe(8)
    expect(framesOf(normalizeProject(decodeProject(encodeProject(saved)))).map(({ centre }) => centre)).toEqual(framesOf(saved).map(({ centre }) => centre))
  })

  it('open with nothing moved also where one leaned a little and is rounded to its quarter turn', () => {
    const encoded = encodeProject(saved)
    const leaning = { ...encoded, layers: encoded.layers.map((layer) => (layer.id === SECOND ? { ...layer, angle: 3 } : layer)) } as typeof encoded
    const opened = normalizeProject(decodeProject(leaning))
    expect(frameById(opened, SECOND)!.angle).toBe(0)
    expect(framesOf(opened).map(({ centre }) => centre)).toEqual(framesOf(saved).map(({ centre }) => centre))
  })

  it('come no closer, slide along each other, and once further apart keep five each', () => {
    expect(gap(moved(saved, -3)!)).toBeCloseTo(8, 9)
    expect(frameById(moved(saved, 0, 2)!, SECOND)!.centre.y).toBeCloseTo(frameById(saved, SECOND)!.centre.y + 2 * BEAD, 9)
    const apart = moved(saved, 6)!
    expect(gap(apart)).toBeCloseTo(14, 9)
    expect(gap(moved(apart, -6)!)).toBeCloseTo(10, 9)
  })

  it('may turn and grow away from each other, and not towards', () => {
    const grown = (set: Rect) => changeFrame(saved, { set }, SECOND)
    expect(grown({ row: 0, column: 0, rows: 6, columns: 6 }).kind).toBe('changed')
    expect(grown({ row: 0, column: -2, rows: 6, columns: 6 }).kind).toBe('unchanged')
    // 6 rows by 4 columns: on its side it reaches a bead further each way.
    expect(rotateFrame(saved, SECOND)).toBeUndefined()
  })
})

describe('what lies under a sheet (ticket 1237)', () => {
  // Frame 6 rows by 4 columns at Canvas rows 10-15, columns 10-13, loom on a loom Canvas.
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 30, height: 30, unit: 'beads' } })
  const canvasBeads = withColors({}, [
    { row: 12, column: 11, color: '#111111' }, // under the Frame
    { row: 8, column: 8, color: '#222222' }, // in the margin, under the sheet
    { row: 2, column: 2, color: '#333333' }, // clear
    { row: 3, column: 3, color: '#333333' },
    { row: 12, column: 14, color: '#444444' }, // just right of the Frame, in the margin
    { row: 12, column: 15, color: '#444444' },
  ])
  const project = withLayers(base, { beads: canvasBeads, frame: { row: 10, column: 10, rows: 6, columns: 4, beads: {}, technique: 'loom' } })
  const frame = frameIdIn(project)

  it('has its fifth position on the side on top as seen, at the nearest quarter turn of the Table (ticket 1558)', () => {
    const sides = (turned: Project) => {
      const { row, column, rows, columns } = coversOf(turned)[0]!.sheet
      return { top: 10 - row, left: 10 - column, bottom: row + rows - 16, right: column + columns - 14 }
    }
    const four = { top: 4, left: 4, bottom: 4, right: 4 }
    expect(sides(project)).toEqual({ ...four, top: 5 })
    // Clockwise, the left side comes to the top.
    expect(sides(withTableTurned(project, 90))).toEqual({ ...four, left: 5 })
    expect(sides(withTableTurned(project, 180))).toEqual({ ...four, bottom: 5 })
    expect(sides(withTableTurned(project, 270))).toEqual({ ...four, right: 5 })
    expect(sides(withTableTurned(project, 44))).toEqual({ ...four, top: 5 })
    expect(sides(withTableTurned(project, 46))).toEqual({ ...four, left: 5 })
  })

  it('reads the covered Canvas positions from the centre-in-rectangle test', () => {
    const [cover] = coversOf(project)
    expect(cover!.ref).toBe(frame)
    expect(cover!.frame).toEqual({ row: 10, column: 10, rows: 6, columns: 4 })
    expect(cover!.sheet).toEqual({ row: 5, column: 6, rows: 15, columns: 12 })
  })

  it('hides and does not count a Canvas bead under any sheet', () => {
    const shown = shownBeads(project)
    expect(Object.keys(shown)).toEqual(['2', '3'])
    expect(beadCount(shown)).toBe(2)
  })

  it('joins no Piece area to beads hidden under a sheet', () => {
    const pieces = piecesOf(shownBeads(project), canvasWeave(project))
    expect(pieces).toHaveLength(1)
    expect(pieces[0]).toMatchObject({ row: 2, column: 2, rows: 2, columns: 2 })
  })
})

describe('where a press goes (ticket 1237)', () => {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 30, height: 30, unit: 'beads' } })
  const project = withLayers(base, { frame: { row: 10, column: 10, rows: 6, columns: 4, beads: {}, technique: 'loom' } })
  const frame = frameIdIn(project)

  it('goes to the Frame over its own bead, to the Canvas elsewhere, its margin included', () => {
    expect(layerUnder(project, { row: 12, column: 11 })).toBe(frame)
    expect(layerAt(project, { row: 12, column: 11 })).toBe(frame)
    expect(layerUnder(project, { row: 8, column: 8 })).toBe('canvas')
    expect(layerUnder(project, { row: 16, column: 11 })).toBe('canvas')
    expect(layerUnder(project, { row: 12, column: 14 })).toBe('canvas')
  })

  it('goes to the Frame drawn on top where several hold the point', () => {
    const over = twoFrames({ row: 0, column: 0 })
    // The second Frame put right on the first: the later layer is on top.
    const stacked = withFrameCentre(over, frameById(over, firstOf(over))!.centre, SECOND)
    expect(layerUnder(stacked, { row: 2, column: 1 })).toBe(SECOND)
    expect(layerUnder(stacked, { row: 12, column: 12 })).toBe('canvas')
  })

  it('goes to the layer a position names, whatever lies under it', () => {
    expect(layerAt(project, { row: 12, column: 11, layer: 'canvas' })).toBe('canvas')
  })
})

describe('a new Frame lands at the nearest free spot (ticket 1237)', () => {
  it('moves a Frame put on another to a place that meets no sheet, no further than a Frame and its margins', () => {
    const project = twoFrames({ row: 1, column: 1 })
    expect(frameMet(project, SECOND)).toBe(firstOf(project))
    const landed = landedClear(project, SECOND)
    expect(frameMet(landed, SECOND)).toBeUndefined()
    const [a, b] = [roomBoxOf(frameBoxesOf(landed, SECOND)!), roomBoxOf(frameBoxesOf(landed, firstOf(landed))!)]
    // Margins touch: nearest free spot, not a spot further off.
    const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom)
    expect(gap).toBeCloseTo(0, 6)
  })

  it('leaves a clear Frame alone', () => {
    const project = twoFrames({ row: 40, column: 40 })
    expect(landedClear(project, SECOND)).toBe(project)
  })
})
