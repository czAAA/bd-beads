// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { BeadMap } from './canvas'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { addedColorId, projectPalette } from './palette'
import { setPalette } from './paletteEdits'
import type { FrameLayer, Project } from './project'
import { beadsOfColors, colorsInScope, replacementShown, replaceColors, type NewColor, type ReplaceScope } from './replaceColor'
import { moveToRow, rowProgressOf } from './rowProgress'
import { frameIdIn } from '../testUtils/frameId'

const SKETCH = '#123456'
const TEAL = '#008080'
const DB200 = { catalog: 'delica', code: 'DB200' }

/** A Project whose Palette is SKETCH and TEAL, the Canvas, its Frame and the Folded beads holding these. */
function project(canvas: BeadMap, frame: BeadMap = {}, folded?: BeadMap): Project {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 6, height: 6, unit: 'beads' } })
  const made = changeFrame(base, { make: { row: 0, column: 0, rows: 2, columns: 2 } }, frameIdIn(base))
  if (made.kind !== 'changed') throw new Error('no Frame')
  const [first, sheet] = made.project.layers as [Project['layers'][0], FrameLayer]
  const painted: Project = { ...made.project, layers: [{ ...first, beads: canvas }, { ...sheet, beads: frame, ...(folded ? { folded } : {}) }] }
  return setPalette(painted, [addedColorId(SKETCH), addedColorId(TEAL)])
}

/** One color replaced, its new hex beside the rest. */
function replaceColor(project: Project, before: Project, from: string, to: NewColor, scope: ReplaceScope) {
  const made = replaceColors(project, before, new Map([[from, to]]), scope)
  return { ...made, hex: made.worn.get(from) }
}

const beads = (of: Project) => of.layers.map((layer) => ('folded' in layer && layer.folded ? [layer.beads, layer.folded] : [layer.beads]))

describe('replaceColor over the whole Project (ticket 1470)', () => {
  const before = project({ 4: { 4: SKETCH, 5: TEAL } }, { 0: { 0: SKETCH } }, { 3: { 0: SKETCH } })

  it('gives every bead of the color the new one: the Canvas, the Frames, their Folded beads', () => {
    const { project: after, hex } = replaceColor(before, before, SKETCH, { hex: '#ABCDEF' }, 'project')
    expect(hex).toBe('#abcdef')
    expect(beads(after)).toEqual([[{ 4: { 4: '#abcdef', 5: TEAL } }], [{ 0: { 0: '#abcdef' } }, { 3: { 0: '#abcdef' } }]])
  })

  it('takes the old color out of the Palette, and the new one joins with its code and a letter the old one did not free', () => {
    const { project: after } = replaceColor(before, before, SKETCH, { hex: '#abcdef', code: DB200 }, 'project')
    expect(projectPalette(after).colors.map(({ hex, code }) => [hex, code])).toEqual([[TEAL, undefined], ['#abcdef', 'DB200']])
    expect(before.paletteLetters).toEqual({ [SKETCH]: 'A', [TEAL]: 'B' })
    expect(after.paletteLetters).toEqual({ [TEAL]: 'B', '#abcdef': 'C' })
  })

  it('makes one of the two when the Palette holds the new color, which keeps its letter and place', () => {
    const { project: after } = replaceColor(before, before, SKETCH, { hex: TEAL }, 'project')
    expect(after.palette).toEqual([addedColorId(TEAL)])
    expect(after.paletteLetters).toEqual({ [TEAL]: 'B' })
    expect(after.layers[0].beads).toEqual({ 4: { 4: TEAL, 5: TEAL } })
  })

  it('recolors only the beads it began with, so a color tried on the way takes none with it', () => {
    const merged = replaceColor(before, before, SKETCH, { hex: TEAL }, 'project').project
    const { project: after } = replaceColor(merged, before, SKETCH, { hex: '#abcdef' }, 'project')
    expect(after.layers[0].beads).toEqual({ 4: { 4: '#abcdef', 5: TEAL } })
    expect(after.paletteLetters).toEqual({ [TEAL]: 'B', '#abcdef': 'C' })
  })

  it('puts beads, Palette, codes and letters back when the old color is chosen', () => {
    const coded = setPalette(before, before.palette, { [SKETCH]: { catalog: 'delica', code: 'DB10' } })
    const tried = replaceColor(coded, coded, SKETCH, { hex: '#abcdef', code: DB200 }, 'project').project
    const { project: back, hex } = replaceColor(tried, coded, SKETCH, { hex: SKETCH }, 'project')
    expect(hex).toBe(SKETCH)
    expect(beads(back)).toEqual(beads(coded))
    expect(back.palette).toEqual(coded.palette)
    expect(back.paletteCodes).toEqual(coded.paletteCodes)
    expect(back.paletteLetters).toEqual(coded.paletteLetters)
  })

  it('offers the colors it began with and the new one', () => {
    const { offered } = replaceColor(before, before, SKETCH, { hex: '#abcdef' }, 'project')
    expect(offered.colors.map((color) => color.hex)).toEqual([SKETCH, TEAL, '#abcdef'])
  })

  it('changes rows marked done and leaves Row progress as it is', () => {
    const woven = moveToRow(before, 1, frameIdIn(before))
    const { project: after } = replaceColor(woven, woven, SKETCH, { hex: '#abcdef' }, 'project')
    expect(after.layers[1]!.beads).toEqual({ 0: { 0: '#abcdef' } })
    expect(rowProgressOf(after, frameIdIn(before))).toEqual(rowProgressOf(woven, frameIdIn(before)))
  })

  it('changes only the swatch when no bead is painted in it', () => {
    const empty = project({ 4: { 5: TEAL } })
    const { project: after } = replaceColor(empty, empty, SKETCH, { hex: '#abcdef' }, 'project')
    expect(beads(after)).toEqual(beads(empty))
    expect(after.palette).toEqual([addedColorId(TEAL), addedColorId('#abcdef')])
  })
})

