import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BeadMap } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { frameOf } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { beadsOfColors, type ReplaceLook } from '../domain/replaceColor'
import { FRAME_ID } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { recordingContext } from '../testUtils/recordingContext'
import { brighten, CURRENT_ROW_BRIGHTNESS, fadeOver, PROJECT_THEMES, type BeadShape } from './beadLook'
import { renderOverlay } from './overlayRenderer'
import { renderProject } from './projectRenderer'
import { REPLACE_DIM } from './replaceDim'
import { spaceOf } from './space'

const [OLD, OTHER, NEW] = ['#bb121a', '#123456', '#33aa55']
const theme = PROJECT_THEMES.dark
const region = { x: 0, y: -200, width: 400, height: 400 }

/** A 3 × 3 Frame on loom, its top row marked done, with OLD beads down its first column, and some of the Canvas's. */
function sample(change: { quarterTurns?: 1; canvas?: BeadMap; frame?: BeadMap } = {}): Project {
  const made = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 3, unit: 'beads' } })
  const row = { 0: OLD, 1: OTHER }
  const frame = { ...frameOf(made)!, beads: change.frame ?? { 0: row, 1: row, 2: row }, ...(change.quarterTurns ? { quarterTurns: change.quarterTurns } : {}) }
  return withLayers(made, { frame, beads: change.canvas ?? { [-9]: { 0: OLD, 1: OTHER } }, rowProgress: 1 })
}

const lookOf = (project: Project, shown?: ReplaceLook['shown'], dims = true): ReplaceLook => ({ beads: beadsOfColors(project, new Set([OLD]), 'project'), shown, dims })

/** The beads of a layer as they are drawn, by the color shown and how far each fades. */
function drawn(project: Project, layer: 'canvas' | typeof FRAME_ID, replaceLook?: ReplaceLook) {
  const beads: BeadShape[] = []
  renderProject(recordingContext().context, { project, space: spaceOf(project, true, FRAME_ID), region, zoom: 1, theme, layer, rowMarks: true, replaceLook, drawBead: (_context, bead) => beads.push(bead) })
  return beads.filter(({ color }) => color !== null).map(({ color, dimmed, theme: { finished } }) => [color, dimmed ? finished.opacity : 1])
}

/** The outline's loops and the line inside them, each the box round its points, and the style each is stroked in. */
function lines(project: Project, replaceLook: ReplaceLook, zoom = 1) {
  const { context, calls } = recordingContext()
  renderOverlay(context, { project, space: spaceOf(project, true, FRAME_ID), region, zoom, theme, rowMarks: true, replaceLook, layer: FRAME_ID })
  const strokes = calls.flatMap((call, at) => (call.name === 'stroke' ? [at] : []))
  return strokes.flatMap((end) => {
    const start = calls.slice(0, end).map(({ name }) => name).lastIndexOf('beginPath')
    const path = calls.slice(start, end).filter(({ name }) => name === 'moveTo' || name === 'lineTo')
    if (path.length === 0) return []
    const loops: number[][][] = []
    for (const { name, args } of path) {
      if (name === 'moveTo') loops.push([])
      loops.at(-1)!.push(args as number[])
    }
    const box = (points: number[][]) => [Math.min(...points.map(([x]) => x!)), Math.min(...points.map(([, y]) => y!)), Math.max(...points.map(([x]) => x!)), Math.max(...points.map(([, y]) => y!))]
    return [{ color: calls[end]!.strokeStyle, loops: loops.map(box) }]
  })
}

describe('the dim while a color is about to be replaced (ticket 1473)', () => {
  it('fades every bead that stays more than a row marked done, and shows the others whole, in a done row too', () => {
    const project = sample()
    const lit = brighten(OLD, CURRENT_ROW_BRIGHTNESS)
    expect(drawn(project, FRAME_ID, lookOf(project))).toEqual([[OLD, 1], [OTHER, 0.22], [lit, 1], [OTHER, 0.22], [OLD, 1], [OTHER, 0.22]])
    expect(drawn(project, 'canvas', lookOf(project))).toEqual([[OLD, 1], [OTHER, 0.22]])
    expect(drawn(project, FRAME_ID).slice(0, 2)).toEqual([[OLD, 0.5], [OTHER, 0.5]])
  })

  it('shows the color pointed at on the beads that would change, on a turned Frame too', () => {
    for (const project of [sample(), sample({ quarterTurns: 1 })]) {
      const shown = drawn(project, FRAME_ID, lookOf(project, { hex: NEW }))
      const news: (string | number | null)[] = [NEW, brighten(NEW, CURRENT_ROW_BRIGHTNESS)]
      expect(shown.filter(([color, opacity]) => news.includes(color!) && opacity === 1)).toHaveLength(3)
      expect(shown.filter(([color, opacity]) => color === OTHER && opacity === 0.22)).toHaveLength(3)
      expect(shown).toHaveLength(6)
    }
  })

  it.each(['light', 'dark', 'contrast'] as const)('fades the rim with the bead in %s', (name) => {
    const look = PROJECT_THEMES[name]
    const project = sample({ canvas: { [-9]: { 1: '#ffffff' } } })
    const fills = (replaceLook?: ReplaceLook) => {
      const { context, calls } = recordingContext()
      renderProject(context, { project, space: spaceOf(project, true, FRAME_ID), region, zoom: 1, theme: look, layer: 'canvas', positionMarks: false, replaceLook })
      return calls.filter(({ name: call }) => call === 'fill' || call === 'fillRect').map(({ fillStyle }) => fillStyle)
    }
    const whole = fills()
    const dimmed = fills(lookOf(project))
    expect(dimmed).toContain(fadeOver('#ffffff', look.canvas, REPLACE_DIM.opacity))
    expect(dimmed.filter((color) => typeof color === 'string' && whole.includes(color))).toEqual([])
  })
})

