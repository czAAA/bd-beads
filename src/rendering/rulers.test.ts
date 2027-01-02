import { turnCanvasTo, turnTableTo } from '../domain/rotate'
import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { placedFrame } from '../domain/layerWeave'
import { describe, expect, it } from 'vitest'
import { withColors, type Rect } from '../domain/canvas'
import type { Rotation } from '../domain/grid'
import type { Technique } from '../domain/weave'
import { MARGIN_PX } from './marginSizes'
import type { MarginForm } from './marginForm'
import { frameNumberBands, rulerLayout, type RulerDot, type RulerLabel } from './rulers'
import { OPEN_SPACE } from './space'
import { surfaceView } from './surfaceView'
import { bareProject } from '../testUtils/layerFields'
import { canvasOf } from '../domain/layerRecord'
import { changeFrame } from '../domain/changeFrame'
import { createProject } from '../domain/createProject'
import { withFrameSheet } from '../domain/frameSheet'
import { rotateFrame } from '../domain/rotate'
import { frameById } from '../domain/layerRecord'
import { frameGeometryOf } from '../domain/frameGeometryOf'
import type { FrameSettings } from '../domain/frameShape'
import { frameRowOrder, moveToRow } from '../domain/rowProgress'
import { rowLabel } from '../domain/rowNumbers'

const R = '#e63746'
interface Look {
  technique?: Technique
  rotation?: Rotation
  zoom?: number
  scroll?: { x: number; y: number }
  /** Left out, the surface is unmeasured and the numbers are not cut at any edge. */
  viewport?: { width: number; height: number }
  /** Put this box of beads in the middle of a 2000px viewport. */
  centred?: Rect
  numbers?: boolean
  sheet?: MarginForm
  sheetScale?: number
  expanded?: boolean
  pin?: { left: number; top: number; right?: number; bottom?: number }
}

const block = (row: number, column: number, rows = 3, columns = 3): [number, number][] =>
  Array.from({ length: rows * columns }, (_, i) => [row + Math.floor(i / columns), column + (i % columns)])
const project = (positions: [number, number][], frame?: Rect, technique: Technique = 'loom') =>
  bareProject({
    technique,
    ...(frame ? { frame: { ...frame, technique, beads: {} } } : {}),
    beads: withColors({}, positions.map(([row, column]) => ({ row, column, color: R }))),
  })
/** The Ruler layout of a Project in a view of the Canvas. */
const layoutOf = (subject: ReturnType<typeof project>, { technique = canvasOf(subject).technique, rotation = 0, zoom = 1, scroll, viewport, centred, numbers = true, sheet, sheetScale, expanded, pin }: Look = {}) => {
  const frame = placedFrame(subject, frameIdIn(subject))
  const view = (at?: { x: number; y: number }, size = viewport) => surfaceView({ space: OPEN_SPACE, technique, ...(frame ? { frame } : {}), rotation, zoom, scroll: at, viewport: size })
  // A turn carries the box off the top-left corner: centre it in a viewport that holds it, whichever way it is turned.
  const looking = centred ? view(undefined, { width: 2000, height: 2000 }) : undefined
  const surface = looking ? view(looking.scrollToCentre(centred), { width: 2000, height: 2000 }) : view(scroll)
  return rulerLayout(subject, surface, { fontPx: 11, numbers, sheet, sheetScale, expanded, pin }, frameIdIn(subject))
}
/** A Frame's own drawing (spec 1234): its own surface, shifted clear of the origin. A gridded Frame's geometry is turned by
 * its quarter turns already, so its surface is at no turn of its own, whatever the Canvas does (`ProjectSurface`). */
const ownDrawing = (shift = 1000, rotation: Rotation = 0) => ({ rotation, scroll: { x: -shift, y: -shift } })
const framed = (frame: Rect, look: Look = {}) => layoutOf(project([], frame, look.technique), look)

describe('a Frame that starts on a shifted line (ticket 1466)', () => {
  it.each([['brick', { brickDrop: 1 }, 1], ['brick', { brickDrop: 2 }, 2], ['peyote', { peyoteDrop: 1 }, 1], ['peyote', { peyoteDrop: 2 }, 2]] as const)('has every number of a %s Frame %o starting on line %s over its own bead', (technique, techniqueSettings, staggerStart) => {
    const subject = bareProject({ technique, beads: {}, frame: { row: 0, column: 0, rows: 12, columns: 12, technique, techniqueSettings, staggerStart, beads: {} } })
    const ref = frameIdIn(subject)
    const surface = surfaceView({ space: OPEN_SPACE, technique, rotation: 0, zoom: 1, frame: placedFrame(subject, ref)!, frameLayer: ref, frameDrawing: ownDrawing() })
    const { labels } = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
    const placed = (axis: RulerLabel['axis']) => labels.filter((label) => label.axis === axis).map((label) => [label.text, axis === 'column' ? label.x : label.y])
    const beads = (at: (index: number) => number) => Array.from({ length: 12 }, (_, index) => [`${index + 1}`, at(index)])
    // Rows count as woven (ticket 1508), each number level with its own beads; "1&2" between peyote's two halves.
    const order = frameRowOrder(subject, ref)
    const level = (row: number, column: number) => surface.beadToPoint({ row, column }, ref).y
    const drop = 'peyoteDrop' in techniqueSettings ? techniqueSettings.peyoteDrop : undefined
    const rows = Array.from({ length: 12 }, (_, row) => order.marksOf({ row, column: 0 }).map((mark) => [rowLabel(mark), mark.column === undefined && drop ? (level(row, 0) + level(row, drop)) / 2 : level(row, mark.column ?? 0)])).flat()

    expect(placed('column')).toEqual(beads((column) => surface.beadToPoint({ row: 0, column }, ref).x))
    expect(rows).toHaveLength(drop ? 23 : 12)
    expect(placed('row')).toEqual(rows)
  })
})

describe('which boxes carry rulers', () => {
  it('is each piece until a Frame is set', () => {
    const { boxes } = layoutOf(project([...block(0, 0), ...block(10, 10)]))
    expect(boxes.map((box) => [box.kind, box.outset])).toEqual([['piece', 5], ['piece', 5]])
  })

  it('leaves out a Piece area of 4 beads or fewer in total, and keeps one of 5 or more, whatever its shape', () => {
    const count = (positions: [number, number][]) => layoutOf(project(positions)).boxes.length
    expect(count([[0, 0]])).toBe(0)
    expect(count(block(0, 0, 2, 2))).toBe(0)
    expect(count(block(0, 0, 1, 4))).toBe(0)
    expect(count(block(0, 0, 1, 5))).toBe(1)
    expect(count(block(0, 0, 5, 1))).toBe(1)
    expect(count(block(0, 0, 2, 3))).toBe(1)
    expect(count(block(0, 0, 2, 9))).toBe(1)
    expect(count(block(0, 0, 3, 3))).toBe(1)
    expect(count(block(0, 0, 3, 8))).toBe(1)
  })

  it('measures joined Piece areas as the joined rectangle', () => {
    const { boxes } = layoutOf(project([[0, 0], [0, 2], [2, 0], [2, 2]]))
    expect(boxes.map(({ row, column, rows, columns }) => ({ row, column, rows, columns }))).toEqual([{ row: 0, column: 0, rows: 3, columns: 3 }])
  })

  it('is the Frame, then each Piece area around it once it is set (ticket 1012)', () => {
    const { boxes } = layoutOf(project([...block(0, 0), ...block(30, 30)], { row: 12, column: 13, rows: 4, columns: 5 }))
    expect(boxes.map((box) => [box.kind, box.row, box.column])).toEqual([['frame', 0, 0], ['piece', 0, 0], ['piece', 30, 30]])
  })

  it('leaves out the beads the Frame and its margin cover, which carry no rectangle (ticket 1012)', () => {
    // The Frame covers rows 10-13, columns 10-14, and its margin 4 more all round.
    const covered = layoutOf(project([...block(7, 7, 8, 8), ...block(0, 0)], { row: 10, column: 10, rows: 4, columns: 5 }))
    expect(covered.boxes.map((box) => [box.kind, box.row, box.column, box.rows, box.columns])).toEqual([['frame', 0, 0, 4, 5], ['piece', 0, 0, 3, 3]])
  })

  it('is each Piece area with the Rulers on only, the Frame always, and no Frame box for a Custom frame (ticket 1012)', () => {
    const beside = project(block(0, 0), { row: 20, column: 20, rows: 4, columns: 5 })
    expect(layoutOf(beside, { numbers: false }).boxes.map((box) => box.kind)).toEqual(['frame'])
    expect(layoutOf(beside).boxes.map((box) => box.kind)).toEqual(['frame', 'piece'])
    const triangle = { row: 20, column: 20, rows: 12, columns: 10, technique: 'peyote' as const, shape: 'triangle' as const, settings: { rounds: 4 } }
    const custom = bareProject({ technique: 'peyote', frame: { ...triangle, beads: {} }, beads: withColors({}, block(0, 0).map(([row, column]) => ({ row, column, color: R }))) })
    expect(layoutOf(custom).boxes.map((box) => box.kind)).toEqual(['piece'])
  })

  it('leaves out a box far off screen', () => {
    const { boxes } = layoutOf(project([...block(0, 0), ...block(900, 900)]), { viewport: { width: 1000, height: 800 } })
    expect(boxes).toHaveLength(1)
  })
})

