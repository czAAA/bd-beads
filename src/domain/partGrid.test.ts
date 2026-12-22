// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FRAME_ID, frameIdIn } from '../testUtils/frameId'
import { colorAt } from './canvas'
import { changeFrame, type FrameChange } from './changeFrame'
import { createProject } from './createProject'
import { partGridOf } from './customSelection'
import { paintCells } from './drawing'
import { frameLayoutOf, type FrameSettings } from './frameShape'
import { withFrameSheet } from './frameSheet'
import type { GridPosition } from './grid'
import { beadsOfLayer, frameOf } from './layerRecord'
import { layerSheet, onLayer } from './layers'
import { rotateFrame, rotateLayerSelection } from './rotate'
import { motifOf } from './shelf'
import { copyLayerSelection, pasteLostCount, pasteOnLayer, selectionBetween, selectionCells, type Selection } from './selection'
import type { PartGrid } from './partGrid'
import type { Project } from './project'
import type { Technique, TechniqueSettings } from './weave'

const RED = '#ff0000'
const BLUE = '#0000ff'

function open(): Project {
  const made = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  return withFrameSheet(made, undefined, { frame: frameIdIn(made) })
}

function changed(project: Project, change: FrameChange): Project {
  const result = changeFrame(project, change, frameIdIn(project))
  if (result.kind !== 'changed') throw new Error(result.kind)
  return result.project
}

const settings = { topWidth: 6, topRows: 6, fringeStyle: 'straight', fringeLength: 9, pair: true } as const

function earring(technique: Technique = 'brick', techniqueSettings?: TechniqueSettings, given: FrameSettings = settings): Project {
  return changed(open(), { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 }, weave: { technique, ...(techniqueSettings ? { techniqueSettings } : {}) } } })
}

const sheetOf = (project: Project) => layerSheet(project, FRAME_ID)

/** The part of one section: an earring's top is 2 × its index, its fringe the next. */
function part(project: Project, section: number): PartGrid {
  return partGridOf(sheetOf(project), (section + 1) * 10_000)!
}

/** A Selection of a part from one of its own cells to another, as a drag marks it out. */
function select(project: Project, section: number, from: GridPosition, to: GridPosition): Selection {
  const { base } = part(project, section)
  return selectionBetween({ row: from.row, column: from.column + base }, { row: to.row, column: to.column + base }, FRAME_ID)
}

/** A cell of a part as a Paste is aimed at it. */
const aim = (project: Project, section: number, { row, column }: GridPosition) => ({ row, column: column + part(project, section).base, layer: FRAME_ID })

const paint = (project: Project, names: GridPosition[], color: string) => onLayer(project, FRAME_ID, (sheet) => paintCells(sheet, names, color))

/** A part's colors by its own cells. */
const colors = (project: Project, section: number) =>
  Object.fromEntries(part(project, section).cells.flatMap(({ name, cell }) => {
    const color = colorAt(beadsOfLayer(project, FRAME_ID)!, name.row, name.column)
    return color ? [[`${cell.row},${cell.column}`, color]] : []
  }))

const cellsOf = (project: Project, selection: Selection) => selectionCells(sheetOf(project), selection, () => true)

const everyTechnique: [string, Technique, TechniqueSettings?][] = [['brick', 'brick'], ['2-drop brick', 'brick', { brickDrop: 2 }], ['loom', 'loom'], ['peyote', 'peyote']]

