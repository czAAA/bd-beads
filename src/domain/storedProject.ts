import { frameIdOf } from './layerRecord'
import { landedClear } from './frameLanding'
import { framesMet } from './frameSpacing'
import { MARGIN } from './margin'
import { extentMmOf } from './sheets'
import { beadCopy, beadLabel, findBead, readBeadCopy, type Bead } from './beads'
import { BACKGROUND_POSITIONS, readBackground } from './background'
import { beadsFromColors, type FrameSheet } from './canvas'
import { isFrameShape, settingsOf, type QuarterTurns, type ShapedSheet } from './frameShape'
import type { Rotation } from './grid'
import { nearestQuarterTurn, normalizedOrientation } from './canvasOrientation'
import { isSettingsMap, type FlatProject, type FlatWeave, type SavedProject } from './flatWeave'
import { canvasWeave, cellWidthMm, weaveOf } from './layerWeave'
import { readStoredPalette } from './palette'
import { lettersOfPalette, withUsedColors } from './paletteEdits'
import { readMirrorArea, readMirrorSetting, withFittedArea } from './mirror'
import { readReferenceImage } from './referenceImage'
import type { CanvasLayer, FrameLayer, Grid, LayerFields, Project } from './project'
import { readRowProgress, readRowStart, type StoredRowProgress } from './rowProgress'
import { roundedMm, turnedPoint, type TablePoint } from './table'
import { beadCell, describeWeave, isTechnique, withCell, type Technique, type Weave } from './weave'

// Every shape an older app saved becomes today's Project here, so nothing else has to know the old ones.

/** Before the Canvas (ADR 0026). Read by normalizeProject only, which gives it a Frame the size of the grid. */
export type GridProject = Omit<FlatProject, 'beads' | 'frame'> & FlatWeave & { columns: number; rows: number; grid: Grid }

/** From file version 12, before normalizeProject reads it, its id and name possibly missing. A Frame of version 18
 * holds its quarter turn and centre in mm from the Canvas's origin; 15 to 17 its angle and centre in bead widths; an
 * older one quarter turns and Canvas position. */
export type StoredLayer = Omit<LayerFields, 'id'> &
  FlatWeave &
  Partial<Omit<FrameSheet, keyof LayerFields>> & {
    id?: string
    name?: string
    orientation?: number
    /** The first form's Mirror Area on a layer, which the Mirror is read from; its Canvas Axes are dropped. */
    mirrorAxes?: unknown
    mirrorArea?: unknown
    /** File version 15: the angle on the table and the centre there, in the Canvas's bead widths from its origin.
     * Read, never written. */
    angle?: number
    centre?: TablePoint
    /** In mm from the Canvas's origin (file version 18). */
    centreMm?: TablePoint
    /** On the Canvas, before file version 15. */
    row?: number
    column?: number
    /** On the Canvas (file version 18). */
    tableTurn?: number
    /** A count (file version 19), or a way and a count per way. */
    rowProgress?: StoredRowProgress
  }

/** From file version 12, library version 5. */
export interface LayeredProject extends Omit<Project, 'layers' | 'palette' | 'paletteCodes'> {
  layers: StoredLayer[]
  /** In its sections (file version 16), or the flat list of ids an earlier one held. */
  palette: unknown
  /** By hex, its catalog its section's; an earlier one's that of the Bead it was woven in. */
  paletteCodes?: unknown
  /** Nothing reads it now. */
  removedDefaults?: unknown
  /** How many backgrounds the list its positions are in held; absent on an older one, whose positions are in the
   * list of five and move to their nearest kept one. */
  backgroundPositions?: number
  /** Absent on one stored when its layers shared the Frame's Letters switch: its Canvas opens with Letters off, as
   * it never showed any. */
  lettersByLayer?: boolean
  /** Whether a count takes a brick stitch top's block of Drop rows as one pass. Absent on an older one, whose count
   * took each row: it is converted as it is read, so a count is converted once, whatever keeps or copies its stored
   * form (a sealed Project, the closing note, a library file). */
  progressByDrop?: boolean
}

export type StoredProject = LayeredProject | SavedProject | GridProject

function isGridProject(project: StoredProject): project is GridProject {
  return Array.isArray((project as GridProject).grid)
}

/** Rather than the flat fields of an earlier version. */
function isLayered(project: StoredProject): project is LayeredProject {
  return Array.isArray((project as LayeredProject).layers)
}

/** Fields an older app saved: the color-to-bead override, the stored `widthMm`/`heightMm`, the `rotated` boolean
 * before `rotation`, and the Bead shape every layer is now drawn without. */
