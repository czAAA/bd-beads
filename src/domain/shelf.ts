import { colorCatalogOf, readBeadCopy, beadCopy, type Bead } from './beads'
import { normalizeHex } from './color'
import { nearestColor } from './imageColors'
import { beadIdOfLayer, beadOfLayer, heldWeave } from './layerRecord'
import type { Layer } from './grid'
import { addUsedColor, paletteColors, type PaletteCode, type PaletteCodes, type PaletteIds } from './palette'
import type { Project } from './project'
import { normalizeProjectName } from './projectName'
import { copyLayerSelection, frameSelectionArea, type CopiedBlock } from './selection'
import { SIZE_GATE_BEADS } from './openingLimits'
import { fromFirstLine, staggerOf } from './stagger'
import type { FrameRef } from './grid'
import { shapingSettings, TECHNIQUES, isTechnique, type Technique, type TechniqueSettings } from './weave'

// The Shelf (spec 1284): the Motifs kept on this device, outside every Project and its Undo. Its sections are read from
// each Motif's Technique; the list's order is each section's order.

/** The most Motifs one Technique's section holds. */
export const MOTIFS_PER_TECHNIQUE = 10
/** The most beads one Motif holds. */
export const MAX_MOTIF_BEADS = 40_000
/** The most positions the box round a Motif's beads may hold: it is laid out whole, to paste and to draw. */
const MAX_MOTIF_AREA = 4_000_000

/** One bead of a Motif, in its layer's own rows and columns: its first row (brick stitch) or column (peyote) is taken as
 * an unshifted one (spec 1374), in a Motif saved before that was so as well. */
interface MotifCell {
  row: number
  column: number
  color: string
}

/** What a Motif takes on the device, in bytes: its stored JSON (ticket 1319). */
export const motifBytes = (motif: Motif): number => JSON.stringify(motif).length

/** Beads saved from a Selection to paste into any Project, whatever its Weave (see the glossary's Motif). */
export interface Motif {
  id: string
  name: string
  technique: Technique
  /** The values of the Technique settings that shape its grid (Drop), by id. */
  gridSettings: TechniqueSettings
  /** The Bead it was drawn in, as the layer held it: named on its tag, never pasted. */
  beadId: string
  bead?: Bead
  /** The Color catalog of that Bead: a paste into the same one keeps every code. */
  colorCatalog?: string
  /** The drawn beads, trimmed to the box round them, in reading order; the rest are holes. */
  cells: MotifCell[]
  /** The catalog code of each color that has one, by hex. */
  codes: PaletteCodes
  addedAt: number
}

export type Shelf = readonly Motif[]

/** Why Add to Shelf takes nothing. */
export type ShelfRefusal = 'empty' | 'too-big' | 'full'

/** Whether a Technique's section holds as many Motifs as it may. */
export function sectionFull(shelf: Shelf, technique: Technique): boolean {
  return shelf.filter((motif) => motif.technique === technique).length >= MOTIFS_PER_TECHNIQUE
}

/** What a Motif keeps of a layer besides its beads: the Technique, the grid settings, the Bead and its catalog, and the
 * codes of the colors used. */
function motifHead(project: Project, layer: Layer, used: ReadonlySet<string>): Omit<Motif, 'id' | 'name' | 'cells' | 'addedAt'> {
  const weave = heldWeave(project, layer) ?? heldWeave(project, 'canvas')
  const beadId = beadIdOfLayer(project, layer)
  const bead = beadOfLayer(project, layer).bead
  const catalog = colorCatalogOf(beadId)
  return {
    technique: weave.technique,
    gridSettings: shapingSettings(weave),
    beadId,
    ...(bead ? { bead: beadCopy(bead) } : {}),
    ...(catalog ? { colorCatalog: catalog } : {}),
    codes: Object.fromEntries(Object.entries(project.paletteCodes ?? {}).filter(([hex]) => used.has(hex))),
  }
}

