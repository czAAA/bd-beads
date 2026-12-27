import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameOf } from '../domain/layerRecord'
import { startSideOf } from '../domain/passStart'
import type { PickUp } from '../domain/pickUp'
import type { Project } from '../domain/project'
import type { Technique, Weave } from '../domain/weave'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { recordingContext } from '../testUtils/recordingContext'
import { strokedShapes } from '../testUtils/rowOutlines'
import { LETTER_ON_DARK, LETTER_ON_LIGHT, PROJECT_THEMES } from './beadLook'
import { renderOverlay, type OverlayInput } from './overlayRenderer'
import { drawRowNumbers, rowNumbersOf } from './rowLabels'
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

/** A tab is laid from its own middle: its two edges, then the bead's own color. */
function drawnTabs(calls: ReturnType<typeof recordingContext>['calls']) {
  return calls.flatMap(({ name, args, fillStyle }, at) => {
    if (name !== 'roundRect' || args[0] !== -(args[2] as number) / 2 || fillStyle === theme.marker || fillStyle === theme.markerCase) return []
    const [x, y] = calls.slice(0, at).filter((call) => call.name === 'translate').at(-1)!.args as [number, number]
    return [{ x, y, height: args[3] as number, color: fillStyle }]
  })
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
  return { texts, tabs: drawnTabs(calls), thread: strokedShapes(calls).filter(({ color }) => color === theme.thread).flatMap(({ shapes }) => shapes) }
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
    const { labels } = rowNumbersOf({ groups: [{ color: COLORS.r!, positions: [face] }, { color: COLORS.b!, positions: beads.slice(0, 2) }, { color: COLORS.r!, positions: beads.slice(2) }] }, { counts: true, letters: LETTERS, zoom: 1 })!
    expect([...labels]).toEqual([['1,8', '2A'], ['1,9', '2B']])
  })
})

