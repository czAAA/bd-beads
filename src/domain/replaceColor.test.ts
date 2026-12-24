// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { BeadMap } from './canvas'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { addedColorId, projectPalette } from './palette'
import { setPalette } from './paletteEdits'
import type { FrameLayer, Project } from './project'
import { replaceColor } from './replaceColor'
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