type ProjectWithLegacyFields = SavedProject & {
  beadShape?: unknown
  columns?: unknown
  rows?: unknown
  grid?: unknown
  colorBeadOverrides?: unknown
  widthMm?: unknown
  heightMm?: unknown
  rotated?: unknown
}

const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270]

/** `rotated` reads as its nearest quarter turn; upright for a Project from before either existed. */
function legacyRotation(project: ProjectWithLegacyFields): Rotation {
  if (typeof project.rotation === 'number' && (ROTATIONS as readonly number[]).includes(project.rotation)) {
    return project.rotation
  }
  return project.rotated ? 90 : 0
}

/** Fills in fields added after a Project was saved, re-clamps the row pointer and drops dead fields, so a Project
 * from storage or a file is safe whatever version wrote it. One saved before its layers opens looking as it did
 * (`layeredOf`). */
export function normalizeProject(stored: StoredProject): Project {
  const layered = isLayered(stored) ? stored : layeredOf(stored)
  const { layers: storedLayers, palette: storedPalette, removedDefaults: _removed, paletteCodes: storedCodes, paletteLetters: storedLetters, mirror: storedMirror, referenceImage: storedReference, backgroundPositions, lettersByLayer, progressByDrop, ...rest } = layered
  const [storedCanvas, ...storedFrames] = storedLayers as [StoredLayer, ...StoredLayer[]]
  // Positions in the list of five are read once, moved to their nearest kept one.
  const earlierBackgrounds = backgroundPositions !== BACKGROUND_POSITIONS
  const canvas = readCanvas(lettersByLayer === true ? storedCanvas : { ...storedCanvas, letters: undefined }, layered.id, earlierBackgrounds)
  const read = storedFrames.map((stored, index) => readFrame(stored, canvas, `${layered.id}:frame${index > 0 ? index + 1 : ''}`, earlierBackgrounds, progressByDrop === true))
  const frames = read.map(({ frame }) => frame)

  // A Palette saved before its sections is sorted into them by the woven layer's Bead, read with its id as stored,
  // before an alias names it anew. A color its beads show and the Palette lacks joins it, so it has a Swatch letter.
  const palettes = readStoredPalette(storedPalette, storedCodes, (storedFrames[0] ?? storedCanvas).beadId)
  const palette = withUsedColors(palettes.ids, { layers: [canvas, ...frames] }, palettes.codes)
  const paletteCodes = palettes.codes

  const mirror = readMirrorSetting(storedMirror, { canvasArea: readMirrorArea(storedCanvas.mirrorArea), framed: frames.length > 0 })
  const referenceImage = readReferenceImage(storedReference)
  const lastEditedFrame = frames.find((frame) => frame.id === rest.lastEditedFrame)?.id
  // An older file's Canvas Area its Mirror does not fit opens grown to a Fitting size: no Message, no Undo.
  const { lastEditedFrame: _stored, ...kept } = rest
  const opened = withFittedArea({
    ...kept,
    ...(lastEditedFrame ? { lastEditedFrame } : {}),
    layers: [canvas, ...frames],
    palette,
    ...(Object.keys(paletteCodes).length > 0 ? { paletteCodes } : {}),
    paletteLetters: lettersOfPalette(palette, storedLetters),
    // An unreadable record opens with Mirror off.
    ...(mirror ? { mirror } : {}),
    ...(referenceImage ? { referenceImage } : {}),
  }).project
  // A Frame that rounding its lean to a quarter turn brought into another's margin, as wide as it was when saved, is
  // nudged to the nearest free place.
  return read.reduce((project, { frame, rounded }) => (rounded && framesMet(project, frameIdOf(frame), { room: MARGIN }).length > 0 ? landedClear(project, frameIdOf(frame)) : project), opened)
}

/** The Canvas from its own fields, its rotation its orientation, the Frame with its Row progress, both with its Bead
 * and Letters. A grid-shaped one gets a Frame the size of its grid that holds its beads, in its Weave. */