describe('the numbers of a ruled box', () => {
  const frame = { row: 0, column: 0, rows: 3, columns: 4 }

  it('are every row and column, from 1, above and to the left of a Frame, none below or to the right (ticket 1170)', () => {
    const { labels } = framed(frame)

    expect(labels.filter((l) => l.axis === 'column' && l.y < 0).map((l) => l.text)).toEqual(['1', '2', '3', '4'])
    expect(labels.filter((l) => l.axis === 'column' && l.y > 60).map((l) => l.text)).toEqual([])
    expect(labels.filter((l) => l.axis === 'row' && l.x < 0).map((l) => l.text)).toEqual(['1', '2', '3'])
    expect(labels.filter((l) => l.axis === 'row' && l.x > 80).map((l) => l.text)).toEqual([])
  })

  // Each number is on the screen side its offset from the box's middle (the viewport's) points to most.
  const sidesSeen = (labels: RulerLabel[]) => {
    const middle = { x: 1000, y: 1000 }
    const sideOf = ({ x, y }: RulerLabel) => (Math.abs(x - middle.x) > Math.abs(y - middle.y) ? (x < middle.x ? 'left' : 'right') : y < middle.y ? 'top' : 'bottom')
    return [...new Set(labels.map(sideOf))].sort()
  }

  it('stand on the left and the top as seen, whichever way the Canvas is turned (ticket 1170)', () => {
    for (const rotation of [0, 90, 180, 270] as const) {
      expect(sidesSeen(framed(frame, { rotation, centred: frame }).labels), `${rotation}°`).toEqual(['left', 'top'])
    }
  })

  it('stand on the left and the top as seen for a Frame lying turned, at every Canvas turn (ticket 1170)', () => {
    const turned = { row: 0, column: 0, rows: 3, columns: 4, technique: 'loom' as const, quarterTurns: 1 as const }
    const subject = bareProject({ technique: 'loom', frame: { ...turned, beads: {}, angle: 90 } })
    const ref = frameIdIn(subject)
    for (const rotation of [0, 90, 180, 270] as const) {
      const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: turned, frameLayer: ref, frameDrawing: ownDrawing(965), rotation, zoom: 1, viewport: { width: 2000, height: 2000 } })
      const { labels } = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
      expect(sidesSeen(labels), `${rotation}°`).toEqual(['left', 'top'])
    }
  })

  it('count their columns from the top-left as seen when the Canvas and the Frame turn differently (spec 1234)', () => {
    for (const canvasTurn of [0, 90, 180, 270] as const) {
      for (const angle of [0, 90, 180, 270] as const) {
        const turned = { row: 0, column: 0, rows: 3, columns: 4, technique: 'loom' as const, ...(angle % 180 ? { quarterTurns: 1 as const } : {}) }
        const subject = bareProject({ technique: 'loom', frame: { ...turned, beads: {}, angle } })
        const ref = frameIdIn(subject)
        const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: placedFrame(subject, ref)!, frameLayer: ref, frameDrawing: ownDrawing(), rotation: canvasTurn, zoom: 1, viewport: { width: 2000, height: 2000 } })
        const laid = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
        const labels = laid.labels.filter((label) => label.kind === 'frame')
        const why = `canvas ${canvasTurn}, frame ${angle}`
        const middle = surface.laidBox(laid.boxes[0]!, ref)
        const sides = new Set(labels.map(({ x, y }) => (Math.abs(x - middle.x - middle.width / 2) > Math.abs(y - middle.y - middle.height / 2) ? (x < middle.x ? 'left' : 'right') : y < middle.y ? 'top' : 'bottom')))
        expect([...sides].sort(), why).toEqual(['left', 'top'])
        // 1 is at the top-left as seen on the columns' ruler, wherever it stands; rows count as woven (ticket 1508).
        const columns = labels.filter((label) => label.axis === 'column')
        expect(columns.reduce((a, b) => (b.x + b.y < a.x + a.y ? b : a)).text, why).toBe('1')
      }
    }
  })

  it('stand on a Piece area\'s left and top as seen too, whichever way the Canvas is turned (ticket 1170)', () => {
    const area = { row: 2, column: 2, rows: 3, columns: 4 }
    for (const rotation of [0, 90, 180, 270] as const) {
      expect(sidesSeen(layoutOf(project(block(2, 2, 3, 4)), { rotation, centred: area }).labels), `${rotation}°`).toEqual(['left', 'top'])
    }
  })

  it('stand 3px clear of the line, which is 7px outside the beads, on each side, the row marks hidden', () => {
    const { labels } = layoutOf(bareProject({ technique: 'loom', beads: {}, frame: { ...frame, technique: 'loom', beads: {}, rowMarks: false } }))
    const topOne = labels.find((l) => l.axis === 'column' && l.text === '1' && l.y < 0)!
    const leftOne = labels.find((l) => l.axis === 'row' && l.text === '1' && l.x < 0)!

    // Bead 1 is 0 to 20 wide: its number is centred on 10, and sits above the 7px line and 3px gap.
    expect(topOne.x).toBe(10)
    expect(topOne.y + topOne.height / 2).toBe(-7 - 3)
    expect(leftOne.y).toBe(10)
    expect(leftOne.x + leftOne.width / 2).toBe(-7 - 3)
  })

  it('line up on the dots’ line, whatever the digits: a 1-digit row number is as far from the beads as a 2-digit one', () => {
    // At 70% a 12-row ruler's step is 5, so 1, 5 and 12 carry numbers and the other beads dots.
    const { labels, dots } = framed({ ...frame, rows: 12 }, { zoom: 0.7, scroll: { x: -50, y: 0 } })
    const left = labels.filter((l) => l.axis === 'row' && l.x < 50)
    const leftDots = dots.filter((d) => d.axis === 'row' && d.x < 50)

    expect(left.map((l) => l.text)).toEqual(['1', '5', '12'])
    expect(new Set(left.map((l) => l.x)).size).toBe(1)
    expect(left[0]?.x).toBeCloseTo(leftDots[0]?.x ?? NaN)
  })

  it('mark every 5th, and only each piece’s left and top have numbers', () => {
    const { labels } = layoutOf(project(block(0, 0, 3, 10)))

    expect(labels.filter((l) => l.fifth).map((l) => l.text)).toEqual(['5', '10'])
    expect(labels.filter((l) => l.axis === 'column')).toHaveLength(10)
    expect(labels.filter((l) => l.axis === 'row')).toHaveLength(3)
  })

  it('turn a quarter from column 100, and keep row numbers upright whatever their size', () => {
    const { labels } = framed({ ...frame, columns: 120 })

    const hundred = labels.find((l) => l.axis === 'column' && l.text === '100' && l.y < 0)!
    const ninetyNine = labels.find((l) => l.axis === 'column' && l.text === '99' && l.y < 0)!
    expect(hundred.turned).toBe(true)
    expect(ninetyNine.turned).toBe(false)
    // Turned, three digits take the room two do across, and stand taller instead.
    expect(hundred.width).toBeLessThanOrEqual(ninetyNine.width)
    expect(hundred.height).toBeGreaterThan(ninetyNine.height)
    expect(labels.filter((l) => l.axis === 'row').every((l) => !l.turned)).toBe(true)
  })

  it('give a press the whole row or column of the box, by its layer\'s own position', () => {
    const { labels } = framed(frame)

    const row2 = labels.find((l) => l.axis === 'row' && l.text === '2')!
    const column3 = labels.find((l) => l.axis === 'column' && l.text === '3')!
    expect(row2.selection).toEqual({ top: 1, left: 0, rows: 1, columns: 4, layer: FRAME_ID })
    expect(column3.selection).toEqual({ top: 0, left: 2, rows: 3, columns: 1, layer: FRAME_ID })
  })

  it('shift the column numbers by the half bead an offset technique’s odd rows sit', () => {
    // A Piece area starting on row 1 (a Frame's own first row is never shifted).
    const { labels } = layoutOf(project(block(1, 0, 3, 4), undefined, 'brick'), { technique: 'brick' })
    const first = labels.find((l) => l.axis === 'column' && l.text === '1')!
    // Row 1 is shifted 10px right, so bead 1's number is centred on 10 + 10.
    expect(first.x).toBe(20)
  })

  it('follow the picture when it is turned, along the side of it that is seen at the left (ticket 1170)', () => {
    const { labels } = framed(frame, { rotation: 90, centred: frame })
    // A quarter turn clockwise carries the Frame's columns down the screen and its bottom to the left: the column
    // numbers stand left of it, 1 at the top, the row numbers above it.
    const columns = labels.filter((l) => l.axis === 'column')
    expect(columns.every((l) => l.x < 1000)).toBe(true)
    expect(columns.sort((a, b) => a.y - b.y).map((l) => l.text)).toEqual(['1', '2', '3', '4'])
    expect(labels.filter((l) => l.axis === 'row').every((l) => l.y < 1000)).toBe(true)
  })

  it('leave out the numbers far off screen', () => {
    const layout = layoutOf(project([...block(0, 0), ...block(900, 900)]), { viewport: { width: 1000, height: 800 } })

    expect(layout.labels.some((l) => l.text === '1' && l.axis === 'row')).toBe(true)
    expect(layout.labels.length).toBeLessThan(10)
  })
})