describe('a Fringe earring\'s part grids (ticket 1370)', () => {
  it.each(everyTechnique)('give every bead of a %s top and its fringe one cell of its own', (_name, technique, held) => {
    for (const rows of [3, 6, 14]) {
      const project = earring(technique, held, { ...settings, topRows: rows })
      const parts = [0, 1, 2, 3].map((section) => part(project, section))
      for (const each of parts) expect(new Set(each.cells.map(({ cell }) => `${cell.row},${cell.column}`)).size).toBe(each.cells.length)
      expect(parts.reduce((count, each) => count + each.cells.length, 0)).toBe(frameLayoutOf(frameOf(project)!)!.positions.length)
    }
  })

  it('count a straight fringe as a strand a column and its beads rows', () => {
    const project = earring('brick', { brickDrop: 2 })
    const strands = cellsOf(project, select(project, 1, { row: 0, column: 0 }, { row: 1, column: 2 }))
    expect(strands).toHaveLength(6)
    expect(new Set(strands.map(({ row }) => row)).size).toBe(2)
    expect(new Set(strands.map(({ column }) => column))).toEqual(new Set([0, 1, 2]))
  })

  it('hold only their own part\'s beads however far the drag goes', () => {
    const project = earring()
    for (const section of [0, 1, 2, 3]) {
      const all = cellsOf(project, select(project, section, { row: -50, column: -50 }, { row: 50, column: 50 }))
      expect(all).toHaveLength(part(project, section).cells.length)
    }
  })

  it.each([0, 1])('paste part %i bead for bead onto the same part of the other earring', (section) => {
    const made = earring()
    const names = part(made, section).cells.filter((_cell, index) => index % 2 === 0).map(({ name }) => name)
    const project = paint(made, names, RED)
    const block = copyLayerSelection(project, select(project, section, { row: -50, column: -50 }, { row: 50, column: 50 }))!
    const [first] = Object.keys(colors(project, section)).map((key) => key.split(',').map(Number)).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
    const at = aim(project, section + 2, { row: first![0]!, column: first![1]! })
    expect(pasteLostCount(project, block, at)).toEqual({ count: 0, loss: 'shape' })
    expect(colors(pasteOnLayer(project, block, at), section + 2)).toEqual(colors(project, section))
  })

  it.each(everyTechnique)('hold a %s diamond top and the strands round it, each point on the part whose bead is nearest (ticket 1433)', (_name, technique, held) => {
    const project = earring(technique, held, { topWidth: 9, topRows: 5, topShape: 'diamond', fringeStyle: 'v', fringeLength: 20, pair: true })
    const parts = sheetOf(project).geometry.parts!
    for (const section of [0, 1, 2, 3]) {
      const { base, cells } = part(project, section)
      expect(new Set(cells.map(({ cell }) => `${cell.row},${cell.column}`)).size).toBe(cells.length)
      expect(cells.filter(({ name }) => {
        const { box } = sheetOf(project).geometry.place(name)!
        return parts.at({ x: box.x + box.width / 2, y: box.y + box.height / 2 }).base !== base
      })).toEqual([])
    }
  })

  it.each(everyTechnique)('hold a %s Long diamond and its tail, a row and column a bead (ticket 1435)', (_name, technique, held) => {
    const project = earring(technique, held, { topWidth: 15, topRows: 5, bodyRows: 8, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 30, tailLength: 8, pair: true })
    const parts = sheetOf(project).geometry.parts!
    for (const section of [0, 1, 2, 3]) {
      const { base, cells } = part(project, section)
      expect(new Set(cells.map(({ cell }) => `${cell.row},${cell.column}`)).size).toBe(cells.length)
      expect(cells.filter(({ name }) => {
        const { box } = sheetOf(project).geometry.place(name)!
        return parts.at({ x: box.x + box.width / 2, y: box.y + box.height / 2 }).base !== base
      })).toEqual([])
    }
  })

  it.each(everyTechnique)('hold a %s arrowhead top and the strands under its base, a row and column a bead (ticket 1434)', (_name, technique, held) => {
    for (const lowerRows of [1, 2]) {
      const project = earring(technique, held, { topWidth: 15, topRows: 5, lowerRows, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 20, pair: true })
      const parts = sheetOf(project).geometry.parts!
      for (const section of [0, 1, 2, 3]) {
        const { base, cells } = part(project, section)
        expect(new Set(cells.map(({ cell }) => `${cell.row},${cell.column}`)).size).toBe(cells.length)
        expect(cells.filter(({ name }) => {
          const { box } = sheetOf(project).geometry.place(name)!
          return parts.at({ x: box.x + box.width / 2, y: box.y + box.height / 2 }).base !== base
        })).toEqual([])
      }
    }
  })

  it.each(everyTechnique)('paste a block of an outer strand of a %s diamond onto the middle ones, row for row (ticket 1433)', (_name, technique, held) => {
    const made = earring(technique, held, { topWidth: 9, topRows: 5, topShape: 'diamond', fringeStyle: 'v', fringeLength: 40 })
    const row = Math.min(...part(made, 1).cells.filter(({ cell }) => cell.column === 4).map(({ cell }) => cell.row))
    const project = paint(made, [row, row + 2].map((each) => part(made, 1).nameAt({ row: each, column: 0 })!), BLUE)
    const block = copyLayerSelection(project, select(project, 1, { row, column: 0 }, { row: row + 2, column: 0 }))!
    const pasted = pasteOnLayer(project, block, aim(project, 1, { row, column: 4 }))
    expect(colors(pasted, 1)).toEqual({ [`${row},0`]: BLUE, [`${row + 2},0`]: BLUE, [`${row},4`]: BLUE, [`${row + 2},4`]: BLUE })
  })

  it.each([['brick', 0, 1], ['brick', 1, 0], ['loom', 0, 1], ['loom', 1, 2]] as const)('take nothing on a %s earring from part %i onto part %i, of another Technique or bead direction', (technique, from, onto) => {
    const made = earring(technique)
    const project = paint(made, part(made, from).cells.map(({ name }) => name), RED)
    const block = copyLayerSelection(project, select(project, from, { row: -50, column: -50 }, { row: 50, column: 50 }))!
    const at = aim(project, onto, { row: 0, column: 0 })
    expect(pasteLostCount(project, block, at)).toEqual({ count: 0, loss: 'kind' })
    expect(beadsOfLayer(pasteOnLayer(project, block, at), FRAME_ID)).toEqual(beadsOfLayer(project, FRAME_ID))
  })

  it('turn a part\'s Selection on its own grid', () => {
    const made = earring()
    const { nameAt } = part(made, 1)
    const project = paint(made, [nameAt({ row: 0, column: 0 })!, nameAt({ row: 0, column: 1 })!], BLUE)
    const turned = rotateLayerSelection(project, select(project, 1, { row: 0, column: 0 }, { row: 1, column: 1 }))
    expect(colors(turned.project, 1)).toEqual({ '0,1': BLUE, '1,1': BLUE })
    expect(turned.dropped).toBe(0)
  })

  it('give a part\'s beads and Selection back after four turns, those turned off the part included (spec 1374)', () => {
    const made = earring()
    const { nameAt } = part(made, 1)
    const project = paint(made, [0, 1, 2].map((row) => nameAt({ row, column: 0 })!), BLUE)
    const selection = select(project, 1, { row: 0, column: 0 }, { row: 4, column: 0 })
    let turned = rotateLayerSelection(project, selection)
    for (let turn = 1; turn < 4; turn += 1) turned = rotateLayerSelection(turned.project, turned.selection, { run: turned.run })
    expect(colors(turned.project, 1)).toEqual(colors(project, 1))
    expect(turned.selection).toEqual(selection)
  })

  it('turn with the Frame, their beads still in the same cells', () => {
    const project = earring()
    const turned = rotateFrame(project, FRAME_ID)!
    for (const section of [0, 1, 2, 3]) expect(part(turned, section).cells).toEqual(part(project, section).cells)
    // A turned fringe's beads lie across, so a block copied upright is turned to lie as it was seen: not onto them.
    expect(part(turned, 1).kind).toEqual({ technique: 'loom', direction: 'across' })
  })

  it('land a copy of several parts by where its beads lay, as before', () => {
    const made = earring()
    const project = paint(made, [...part(made, 0).cells, ...part(made, 1).cells].map(({ name }) => name), RED)
    const { rows, columns } = frameOf(project)!
    const block = copyLayerSelection(project, { top: 0, left: 0, rows, columns, layer: FRAME_ID })!
    expect(block.kind).toBeUndefined()
    const pasted = pasteOnLayer(project, block, { row: block.anchor.row, column: block.anchor.column, layer: FRAME_ID })
    expect(beadsOfLayer(pasted, FRAME_ID)).toEqual(beadsOfLayer(project, FRAME_ID))
  })

  it('make a Motif of a fringe in its plain grid, not the top\'s Technique', () => {
    const made = earring()
    const project = paint(made, part(made, 1).cells.map(({ name }) => name), RED)
    const block = copyLayerSelection(project, select(project, 1, { row: 0, column: 0 }, { row: 3, column: 3 }))!
    expect(motifOf(project, FRAME_ID, block, { id: 'm', name: 'M', addedAt: 1 }).technique).toBe('loom')
  })
})