/** The Motif of a copied block (Copy's own capture) on a layer of a Project. */
export function motifOf(project: Project, layer: Layer, block: CopiedBlock, made: { id: string; name: string; addedAt: number }): Motif {
  const head = motifHead(project, layer, new Set(block.colors.flatMap((line) => line.flatMap((color) => color ?? []))))
  // A fringe's cells are a plain grid's, not its Frame's Technique's (ticket 1370).
  const woven = block.kind && block.kind.technique !== head.technique ? { technique: block.kind.technique, gridSettings: {} } : {}
  const { technique, gridSettings } = { ...head, ...woven }
  return { ...made, ...head, ...woven, cells: fromFirstLine(block, { technique, techniqueSettings: gridSettings }) }
}

/** Whether a Motif holds more beads, or spreads further, than the Shelf takes. */
function tooBig(motif: Pick<Motif, 'cells'>): boolean {
  const { rows, columns } = motifSize(motif)
  return motif.cells.length > MAX_MOTIF_BEADS || rows * columns > MAX_MOTIF_AREA
}

/** Whether the Shelf would take a Motif's size: a Motif file may hold a Frame over it (ticket 1309). */
export function motifFitsShelf(motif: Pick<Motif, 'cells'>): boolean {
  return !tooBig(motif)
}

/** The Motif a whole Frame makes, as Copy captures it (ticket 1309): beads, Technique, grid settings, Bead, catalog and
 * codes; the Frame's shape, turn and Row progress are left behind. None for a Frame with no bead. */
export function frameMotif(project: Project, ref: FrameRef, made: { id: string; name: string; addedAt: number }): Motif | undefined {
  const area = frameSelectionArea(project, ref)
  const selection = area && { top: area.row, left: area.column, rows: area.rows, columns: area.columns, layer: ref }
  const block = selection && copyLayerSelection(project, selection)
  return block && block.colors.some((line) => line.some(Boolean)) ? motifOf(project, ref, block, made) : undefined
}

/** A Motif's size in beads: the box round them. */
export function motifSize(motif: Pick<Motif, 'cells'>): { rows: number; columns: number } {
  let rows = 0
  let columns = 0
  for (const cell of motif.cells) {
    rows = Math.max(rows, cell.row + 1)
    columns = Math.max(columns, cell.column + 1)
  }
  return { rows, columns }
}

/** A Motif as the block Paste mode stamps, anchored on its first bead as a Copy is. */
export function motifBlock(motif: Motif): CopiedBlock {
  const { rows, columns } = motifSize(motif)
  const colors: (string | null)[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => null))
  for (const { row, column, color } of motif.cells) colors[row]![column] = color
  const first = motif.cells[0]!
  const stagger = staggerOf({ technique: motif.technique, techniqueSettings: motif.gridSettings })
  return { rows, columns, colors, anchor: { row: first.row, column: first.column }, onGrid: true, ...(stagger ? { stagger: { ...stagger, start: 0 } } : {}) }
}

/** The first "Motif N" no Motif has. */
export function freeMotifName(shelf: Shelf, nameOf: (number: number) => string): string {
  const taken = new Set(shelf.map((motif) => motif.name))
  let number = 1
  while (taken.has(nameOf(number))) number += 1
  return nameOf(number)
}

/** The Shelf with a Motif added at its section's end, or why not. */
export function addMotif(shelf: Shelf, motif: Motif): { shelf: Shelf; refused?: ShelfRefusal } {
  if (motif.cells.length === 0) return { shelf, refused: 'empty' }
  if (tooBig(motif)) return { shelf, refused: 'too-big' }
  if (sectionFull(shelf, motif.technique)) return { shelf, refused: 'full' }
  return { shelf: [...shelf, motif] }
}

/** The Shelf with a Motif renamed; a name that leaves nothing keeps the old one. */
export function renameMotif(shelf: Shelf, id: string, name: string): Shelf {
  const kept = normalizeProjectName(name)
  return kept ? shelf.map((motif) => (motif.id === id ? { ...motif, name: kept } : motif)) : shelf
}