describe('the Ruler step', () => {
  // The ruler of column numbers: above the Frame, or at its left as seen when turned a quarter.
  const columnsOnTop = (look: Look, columns = 50) => {
    const frame = { row: 0, column: 0, rows: 5, columns }
    const { labels } = framed(frame, { ...look, centred: look.rotation ? frame : undefined })
    return labels.filter((l) => l.axis === 'column')
  }

  it('is every bead while the numbers have room, then every 5th', () => {
    expect(columnsOnTop({ zoom: 1 }).map((l) => l.index + 1).slice(0, 3)).toEqual([1, 2, 3])
    expect(columnsOnTop({ zoom: 0.5 }).map((l) => l.index + 1).slice(0, 3)).toEqual([1, 5, 10])
  })

  it('measures a ruler running up the screen by its numbers’ height, not their width', () => {
    // 16px between beads: a 2-digit number is about 17.6px wide with its gap, but 15.4px tall.
    expect(columnsOnTop({ zoom: 0.8, rotation: 0 }).map((l) => l.index + 1).slice(0, 2)).toEqual([1, 5])
    expect(columnsOnTop({ zoom: 0.8, rotation: 90 }).map((l) => l.index + 1).slice(0, 2)).toEqual([1, 2])
  })

  it('leaves no two drawn numbers overlapping on a 999-column ruler at 50%, where the step still applies', () => {
    const labels = columnsOnTop({ zoom: 0.5 }, 999)
    // 10px beads: a number needs about 17px, so every 5th bead has room, every bead does not.
    expect(labels.map((l) => l.index + 1).slice(0, 3)).toEqual([1, 5, 10])
    for (let i = 1; i < labels.length; i += 1) {
      expect(labels[i]!.x - labels[i]!.width / 2).toBeGreaterThanOrEqual(labels[i - 1]!.x + labels[i - 1]!.width / 2)
    }
  })
})

describe('the first and last number (Rulers card, ticket 1278)', () => {
  const columns = (count: number, look: Look = { zoom: 0.5 }) => framed({ row: 0, column: 0, rows: 5, columns: count }, look)
  const numbers = ({ labels }: { labels: RulerLabel[] }) => labels.filter((l) => l.axis === 'column').map((l) => Number(l.text)).sort((a, b) => a - b)

  it('are drawn where only every 5th fits, a 5th within 2 of the last left out', () => {
    expect(numbers(columns(12))).toEqual([1, 5, 12])
    expect(numbers(columns(13))).toEqual([1, 5, 10, 13])
    expect(numbers(columns(10))).toEqual([1, 5, 10])
  })

  it('leave a Ruler dot on the 5th left out and on every other bead between', () => {
    expect(columns(12).dots.filter((d) => d.axis === 'column').map((d) => d.index + 1)).toEqual([2, 3, 4, 6, 7, 8, 9, 10, 11])
  })

  it('are the first and last in view when zoomed', () => {
    // 10px beads, 200px of a 100-column Frame in view from its 33rd bead's middle.
    const drawn = numbers(columns(100, { zoom: 0.5, scroll: { x: 320, y: -100 }, viewport: { width: 200, height: 400 } }))
    const inView = drawn.filter((n) => (n - 0.5) * 10 - 320 > 0 && (n - 0.5) * 10 - 320 < 200)
    expect([inView[0], inView.at(-1)]).toEqual([34, 51])
    expect(inView).toEqual([34, 40, 45, 51])
  })

  it('are the first and last in the room the expanded sheet’s rails leave', () => {
    const frame = { row: 0, column: 0, rows: 5, columns: 100 }
    const { labels } = framed(frame, { zoom: 0.5, expanded: true, scroll: { x: 220, y: -100 }, viewport: { width: 400, height: 400 }, pin: { left: 100, top: 0, right: 100, bottom: 0 } })
    const inRoom = labels.filter((l) => l.axis === 'column' && l.x > 100 && l.x < 300).map((l) => Number(l.text)).sort((a, b) => a - b)
    // The room starts past the pin and the row numbers' header held there.
    expect([inRoom[0], inRoom.at(-1)]).toEqual([35, 51])
  })

  it('give way, the first to the last, where even those two would touch', () => {
    expect(numbers(columns(5, { zoom: 0.1 }))).toEqual([5])
  })

  it.each([0.5, 0.6, 0.7, 0.8, 1])('take no line beside them away where peyote\'s two columns stand on a sheet at %s', (sheetScale) => {
    // Scrolled off the viewport's edge, past which a number is not drawn.
    const { labels } = framed({ row: 0, column: 0, rows: 7, columns: 13 }, { technique: 'peyote', sheetScale, scroll: { x: -200, y: -200 } })
    const rows = labels.filter((l) => l.axis === 'row').map((l) => l.text)

    expect(rows.sort((a, b) => parseInt(a) - parseInt(b))).toEqual(['1&2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'])
  })
})

describe('peyote\'s two lines of row numbers', () => {
  it('stand closer together over a sheet\'s Frame lying sideways, clear of the line of facts, than beside an upright one (ticket 1558)', () => {
    const apart = (quarterTurns?: 1) => {
      const frame = { row: 0, column: 0, rows: 7, columns: 13, technique: 'peyote' as const, ...(quarterTurns ? { quarterTurns } : {}) }
      const subject = bareProject({ technique: 'peyote', frame: { ...frame, beads: {}, angle: quarterTurns ? 90 : 0 } })
      const ref = frameIdIn(subject)
      const surface = surfaceView({ space: OPEN_SPACE, technique: 'peyote', frame, frameLayer: ref, frameDrawing: ownDrawing(965), rotation: 0, zoom: 1, viewport: { width: 2000, height: 2000 } })
      const { labels } = rulerLayout(subject, surface, { fontPx: 11, numbers: true, sheetScale: 1 }, ref)
      const at = (text: string) => labels.find((label) => label.axis === 'row' && label.text === text)!
      return quarterTurns ? Math.abs(at('3').y - at('4').y) - at('3').height : Math.abs(at('3').x - at('4').x) - at('3').width
    }
    expect(apart()).toBeGreaterThanOrEqual(5)
    expect(apart(1)).toBeCloseTo(1, 5)
  })
})

