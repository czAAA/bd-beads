import { BACKGROUND_POSITIONS } from './background'
import { hasBeads, knownBounds, sortedKeys, type BeadMap, type FrameSheet } from './canvas'
import { knownRowColors } from './layerBeads'
import { knownBeadCount } from './openingLimits'
import { isFrameShape, type QuarterTurns } from './frameShape'
import { liftFlatWeave, renamedBrickBlock, renamedBrickBlocks, type FlatProject, type FlatWeave, type SavedProject } from './flatWeave'
import type { FrameLayer, Grid, Project } from './project'
import { storedPalette } from './palette'
import type { GridProject, LayeredProject, StoredLayer } from './storedProject'
import { roundedMm } from './table'
import { settingsOffDefault, type Weave } from './weave'

/** A per-Project color table plus, per row with a bead, its first column and runs of table indexes (ADR 0009). Not
 * indexes into the Palette: a bead may hold any hex. */
export interface EncodedBeads {
  /** In the order the beads first use them. */
  colors: string[]
  /** Per row with a bead, keyed by row: `"<first column>:<runs>"`, runs as color-table indexes (`"3"`, `"3x40"`; 0
   * is a gap). */
  rows: Record<string, string>
}

/** Beads count from the Frame's first row and column. The Frame shape is stored as `kind`, the name it had before
 * ADR 0079, so every build reads it alike. */
type EncodedFrame = Omit<FrameSheet, 'beads' | 'folded' | 'shape'> & FlatWeave & { kind?: unknown; encodedBeads: EncodedBeads; encodedFolded?: EncodedBeads }

/** File versions 4 to 11 and library version 4, before layers. Each layer's settings are a map from file version 11;
 * before, its Brick block was flat. Read only. */
export type EncodedFlatProject = Omit<FlatProject, 'beads' | 'frame'> & FlatWeave & { encodedBeads: EncodedBeads; frame?: EncodedFrame }

/** File version 13, library version 6. A Frame keeps its own angle and centre on the table (file 15, library 7);
 * since file 18 (library 10) a quarter turn and `centreMm`, in mm from the Canvas's origin. The Canvas's
 * `orientation` is a quarter turn. */
export type EncodedLayer = Omit<StoredLayer, 'beads' | 'folded' | 'quarterTurns'> & { encodedBeads: EncodedBeads; encodedFolded?: EncodedBeads }

/** File version 13, library version 6. `backgroundPositions` is how many backgrounds the list their positions are in
 * held; since file version 16 (library 8) the Palette is in sections (ADR 0103). */
export type EncodedProject = Omit<Project, 'layers' | 'palette' | 'paletteCodes'> & Pick<LayeredProject, 'backgroundPositions' | 'lettersByLayer' | 'progressByDrop'> & ReturnType<typeof storedPalette> & { layers: EncodedLayer[] }

/** Before the Canvas: `columns` × `rows` cells as row-major runs (ADR 0009). Read only. */
interface EncodedCells {
  colors: string[]
  runs: string
}
export type EncodedGridProject = Omit<GridProject, 'grid'> & { cells: EncodedCells }

/** Real colors start at 1, so `colors` holds no placeholder for "nothing". */
const EMPTY_INDEX = 0

const RUN_SEPARATOR = ','
/** Between a run's index and its length; absent for a run of one bead, the common case on a busy row. */
const LENGTH_MARKER = 'x'
const START_SEPARATOR = ':'

/** From the row's first column, undefined for a gap: what its stored string is made of once the color table numbers
 * the colors. */
interface RowRuns {
  first: number
  colors: (string | undefined)[]
  lengths: number[]
}

/** Kept per row object: an edit replaces only the rows it changes, so a save after it reads those rows alone and not
 * every bead of a huge layer. */
const rowRunsCache = new WeakMap<Record<number, string>, RowRuns>()

function rowRunsOf(cells: Record<number, string>): RowRuns {
  const known = rowRunsCache.get(cells)
  if (known) return known
  const colors: (string | undefined)[] = []
  const lengths: number[] = []
  const columns = sortedKeys(cells)
  let next = columns[0] ?? 0
  for (const column of columns) {
    if (column > next) {
      colors.push(undefined)
      lengths.push(column - next)
    }
    const color = cells[column]!
    if (lengths.length > 0 && colors[colors.length - 1] === color) lengths[lengths.length - 1]! += 1
    else {
      colors.push(color)
      lengths.push(1)
    }
    next = column + 1
  }
  const runs = { first: columns[0] ?? 0, colors, lengths }
  rowRunsCache.set(cells, runs)
  return runs
}

