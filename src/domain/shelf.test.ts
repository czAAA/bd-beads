// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { parseProjectsFile, serializeLibrary, serializeProject } from './projectFile'
import {
  addMotif,
  freeMotifName,
  MAX_MOTIF_BEADS,
  mergeShelves,
  motifBlock,
  motifColors,
  motifPlaceBlock,
  moveMotif,
  readShelf,
  renameMotif,
  restoreMotif,
  shelfSections,
  withMotifNames,
  type Motif,
} from './shelf'

const RED = '#e63746'

function motif(id: string, extra: Partial<Motif> = {}): Motif {
  return { id, name: id, technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 1, color: RED }, { row: 1, column: 0, color: RED }], codes: {}, addedAt: 1, ...extra }
}

/** A section's worth of different Motifs. */
const full = Array.from({ length: 10 }, (_each, at) => motif(`m${at}`, { cells: [{ row: 0, column: at, color: RED }] }))

describe('the Shelf (spec 1284)', () => {
  it('takes 10 Motifs a Technique and 40,000 beads a Motif, and refuses the rest with why', () => {
    expect(addMotif(full, motif('more')).refused).toBe('full')
    expect(addMotif(full, motif('other', { technique: 'peyote' })).refused).toBeUndefined()
    const cells = Array.from({ length: MAX_MOTIF_BEADS + 1 }, (_each, column) => ({ row: 0, column, color: RED }))
    expect(addMotif([], motif('big', { cells })).refused).toBe('too-big')
    expect(addMotif([], motif('bare', { cells: [] })).refused).toBe('empty')
    const spread = motif('spread', { cells: [{ row: 0, column: 0, color: RED }, { row: 99_999, column: 99_999, color: RED }] })
    expect(addMotif([], spread).refused).toBe('too-big')
    expect(readShelf([spread])).toEqual([])
  })

  it('stamps a block with its holes, anchored on the first bead and never turned', () => {
    expect(motifBlock(motif('a'))).toEqual({ rows: 2, columns: 2, colors: [[null, RED], [RED, null]], anchor: { row: 0, column: 1 }, onGrid: true })
  })

  it('names a new Motif with the first free number, and keeps the old name over an empty one, cut to 40 characters', () => {
    const nameOf = (number: number) => `Motif ${number}`
    expect(freeMotifName([motif('a', { name: 'Motif 1' }), motif('b', { name: 'Motif 3' })], nameOf)).toBe('Motif 2')
    expect(renameMotif([motif('a')], 'a', '   ')[0]!.name).toBe('a')
    expect(renameMotif([motif('a')], 'a', `  ${'x'.repeat(50)} `)[0]!.name).toBe('x'.repeat(40))
  })

  it('moves a Motif within its own section only', () => {
    const shelf = [motif('a'), motif('p', { technique: 'peyote' }), motif('b')]
    expect(moveMotif(shelf, 'b', 0).map((each) => each.id)).toEqual(['b', 'p', 'a'])
    expect(moveMotif(shelf, 'a', -1)).toBe(shelf)
    expect(restoreMotif([motif('b')], motif('a'), 0).map((each) => each.id)).toEqual(['a', 'b'])
  })

  it('puts the open layer’s Technique first', () => {
    const shelf = [motif('a'), motif('p', { technique: 'peyote' })]
    expect(shelfSections(shelf, 'peyote').map((section) => section.technique)).toEqual(['peyote', 'loom'])
  })

  it('merges by skipping identical Motifs and listing those over the cap', () => {
    const copy = { ...full[0]!, id: 'copy', name: 'another name', addedAt: 9 }
    const merged = mergeShelves(full, [copy, motif('new')], 'merge')
    expect(merged.shelf).toEqual(full)
    expect(merged.leftOut.map((each) => each.id)).toEqual(['new'])
    expect(mergeShelves(full, [motif('new')], 'imported').shelf.map((each) => each.id)).toEqual(['new'])
    expect(mergeShelves(full, [motif('new')], 'mine').shelf).toEqual(full)
  })

  it('reads only usable Motifs, trimming names and numbering the nameless', () => {
    const read = readShelf([motif('a', { name: '  Rose  ' }), motif('b', { name: ' ' }), { id: 'junk' }, motif('c', { technique: 'knot' as never }), null])
    expect(withMotifNames(read, (number) => `Motif ${number}`).map((each) => each.name)).toEqual(['Rose', 'Motif 1'])
  })
})

describe('a Motif’s colors on paste (spec 1284)', () => {
  const coded = motif('a', { colorCatalog: 'miyuki-delica', codes: { '#101010': { catalog: 'miyuki-delica', code: 'DB10' } }, cells: [{ row: 0, column: 0, color: '#101010' }] })
  const target = { id: 'toho', swatches: [{ hex: '#111111', code: '49' }, { hex: '#fefefe', code: '41' }] }
  const empty = { palette: [] as string[], paletteCodes: {} }

  it('keeps the exact code in the same Color catalog', () => {
    const made = motifColors(empty, coded, { ...target, id: 'miyuki-delica' })
    expect(made.swaps).toEqual([])
    expect(made.codes).toEqual({ '#101010': { catalog: 'miyuki-delica', code: 'DB10' } })
    expect(made.ids).toHaveLength(1)
  })

  it('takes the closest color of another catalog and says the swap', () => {
    const made = motifColors(empty, coded, target)
    expect(made.swaps).toEqual([{ from: 'DB10', to: '49' }])
    expect(made.painted.get('#101010')).toBe('#111111')
    expect(made.codes).toEqual({ '#111111': { catalog: 'toho', code: '49' } })
  })
})

describe('the Shelf in a Project file (spec 1284)', () => {
  const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })

  it('travels in a library file, and only there', () => {
    expect(parseProjectsFile(serializeLibrary([project], [], {}, [motif('a')])).shelf).toEqual([motif('a')])
    expect(parseProjectsFile(serializeProject(project)).shelf).toEqual([])
  })

  it('is absent from a file without one, as an older build’s', () => {
    expect(serializeLibrary([project])).not.toContain('"shelf"')
    expect(parseProjectsFile(serializeLibrary([project])).shelf).toEqual([])
  })
})

describe('motifPlaceBlock (ticket 1465)', () => {
  const canvas = (drop: number) => createProject({ technique: 'peyote', techniqueSettings: { peyoteDrop: drop }, beadId: 'toho-cube-1.5mm' })
  const peyote = (extra: Partial<Motif> = {}) => motif('p', { technique: 'peyote', gridSettings: { peyoteDrop: 2 }, ...extra })

  it('lets a Motif woven as the open layer be placed, and none of another Drop, Technique or Bead', () => {
    expect(motifPlaceBlock(canvas(2), peyote())).toBeUndefined()
    expect(motifPlaceBlock(canvas(1), peyote())).toBe('weave')
    expect(motifPlaceBlock(canvas(1), peyote({ gridSettings: {} }))).toBeUndefined()
    expect(motifPlaceBlock(canvas(2), motif('loom'))).toBe('weave')
    expect(motifPlaceBlock(canvas(2), peyote({ beadId: 'toho/round/11-0' }))).toBe('weave')
  })

  it('refuses one over the Shelf’s size', () => {
    const cells = Array.from({ length: MAX_MOTIF_BEADS + 1 }, (_each, column) => ({ row: 0, column, color: RED }))
    expect(motifPlaceBlock(canvas(2), peyote({ cells }))).toBe('too-big')
  })
})