describe('the Ruler dots', () => {
  const frame = { row: 0, column: 0, rows: 3, columns: 30 }
  const columnsOnTop = (dots: RulerDot[]) => dots.filter((d) => d.axis === 'column' && d.y < 0)

  it('mark every bead without a number, every 5th bolder', () => {
    // 14px of pitch: numbers every 5, so the 4 beads between each pair are dots.
    const dots = columnsOnTop(framed(frame, { zoom: 0.7 }).dots)
    expect(dots.map((d) => d.index + 1)).toEqual([2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 23, 24, 26, 27, 28, 29])
    expect(dots.every((d) => !d.fifth)).toBe(true)
  })

  it('leave no bead bare where every bead has a number', () => {
    expect(framed(frame).dots).toEqual([])
  })

  it('keep only the 5th-bead dots under 6px of pitch', () => {
    const dots = columnsOnTop(framed({ ...frame, columns: 999 }, { zoom: 0.1 }).dots)
    expect(dots.length).toBeGreaterThan(0)
    expect(dots.every((d) => d.fifth && !d.numbered)).toBe(true)
  })

  it('bring back a dot per bead from 6px of pitch', () => {
    const dots = columnsOnTop(framed({ ...frame, columns: 999 }, { zoom: 6.5 / 20 }).dots)
    expect(dots.some((d) => !d.fifth)).toBe(true)
  })

  it('shift a brick stitch’s odd rows by half a bead, as the numbers do', () => {
    // Turned a quarter one way the column ruler at the left runs along the last row (shifted half a bead), the other
    // way along the first (unshifted): each dot stands level with its column's bead in that row.
    const area = { row: 0, column: 0, rows: 4, columns: 12 }
    for (const [rotation, row] of [[90, 3], [270, 0]] as const) {
      const view = (scroll?: { x: number; y: number }) => surfaceView({ space: OPEN_SPACE, technique: 'brick', rotation, zoom: 0.7, scroll, viewport: { width: 2000, height: 2000 } })
      const surface = view(view().scrollToCentre(area))
      const { dots } = rulerLayout(project(block(0, 0, 4, 12), undefined, 'brick'), surface, { fontPx: 11, numbers: true }, frameIdIn(project(block(0, 0, 4, 12), undefined, 'brick')))
      const columns = dots.filter((d) => d.axis === 'column')
      expect(columns.length, `${rotation}°`).toBeGreaterThan(0)
      for (const dot of columns) {
        expect(dot.y, `${rotation}° column ${dot.index}`).toBeCloseTo(surface.beadToPoint({ row, column: dot.index }, 'canvas').y, 5)
      }
    }
  })

  it('stand on the same two sides of a Frame and of a Piece area when turned (ticket 1170)', () => {
    const look = { rotation: 90 as const, zoom: 0.7, technique: 'brick' as const, centred: { row: 0, column: 0, rows: 4, columns: 12 } }
    const whole = framed({ row: 0, column: 0, rows: 4, columns: 12 }, look).dots
    const piece = layoutOf(project(block(0, 0, 4, 12), undefined, 'brick'), look).dots
    expect(piece.length).toBeGreaterThan(0)
    expect(whole.length).toBe(piece.length)
  })

  it('stay on a Frame with the numbers off, and are none on a Piece area (ticket 1012)', () => {
    const layout = framed(frame, { zoom: 0.7, numbers: false })
    expect(layout.dots.length).toBeGreaterThan(0)
    expect(layout.labels.length).toBeGreaterThan(0)
    expect(layout.boxes).toHaveLength(1)
    const piece = layoutOf(project(block(0, 0, 4, 30)), { zoom: 0.7, numbers: false })
    expect(piece.dots).toEqual([])
    expect(piece.labels).toEqual([])
  })

  it('are none on a Frame whose margin sheet is bare, which has no room for them, the line kept (ticket 0658)', () => {
    for (const sheet of ['bare'] as const) {
      const layout = framed(frame, { zoom: 0.6, sheet })
      expect(layout.labels, sheet).toEqual([])
      expect(layout.dots, sheet).toEqual([])
      expect(layout.boxes, sheet).toHaveLength(1)
    }
    expect(framed(frame, { zoom: 0.6, sheet: 'full' }).labels.length).toBeGreaterThan(0)
    // A Piece's numbers do not hang on a sheet.
    expect(layoutOf(project(block(0, 0, 5, 5)), { zoom: 0.6, sheet: 'bare' }).labels.length).toBeGreaterThan(0)
  })

  it('are drawn at the margin sheet\'s scale on a Frame, in place of the zoom\'s own rule, and a Piece\'s keep it (ticket 0698)', () => {
    const scaled = framed(frame, { zoom: 2, sheetScale: 1.5 })
    expect(scaled.frameScale.fontPx).toBeCloseTo(16.5)
    expect(scaled.sheetScale).toBe(1.5)
    expect(scaled.labels[0]!.height).toBeCloseTo(16.5)
    const piece = project(block(0, 0, 5, 5))
    expect(layoutOf(piece, { zoom: 2, sheetScale: 1.5 }).scale.fontPx).toBeCloseTo(layoutOf(piece, { zoom: 2 }).scale.fontPx)
  })

  it('are the 100% ones on an expanded Frame at every zoom, with the Ruler step, in any sheet form (ticket 1169)', () => {
    for (const zoom of [0.3, 1, 3]) {
      const layout = framed(frame, { zoom, sheet: 'bare', sheetScale: 1.4, expanded: true })
      expect(layout.frameScale.fontPx, `${zoom}`).toBe(11)
      expect(layout.frameScale.gap, `${zoom}`).toBe(3)
      expect(layout.sheetScale).toBe(1)
      expect(layout.passMark).toBe(true)
      // More than each ruler's first and last numbers, which alone are drawn below 50% unexpanded (here the 3 rows,
      // 6px apart, have room for the last alone).
      expect(layout.labels.length, `${zoom}`).toBeGreaterThan(4)
    }
    expect(framed(frame, { zoom: 0.3 }).labels).toHaveLength(3)
  })

  it('are a Frame\'s at its sheet\'s scale and the Pieces around it at the zoom\'s, in the same view (ticket 1012)', () => {
    const both = layoutOf(project(block(0, 0, 5, 5), { row: 20, column: 20, rows: 3, columns: 4 }), { zoom: 2, sheetScale: 1.5 })
    const heights = (kind: RulerLabel['kind']) => new Set(both.labels.filter((label) => label.kind === kind && !label.turned).map((label) => label.height))
    expect(both.scale.fontPx).toBeCloseTo(14.3)
    expect(both.frameScale.fontPx).toBeCloseTo(16.5)
    expect([...heights('frame')]).toEqual([expect.closeTo(16.5)])
    expect([...heights('piece')]).toEqual([expect.closeTo(both.scale.fontPx)])
  })

  it('number each Piece area around a Frame from 1, columns above and rows to the left (ticket 1012)', () => {
    const { labels } = layoutOf(project(block(0, 0, 6, 8), { row: 30, column: 30, rows: 3, columns: 4 }))
    const piece = labels.filter((label) => label.kind === 'piece')
    expect(piece.filter((label) => label.axis === 'column').map((label) => label.text)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    expect(piece.filter((label) => label.axis === 'row').map((label) => label.text)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(Math.max(...piece.filter((label) => label.axis === 'column').map((label) => label.y))).toBeLessThan(Math.min(...piece.filter((label) => label.axis === 'row').map((label) => label.y)))
    expect(Math.max(...piece.filter((label) => label.axis === 'row').map((label) => label.x))).toBeLessThan(Math.min(...piece.filter((label) => label.axis === 'column').map((label) => label.x)))
  })
})

describe('the numbers below 50% zoom (ticket 303)', () => {
  const wide = { row: 0, column: 0, rows: 13, columns: 100 }
  const texts = (zoom: number, side: (l: RulerLabel) => boolean) => framed(wide, { zoom }).labels.filter(side).map((l) => l.text)

  it('keep the Ruler step at 50%', () => {
    expect(texts(0.5, (l) => l.axis === 'column' && l.y < 0).length).toBeGreaterThan(1)
    expect(texts(0.5, (l) => l.axis === 'row' && l.x < 0).length).toBeGreaterThan(0)
  })

  it('are only the first and last at 49%, columns above and rows to the left', () => {
    expect(texts(0.49, (l) => l.axis === 'column' && l.y < 0)).toEqual(['1', '100'])
    expect(texts(0.49, (l) => l.axis === 'column' && l.y > 0)).toEqual([])
    expect(texts(0.49, (l) => l.axis === 'row' && l.x < 0)).toEqual(['1', '13'])
    expect(texts(0.49, (l) => l.axis === 'row' && l.x > 0)).toEqual([])
  })

  it('give a press on the last number its whole row or column', () => {
    const last = framed(wide, { zoom: 0.1 }).labels.find((l) => l.axis === 'column' && l.text === '100')
    expect(last!.selection).toEqual({ top: 0, left: 99, rows: 13, columns: 1, layer: FRAME_ID })
  })

  it('are the end numbers of a piece’s rulers too', () => {
    const { labels } = layoutOf(project(block(0, 0, 13, 100)), { zoom: 0.25 })
    expect(labels.map((l) => l.text).sort()).toEqual(['1', '1', '100', '13'])
  })
})

describe('numbers and dots lay out at every technique, turn and zoom', () => {
  const techniques: Technique[] = ['loom', 'peyote', 'brick']
  const rotations: Rotation[] = [0, 90, 180, 270]
  // Above 50%, below it, and with a bead pitch of 5px, under the 6px where only every 5th bead keeps its dot.
  const zooms = [1, 0.6, 0.4, 0.25]
  const cases = techniques.flatMap((technique) => rotations.flatMap((rotation) => zooms.map((zoom) => ({ technique, rotation, zoom }))))

  it.each(cases)('$technique turned $rotation° at zoom $zoom', ({ technique, rotation, zoom }) => {
    const frame = { row: 1, column: 2, rows: 14, columns: 60 }
    const { labels, dots } = framed(frame, { technique, rotation, zoom, centred: frame })

    expect(labels.length).toBeGreaterThan(0)
    if (zoom < 1) {
      expect(dots.length).toBeGreaterThan(0)
    }
  })
})

describe('the rulers at different zooms (ticket 377)', () => {
  const frame: Rect = { row: 0, column: 0, rows: 8, columns: 150 }

  it('holds the dots to a 2-digit number’s half band, so a turned 3-digit column number does not push them off the line', () => {
    const { dots, scale } = framed(frame, { zoom: 0.6 })
    const columnDots = dots.filter((d) => d.axis === 'column')
    expect(columnDots.length).toBeGreaterThan(0)
    for (const dot of columnDots) {
      expect(dot.half).toBeCloseTo(scale.fontPx * 0.6)
    }
  })

  it('draws the Frame’s line closer to the beads zoomed out and further zoomed in than at 100%', () => {
    const outset = (zoom: number) => framed(frame, { zoom }).boxes[0]!.outset
    expect(outset(0.2)).toBeLessThan(outset(1))
    expect(outset(3)).toBeGreaterThan(outset(1))
  })

  it('makes the numbers bigger zoomed out and zoomed in than at 100%, and the dots bigger zoomed in', () => {
    const at = (zoom: number) => framed(frame, { zoom }).scale
    expect(at(0.2).fontPx).toBeGreaterThan(at(1).fontPx)
    expect(at(3).fontPx).toBeGreaterThan(at(1).fontPx)
    expect(at(3).dotRadius).toBeGreaterThan(at(1).dotRadius)
  })
})

describe('the dots below the zoom where only the end numbers show (ticket 378)', () => {
  const frame: Rect = { row: 0, column: 0, rows: 8, columns: 150 }

  it('stand close to the Frame’s line, within a few px of it, not out at the numbers’ band', () => {
    const { dots, boxes, scale } = framed(frame, { zoom: 0.2 })
    const top = dots.filter((d) => d.axis === 'column' && d.normal[1] < -0.5)
    expect(top.length).toBeGreaterThan(0)
    const frameTop = surfaceView({ space: OPEN_SPACE, technique: 'loom', rotation: 0, zoom: 0.2 }).beadBox(frame).y
    const away = frameTop - top[0]!.y
    expect(away).toBeCloseTo(boxes[0]!.outset + scale.gap + scale.dotRadius, 5)
    expect(away).toBeLessThan(7)
  })
})

describe('the rulers of a Frame woven in its own Technique (ticket 492)', () => {
  // A brick stitch Frame of 3 rows × 4 columns on a loom Canvas: drawn from its own corner, at (0, 0).
  const frame = { technique: 'brick' as const, row: 2, column: 3, rows: 3, columns: 4 }
  const subject = bareProject({ technique: 'loom', frame: { ...frame, beads: {} } })
  const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame, rotation: 0, zoom: 1 })
  const { labels } = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, frameIdIn(subject))

  it('number the rows at the Frame\'s own pitch, from its corner', () => {
    const rows = labels.filter((l) => l.axis === 'row' && l.x < 0)
    // Brick stitch is woven from the bottom (ticket 1508).
    expect(rows.map((l) => l.text)).toEqual(['3', '2', '1'])
    expect(rows.map((l) => l.y)).toEqual([10, 30, 50])
  })

  it('number the columns across, the shifted second row not moving the top ruler', () => {
    const columns = labels.filter((l) => l.axis === 'column' && l.y < 0)
    expect(columns.map((l) => l.x)).toEqual([10, 30, 50, 70])
  })

  it('mark the row or column of the Frame a number selects by its own positions', () => {
    const second = labels.find((l) => l.axis === 'row' && l.text === '2')!
    expect(second.selection).toMatchObject({ top: 1, left: 0, rows: 1, columns: 4 })
  })
})