/** The Shelf with a Motif moved to place `to` of its Technique's section; the other sections stay where they are. */
export function moveMotif(shelf: Shelf, id: string, to: number): Shelf {
  const moved = shelf.find((motif) => motif.id === id)
  if (!moved) return shelf
  const section = shelf.filter((motif) => motif.technique === moved.technique)
  const from = section.indexOf(moved)
  const at = Math.max(0, Math.min(section.length - 1, to))
  if (at === from) return shelf
  section.splice(from, 1)
  section.splice(at, 0, moved)
  let next = 0
  return shelf.map((motif) => (motif.technique === moved.technique ? section[next++]! : motif))
}

/** The Shelf without a Motif (Delete). */
export function removeMotif(shelf: Shelf, id: string): Shelf {
  return shelf.filter((motif) => motif.id !== id)
}

/** The Shelf with a deleted Motif back at its place in the whole list (Delete's Undo). */
export function restoreMotif(shelf: Shelf, motif: Motif, at: number): Shelf {
  if (shelf.some((other) => other.id === motif.id)) return shelf
  return [...shelf.slice(0, at), motif, ...shelf.slice(at)]
}

/** The Shelf's sections, the open layer's Technique first, then the rest as Techniques are listed; empty ones left out. */
export function shelfSections(shelf: Shelf, open?: Technique): { technique: Technique; motifs: Motif[] }[] {
  const order = open ? [open, ...TECHNIQUES.filter((technique) => technique !== open)] : TECHNIQUES
  return order.flatMap((technique) => {
    const motifs = shelf.filter((motif) => motif.technique === technique)
    return motifs.length > 0 ? [{ technique, motifs }] : []
  })
}

/** What makes two Motifs the same one: their beads, Weave, Bead and codes, never their name, id or date. */
function contentKey({ technique, gridSettings, beadId, cells, codes }: Motif): string {
  const sorted = (record: object) => Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify([technique, sorted(gridSettings), beadId, cells.map(({ row, column, color }) => [row, column, color]), sorted(codes)])
}

export type ShelfImport = 'mine' | 'imported' | 'merge'

/** What this device's Shelf becomes when a file brings one, the Motifs that didn't fit under the cap, and those a merge
 * skipped as already held. */
export function mergeShelves(current: Shelf, incoming: Shelf, mode: ShelfImport, newId: () => string = () => crypto.randomUUID()): { shelf: Shelf; leftOut: Motif[]; skipped: Motif[] } {
  if (mode === 'mine') return { shelf: current, leftOut: [], skipped: [] }
  let shelf: Shelf = mode === 'imported' ? [] : current
  const held = new Set(shelf.map(contentKey))
  const leftOut: Motif[] = []
  const skipped: Motif[] = []
  for (const motif of incoming) {
    const key = contentKey(motif)
    if (mode === 'merge' && held.has(key)) {
      skipped.push(motif)
      continue
    }
    const added = shelf.some((other) => other.id === motif.id) ? { ...motif, id: newId() } : motif
    const next = addMotif(shelf, added)
    if (next.refused) leftOut.push(motif)
    else held.add(key)
    shelf = next.shelf
  }
  return { shelf, leftOut, skipped }
}

const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < MAX_MOTIF_AREA

function readCells(stored: unknown, most: number): MotifCell[] {
  if (!Array.isArray(stored) || stored.length > most) return []
  return stored.flatMap((cell: Partial<MotifCell> | null) => {
    const color = typeof cell?.color === 'string' ? normalizeHex(cell.color) : undefined
    return color && isIndex(cell?.row) && isIndex(cell?.column) ? [{ row: cell.row, column: cell.column, color }] : []
  })
}

function readCodes(stored: unknown): PaletteCodes {
  if (typeof stored !== 'object' || stored === null) return {}
  const codes = Object.entries(stored as Record<string, Partial<PaletteCode> | null>)
  return Object.fromEntries(codes.flatMap(([hex, code]) => (typeof code?.catalog === 'string' && typeof code.code === 'string' ? [[hex, { catalog: code.catalog, code: code.code }]] : [])))
}

/** A stored or imported Motif, its name trimmed and cut (left empty for `readShelf` to name); nothing for one this
 * build can't use. */