describe('replaceColors in a smaller scope (ticket 1471)', () => {
  // Far below the Frame, whose sheet covers the Canvas round it.
  const before = project({ 40: { 3: SKETCH, 4: SKETCH, 5: TEAL } }, { 0: { 0: SKETCH, 1: TEAL } }, { 3: { 0: SKETCH } })
  const frame = { frame: frameIdIn(before) }

  it('changes one Frame and its Folded beads, and the old color stays in the Palette', () => {
    const { project: after } = replaceColor(before, before, SKETCH, { hex: '#abcdef', code: DB200 }, frame)
    expect(beads(after)).toEqual([beads(before)[0], [{ 0: { 0: '#abcdef', 1: TEAL } }, { 3: { 0: '#abcdef' } }]])
    expect(after.palette).toEqual([addedColorId(SKETCH), addedColorId(TEAL), addedColorId('#abcdef')])
    expect(after.paletteCodes?.['#abcdef']).toEqual(DB200)
    expect(after.paletteLetters).toEqual({ [SKETCH]: 'A', [TEAL]: 'B', '#abcdef': 'C' })
  })

  it('keeps an old color no bead uses any more', () => {
    const alone = project({}, { 0: { 0: SKETCH } })
    expect(replaceColor(alone, alone, SKETCH, { hex: TEAL }, { frame: frameIdIn(alone) }).project.palette).toEqual(alone.palette)
  })

  it('changes the selected beads alone, each color to its own, and leaves empty positions empty', () => {
    const selection = { top: 40, left: 4, rows: 2, columns: 2 }
    const { project: after, worn } = replaceColors(before, before, new Map([[SKETCH, { hex: TEAL }], [TEAL, { hex: '#abcdef' }]]), { selection })
    expect(beads(after)).toEqual([[{ 40: { 3: SKETCH, 4: TEAL, 5: '#abcdef' } }], beads(before)[1]])
    expect([...worn]).toEqual([[SKETCH, TEAL], [TEAL, '#abcdef']])
  })

  it("changes only a Piece's own beads, not the rest of its box", () => {
    const selection = { top: 40, left: 3, rows: 1, columns: 3, cells: [{ row: 40, column: 3 }, { row: 40, column: 5 }] }
    const { project: after } = replaceColor(before, before, SKETCH, { hex: '#abcdef' }, { selection })
    expect(after.layers[0].beads).toEqual({ 40: { 3: '#abcdef', 4: SKETCH, 5: TEAL } })
  })

  it("leaves a Frame's Folded beads to the Frame when it is selected", () => {
    const selection = { top: 0, left: 0, rows: 2, columns: 2, layer: frame.frame }
    const { project: after } = replaceColor(before, before, SKETCH, { hex: '#abcdef' }, { selection })
    expect(beads(after)).toEqual([beads(before)[0], [{ 0: { 0: '#abcdef', 1: TEAL } }, { 3: { 0: SKETCH } }]])
  })

  it('counts the colors a scope holds, most used first', () => {
    expect(colorsInScope(before, 'project')).toEqual([{ hex: SKETCH, count: 4 }, { hex: TEAL, count: 2 }])
    expect(colorsInScope(before, frame)).toEqual([{ hex: SKETCH, count: 2 }, { hex: TEAL, count: 1 }])
    expect(colorsInScope(before, { selection: { top: 40, left: 5, rows: 1, columns: 1 } })).toEqual([{ hex: TEAL, count: 1 }])
  })
})

describe('what is shown before a color is chosen (ticket 1473)', () => {
  const before = project({ 40: { 3: SKETCH, 4: SKETCH, 5: TEAL } }, { 0: { 0: SKETCH, 1: TEAL } }, { 3: { 0: SKETCH } })
  const [canvas, frame] = [before.layers[0].id, frameIdIn(before)]
  const sketch = new Set([SKETCH])

  it('lists the beads a press would change, layer by layer, and no other of their color', () => {
    expect([...beadsOfColors(before, sketch, 'project')]).toEqual([[canvas, { 40: { 3: SKETCH, 4: SKETCH } }], [frame, { 0: { 0: SKETCH } }]])
    expect([...beadsOfColors(before, sketch, { frame })]).toEqual([[canvas, {}], [frame, { 0: { 0: SKETCH } }]])
    expect([...beadsOfColors(before, new Set([SKETCH, TEAL]), { selection: { top: 40, left: 4, rows: 1, columns: 9 } })]).toEqual([[canvas, { 40: { 4: SKETCH, 5: TEAL } }], [frame, {}]])
  })

  it('tells the color and the letter a press gives, a shade off where the Palette holds that color under another code', () => {
    const coded = setPalette(before, [...before.palette, addedColorId('#abcdef')], { ...before.paletteCodes, '#abcdef': DB200 })
    for (const to of [{ hex: TEAL }, { hex: '#fedcba' }, { hex: '#abcdef', code: { catalog: 'delica', code: 'DB201' } }]) {
      const pressed = replaceColors(coded, coded, new Map([[SKETCH, to]]), 'project')
      const hex = pressed.worn.get(SKETCH)!
      expect(replacementShown(coded, new Map([[SKETCH, to]]), SKETCH)).toEqual({ hex, letter: pressed.letters[hex] })
    }
  })
})