describe('a Custom frame (ticket 0592)', () => {
  it('carries no rulers: its beads lie in rounds, not its rectangle\'s rows and columns', () => {
    const triangle = { row: 0, column: 0, rows: 12, columns: 10, technique: 'peyote' as const, shape: 'triangle' as const, settings: { rounds: 4 } }
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'peyote', rotation: 0, zoom: 1, viewport: { width: 800, height: 600 } })
    const laid = rulerLayout(bareProject({ technique: 'peyote', frame: { ...triangle, beads: {} } }), surface, { fontPx: 11, numbers: true }, frameIdIn(bareProject({ technique: 'peyote', frame: { ...triangle, beads: {} } })))
    expect(laid.boxes).toEqual([])
    expect(laid.labels).toEqual([])
  })
})

describe('a Frame lying turned (ticket 0667)', () => {
  it('carries its line and rulers round what it covers as it lies, Width and Height swapped', () => {
    const turned = { row: 0, column: 0, rows: 4, columns: 6, technique: 'loom' as const, quarterTurns: 1 as const }
    const subject = bareProject({ technique: 'loom', frame: { ...turned, beads: {}, angle: 90 } })
    const ref = frameIdIn(subject)
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: turned, frameLayer: ref, frameDrawing: ownDrawing(300), rotation: 0, zoom: 1, viewport: { width: 800, height: 600 } })
    const laid = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
    expect(laid.boxes).toEqual([expect.objectContaining({ row: 0, column: 0, rows: 6, columns: 4, kind: 'frame' })])
    // Numbered by its own columns and rows, where its beads lie.
    expect(Math.max(...laid.labels.filter((label) => label.axis === 'column').map((label) => Number(label.text)))).toBe(6)
    expect(Math.max(...laid.labels.filter((label) => label.axis === 'row').map((label) => Number(label.text)))).toBe(4)
  })
})

describe('the numbers of a staggered Frame lying turned (ticket 1248)', () => {
  const cases = (['brick', 'peyote'] as const).flatMap((technique) => ([1, 2, 3] as const).map((quarterTurns) => ({ technique, quarterTurns })))
  it.each(cases)('stand in one straight line outside the Frame line, $technique turned $quarterTurns', ({ technique, quarterTurns }) => {
    const turned = { row: 0, column: 0, rows: 6, columns: 8, technique, quarterTurns }
    const subject = bareProject({ technique, frame: { ...turned, beads: {}, angle: quarterTurns * 90 } })
    const ref = frameIdIn(subject)
    const surface = surfaceView({ space: OPEN_SPACE, technique, frame: turned, frameLayer: ref, frameDrawing: ownDrawing(300), rotation: 0, zoom: 1, viewport: { width: 2000, height: 2000 } })
    const { labels, boxes } = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
    const shown = surface.laidBox(boxes[0]!, ref)
    const line = boxes[0]!.outset
    const top = labels.filter((label) => label.y < shown.y)
    const left = labels.filter((label) => label.x < shown.x && label.y >= shown.y)

    expect(top.length + left.length).toBe(labels.length)
    // Peyote's rows stand in two lines, one per number of a picture line (ticket 1508).
    const lines = (of: (label: RulerLabel) => number, labelsOn: RulerLabel[]) => new Set(labelsOn.filter(({ text }) => !text.includes('&')).map((label) => Math.round(of(label)))).size
    const [rowsSide, columnsSide] = quarterTurns % 2 ? [top, left] : [left, top]
    expect(lines(quarterTurns % 2 ? (label) => label.y : (label) => label.x, rowsSide)).toBe(technique === 'peyote' ? 2 : 1)
    expect(lines(quarterTurns % 2 ? (label) => label.x : (label) => label.y, columnsSide)).toBe(1)
    for (const label of top) expect(label.y + label.height / 2).toBeLessThan(shown.y - line)
    for (const label of left) expect(label.x + label.width / 2).toBeLessThan(shown.x - line)
  })
})