function layeredOf(stored: SavedProject | GridProject): LayeredProject {
  const project = (isGridProject(stored)
    ? {
        ...stored,
        beads: {},
        frame: {
          row: 0,
          column: 0,
          columns: stored.columns,
          rows: stored.rows,
          beads: beadsFromColors(stored.grid.map((row) => row.map((cell) => cell.color))),
          technique: stored.technique,
          ...(stored.techniqueSettings ? { techniqueSettings: stored.techniqueSettings } : {}),
        },
      }
    : stored) as ProjectWithLegacyFields
  const {
    colorBeadOverrides: _legacyOverrides,
    widthMm: _legacyWidthMm,
    heightMm: _legacyHeightMm,
    rotated: _legacyRotated,
    columns: _legacyColumns,
    rows: _legacyRows,
    grid: _legacyGrid,
    brickBlock: _brickBlock,
    rotation: _rotation,
    beadShape: _legacyBeadShape,
    name,
    technique,
    techniqueSettings,
    beadId,
    bead,
    beads,
    frame,
    rowProgress,
    letters,
    // Dropped: a Piece has no name since names were removed.
    pieceNames: _pieceNames,
    ...rest
  } = project
  const shared = { beadId, bead, letters }
  const canvas: StoredLayer = { name, technique, techniqueSettings, ...shared, beads: beads ?? {}, orientation: legacyRotation(project) }
  return { ...rest, layers: frame ? [canvas, { ...frame, ...shared, beads: frame.beads ?? {}, rowProgress }] : [canvas] }
}

/** Its name falls back on its Bead's label. Its angle on screen splits into its nearest quarter turn and the Table
 * turn of the rest, so an older Canvas at 23° shows exactly where it was. */
function readCanvas(stored: StoredLayer, projectId: string, earlierBackground: boolean): CanvasLayer {
  const layer = readLayer(stored, `${projectId}:canvas`, readWeave(stored.technique, stored), earlierBackground)
  const name = typeof stored.name === 'string' && stored.name ? stored.name : layer.bead ? beadLabel(layer.bead) : layer.beadId
  const [own, table] = [readOrientation(stored.orientation), readOrientation(stored.tableTurn)]
  const turn = normalizedOrientation(own + table - nearestQuarterTurn(own))
  return { ...layer, name, orientation: nearestQuarterTurn(own), ...(turn ? { tableTurn: turn } : {}) }
}

/** One without a Weave this build knows takes the Canvas's. Version 18 keeps a quarter turn and centre in mm; 15 to
 * 17 an angle and centre in bead widths, older ones quarter turns and Canvas position: each opens where it was, its
 * angle rounded to a quarter turn. */
function readFrame(stored: StoredLayer, canvas: CanvasLayer, fallbackId: string, earlierBackground: boolean, progressByDrop: boolean): { frame: FrameLayer; rounded: boolean } {
  const layer = readLayer(stored, fallbackId, isTechnique(stored.technique) ? readWeave(stored.technique, stored) : weaveOf(canvas), earlierBackground)
  const { rows = 0, columns = 0, folded, name } = stored
  const laid = readFrameShape(stored, weaveOf(layer))
  const seenCanvas = normalizedOrientation(canvas.orientation + (canvas.tableTurn ?? 0))
  // Before file version 15 a Frame kept its quarter turns on the Canvas.
  const earlierTurns = stored.quarterTurns === 1 || stored.quarterTurns === 2 || stored.quarterTurns === 3 ? stored.quarterTurns : 0
  const current = readCentre(stored.centreMm)
  const seenAngle = readOrientation(typeof stored.angle === 'number' ? stored.angle : seenCanvas + 90 * earlierTurns)
  const off = normalizedOrientation(seenAngle - seenCanvas)
  const angle = current ? nearestQuarterTurn(seenAngle) : normalizedOrientation(canvas.orientation + nearestQuarterTurn(off))
  const turns = (angle / 90) as QuarterTurns
  const sheet = { rows, columns, ...laid, ...(turns ? { quarterTurns: turns } : {}) }
  const probe: Project = { id: '', layers: [canvas, { ...layer, ...sheet, angle, centre: { x: 0, y: 0 }, rowProgress: 0 }], palette: [], createdAt: 0, updatedAt: 0 }
  // Kept to a millionth of a mm as a file stores it, so what is opened reads back the same once written.
  const placed = current ? (stored.centreMm as TablePoint) : onTheTable(probe, stored, sheet)
  const centre = { x: roundedMm(placed.x), y: roundedMm(placed.y) }
  const frame: FrameLayer = {
    ...layer,
    rows,
    columns,
    ...(folded ? { folded } : {}),
    ...(typeof name === 'string' && name ? { name } : {}),
    ...laid,
    angle,
    centre,
    rowProgress: 0,
  }
  const shaped: ShapedSheet = { ...withCell(weaveOf(layer), beadCell(layer.bead, layer.technique)), ...laid, ...(turns ? { quarterTurns: turns } : {}), rows, columns }
  const rowProgress = readRowProgress(stored.rowProgress, shaped, nearestQuarterTurn(angle) / 90, progressByDrop)
  const rowStart = rowProgress > 0 ? readRowStart(stored.rowStart, { ...shaped, beads: layer.beads, angle }) : undefined
  return { frame: { ...frame, rowProgress, ...(rowStart ? { rowStart } : {}) }, rounded: !current && off % 90 !== 0 }
}

