import { colorCatalogOf, findBead, readBeadCopy, beadCopy, type Bead } from './beads'
import { normalizeHex } from './color'
import { nearestColor } from './imageColors'
import { beadIdOfLayer, beadOfLayer, heldWeave, openLayerOf } from './layerRecord'
import type { Layer } from './grid'
import { motifFrameOf, readMotifFrame, type MotifFrame } from './motifFrame'
import { addUsedColor, paletteColors, type PaletteCode, type PaletteCodes, type PaletteIds } from './palette'
import type { Project } from './project'
import { normalizeProjectName } from './projectName'
import { copyLayerSelection, frameSelectionArea, type CopiedBlock } from './selection'
import { SIZE_GATE_BEADS } from './openingLimits'
import { fromFirstLine, staggerOf } from './stagger'
import type { FrameRef } from './grid'
import { shapingSettings, TECHNIQUES, isTechnique, type Technique, type TechniqueSettings, type Weave } from './weave'

// Kept on this device, outside every Project and its Undo. The list's order is each section's order.

export const MOTIFS_PER_TECHNIQUE = 10
export const MAX_MOTIF_BEADS = 40_000
/** Positions in the box round a Motif's beads: it is laid out whole, to paste and to draw. */
const MAX_MOTIF_AREA = 4_000_000

/** In its layer's own rows and columns: its first row (brick stitch) or column (peyote) is taken as an unshifted
 * one. */
interface MotifCell {
  row: number
  column: number
  color: string
}

/** Of its stored JSON. */
export const motifBytes = (motif: Motif): number => JSON.stringify(motif).length

export interface Motif {
  id: string
  name: string
  technique: Technique
  /** The Technique settings that shape its grid (Drop), by id. */
  gridSettings: TechniqueSettings
  /** As the layer held it: named on its tag, never pasted. */
  beadId: string
  bead?: Bead
  /** A paste into the same one keeps every code. */
  colorCatalog?: string
  /** Trimmed to the box round them, in reading order; the rest are holes. */
  cells: MotifCell[]
  codes: PaletteCodes
  /** Only on one captured from a whole Frame. A paste stamps `cells` and never reads it. */
  frame?: MotifFrame
  addedAt: number
}

export type Shelf = readonly Motif[]

export type ShelfRefusal = 'empty' | 'too-big' | 'full'

export function sectionFull(shelf: Shelf, technique: Technique): boolean {
  return shelf.filter((motif) => motif.technique === technique).length >= MOTIFS_PER_TECHNIQUE
}

/** The Canvas's for a Frame the Project lacks. */
export const weaveUnder = (project: Project, layer: Layer): Weave => heldWeave(project, layer) ?? heldWeave(project, 'canvas')