describe('every ruler counts left to right and top to bottom as seen (ticket 1165)', () => {
  const sheet = { row: 0, column: 0, rows: 3, columns: 4, technique: 'loom' as const, beads: {} }
  const TURNS: Rotation[] = [0, 90, 180, 270]
  /** Each ruler's numbers in the order they stand on screen, from the left or from the top, one side of each. */
  const asSeen = (labels: RulerLabel[], kind: RulerLabel['kind']) => (['row', 'column'] as const).map((axis) => {
    const own = labels.filter((label) => label.kind === kind && label.axis === axis)
    // A ruler stands on one side or on two facing ones: it runs along the way its numbers take more places.
    const places = (of: (label: RulerLabel) => number) => new Set(own.map((label) => Math.round(of(label)))).size
    const across = places((label) => label.x) > places((label) => label.y)
    const along = (label: RulerLabel) => Math.round(across ? label.x : label.y)
    return [...new Map(own.sort((a, b) => along(a) - along(b)).map((label) => [along(label), label.text])).values()]
  })
  const framed = (frame: typeof sheet & { quarterTurns?: 1 }, rotation: Rotation) => {
    const subject = bareProject({ technique: 'loom', frame: { ...frame, ...(frame.quarterTurns ? { angle: 90 } : {}) } })
    // A turn carries the Frame off the top-left corner: look at it in the middle of a viewport that holds it.
    const view = (scroll?: { x: number; y: number }) => surfaceView({ space: OPEN_SPACE, technique: 'loom', frame, rotation, zoom: 1, scroll, viewport: { width: 2000, height: 2000 } })
    return rulerLayout(subject, view(view().scrollToCentre(sheet)), { fontPx: 11, numbers: true }, frameIdIn(subject)).labels
  }

  const from1 = (numbers: string[]) => numbers.map((_, index) => String(index + 1))
  /** The columns read from 1 at the left or top; the rows, numbered as woven (ticket 1508), from whichever end. */
  const expectCounted = ([rows, columns]: string[][], why: string) => {
    expect(columns, why).toEqual(from1(columns!))
    expect([from1(rows!), from1(rows!).reverse()], why).toContainEqual(rows)
  }

  it('counts the Frame\'s columns from 1 at the left and at the top at every Canvas turn, its rows as woven', () => {
    for (const rotation of TURNS) {
      const sides = asSeen(framed(sheet, rotation), 'frame')
      expect(sides.map((numbers) => numbers.length), `${rotation}°`).toEqual([3, 4])
      expectCounted(sides, `${rotation}°`)
    }
  })

  it('counts a Frame lying a quarter round the same way, at every Canvas turn', () => {
    for (const rotation of TURNS) {
      expectCounted(asSeen(framed({ ...sheet, quarterTurns: 1 }, rotation), 'frame'), `${rotation}°`)
    }
  })

  it('counts a Piece area\'s the same way', () => {
    for (const rotation of TURNS) {
      const { labels } = layoutOf(project(block(2, 2, 3, 4)), { rotation, centred: { row: 2, column: 2, rows: 3, columns: 4 } })
      expect(asSeen(labels, 'piece').map((numbers) => numbers.join()).sort(), `${rotation}°`).toEqual(['1,2,3', '1,2,3,4'])
    }
    // Turned half round, its own bottom row is the one along the top as seen, its last column the one at the left.
    const { labels, boxes } = layoutOf(project(block(2, 2, 3, 4)), { rotation: 180, centred: { row: 2, column: 2, rows: 3, columns: 4 } })
    expect(boxes).toHaveLength(1)
    expect(labels.filter((label) => label.axis === 'column').map((label) => `${label.index}:${label.text}`)).toEqual(['0:4', '1:3', '2:2', '3:1'])
  })

  it('makes every 5th number counted that way the bold one', () => {
    // Turned half round, the 5th row woven is still row 5 (ticket 1508).
    const tall = { ...sheet, rows: 7 }
    const labels = framed(tall, 180)
    expect([...new Set(labels.filter((label) => label.axis === 'row' && label.fifth).map((label) => `${label.index}:${label.text}`))]).toEqual(['4:5'])
  })

  it('gives the counter the number the ruler shows on the current pass (tickets 0849, 1508)', () => {
    const peyote = { ...sheet, rows: 5, technique: 'peyote' as const }
    for (const rotation of TURNS) {
      const made = bareProject({ technique: 'peyote', frame: { ...peyote, angle: rotation } })
      const subject = moveToRow(made, 3, frameIdIn(made))
      const ref = frameIdIn(subject)
      const surface = surfaceView({ space: OPEN_SPACE, technique: 'peyote', frame: placedFrame(subject, ref)!, frameLayer: ref, frameDrawing: ownDrawing(), rotation: 0, zoom: 1, viewport: { width: 2000, height: 2000 } })
      const { labels } = rulerLayout(subject, surface, { fontPx: 11, numbers: true }, ref)
      const own = labels.filter((label) => label.kind === 'frame' && label.pass === 3)
      expect(own.map((label) => label.text), `${rotation}°`).toEqual([String(frameRowOrder(subject, ref).numbersOf(3)!.first)])
    }
  })
})

describe('frameNumberBands', () => {
  const subject = (frame: Rect) => project([], frame)
  const bands = (frame: Rect, fontPx = 10) => frameNumberBands(subject(frame), fontPx, frameIdIn(subject(frame)))
  const turnedBands = (frame: Rect) => {
    const upright = subject(frame)
    const id = frameIdIn(upright)
    return frameNumberBands(turnTableTo(upright, 90), 10, id)
  }

  it('is the widest row number on the left and a column number\'s height on top (ticket 1169)', () => {
    expect(bands({ row: 0, column: 0, rows: 120, columns: 30 })).toEqual({ left: 50.1, top: 10, right: expect.closeTo(26.1) })
  })

  it('counts a tablet\'s needle at the bead\'s scale on both sides, its far end clear of the sheet\'s edge (ticket 1563)', () => {
    const frame = subject({ row: 0, column: 0, rows: 120, columns: 30 })
    const [whole, small] = [28, 21].map((pitch) => frameNumberBands(frame, 10, frameIdIn(frame), pitch))
    expect(whole).toEqual({ left: 50.1, top: 10, right: expect.closeTo(26.1 + MARGIN_PX.expanded.edge) })
    // A quarter of the 2px off, the needle's 32px and, on the left, the 3px to the numbers.
    expect(whole!.left - small!.left).toBeCloseTo(9.25)
    expect(whole!.right! - small!.right!).toBeCloseTo(8.5)
  })

  it('keeps no room for a needle where the row marks are hidden (ticket 1512)', () => {
    const hidden = bareProject({ technique: 'loom', beads: {}, frame: { row: 0, column: 0, rows: 120, columns: 30, technique: 'loom', beads: {}, rowMarks: false } })
    expect(frameNumberBands(hidden, 10, frameIdIn(hidden))).toEqual({ left: 18, top: 10 })
  })

  it('numbers the columns on the left and the rows on top on a Frame seen turned a quarter', () => {
    expect(turnedBands({ row: 0, column: 0, rows: 120, columns: 30 })).toEqual({ left: 12, top: 42.1, bottom: expect.closeTo(26.1) })
  })

  it('does not follow the Canvas turned alone: the Frame\'s own turn is what is seen (spec 1234)', () => {
    const upright = subject({ row: 0, column: 0, rows: 120, columns: 30 })
    expect(frameNumberBands(turnCanvasTo(upright, 90), 10, frameIdIn(upright))).toEqual({ left: 50.1, top: 10, right: expect.closeTo(26.1) })
  })

  it('takes a turned three-digit column number\'s length on top', () => {
    expect(bands({ row: 0, column: 0, rows: 9, columns: 150 })).toEqual({ left: 38.1, top: 18, right: expect.closeTo(26.1) })
  })

  it('is none without a Frame', () => {
    expect(frameNumberBands(project([]), 10, frameIdIn(project([])))).toEqual({ left: 0, top: 0 })
  })
})