function readMotif(stored: unknown, whole: boolean): Motif | undefined {
  const motif = stored as Partial<Motif> | null
  if (typeof motif !== 'object' || motif === null) return undefined
  const { id, technique, beadId, colorCatalog, addedAt } = motif
  const cells = readCells(motif.cells, whole ? SIZE_GATE_BEADS : MAX_MOTIF_BEADS)
  if (typeof id !== 'string' || typeof beadId !== 'string' || !isTechnique(technique) || cells.length === 0 || (!whole && tooBig({ cells }))) return undefined
  const settings = Object.entries(motif.gridSettings ?? {}).filter((entry): entry is [string, number] => Number.isFinite(entry[1]))
  const bead = readBeadCopy(motif.bead)
  return {
    id,
    name: typeof motif.name === 'string' ? normalizeProjectName(motif.name) : '',
    technique,
    gridSettings: Object.fromEntries(settings),
    beadId,
    ...(bead ? { bead } : {}),
    ...(typeof colorCatalog === 'string' ? { colorCatalog } : {}),
    cells,
    codes: readCodes(motif.codes),
    addedAt: typeof addedAt === 'number' && Number.isFinite(addedAt) ? addedAt : 0,
  }
}

/** The Motifs a stored value or a file holds, unusable ones dropped; one with no name is "Motif N" once `named`. A Motif
 * file reads `whole`: one over the Shelf's caps stays, for "as Project" (ticket 1309). */
export function readShelf(stored: unknown, whole = false): Motif[] {
  return Array.isArray(stored) ? stored.flatMap((motif) => readMotif(motif, whole) ?? []) : []
}

/** The Motifs with each nameless one called "Motif N". */
export function withMotifNames(motifs: Shelf, nameOf: (number: number) => string): Motif[] {
  const named: Motif[] = motifs.filter((motif) => motif.name)
  return motifs.map((motif) => {
    if (motif.name) return motif
    const next = { ...motif, name: freeMotifName(named, nameOf) }
    named.push(next)
    return next
  })
}

/** A catalog's swatches, as a paste into another catalog picks the closest of them. */
export interface TargetCatalog {
  id: string
  swatches: readonly { hex: string; code: string }[]
}

/** The Palette a Motif's paste leaves, the hex each of its colors is painted in, and the codes swapped for the closest
 * of the layer's catalog (`target`; none for a Bead with no catalog, which keeps every color). */
export function motifColors(
  project: Pick<Project, 'palette' | 'paletteCodes'>,
  motif: Motif,
  target: TargetCatalog | undefined,
): { ids: PaletteIds; codes: PaletteCodes; painted: ReadonlyMap<string, string>; swaps: { from: string; to: string }[] } {
  let ids = project.palette
  let codes: PaletteCodes = {}
  const painted = new Map<string, string>()
  const swaps: { from: string; to: string }[] = []
  for (const color of new Set(motif.cells.map((cell) => cell.color))) {
    let hex = color
    let code: PaletteCode | undefined = motif.codes[color]
    if (target && code && target.id !== motif.colorCatalog && code.catalog !== target.id) {
      const closest = nearestColor(target.swatches.map((swatch) => swatch.hex), color)
      const swatch = target.swatches.find((each) => each.hex === closest)
      if (swatch) {
        swaps.push({ from: code.code, to: swatch.code })
        hex = swatch.hex
        code = { catalog: target.id, code: swatch.code }
      }
    }
    const held = { ...project.paletteCodes, ...codes }
    const joined = addUsedColor(ids, hex, held, code)
    ids = joined.ids
    codes = { ...codes, ...joined.codes }
    const swatch = paletteColors(ids, { ...project.paletteCodes, ...codes }).find((each) => each.id === joined.colorId)
    painted.set(color, swatch?.hex ?? hex)
  }
  return { ids, codes, painted, swaps }
}

/** A block with its colors painted as `painted` says. */
export function recolored(block: CopiedBlock, painted: ReadonlyMap<string, string>): CopiedBlock {
  if ([...painted].every(([from, to]) => from === to)) return block
  return { ...block, colors: block.colors.map((line) => line.map((color) => color && (painted.get(color) ?? color))) }
}