/** All but its beads. */
function motifHead(project: Project, layer: Layer, used: ReadonlySet<string>): Omit<Motif, 'id' | 'name' | 'cells' | 'addedAt'> {
  const weave = weaveUnder(project, layer)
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

/** `block` is Copy's own capture. */
export function motifOf(project: Project, layer: Layer, block: CopiedBlock, made: { id: string; name: string; addedAt: number }): Motif {
  const head = motifHead(project, layer, new Set(block.colors.flatMap((line) => line.flatMap((color) => color ?? []))))
  // A fringe's cells are a plain grid's, not its Frame's Technique's.
  const woven = block.kind && block.kind.technique !== head.technique ? { technique: block.kind.technique, gridSettings: {} } : {}
  const { technique, gridSettings } = { ...head, ...woven }
  return { ...made, ...head, ...woven, cells: fromFirstLine(block, { technique, techniqueSettings: gridSettings }) }
}

/** More beads, or spread further, than the Shelf takes. */
function tooBig(motif: Pick<Motif, 'cells'>): boolean {
  const { rows, columns } = motifSize(motif)
  return motif.cells.length > MAX_MOTIF_BEADS || rows * columns > MAX_MOTIF_AREA
}

/** A Motif file may hold a Frame over the size. */
export function motifFitsShelf(motif: Pick<Motif, 'cells'>): boolean {
  return !tooBig(motif)
}

export type PlaceBlock = 'too-big' | 'weave'

/** Why its beads can't be offered for the open layer as they are; none when it is woven alike, in the same Bead. */
export function motifPlaceBlock(project: Project, motif: Motif): PlaceBlock | undefined {
  if (tooBig(motif)) return 'too-big'
  const layer = openLayerOf(project)
  const weave = weaveUnder(project, layer)
  const mine = shapingSettings({ technique: motif.technique, techniqueSettings: motif.gridSettings })
  const theirs = shapingSettings(weave)
  const alike = weave.technique === motif.technique && Object.keys(mine).every((id) => mine[id] === theirs[id])
  // An older Motif may name its Bead by an id since replaced.
  const beadId = findBead(motif.beadId)?.id ?? motif.beadId
  return alike && beadIdOfLayer(project, layer) === beadId ? undefined : 'weave'
}

/** Its beads as Copy captures them, and the Frame itself to lay again; Row progress is left behind. None for a Frame
 * with no bead. */
export function frameMotif(project: Project, ref: FrameRef, made: { id: string; name: string; addedAt: number }): Motif | undefined {
  const area = frameSelectionArea(project, ref)
  const selection = area && { top: area.row, left: area.column, rows: area.rows, columns: area.columns, layer: ref }
  const block = selection && copyLayerSelection(project, selection)
  if (!block || !block.colors.some((line) => line.some(Boolean))) return undefined
  const frame = motifFrameOf(project, ref)
  return { ...motifOf(project, ref, block, made), ...(frame ? { frame } : {}) }
}

export function motifSize(motif: Pick<Motif, 'cells'>): { rows: number; columns: number } {
  let rows = 0
  let columns = 0
  for (const cell of motif.cells) {
    rows = Math.max(rows, cell.row + 1)
    columns = Math.max(columns, cell.column + 1)
  }
  return { rows, columns }
}

/** Anchored on its first bead as a Copy is. */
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

export function addMotif(shelf: Shelf, motif: Motif): { shelf: Shelf; refused?: ShelfRefusal } {
  if (motif.cells.length === 0) return { shelf, refused: 'empty' }
  if (tooBig(motif)) return { shelf, refused: 'too-big' }
  if (sectionFull(shelf, motif.technique)) return { shelf, refused: 'full' }
  return { shelf: [...shelf, motif] }
}

/** A name that leaves nothing keeps the old one. */
export function renameMotif(shelf: Shelf, id: string, name: string): Shelf {
  const kept = normalizeProjectName(name)
  return kept ? shelf.map((motif) => (motif.id === id ? { ...motif, name: kept } : motif)) : shelf
}

/** To place `to` of its Technique's section; the other sections stay where they are. */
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

export function removeMotif(shelf: Shelf, id: string): Shelf {
  return shelf.filter((motif) => motif.id !== id)
}

/** `at` is its place in the whole list. */
export function restoreMotif(shelf: Shelf, motif: Motif, at: number): Shelf {
  if (shelf.some((other) => other.id === motif.id)) return shelf
  return [...shelf.slice(0, at), motif, ...shelf.slice(at)]
}

/** The open layer's Technique first, then the rest as Techniques are listed; empty ones left out. */
export function shelfSections(shelf: Shelf, open?: Technique): { technique: Technique; motifs: Motif[] }[] {
  const order = open ? [open, ...TECHNIQUES.filter((technique) => technique !== open)] : TECHNIQUES
  return order.flatMap((technique) => {
    const motifs = shelf.filter((motif) => motif.technique === technique)
    return motifs.length > 0 ? [{ technique, motifs }] : []
  })
}

/** What makes two Motifs the same one: never their name, id or date. */
function contentKey({ technique, gridSettings, beadId, cells, codes, frame }: Motif): string {
  const sorted = (record: object) => Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify([technique, sorted(gridSettings), beadId, cells.map(({ row, column, color }) => [row, column, color]), sorted(codes), frame && { ...frame, name: undefined }])
}

/** The first of each, whatever its name. */
export function distinctMotifs(motifs: Shelf): Motif[] {
  const seen = new Set<string>()
  return motifs.filter((motif) => {
    const key = contentKey(motif)
    return !seen.has(key) && seen.add(key)
  })
}

export type ShelfImport = 'mine' | 'imported' | 'merge'

/** With the Motifs that didn't fit under the cap, and those a merge skipped as already held. */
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

/** Its name trimmed and cut (left empty for `readShelf` to name); nothing for one this build can't use. */
function readMotif(stored: unknown, whole: boolean): Motif | undefined {
  const motif = stored as Partial<Motif> | null
  if (typeof motif !== 'object' || motif === null) return undefined
  const { id, technique, beadId, colorCatalog, addedAt } = motif
  const cells = readCells(motif.cells, whole ? SIZE_GATE_BEADS : MAX_MOTIF_BEADS)
  if (typeof id !== 'string' || typeof beadId !== 'string' || !isTechnique(technique) || cells.length === 0 || (!whole && tooBig({ cells }))) return undefined
  const settings = Object.entries(motif.gridSettings ?? {}).filter((entry): entry is [string, number] => Number.isFinite(entry[1]))
  const bead = readBeadCopy(motif.bead)
  const frame = readMotifFrame(motif.frame)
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
    ...(frame ? { frame } : {}),
    addedAt: typeof addedAt === 'number' && Number.isFinite(addedAt) ? addedAt : 0,
  }
}

/** Unusable ones are dropped; nameless ones are left for `withMotifNames`. A Motif file reads `whole`: one over the
 * Shelf's caps stays, for "as Project". */
export function readShelf(stored: unknown, whole = false): Motif[] {
  return Array.isArray(stored) ? stored.flatMap((motif) => readMotif(motif, whole) ?? []) : []
}

/** "Motif N" for each nameless one. */
export function withMotifNames(motifs: Shelf, nameOf: (number: number) => string): Motif[] {
  const named: Motif[] = motifs.filter((motif) => motif.name)
  return motifs.map((motif) => {
    if (motif.name) return motif
    const next = { ...motif, name: freeMotifName(named, nameOf) }
    named.push(next)
    return next
  })
}

/** A paste from another catalog picks the closest of its swatches. */
export interface TargetCatalog {
  id: string
  swatches: readonly { hex: string; code: string }[]
}

/** The Palette after the paste, the hex each of its colors is painted in, and the codes swapped for the closest of
 * `target` (none for a Bead with no catalog, which keeps every color). */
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

export function recolored(block: CopiedBlock, painted: ReadonlyMap<string, string>): CopiedBlock {
  if ([...painted].every(([from, to]) => from === to)) return block
  return { ...block, colors: block.colors.map((line) => line.map((color) => color && (painted.get(color) ?? color))) }
}