describe('numbers held at the expanded room’s edge (ticket 1260)', () => {
  const frame = { row: 0, column: 0, rows: 60, columns: 8 }
  // Scrolled 400px down: the Frame's top and its column numbers are above the drawing area.
  const scrolled = (pin?: { left: number; top: number }) => framed(frame, { expanded: true, scroll: { x: -300, y: 400 }, viewport: { width: 1000, height: 600 }, pin })

  it('are not held where nothing asks, and leave no header', () => {
    expect(scrolled().headers).toEqual([])
    expect(scrolled().labels.filter((label) => label.axis === 'column')).toEqual([])
  })

  it('keeps the column numbers at the top edge over a header, the row numbers under it left out', () => {
    const layout = scrolled({ left: 100, top: 40 })
    const columns = layout.labels.filter((label) => label.axis === 'column')
    expect(columns).toHaveLength(8)
    const header = layout.headers[0]!
    for (const label of columns) expect([label.y - label.height / 2 >= 40, label.y + label.height / 2 <= header.height]).toEqual([true, true])
    for (const label of layout.labels.filter((label) => label.axis === 'row')) expect(label.y).toBeGreaterThanOrEqual(header.height)
  })

  it('holds nothing and draws no header while the numbers stand clear of the edge', () => {
    const layout = framed(frame, { expanded: true, scroll: { x: -300, y: -300 }, viewport: { width: 1000, height: 600 }, pin: { left: 100, top: 40 } })
    expect(layout.headers).toEqual([])
  })
})

