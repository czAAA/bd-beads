import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withPictureTurned } from '../testUtils/layerFields'
import { withColors } from '../domain/canvas'
import { channelsOf } from '../domain/color'
import { createProject } from '../domain/createProject'
import { frameOf, heldWeave, withLayer } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import type { Technique } from '../domain/weave'
import { moveToRow, rowProgressOf, stepLines } from '../domain/rowProgress'
import { withLayers } from '../testUtils/layerFields'
import { DARK_THEME, LIGHT_THEME, PRINT_THEME, type DrawingContext, type ProjectTheme } from './beadLook'
import { renderProject } from './projectRenderer'
import { spaceOf } from './space'

// Drawing again only the rows an edit changed, for real, over what the last draw left: the picture must be the one a
// whole draw makes.

type Cell = readonly [column: number, row: number]
const SIDE = 800
const PAINTED: readonly Cell[] = [[2, 2], [5, 4], [6, 4], [3, 7], [8, 8], [8, 9]]

function projectOf(technique: Technique, bead: string, cells: readonly Cell[]): Project {
  const made = withPictureTurned(createProject({ technique, beadId: bead, size: { width: 12, height: 12, unit: 'beads' } }), 0)
  const project = withLayer(made, FRAME_ID, { weave: heldWeave(made, 'canvas') })
  return withLayers(project, { frame: { ...frameOf(project)!, beads: withColors({}, cells.map(([column, row]) => ({ row, column, color: '#222222' }))) } })
}

type Lines = { first: number; last: number }

function draw(project: Project, canvas: HTMLCanvasElement, rows?: Lines, more: { columns?: Lines; rowMarks?: boolean } = {}): void {
  const region = { x: -40, y: -40, width: SIDE / 2, height: SIDE / 2 }
  renderProject(canvas.getContext('2d') as unknown as DrawingContext, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, pixelRatio: 2, rowMarks: false, theme: DARK_THEME, rows, opaque: true, draftWhenSmall: true, ...more })
}

function surface(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIDE
  return canvas
}

/** The pixels that differ by more than an edge's antialiasing. */
function differing(one: HTMLCanvasElement, other: HTMLCanvasElement): number[] {
  const a = one.getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data
  const b = other.getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data
  const off: number[] = []
  for (let at = 0; at < a.length; at += 4) {
    if (Math.abs(a[at]! - b[at]!) + Math.abs(a[at + 1]! - b[at + 1]!) + Math.abs(a[at + 2]! - b[at + 2]!) > 48) off.push(at / 4)
  }
  return off
}

/** As many pixels as a bead's edges make where the band's clip crosses them: the browser antialiases them a little. A
 * square bead's corners make a few; a round bead's curve two a device row for a few rows. A bead drawn in half is
 * hundreds. */
const CLIPPED_CORNERS_PX = 16

const edits: readonly [string, readonly Cell[], number][] = [
  ['painting under a bead', [...PAINTED, [2, 3]], 3],
  ['painting over a bead', [...PAINTED, [3, 6]], 6],
  ['painting apart', [...PAINTED, [10, 1]], 1],
  ['erasing the lower of two', PAINTED.filter(([column, row]) => !(column === 8 && row === 9)), 9],
  ['erasing the upper of two', PAINTED.filter(([column, row]) => !(column === 8 && row === 8)), 8],
]

describe.each(['toho-cube-1.5mm', 'toho-round-11-0'])('drawing again the row an edit changed, in %s', (bead) => {
  describe.each(['loom', 'peyote', 'brick'] as const)('%s', (technique) => {
    it.each(edits)('after %s, leaves the Canvas as a whole draw makes it', (_edit, after, row) => {
      const edited = projectOf(technique, bead, after)
      const whole = surface()
      draw(edited, whole)
      const banded = surface()
      draw(projectOf(technique, bead, PAINTED), banded)
      draw(edited, banded, { first: row, last: row })

      expect(differing(whole, banded).length).toBeLessThanOrEqual(CLIPPED_CORNERS_PX)
    })
  })
})

