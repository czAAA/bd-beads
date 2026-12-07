// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { colorsInFrame } from './canvas'
import { frameById, frameIdOf, framesOf, firstFrameId, heldWeave, layerOf, projectNameOf, beadsOfLayer, withLayer } from './layerRecord'
import { motifFileName, parseProjectsFile, serializeLibrary, serializeMotifs, shelfFileName } from './projectFile'
import { frameMotif, MAX_MOTIF_BEADS, mergeShelves, motifFitsShelf, motifOf, type Motif } from './shelf'
import { motifProject, placedMotif } from './motifProject'
import { copyLayerSelection } from './selection'

// The Motif file (ticket 1309): `openbeads/motif`, an array of Motifs; the exact hex of every bead survives.

const EXACT = '#3a7bd5'
const CODED = '#e63746'

function motif(id: string, extra: Partial<Motif> = {}): Motif {
  return {
    id,
    name: id,
    technique: 'loom',
    gridSettings: {},
    beadId: 'toho-cube-1.5mm',
    cells: [{ row: 0, column: 1, color: EXACT }, { row: 1, column: 0, color: CODED }],
    codes: { [CODED]: { catalog: 'toho', code: '45' } },
    addedAt: 1,
    ...extra,
  }
}

describe('the Motif file', () => {
  it('reads back every Motif cell by cell, with exact hex and codes, and is no library file', () => {
    const motifs = [motif('a'), motif('b', { technique: 'peyote', gridSettings: { peyoteDrop: 2 } })]
    const read = parseProjectsFile(serializeMotifs(motifs))
    expect(read.motifFile).toBe(true)
    expect(read.projects).toEqual([])
    expect(read.shelf).toEqual(motifs)
    expect(parseProjectsFile(serializeLibrary([createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })])).motifFile).toBe(false)
  })

  it('drops a damaged Motif and refuses a file with none', () => {
    const text = JSON.stringify({ kind: 'openbeads/motif', version: 19, motifs: [motif('a'), { id: 'junk' }] })
    expect(parseProjectsFile(text).shelf).toEqual([motif('a')])
    expect(() => parseProjectsFile(JSON.stringify({ kind: 'openbeads/motif', version: 19, motifs: [{ id: 'junk' }] }))).toThrow()
    expect(() => parseProjectsFile(JSON.stringify({ kind: 'openbeads/motif', version: 19 }))).toThrow()
    expect(() => parseProjectsFile(JSON.stringify({ kind: 'openbeads/motif', version: 99, motifs: [motif('a')] }))).toThrow()
  })

  it('keeps a Motif over the Shelf’s caps, which only the Shelf refuses', () => {
    const cells = Array.from({ length: MAX_MOTIF_BEADS + 1 }, (_each, column) => ({ row: 0, column, color: EXACT }))
    const big = motif('big', { cells })
    const read = parseProjectsFile(serializeMotifs([big])).shelf
    expect(read).toHaveLength(1)
    expect(motifFitsShelf(read[0]!)).toBe(false)
    expect(motifFitsShelf(motif('a'))).toBe(true)
    expect(mergeShelves([], read, 'merge').leftOut).toHaveLength(1)
  })

  it('is named for its Motif, and the Shelf’s for the Shelf', () => {
    expect(motifFileName('Daisy')).toBe('daisy.openbeads')
    expect(motifFileName('  ')).toBe('openbeads.openbeads')
    expect(shelfFileName()).toBe('openbeads_shelf.openbeads')
  })
})