/** In mm from the Canvas's origin: its saved centre in the Canvas's bead widths, which the Canvas shows turned by
 * its whole angle, turned back by the Table turn; else the middle of the rectangle it covers from its saved Canvas
 * position, turned by the Canvas's quarter turn. */
function onTheTable(probe: Project, stored: StoredLayer, sheet: Pick<FrameSheet, 'rows' | 'columns' | 'shape' | 'settings' | 'quarterTurns'>): TablePoint {
  const [canvas, frame] = probe.layers as [CanvasLayer, FrameLayer]
  const mm = cellWidthMm(probe, 'canvas')
  if (readCentre(stored.centre)) return turnedPoint({ x: stored.centre.x * mm, y: stored.centre.y * mm }, -(canvas.tableTurn ?? 0))
  const weave = describeWeave(canvasWeave(probe))
  const corner = weave.origin({ row: stored.row ?? 0, column: stored.column ?? 0 }, 1, weave.cellAspect)
  const extent = extentMmOf(probe, frameIdOf(frame), sheet, true)
  const [across, down] = (canvas.orientation / 90) % 2 === 1 ? [extent.y, extent.x] : [extent.x, extent.y]
  return turnedPoint({ x: corner.x * mm + across / 2, y: corner.y * mm + down / 2 }, canvas.orientation)
}

function readCentre(stored: unknown): stored is TablePoint {
  const { x, y } = (stored ?? {}) as { x?: unknown; y?: unknown }
  return typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)
}

/** `fallbackId` is for one saved without an id. The Bead copy is its own when readable, else the catalog's of that
 * id through the alias map; a Background is moved from the list of five where `earlierBackground`. */
function readLayer(stored: StoredLayer, fallbackId: string, weave: Weave, earlierBackground: boolean): LayerFields {
  const bead = readBeadCopy(stored.bead) ?? catalogCopy(stored.beadId)
  return {
    id: typeof stored.id === 'string' && stored.id ? stored.id : fallbackId,
    ...weave,
    beadId: bead?.id ?? stored.beadId,
    ...(bead ? { bead } : {}),
    ...withBackgroundRead(stored.background, earlierBackground),
    beads: stored.beads ?? {},
    ...(stored.letters === true ? { letters: true } : {}),
    ...(stored.rowMarks === false ? { rowMarks: false } : {}),
    ...(stored.colorCounts === false ? { colorCounts: false } : {}),
    ...(stored.beadOrder === true ? { beadOrder: true } : {}),
  }
}

/** Left out where unreadable or missing: such a layer shows the device's. */
function withBackgroundRead(stored: unknown, earlier: boolean): Pick<LayerFields, 'background'> {
  const background = readBackground(stored, earlier)
  return background === undefined ? {} : { background }
}

/** In degrees: any angle, or upright for what is no number. */
function readOrientation(stored: unknown): number {
  return typeof stored === 'number' && Number.isFinite(stored) ? normalizedOrientation(stored) : 0
}

/** One whose Canvas is woven in a Technique this build doesn't know is skipped, so the rest still load. */
export function inKnownTechniques<T>(stored: readonly T[]): T[] {
  return stored.filter((project) => isTechnique(canvasTechnique(project)))
}

/** Whichever version saved it. */
function canvasTechnique(project: unknown): unknown {
  const stored = project as { technique?: unknown; layers?: { technique?: unknown }[] } | null
  return Array.isArray(stored?.layers) ? stored.layers[0]?.technique : stored?.technique
}

/** For a file without a copy. */
function catalogCopy(beadId: string): Bead | undefined {
  const bead = findBead(beadId)
  return bead && beadCopy(bead)
}

/** Only the settings its Technique holds; an earlier version's reader has already lifted its Brick block into the
 * map (flatWeave.ts). */
export function readWeave(technique: Technique, { techniqueSettings, staggerStart }: FlatWeave): Weave {
  return weaveOf({ technique, ...(isSettingsMap(techniqueSettings) ? { techniqueSettings } : {}), ...(typeof staggerStart === 'number' ? { staggerStart } : {}) })
}

/** Only a shape this build knows. Settings are read within its range; its turn is its angle's. One turned by an
 * older build had its beads rewritten, and opens upright. */
function readFrameShape({ shape, settings: stored }: StoredLayer, weave: Weave): Pick<FrameSheet, 'shape' | 'settings'> {
  if (!isFrameShape(shape)) {
    return {}
  }
  const settings = settingsOf({ shape, settings: stored, ...weave })
  return { shape, ...(settings ? { settings } : {}) }
}