function encodeBeads(beads: BeadMap): EncodedBeads {
  const colors: string[] = []
  const slotByColor = new Map<string, number>()
  const rows: Record<string, string> = {}

  /** One-based, since EMPTY_INDEX has claimed zero. */
  function slotFor(color: string): number {
    const known = slotByColor.get(color)
    if (known !== undefined) {
      return known
    }
    colors.push(color)
    const slot = colors.length
    slotByColor.set(color, slot)
    return slot
  }

  for (const row of sortedKeys(beads)) {
    const cells = beads[row]!
    const runs = rowRunsOf(cells)
    if (runs.lengths.length === 0) continue
    const parts: string[] = []
    runs.colors.forEach((color, at) => {
      const index = color === undefined ? EMPTY_INDEX : slotFor(color)
      const length = runs.lengths[at]!
      parts.push(length === 1 ? String(index) : `${index}${LENGTH_MARKER}${length}`)
    })
    rows[String(row)] = `${runs.first}${START_SEPARATOR}${parts.join(RUN_SEPARATOR)}`
  }

  return { colors, rows }
}

/** In order. A run that is not a number reads as empty. */
function expandRuns(runs: string): number[] {
  const indexes: number[] = []
  if (runs === '') {
    return indexes
  }
  for (const run of runs.split(RUN_SEPARATOR)) {
    const marker = run.indexOf(LENGTH_MARKER)
    const index = Number(marker === -1 ? run : run.slice(0, marker))
    const length = marker === -1 ? 1 : Number(run.slice(marker + 1))
    for (let repeat = 0; repeat < length; repeat += 1) {
      indexes.push(Number.isFinite(index) ? index : EMPTY_INDEX)
    }
  }
  return indexes
}

/** Its beads by column, the runs a save writes them from again, and the colors in the order `Object.values` lists
 * them (columns from 0 up first, then the negative ones). */
function decodeRow(entry: string, colors: readonly string[]): { cells: Record<number, string>; runs: RowRuns; inOrder: string[] } | undefined {
  const split = entry.indexOf(START_SEPARATOR)
  let column = Number(entry.slice(0, split))
  const text = entry.slice(split + 1)
  const cells: Record<number, string> = {}
  const runs: RowRuns = { first: 0, colors: [], lengths: [] }
  const ahead: string[] = []
  const behind: string[] = []
  let gap = 0
  let found = false
  for (const run of text === '' ? [] : text.split(RUN_SEPARATOR)) {
    const marker = run.indexOf(LENGTH_MARKER)
    const index = Number(marker === -1 ? run : run.slice(0, marker))
    const length = marker === -1 ? 1 : Number(run.slice(marker + 1))
    // As expandRuns reads it: a run covers as many positions as a loop up to its length makes.
    const covers = length > 0 ? Math.ceil(length) : 0
    const color = Number.isFinite(index) && index !== EMPTY_INDEX ? colors[index - 1] : undefined
    if (color === undefined || covers === 0) {
      if (found) gap += covers
      column += covers
      continue
    }
    if (!found) runs.first = column
    if (gap > 0) {
      runs.colors.push(undefined)
      runs.lengths.push(gap)
      gap = 0
    }
    if (runs.colors.length > 0 && runs.colors[runs.colors.length - 1] === color) runs.lengths[runs.lengths.length - 1]! += covers
    else {
      runs.colors.push(color)
      runs.lengths.push(covers)
    }
    for (let at = column; at < column + covers; at += 1) cells[at] = color
    if (column + covers > 0 && !ahead.includes(color)) ahead.push(color)
    if (column < 0 && !behind.includes(color)) behind.push(color)
    found = true
    column += covers
  }
  if (!found) return undefined
  return { cells, runs, inOrder: [...new Set([...ahead, ...behind])] }
}

/** What it reads on the way is kept, so a huge layer just opened is not walked again for it. @internal Its test
 * reads a layer's encoding back; the app reads it through `decodeProject`. */
export function decodeBeads({ colors, rows }: EncodedBeads): BeadMap {
  const beads: BeadMap = {}
  let count = 0
  let box: { top: number; bottom: number; left: number; right: number } | undefined
  for (const [rowKey, entry] of Object.entries(rows)) {
    const decoded = decodeRow(entry, colors)
    if (!decoded) continue
    const row = Number(rowKey)
    beads[row] = decoded.cells
    rowRunsCache.set(decoded.cells, decoded.runs)
    knownRowColors(decoded.cells, decoded.inOrder)
    const width = decoded.runs.lengths.reduce((sum, length) => sum + length, 0)
    count += decoded.runs.lengths.reduce((sum, length, at) => sum + (decoded.runs.colors[at] === undefined ? 0 : length), 0)
    const [left, right] = [decoded.runs.first, decoded.runs.first + width - 1]
    box = box ? { top: Math.min(box.top, row), bottom: Math.max(box.bottom, row), left: Math.min(box.left, left), right: Math.max(box.right, right) } : { top: row, bottom: row, left, right }
  }
  knownBeadCount(beads, count)
  knownBounds(beads, box && { row: box.top, column: box.left, rows: box.bottom - box.top + 1, columns: box.right - box.left + 1 })
  return beads
}

/** Runs that don't add up still yield a usable grid. */
function decodeCells({ colors, runs }: EncodedCells, columns: number, rows: number): Grid {
  const flat = expandRuns(runs).map((index) => (index === EMPTY_INDEX ? null : (colors[index - 1] ?? null)))
  return Array.from({ length: rows }, (_row, row) =>
    Array.from({ length: columns }, (_cell, column) => ({ color: flat[row * columns + column] ?? null })),
  )
}

