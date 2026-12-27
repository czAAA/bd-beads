import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameOf } from '../domain/layerRecord'
import { startSideOf } from '../domain/passStart'
import type { Project } from '../domain/project'
import type { Technique, Weave } from '../domain/weave'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { recordingContext } from '../testUtils/recordingContext'
import { strokedShapes } from '../testUtils/rowOutlines'
import { LETTER_ON_DARK, LETTER_ON_LIGHT, PROJECT_THEMES } from './beadLook'
import { renderOverlay, type OverlayInput } from './overlayRenderer'
import { rowLabelsOf } from './rowLabels'
import { spaceOf } from './space'

const theme = PROJECT_THEMES.dark
const COLORS: Record<string, string> = { r: '#e63746', b: '#2f6fed', w: '#ffffff' }
const LETTERS = { [COLORS.r!]: 'A', [COLORS.b!]: 'B', [COLORS.w!]: 'C' }

/** `row` is every row's beads by their letters, a dot an empty position; `current` the pass woven now. */
function projectOf(technique: Technique, row: string, { rows = 4, current = 1, settings }: { rows?: number; current?: number; settings?: Weave['techniqueSettings'] } = {}): Project {
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: row.length, height: rows, unit: 'beads' } })
  const line = Object.fromEntries([...row].flatMap((letter, column) => (COLORS[letter] ? [[column, COLORS[letter]]] : [])))
  const beads = Object.fromEntries(Array.from({ length: rows }, (_, at) => [at, line]))
  return withLayers(base, { frame: { ...frameOf(base)!, beads, techniqueSettings: settings, quarterTurns: 0, angle: 0 }, rowProgress: current })
}

function drawn(project: Project, more: Partial<OverlayInput> = {}) {
  const { context, calls } = recordingContext()
  const ref = frameIdIn(project)
  renderOverlay(context, { project, space: spaceOf(project, false, ref), region: { x: 0, y: 0, width: 800, height: 800 }, zoom: 1, theme, counts: true, layer: ref, ...more })
  const texts = calls.flatMap(({ name, args, fillStyle }, at) => {
    if (name !== 'fillText') return []
    const [x, y] = calls.slice(0, at).filter((call) => call.name === 'translate').at(-1)!.args as [number, number]
    return [{ text: args[0], x, y, ink: fillStyle }]
  })
  return { texts, thread: strokedShapes(calls).filter(({ color }) => color === theme.thread).flatMap(({ shapes }) => shapes) }
}
const saidAt = (project: Project, more?: Partial<OverlayInput>) => drawn(project, more).texts.map(({ text, x }) => [text, x])

describe('the numbers on the current row (ticket 1517)', () => {
  it('counts each run on its first bead, none for a single bead or an empty position, light on dark beads', () => {
    const project = projectOf('loom', 'rrrb..ww')
    expect(drawn(project).texts).toEqual([
      { text: '3', x: 10, y: 30, ink: LETTER_ON_DARK },
      { text: '2', x: 130, y: 30, ink: LETTER_ON_LIGHT },
    ])
    expect(saidAt(project, { counts: false })).toEqual([])
    expect(saidAt(project, { rowMarks: false })).toEqual([])
  })

  it('is on the bead at the needle\'s side: the right end of a row woven back', () => {
    // Brick stitch's rows go back and forth. Beads are counted from the row's leftmost.
    const at = [1, 2].map((current) => projectOf('brick', 'rrrbb', { current }))
    expect(new Set(at.map((project) => startSideOf(project, frameIdIn(project))))).toEqual(new Set(['left', 'right']))
    for (const project of at) {
      const leftmost = Math.min(...drawn(project, { counts: false, letters: LETTERS }).texts.map(({ x }) => x))
      const said = new Map(drawn(project).texts.map(({ text, x }) => [text, (x - leftmost) / 20]))
      expect(said).toEqual(new Map(startSideOf(project, frameIdIn(project)) === 'right' ? [['3', 2], ['2', 4]] : [['3', 0], ['2', 3]]))
    }
  })

  it('is one label with the Letter, the run\'s other beads saying nothing', () => {
    expect(saidAt(projectOf('loom', 'rrrb..ww'), { letters: LETTERS })).toEqual([['3A', 10], ['B', 70], ['2C', 130]])
  })

  it('has none under 14px a bead, where each bead has its Letter as before', () => {
    const project = projectOf('loom', 'rrrb')
    expect(saidAt(project, { zoom: 0.7 }).map(([text]) => text)).toEqual(['3'])
    expect(saidAt(project, { zoom: 0.69 })).toEqual([])
    expect(saidAt(project, { zoom: 0.69, letters: LETTERS }).map(([text]) => text)).toEqual(['A', 'A', 'A', 'B'])
  })

  it('gives way to the bead under the pointer, and to Replace color, which shows the Letters', () => {
    const project = projectOf('loom', 'rrrbb')
    const preview = { cells: [{ row: 1, column: 0, layer: frameIdIn(project) }], color: COLORS.w! }
    expect(saidAt(project, { preview })).toEqual([['2', 70]])
    expect(saidAt(project, { letters: LETTERS, replaceLook: { beads: new Map(), dims: true } }).map(([text]) => text)).toEqual(['A', 'A', 'A', 'B', 'B'])
  })

  it('stops a Drop\'s stitch lines short of a number, and leaves them whole without', () => {
    const project = projectOf('brick', 'rrbb', { settings: { brickDrop: 2 } })
    const longest = (counts: boolean) => drawn(project, { counts }).thread.map(([from, to]) => Math.hypot(to![0] - from![0], to![1] - from![1])).map((px) => Math.round(px * 10) / 10)
    expect(new Set(longest(false))).toEqual(new Set([20]))
    expect(longest(true).filter((px) => px < 20)).toEqual([12.8, 12.8])
  })

  it('keeps the run where a Star\'s face bead starts two, the first of them that bead alone', () => {
    const face = { row: 1, column: 8 }
    const beads = [9, 9, 8, 11].map((column) => ({ row: 1, column }))
    const labels = rowLabelsOf([{ color: COLORS.r!, positions: [face] }, { color: COLORS.b!, positions: beads.slice(0, 2) }, { color: COLORS.r!, positions: beads.slice(2) }], LETTERS)
    expect([...labels]).toEqual([['1,8', '2A'], ['1,9', '2B']])
  })
})