describe('a Frame as a Motif', () => {
  it('is captured as Copy does, whatever the Frame’s turn', () => {
    const base = createProject({ name: 'Rose', technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const ref = firstFrameId(base)
    const painted = withLayer(base, ref, { beads: { 0: { 0: EXACT }, 1: { 2: EXACT } } })
    const made = frameMotif(painted, ref, { id: 'f', name: 'Frame Rose', addedAt: 5 })
    expect(made?.cells).toEqual([{ row: 0, column: 0, color: EXACT }, { row: 1, column: 2, color: EXACT }])
    expect(made?.technique).toBe('loom')
    expect(frameMotif(base, ref, { id: 'f', name: 'x', addedAt: 5 })).toBeUndefined()
  })
})

describe('a Motif as a Project', () => {
  it('is one Canvas with the Motif’s exact hex, codes, Bead and settings, and nothing else', () => {
    const made = motifProject(motif('a', { technique: 'peyote', gridSettings: { peyoteDrop: 2 } }), 'Daisy')
    expect(projectNameOf(made)).toBe('Daisy')
    expect(made.layers).toHaveLength(1)
    expect(frameById(made, firstFrameId(made))).toBeUndefined()
    expect(heldWeave(made, 'canvas')).toMatchObject({ technique: 'peyote', techniqueSettings: { peyoteDrop: 2 } })
    expect(layerOf(made, 'canvas').beadId).toBe('toho-cube-1.5mm')
    expect(beadsOfLayer(made, 'canvas')).toEqual({ 0: { 1: EXACT }, 1: { 0: CODED } })
    expect(made.palette).toHaveLength(2)
    expect(made.paletteCodes).toEqual({ [CODED]: { catalog: 'toho', code: '45' } })
    expect(made.referenceImage).toBeUndefined()
  })

  it('round trips a Frame cell by cell through file, Shelf and Project', () => {
    const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const ref = firstFrameId(base)
    const painted = withLayer(base, ref, { beads: { 0: { 1: EXACT }, 1: { 0: CODED, 2: EXACT } } })
    const made = frameMotif(painted, ref, { id: 'f', name: 'Frame', addedAt: 5 })!
    const [read] = parseProjectsFile(serializeMotifs([made])).shelf
    expect(read).toEqual(made)
    const block = copyLayerSelection(painted, { top: 0, left: 0, rows: 2, columns: 3, layer: ref })!
    expect(motifOf(painted, ref, block, { id: 'f', name: 'Frame', addedAt: 5 }).cells).toEqual(read!.cells)
    const project = motifProject(read!, 'Frame')
    expect(colorsInFrame(beadsOfLayer(project, 'canvas'), { row: 0, column: 0, rows: 2, columns: 3 })).toEqual([[null, EXACT, null], [CODED, null, EXACT]])
  })

  it('exports a Frame over the Shelf’s caps and opens it as a Project, cell by cell', () => {
    const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 201, height: 200, unit: 'beads' } })
    const ref = firstFrameId(base)
    const beads = Object.fromEntries(Array.from({ length: 200 }, (_row, row) => [row, Object.fromEntries(Array.from({ length: 201 }, (_column, column) => [column, EXACT]))]))
    const big = frameMotif(withLayer(base, ref, { beads }), ref, { id: 'f', name: 'Frame', addedAt: 5 })!
    expect(big.cells.length).toBeGreaterThan(MAX_MOTIF_BEADS)
    const [read] = parseProjectsFile(serializeMotifs([big])).shelf
    expect(read!.cells).toEqual(big.cells)
    expect(motifFitsShelf(read!)).toBe(false)
    expect(Object.keys(beadsOfLayer(motifProject(read!, 'Frame'), 'canvas'))).toHaveLength(200)
  })
})

describe('placedMotif (Add as frame)', () => {
  const open = () => createProject({ name: 'Mine', technique: 'loom', beadId: 'toho-cube-1.5mm' })

  it('adds the Motif as a new Frame holding its beads in its Technique and Bead, its colors joining the Palette, the Canvas untouched', () => {
    const before = open()
    const ref = frameIdOf({ id: 'added' })
    const result = placedMotif(before, motif('a', { technique: 'peyote', beadId: 'miyuki/delica/11-0' }), { row: 5, column: 5 }, ref)
    expect(result.kind).toBe('changed')
    if (result.kind !== 'changed') return
    const frame = frameById(result.project, ref)!
    expect(framesOf(result.project)).toHaveLength(1)
    expect(frame.technique).toBe('peyote')
    expect(frame.beadId).toBe('miyuki/delica/11-0')
        expect(Object.values(beadsOfLayer(result.project, ref) ?? {}).flatMap((row) => Object.values(row))).toContain(CODED)
    expect(result.project.palette.length).toBeGreaterThan(before.palette.length)
    expect(beadsOfLayer(result.project, 'canvas')).toEqual(beadsOfLayer(before, 'canvas'))
  })
})