describe('a Fringe earring\'s rulers (ticket 1371)', () => {
  const settings: FrameSettings = { topWidth: 6, topRows: 6, fringeStyle: 'straight', fringeLength: 9 }
  function earring(technique: Technique = 'brick', given: FrameSettings = settings) {
    const made = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
    const open = withFrameSheet(made, undefined, { frame: frameIdIn(made) })
    const result = changeFrame(open, { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 }, weave: { technique } } }, frameIdIn(open))
    if (result.kind !== 'changed') throw new Error(result.kind)
    return result.project
  }
  function viewOf(subject: ReturnType<typeof earring>, look: Partial<Look> = {}) {
    const ref = frameIdIn(subject)
    // Scrolled clear of the viewport's edge, past which a number is not drawn.
    const frame = frameById(subject, ref)!
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: placedFrame(subject, ref)!, rotation: 0, zoom: look.zoom ?? 1, scroll: { x: -500, y: -500 } })
    return { subject, surface, ref, frame, layout: rulerLayout(subject, surface, { fontPx: 11, numbers: look.numbers ?? true }, ref), parts: frameGeometryOf(subject, ref).parts!.all }
  }
  /** Each ruler as its part, axis and numbers in the order they stand. */
  const rulersOfParts = ({ layout }: ReturnType<typeof viewOf>) => {
    const found = new Map<string, RulerLabel[]>()
    for (const label of layout.labels.filter((each) => each.kind === 'frame')) {
      const key = `${label.part! / 10_000 - 1} ${label.axis}`
      found.set(key, [...(found.get(key) ?? []), label])
    }
    return Object.fromEntries([...found].map(([key, labels]) => [key, [...labels].sort((a, b) => a.x - b.x || a.y - b.y).map(({ text }) => Number(text))]))
  }
  const upTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

  it('number the top\'s rows from its base, the fringe\'s strands and rows from the top-left, with no line round them', () => {
    const view = viewOf(earring())
    expect(rulersOfParts(view)).toEqual({ '0 row': upTo(6).reverse(), '1 column': upTo(6), '1 row': upTo(9) })
    expect(view.layout.boxes.filter((box) => box.kind === 'frame').map((box) => box.outlined)).toEqual([false, false])
  })

  it('show the set on each earring of a pair, the second\'s row rulers in the gap between them', () => {
    const view = viewOf(earring('brick', { ...settings, pair: true }))
    expect(Object.keys(rulersOfParts(view)).sort()).toEqual(['0 row', '1 column', '1 row', '2 row', '3 column', '3 row'])
    const [first, second] = [0, 2].map((section) => view.surface.beadBox({ ...view.parts[section]!.span, column: view.parts[section]!.span.column + view.parts[section]!.base }, view.ref))
    for (const label of view.layout.labels.filter((each) => each.part === view.parts[2]!.base)) {
      expect(label.x - label.width / 2).toBeGreaterThan(first!.x + first!.width)
      expect(label.x + label.width / 2).toBeLessThan(second!.x)
    }
  })

  describe('round a Diamond top (ticket 1433)', () => {
    const diamond: FrameSettings = { topWidth: 9, topRows: 9, topShape: 'diamond', fringeStyle: 'v', fringeLength: 30, fringeStep: 2, pair: true }

    it.each(['brick', 'peyote', 'loom'] as const)('stand each %s strand\'s number over its own first bead, clear of every bead, however the Frame is turned', (technique) => {
      let subject = earring(technique, diamond)
      for (let turn = 0; turn < 4; turn += 1, subject = rotateFrame(subject, frameIdIn(subject))!) {
        const view = viewOf(subject)
        const boxes = view.parts.flatMap((part) => part.cells.map(({ cell }) => view.surface.beadBox({ row: cell.row, column: part.base + cell.column, rows: 1, columns: 1 }, view.ref)))
        for (const label of view.layout.labels) {
          const over = boxes.filter((box) => Math.abs(box.x + box.width / 2 - label.x) < (box.width + label.width) / 2 - 0.5 && Math.abs(box.y + box.height / 2 - label.y) < (box.height + label.height) / 2 - 0.5)
          expect(over, `${label.axis} ${label.text}, turn ${turn}`).toEqual([])
        }
        const strands = view.layout.labels.filter(({ axis, part }) => axis === 'column' && part === view.parts[1]!.base)
        expect(strands.map(({ text }) => Number(text)).sort((a, b) => a - b)).toEqual(upTo(9))
      }
    })

    it('number the top\'s rows as far as the strands begin beside it, then the fringe\'s own, never two in one place', () => {
      const view = viewOf(earring('brick', diamond))
      const rows = (part: number) => view.layout.labels.filter((label) => label.axis === 'row' && label.part === view.parts[part]!.base).sort((a, b) => a.y - b.y)
      const [top, fringe] = [rows(0), rows(1)]
      expect(fringe.map(({ text }) => Number(text))).toEqual(upTo(38))
      // From the widest, both ways (ticket 1508): up to the point, then on down under the widest.
      expect(top.map(({ text }) => Number(text))).toEqual([...upTo(9).reverse(), ...upTo(top.length).slice(9)])
      // Down to the widest row at least, and short of its 17.
      expect(top.length).toBeGreaterThanOrEqual(9)
      expect(top.length).toBeLessThan(17)
      expect(fringe[0]!.y - top.at(-1)!.y).toBeGreaterThan(fringe[0]!.height)
    })
  })

  it.each(['brick', 'peyote', 'loom'] as const)('number a %s Long diamond\'s body and each strand of its tail, clear of every bead, however the Frame is turned (ticket 1435)', (technique) => {
    let subject = earring(technique, { topWidth: 9, topRows: 5, bodyRows: 6, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 24, tailLength: 8, pair: true })
    for (let turn = 0; turn < 4; turn += 1, subject = rotateFrame(subject, frameIdIn(subject))!) {
      const view = viewOf(subject)
      const boxes = view.parts.flatMap((part) => part.cells.map(({ cell }) => view.surface.beadBox({ row: cell.row, column: part.base + cell.column, rows: 1, columns: 1 }, view.ref)))
      for (const label of view.layout.labels) {
        const over = boxes.filter((box) => Math.abs(box.x + box.width / 2 - label.x) < (box.width + label.width) / 2 - 0.5 && Math.abs(box.y + box.height / 2 - label.y) < (box.height + label.height) / 2 - 0.5)
        expect(over, `${label.axis} ${label.text}, turn ${turn}`).toEqual([])
      }
      const numbers = (part: number, axis: string) => view.layout.labels.filter((label) => label.part === view.parts[part]!.base && label.axis === axis && label.text !== '').map(({ text }) => Number(text)).sort((a, b) => a - b)
      // Upright, down past the body; its lower point has the strands beside it.
      if (turn === 0) expect(numbers(0, 'row').slice(0, 11)).toEqual(upTo(11))
      expect(numbers(1, 'column')).toEqual(upTo(9))
    }
  })

  it.each(['brick', 'peyote', 'loom'] as const)('number every row of a %s Arrowhead top and its strands under the base, clear of every bead, however the Frame is turned (ticket 1434)', (technique) => {
    let subject = earring(technique, { topWidth: 9, topRows: 5, lowerRows: 2, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 20, pair: true })
    for (let turn = 0; turn < 4; turn += 1, subject = rotateFrame(subject, frameIdIn(subject))!) {
      const view = viewOf(subject)
      const boxes = view.parts.flatMap((part) => part.cells.map(({ cell }) => view.surface.beadBox({ row: cell.row, column: part.base + cell.column, rows: 1, columns: 1 }, view.ref)))
      for (const label of view.layout.labels) {
        const over = boxes.filter((box) => Math.abs(box.x + box.width / 2 - label.x) < (box.width + label.width) / 2 - 0.5 && Math.abs(box.y + box.height / 2 - label.y) < (box.height + label.height) / 2 - 0.5)
        expect(over, `${label.axis} ${label.text}, turn ${turn}`).toEqual([])
      }
      const numbers = (part: number) => view.layout.labels.filter((label) => label.part === view.parts[part]!.base && label.text !== '').map(({ axis, text }) => `${axis} ${text}`)
      expect(numbers(0).filter((label) => label.startsWith('row')).sort()).toEqual(upTo(7).map((row) => `row ${row}`).sort())
      expect(numbers(1).filter((label) => label.startsWith('column')).sort()).toEqual(upTo(technique === 'brick' ? 7 : 5).map((strand) => `column ${strand}`).sort())
    }
  })

  it.each(['brick', 'peyote', 'loom'] as const)('stand the %s earring\'s strand numbers between the top and the fringe, clear of both', (technique) => {
    const view = viewOf(earring(technique))
    const beads = view.parts.map((part) => part.cells.map(({ cell }) => view.surface.beadBox({ row: cell.row, column: part.base + cell.column, rows: 1, columns: 1 }, view.ref)))
    expect(beads).toHaveLength(2)
    const strands = view.layout.labels.filter((label) => label.axis === 'column')
    const [top, fringe] = view.parts.map((part) => view.surface.beadBox({ ...part.span, column: part.span.column + part.base }, view.ref))
    for (const label of strands) {
      expect(label.y - label.height / 2).toBeGreaterThanOrEqual(top!.y + top!.height - 0.5)
      expect(label.y + label.height / 2).toBeLessThanOrEqual(fringe!.y)
    }
  })

  describe('over a Looped fringe\'s loops (ticket 1437)', () => {
    const looped: FrameSettings = { topWidth: 11, topRows: 11, fringeStyle: 'looped', loopDrop: 2, pair: true }
    /** A loops' ruler: its numbers along the base row. */
    const along = (view: ReturnType<typeof viewOf>, at: number) => {
      const { base } = frameGeometryOf(view.subject, view.ref).parts!.loops[at]!
      return view.layout.labels.filter(({ part }) => part === base).sort((a, b) => a.index - b.index)
    }

    it('number both ends of each loop from the outside in, a middle strand last, with no row of their own', () => {
      const view = viewOf(earring('brick', looped))
      for (const at of [0, 1]) {
        expect(along(view, at).map(({ text }) => Number(text))).toEqual([1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1])
        expect(new Set(along(view, at).map(({ axis }) => axis))).toEqual(new Set(['column']))
      }
    })

    it.each(['brick', 'peyote', 'loom'] as const)('stand between the %s top and the loops, clear of every bead, however the Frame is turned', (technique) => {
      let subject = earring(technique, { ...looped, topWidth: 25, topRows: 25 })
      for (let turn = 0; turn < 4; turn += 1, subject = rotateFrame(subject, frameIdIn(subject))!) {
        const view = viewOf(subject)
        const beads = frameGeometryOf(subject, view.ref).positions().map((position) => view.surface.beadToPoint(position, view.ref))
        // A bead is 20px wide and at most as deep, its outer loops' first ones turned a little.
        const labels = [0, 1].flatMap((at) => along(view, at))
        expect(labels).toHaveLength(50)
        for (const label of labels) {
          const over = beads.filter(({ x, y }) => Math.abs(x - label.x) < label.width / 2 + 9.5 && Math.abs(y - label.y) < label.height / 2 + 9.5)
          expect(over, `${technique} ${label.text}, turn ${turn}`).toEqual([])
        }
      }
    })

    it('keep the same numbers at both ends where not every one fits, leaving out two that would touch', () => {
      for (const zoom of [0.75, 0.6, 0.5, 0.4]) {
        for (const topWidth of [24, 25, 40]) {
          const view = viewOf(earring('brick', { ...looped, topWidth, topRows: topWidth }), { zoom })
          const labels = along(view, 0)
          const numbers = labels.map(({ text }) => Number(text))
          expect(numbers).toEqual([...numbers].reverse())
          expect(numbers[0]).toBe(1)
          labels.slice(1).forEach((label, at) => expect(label.x - label.width / 2).toBeGreaterThan(labels[at]!.x + labels[at]!.width / 2))
          // Every loop without a number keeps its dots.
          const { base } = frameGeometryOf(view.subject, view.ref).parts!.loops[0]!
          const dots = view.layout.dots.filter(({ part }) => part === base).map(({ index }) => index)
          expect(dots.map((index) => topWidth - 1 - index).sort()).toEqual([...dots].sort())
        }
      }
    })
  })

  it('count from the top-left as seen after Rotate Frame, on the sides then left and top', () => {
    const made = earring()
    const turned = viewOf(rotateFrame(made, frameIdIn(made))!)
    // A quarter round: the top's rows read across, the strands down.
    expect(rulersOfParts(turned)).toEqual({ '0 row': upTo(6), '1 column': upTo(6), '1 row': upTo(9) })
    const spread = (part: number, axis: string) => {
      const labels = turned.layout.labels.filter((label) => label.part === turned.parts[part]!.base && label.axis === axis)
      return { x: Math.max(...labels.map(({ x }) => x)) - Math.min(...labels.map(({ x }) => x)), y: Math.max(...labels.map(({ y }) => y)) - Math.min(...labels.map(({ y }) => y)) }
    }
    expect(spread(0, 'row').y).toBeCloseTo(0)
    expect(spread(1, 'column').x).toBeCloseTo(0)
    expect(spread(1, 'row').y).toBeCloseTo(0)
  })

  it('stay with the Rulers off, as a plain Frame\'s do', () => {
    const subject = earring()
    expect(viewOf(subject, { numbers: false }).layout.labels).toEqual(viewOf(subject).layout.labels)
  })

  it('stand the outer numbers off the Frame\'s rectangle, none across its edge', () => {
    const view = viewOf(earring('brick', { ...settings, fringeLength: 12 }))
    const rectangle = view.surface.laidBox({ row: 0, column: 0, rows: view.frame.rows, columns: view.frame.columns }, view.ref)
    for (const label of view.layout.labels.filter((each) => each.axis === 'row')) expect(label.x + label.width / 2).toBeLessThan(rectangle.x)
  })

  it('take room for their longest rulers on an expanded Frame\'s sheet, swapped once turned', () => {
    const made = earring('brick', { ...settings, fringeLength: 12 })
    const ref = frameIdIn(made)
    // Two digits down the fringe, one line across the strands.
    expect(frameNumberBands(made, 10, ref)).toEqual({ left: 44.1, top: 10, right: expect.closeTo(26.1) })
    expect(frameNumberBands(rotateFrame(made, ref)!, 10, ref)).toEqual({ left: 6, top: 42.1, bottom: expect.closeTo(26.1) })
  })
})