describe('the row\'s beads numbered in the order they are picked up (ticket 1518)', () => {
  const order = { order: true, counts: false }

  it('says each bead\'s number from 1, none for an empty position, in place of the Letters', () => {
    const project = projectOf('loom', 'rrb..ww')
    expect(saidAt(project, { ...order, letters: LETTERS })).toEqual([['1', 10], ['2', 30], ['3', 50], ['4', 110], ['5', 130]])
    expect(saidAt(project, { ...order, rowMarks: false })).toEqual([])
  })

  it('goes up and down the stacks of a Drop', () => {
    const project = projectOf('brick', 'rrr', { settings: { brickDrop: 2 }, current: 0 })
    const byPlace = drawn(project, order).texts.sort((a, b) => a.y - b.y || a.x - b.x).map(({ text }) => text)
    expect([...byPlace].sort()).toEqual(['1', '2', '3', '4', '5', '6'])
    // Each stack's two numbers follow one another, and each stack is strung the other way from the one before.
    const [upper, lower] = [byPlace.slice(0, 3).map(Number), byPlace.slice(3).map(Number)]
    expect(upper.map((number, at) => lower[at]! - number).map(Math.abs)).toEqual([1, 1, 1])
    expect(new Set(upper.map((number, at) => Math.sign(lower[at]! - number))).size).toBe(2)
  })

  it('stays inside the bead on a row of over 100', () => {
    const { context } = recordingContext()
    const widths: number[] = []
    const fillText = context.fillText.bind(context)
    context.fillText = (text: string, x: number, y: number) => {
      widths.push(text.length * 0.62 * Number(/[\d.]+px/.exec(context.font)![0].slice(0, -2)))
      fillText(text, x, y)
    }
    const project = projectOf('loom', 'r'.repeat(120))
    const ref = frameIdIn(project)
    renderOverlay(context, { project, space: spaceOf(project, false, ref), region: { x: 0, y: 0, width: 2400, height: 800 }, zoom: 1, theme, order: true, layer: ref })
    expect(widths).toHaveLength(120)
    expect(Math.max(...widths)).toBeLessThanOrEqual(15.01)
  })

  it('has none under 16px a bead, the counts and Letters back as without it', () => {
    const project = projectOf('loom', 'rrrb')
    expect(saidAt(project, { order: true, zoom: 0.8 }).map(([text]) => text)).toEqual(['1', '2', '3', '4', '3'])
    expect(saidAt(project, { order: true, zoom: 0.79 }).map(([text]) => text)).toEqual(['3'])
    expect(saidAt(project, { ...order, zoom: 0.79, letters: LETTERS }).map(([text]) => text)).toEqual(['A', 'A', 'A', 'B'])
  })

  it('moves each count to a tab over the bead its group starts with, in that bead\'s color, none for a bead alone', () => {
    const { texts, tabs } = drawn(projectOf('loom', 'rrrb..ww'), { order: true, letters: LETTERS })
    expect(texts.slice(0, 6).map(({ text }) => text)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(tabs.map(({ x, color }) => [x, color])).toEqual([[10, COLORS.r], [130, COLORS.w]])
    expect(texts.slice(6).map(({ text }) => text)).toEqual(['3A', '2C'])
    // The row's beads are from 20 to 40 down, their numbers in the middle of them.
    for (const { y, height } of tabs) {
      expect(y).toBeLessThan(20)
      expect(y + height / 2).toBeLessThan(26)
    }
  })

  describe('where a tab stands', () => {
    /** Boxes of 20px by row and column, each of `starts` the first of a color group of two. */
    const tabsOf = (kind: PickUp['kind'], beads: [row: number, column: number][], starts: number[], more: Partial<PickUp> = {}, turned = 0) => {
      const positions = beads.map(([row, column]) => ({ row, column }))
      const groups = starts.map((at) => ({ color: COLORS.r!, positions: [positions[at]!, { row: 99, column: at }] }))
      const cells = positions.map((position) => {
        const centre = { x: position.column * 20 + 10, y: position.row * 20 + 10 }
        return { position, color: COLORS.r!, width: 20, height: 20, ...(turned ? { x: -10, y: -10, turned: { centre, angle: turned, radius: 2 } } : { x: centre.x - 10, y: centre.y - 10 }) }
      })
      const pickUp = { pass: 1, kind, positions, groups, ...more }
      const { context, calls } = recordingContext()
      drawRowNumbers(context, cells, pickUp, rowNumbersOf(pickUp, { counts: true, order: true, zoom: 1 })!, { zoom: 1, theme, covered: new Set() })
      // From its bead's middle: which way it is.
      return drawnTabs(calls).map(({ x, y }, tab) => {
        const { row, column } = positions[starts[tab]!]!
        const [across, down] = [x - (column * 20 + 10), y - (row * 20 + 10)]
        return Math.abs(across) > Math.abs(down) ? (across > 0 ? 'right' : 'left') : down > 0 ? 'under' : 'over'
      })
    }

    it('is over a level row, at the right of one that runs up and down, a strand\'s too', () => {
      expect(tabsOf('row', [[0, 0], [0, 1]], [0])).toEqual(['over'])
      expect(tabsOf('row', [[0, 0], [1, 0]], [0], {}, Math.PI / 2)).toEqual(['right'])
      expect(tabsOf('strand', [[0, 0], [1, 0]], [0])).toEqual(['right'])
    })

    it('is over a stack\'s upper bead and its middle one, under its lower one', () => {
      const stack: [number, number][] = [[0, 0], [1, 0], [2, 0]]
      expect(tabsOf('row', stack, [0, 1, 2], { stitches: [stack.map(([row, column]) => ({ row, column }))] })).toEqual(['over', 'over', 'under'])
    })

    it('is outside a loop and a round, but inside a round for the bead the needle stands at', () => {
      expect(tabsOf('loop', [[0, 0], [2, 2], [0, 4]], [0, 2])).toEqual(['left', 'right'])
      expect(tabsOf('round', [[0, 2], [2, 0], [4, 2], [2, 4]], [0, 2])).toEqual(['under', 'under'])
      expect(tabsOf('round', [[4, 2], [2, 0], [0, 2], [2, 4]], [0, 2])).toEqual(['over', 'over'])
    })
  })

  it('says a Star\'s face bead once, by the first of its two numbers', () => {
    const at = (column: number) => ({ row: 1, column })
    expect([...rowNumbersOf({ groups: [{ color: COLORS.r!, positions: [at(1), at(2), at(2), at(1)] }, { color: null, positions: [at(4)] }, { color: COLORS.b!, positions: [at(3)] }] }, { order: true, zoom: 1 })!.labels]).toEqual([['1,1', '1'], ['1,2', '2'], ['1,3', '5']])
  })
})