describe('the raised current row meanwhile (ticket 1473)', () => {
  it('dims its beads that stay, shows the color pointed at on the others, and draws its line at 30%', () => {
    const project = sample()
    // High contrast's flat bead is drawn as rectangles; its line has the outline's color.
    const look = { ...PROJECT_THEMES.contrast, marker: '#0a0b0c' }
    const rows = (replaceLook?: ReplaceLook) => {
      const { context, calls } = recordingContext()
      renderOverlay(context, { project, space: spaceOf(project, true, FRAME_ID), region, zoom: 1, theme: look, rowMarks: true, replaceLook, layer: FRAME_ID })
      const line = calls.filter(({ name, strokeStyle, fillStyle }) => (name === 'stroke' ? strokeStyle : name === 'fill' && fillStyle) === look.marker)
      return { fills: calls.filter(({ name }) => name === 'fill' || name === 'fillRect').map(({ fillStyle }) => fillStyle), line: [...new Set(line.map(({ globalAlpha }) => globalAlpha))] }
    }
    const lit = (color: string) => brighten(color, CURRENT_ROW_BRIGHTNESS)
    const [plain, dimmed, preview] = [rows(), rows(lookOf(project)), rows(lookOf(project, { hex: NEW }))]
    expect([plain.fills.includes(lit(OLD)), plain.fills.includes(lit(OTHER)), plain.line]).toEqual([true, true, [1]])
    expect([dimmed.fills.includes(lit(OLD)), dimmed.fills.includes(lit(OTHER)), dimmed.line]).toEqual([true, false, [0.3]])
    expect([preview.fills.includes(lit(OLD)), preview.fills.includes(lit(NEW)), preview.fills.includes(lit(OTHER))]).toEqual([false, true, false])
  })
})

describe('the outline round the beads that would change (ticket 1473)', () => {
  it('goes once round each joined group and each hole, `bead-outline` inside the edge and `canvas` inside that', () => {
    const ring = { 0: { 0: OLD, 1: OLD, 2: OLD }, 1: { 0: OLD, 2: OLD }, 2: { 0: OLD, 1: OLD, 2: OLD } }
    const project = sample({ frame: ring })
    const found = lines(project, lookOf(project, undefined, false)).filter(({ color }) => color === theme.outline || color === theme.canvas)
    expect(found.map(({ color }) => color)).toEqual([theme.outline, theme.canvas])
    // Half a bead's gap in, then the middle of a 2px line, then of the 1px one inside it.
    expect(found.map(({ loops }) => loops)).toEqual([[[1.5, 1.5, 58.5, 58.5], [18.5, 18.5, 41.5, 41.5]], [[3, 3, 57, 57], [17, 17, 43, 43]]])
  })

  it('parts beads that touch at a corner alone, and stays as wide on the screen until it would cover a small bead', () => {
    const project = sample({ frame: { 0: { 0: OLD }, 1: { 1: OLD } } })
    const outer = (zoom: number) => lines(project, lookOf(project), zoom).find(({ color }) => color === theme.outline)!.loops
    expect(outer(1)).toEqual([[1.5, 1.5, 18.5, 18.5], [21.5, 21.5, 38.5, 38.5]])
    expect(outer(2)[0]).toEqual([1, 1, 19, 19])
    expect(outer(0.1)[0]![0]).toBeLessThan(3)
  })

  it('stops the Canvas beads’ at the sheets that lie over them', () => {
    const project = sample()
    const { context, named } = recordingContext()
    const sheet = { x: -40, y: -40, width: 140, height: 140 }
    renderOverlay(context, { project, space: spaceOf(project, true, FRAME_ID), region, zoom: 1, theme, replaceLook: lookOf(project), covered: [sheet], layer: 'canvas' })
    expect(named('rect').map(({ args }) => args)).toContainEqual([-40, -40, 140, 140])
    expect(named('clip')[0]!.args).toEqual(['evenodd'])
  })

  it.each(['src/styles/design-values.css', 'docs/design/system/components/bundle.css'])('has the values of the ReplaceColor card in %s', (path) => {
    const css = readFileSync(resolve(__dirname, '../..', path), 'utf8')
    const value = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]
    expect([value('--replace-dim-opacity'), value('--replace-dim-row-mark'), value('--replace-outline-width'), value('--replace-outline-case')]).toEqual([`${REPLACE_DIM.opacity}`, `${REPLACE_DIM.rowMark}`, `${REPLACE_DIM.outlinePx}px`, `${REPLACE_DIM.casePx}px`])
  })
})