// A Progress bar step (ticket 1038) draws again only the lines of the passes whose look changed, a band of rows or, where
// the rows run down the Frame's columns, a strip of columns: the finished look and the current row
// must be as a whole draw makes them.
describe.each(['toho-cube-1.5mm', 'toho-round-11-0'])('drawing again the passes a Progress bar step changed, in %s', (bead) => {
  const CHECKERED: readonly Cell[] = Array.from({ length: 144 }, (_, at) => [at % 12, Math.floor(at / 12)] as const).filter(([column, row]) => (column + row) % 2 === 0)
  /** A step's cut has two edges, each crossing a bead of every line along it: the checkered Frame's allowance twice. */
  const CLIPPED_EDGES_PX = 2 * 3 * CLIPPED_CORNERS_PX

  describe.each(['loom', 'peyote', 'brick'] as const)('%s', (technique) => {
    it.each([
      ['Row done', 5, 6],
      ['Row not done', 6, 5],
      ['a press a few passes along', 3, 7],
    ] as const)('after %s, leaves the Canvas as a whole draw makes it', (_step, from, to) => {
      const painted = projectOf(technique, bead, CHECKERED)
      const [before, after] = [moveToRow(painted, from, frameIdIn(painted)), moveToRow(painted, to, frameIdIn(painted))]
      const step = stepLines(after, rowProgressOf(before, frameIdIn(before)), frameIdIn(after))!
      // A Frame is drawn at its own origin (spec 1234), so its lines are the Frame's own.
      // And the line either side of them, which the done rows' shadow reaches (ticket 1266).
      const lines = { first: step[0]! - 1, last: step.at(-1)! + 1 }
      const whole = surface()
      draw(after, whole, undefined, { rowMarks: true })
      const banded = surface()
      draw(before, banded, undefined, { rowMarks: true })
      draw(after, banded, lines, { rowMarks: true })

      expect(differing(whole, banded).length).toBeLessThanOrEqual(CLIPPED_EDGES_PX)
    })
  })
})

describe('the Frame\'s Off-shape (ticket 1196)', () => {
  /** How many pixels are in a color, to the nearest channel step. */
  function pixelsOf(canvas: HTMLCanvasElement, [red, green, blue]: readonly [number, number, number]): number {
    const data = canvas.getContext('2d')!.getImageData(0, 0, SIDE, SIDE).data
    let found = 0
    for (let at = 0; at < data.length; at += 4) if (data[at] === red && data[at + 1] === green && data[at + 2] === blue) found += 1
    return found
  }
  const drawnIn = (technique: Technique, theme: ProjectTheme): HTMLCanvasElement => {
    const canvas = surface()
    const project = projectOf(technique, 'toho-cube-1.5mm', [])
    const region = { x: -40, y: -40, width: SIDE / 2, height: SIDE / 2 }
    renderProject(canvas.getContext('2d') as unknown as DrawingContext, { project, space: spaceOf(project, true, frameIdIn(project)), region, zoom: 1, pixelRatio: 2, rowMarks: false, theme, opaque: true, draftWhenSmall: false })
    return canvas
  }
  const black = [5, 5, 5] as const

  it.each(['peyote', 'brick'] as const)('gives the half beads at the short ends of a %s Frame the margin\'s color (ticket 1420)', (technique) => {
    const rgb = (hex: string): readonly [number, number, number] => {
      const { r, g, b } = channelsOf(hex)
      return [r, g, b]
    }
    for (const theme of [DARK_THEME, LIGHT_THEME]) {
      const margin = rgb(theme.margin.fill)
      // Off-shape left out (as an export has it) leaves the gaps as the Canvas's color: the margin's is only the margin itself.
      const without = pixelsOf(drawnIn(technique, { ...theme, offShape: theme.canvas }), margin)
      expect(pixelsOf(drawnIn(technique, theme), margin)).toBeGreaterThan(without)
      expect(pixelsOf(drawnIn(technique, theme), rgb(theme.offShape))).toBe(0)
    }
  })

  it('draws none on a loom Frame, where every place of the box holds a bead', () => {
    expect(pixelsOf(drawnIn('loom', DARK_THEME), black)).toBe(0)
  })

  it('leaves it out of an export, which prints on white', () => {
    const lightOffShape = [0xa5, 0xa1, 0x9b] as const
    for (const technique of ['peyote', 'brick'] as const) {
      const canvas = drawnIn(technique, PRINT_THEME)
      expect(pixelsOf(canvas, black)).toBe(0)
      expect(pixelsOf(canvas, lightOffShape)).toBe(0)
    }
  })
})