/** A setting at its default is left out, and the map with it when nothing is left. */
function savedWeave<T extends Weave>({ techniqueSettings, ...layer }: T): Omit<T, 'techniqueSettings'> & Pick<Weave, 'techniqueSettings'> {
  const changed = settingsOffDefault(techniqueSettings)
  return { ...layer, ...(Object.keys(changed).length > 0 ? { techniqueSettings: changed } : {}) }
}

/** A `kind` naming a Frame shape this build knows is its shape; any other (an older file's "rectangular", or a shape
 * added since) is a Frame without one. */
function decodeFrame({ encodedBeads, encodedFolded, kind, ...place }: EncodedFrame): FrameSheet & FlatWeave {
  const folded = encodedFolded && decodeBeads(encodedFolded)
  return { ...place, ...(isFrameShape(kind) ? { shape: kind } : {}), beads: decodeBeads(encodedBeads), ...(folded && hasBeads(folded) ? { folded } : {}) }
}

/** For a file and the library alike. */
export function encodeProject(project: Project): EncodedProject {
  const [{ origin, ...canvas }, ...frames] = project.layers
  // A file's Table has its origin at the Canvas's.
  const centreOf = (frame: FrameLayer) => ({ x: frame.centre.x - (origin?.x ?? 0), y: frame.centre.y - (origin?.y ?? 0) })
  const { palette, paletteCodes, ...rest } = project
  return { ...rest, ...storedPalette(palette, paletteCodes), backgroundPositions: BACKGROUND_POSITIONS, lettersByLayer: true, progressByDrop: true, layers: [encodeLayer(canvas), ...frames.map((frame) => encodeFrame(frame, centreOf(frame)))] }
}

function encodeLayer(layer: Project['layers'][number]): EncodedLayer {
  const { beads, folded, ...rest } = layer as Partial<FrameLayer> & Project['layers'][number]
  return {
    ...savedWeave(rest),
    encodedBeads: encodeBeads(beads),
    ...(folded ? { encodedFolded: encodeBeads(folded) } : {}),
  }
}

/** Its own quarter turn and its centre on the Table in mm (kept to a millionth); `quarterTurns` is read from the
 * angle, so it is not kept. */
function encodeFrame(frame: FrameLayer, centre: { x: number; y: number }): EncodedLayer {
  const { quarterTurns: _turns, centre: _centre, ...rest } = frame as FrameLayer & { quarterTurns?: unknown }
  return { ...encodeLayer(rest as FrameLayer), centreMm: { x: roundedMm(centre.x), y: roundedMm(centre.y) } }
}

/** File versions 13 to 21, library versions 6 to 12; still goes through normalizeProject. A Frame stored before
 * version 15 has its orientation read back as its quarter turns on the Canvas. */
export function decodeProject(encoded: EncodedProject): LayeredProject {
  const [canvas, ...frames] = encoded.layers.map(decodeLayer)
  const earlier = ({ orientation, ...frame }: StoredLayer): StoredLayer => ({ ...frame, ...(typeof orientation === 'number' ? { quarterTurns: (orientation / 90) as QuarterTurns } : {}) })
  return { ...encoded, layers: [canvas!, ...frames.map((frame) => (typeof frame.angle === 'number' ? frame : earlier(frame)))] }
}

function decodeLayer({ encodedBeads, encodedFolded, ...layer }: EncodedLayer): StoredLayer {
  const folded = encodedFolded && decodeBeads(encodedFolded)
  return { ...layer, beads: decodeBeads(encodedBeads), ...(folded && hasBeads(folded) ? { folded } : {}) }
}

/** File version 12, library version 5: as version 13's, each layer's Brick block read as brick stitch's Drop. */
export function decodeVersionTwelveProject(encoded: EncodedProject): LayeredProject {
  const project = decodeProject(encoded)
  return { ...project, layers: project.layers.map(renamedBrickBlock) }
}

/** Flat as before its layers, each Weave's settings a map whose Brick block is read as brick stitch's Drop; still
 * goes through normalizeProject. */
export function decodeVersionElevenProject(encoded: EncodedFlatProject): SavedProject {
  return renamedBrickBlocks(decodedFlat(encoded))
}

/** File versions 4 to 10, and the library: each layer's flat Brick block is read into its settings map as brick
 * stitch's Drop. */
export function decodeFlatProject(encoded: EncodedFlatProject): SavedProject {
  return liftFlatWeave(decodedFlat(encoded))
}

function decodedFlat({ encodedBeads, frame, ...rest }: EncodedFlatProject): SavedProject {
  return { ...rest, beads: decodeBeads(encodedBeads), ...(frame ? { frame: decodeFrame(frame) } : {}) }
}

/** Library version 2, before the Canvas; still goes through normalizeProject, which gives it a Frame the size of its
 * grid. */
export function decodeGridProject({ cells, ...rest }: EncodedGridProject): GridProject {
  return liftFlatWeave({ ...rest, grid: decodeCells(cells, rest.columns, rest.rows) })
}
