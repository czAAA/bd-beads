import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withColorsInPalette } from './paletteEdits'
import { beadCopy, colorCatalogOf, findBead } from './beads'
import { BUILT_IN_COLORS, addedColorId, codesInPalette, codesOfColors, defaultPalette, defaultPaletteIds, paletteColors } from './palette'
import { lettersFor } from './swatchLetters'
import { framedGrid } from './layerBeads'
import { canvasWeave, frameWeave, weaveOf } from './layerWeave'
import { beadCell, columnCycle } from './weave'
import type { FrameSheet } from './canvas'
import type { FlatProject } from './flatWeave'
import type { FrameId } from './grid'
import type { FrameLayer, Grid, Project } from './project'
import { motifProject } from './motifProject'
import { parseProjectsFile, serializeProject, serializeStoredProject } from './projectFile'
import { readProjectsFile } from '../services/projectFileCodec'
import { gzipJson } from '../testUtils/gzipJson'
import { loadProjects, saveProjects } from '../services/libraryStore'
import libraryV1 from './fixtures/library-v1.json?raw'
import libraryV2 from './fixtures/library-v2.json?raw'
import libraryV2OverCap from './fixtures/library-v2-over-cap.json?raw'
import libraryFileV3Framed from './fixtures/library-file-v3-framed-covered.json?raw'
import libraryFileV4 from './fixtures/library-file-v4-openbeads.json?raw'
import libraryV3 from './fixtures/library-v3.json?raw'
import libraryV4 from './fixtures/library-v4.json?raw'
import libraryV4Weave from './fixtures/library-v4-frame-weave.json?raw'
import libraryV4BrickBlock from './fixtures/library-v4-brick-block.json?raw'
import projectFileV3Framed from './fixtures/project-file-v3-framed-covered.json?raw'
import motifFileV19 from './fixtures/motif-file-v19.json?raw'
import motifFileV21Frame from './fixtures/motif-file-v21-frame.json?raw'
import projectFileV4 from './fixtures/project-file-v4-openbeads.json?raw'
import projectFileV7 from './fixtures/project-file-v7-bead-copy.json?raw'
import projectFileV9Custom from './fixtures/project-file-v9-custom-frame.json?raw'
import projectFileV9Turned from './fixtures/project-file-v9-custom-frame-turned.json?raw'
import projectFileV10Folded from './fixtures/project-file-v10-folded.json?raw'
import projectFileV6BrickBlock from './fixtures/project-file-v6-removed-defaults-brick-block.json?raw'
import projectFileV8BrickBlock from './fixtures/project-file-v8-swatch-codes-brick-block.json?raw'
import projectFileV11 from './fixtures/project-file-v11-weave-settings.json?raw'
import projectFileV11Turned from './fixtures/project-file-v11-frame-turned.json?raw'
import projectFileV12 from './fixtures/project-file-v12-layers.json?raw'
import projectFileV12Backgrounds from './fixtures/project-file-v12-backgrounds.json?raw'
import projectFileV14ThreeBackgrounds from './fixtures/project-file-v14-three-backgrounds.json?raw'
import projectFileV14PeyoteTurned from './fixtures/project-file-v14-peyote-turned-progress.json?raw'
import projectFileV15Placement from './fixtures/project-file-v15-placement.json?raw'
import projectFileV16Sections from './fixtures/project-file-v16-palette-sections.json?raw'
import projectFileV17LastEdited from './fixtures/project-file-v17-last-edited-frame.json?raw'
import { heldFromRecord, parseRecords, stampOf, unsealProject } from '../services/libraryFormats'
import type { SealedProject } from './sealedProject'
import projectFileV19 from './fixtures/project-file-v19-row-progress.json?raw'
import projectFileV20Crop from './fixtures/project-file-v20-reference-crop.json?raw'
import projectFileV20Drop from './fixtures/project-file-v20-drop-rows-progress.json?raw'
import projectFileV21 from './fixtures/project-file-v21-progress-by-drop.json?raw'
import libraryV11 from './fixtures/library-v11-row-progress.json?raw'
import libraryV12 from './fixtures/library-v12-progress-by-drop.json?raw'
import projectFileV22 from './fixtures/project-file-v22-row-start.json?raw'
import libraryV13 from './fixtures/library-v13-row-start.json?raw'
import projectFileV14LettersByLayer from './fixtures/project-file-v14-letters-by-layer.json?raw'
import projectFileV12Twisted from './fixtures/project-file-v12-canvas-twisted.json?raw'
import projectFileV13Drops from './fixtures/project-file-v13-drops.json?raw'
import projectFileV13Mirror from './fixtures/project-file-v13-mirror.json?raw'
import projectFileV13MirrorAxes from './fixtures/project-file-v13-mirror-axes.json?raw'
import projectFileV13MirrorArea from './fixtures/project-file-v13-mirror-area.json?raw'
import projectFileV13MirrorPlace from './fixtures/project-file-v13-mirror-place.json?raw'
import projectFileV14Reference from './fixtures/project-file-v14-reference.json?raw'
import projectFileV14Progress from './fixtures/project-file-v14-warped-square-progress.json?raw'
import projectFileV14OldKite from './fixtures/project-file-v14-old-kite.json?raw'
import projectFileV14OldStar from './fixtures/project-file-v14-old-star.json?raw'
import projectFileV14OldKaleidocycle from './fixtures/project-file-v14-old-kaleidocycle-joins.json?raw'
import { MIRROR_OFF, mirrorSettingOf } from './mirror'
import libraryV5 from './fixtures/library-v5-layers.json?raw'
import projectFileV5Delica from './fixtures/project-file-v5-delica-palette.json?raw'
import { backgroundOf, beadsOfLayer, canvasOf, frameOf, framesOf, lastEditedFrameId, lettersOn } from './layerRecord'
import { frameRowOrder, moveToRow, rowProgressOf, type OwnRowProgress } from './rowProgress'
import { changeFrame } from './changeFrame'
import { customFrameSize } from './frameShape'
import { coversOf } from './sheets'
import { frameMet } from './frameSpacing'
import { onCanvas, type CanvasSheet } from '../testUtils/onCanvas'
import { frameSheetOf, layersView } from '../testUtils/layerFields'
import { frameGeometryOf } from './layers'
import { computeColorQuantities } from './beadQuantities'
import { projectPalette } from './palette'
import { wordChartOf } from './wordChart'

// Stored-data compatibility (ticket 103, ADR 0018): every library and file format the app has written keeps opening as
// exactly the Projects it held, but for those only test devices held before the release, refused (ticket 0391).
// Fixtures are literal files generated once, never by the code under test.

const STORAGE_KEY = 'openbeads:patterns'

/** The most cells a Project could be created with before ADR 0019 took the limit away: the fixture below is past it. */
const FORMER_CELL_CAP = 10_000

const COLORS: Record<string, string> = { R: '#c81e3c', B: '#1e64c8', K: '#1f1f1f' }

/** A picture as text, one string per row: a letter is that color's bead, anything else an empty cell. */
function grid(rows: string[]): Grid {
  return rows.map((row) => [...row].map((letter) => ({ color: COLORS[letter] ?? null })))
}

const loomPicture = ['R.B.', '.KR.', 'B..K']
const peyotePicture = ['RRB..', '.KKR.', 'B...R', '..KBB']
const brickPicture = ['R.K', '.BR', 'K.B', 'R..']

const BEAD = 'toho-cube-1.5mm'
/** What a Project saved with that id reads as: the id the catalog builds today and its Bead copy (ticket 534). */
const CUBE_COPY = beadCopy(findBead(BEAD)!)

/** The Palette a Project saved before it held one opens with (ticket 0528): its Bead's built-in colors, TOHO's set. */
const defaultIds = defaultPaletteIds(defaultPalette(CUBE_COPY.id))
/** The Swatch letters a Project saved before letters opens with (ticket 0573): A, B, C… in Palette order. */
const defaultLetters = lettersFor(defaultPalette(CUBE_COPY.id).map((color) => color.hex), undefined)

/** A Project saved before it held its layers as it reads today (ticket 0664, ADR 0079): its Canvas from its own fields
 * (its rotation the Canvas's orientation) and its Frame with its Row progress, both with its Bead and
 * Letters, each layer named by the Project's id. */
/** A stored Project's layers as this build writes them back (ticket 1092): the Canvas without the Letters it only
 * copied from the Frame, unless the Project is marked as holding each layer's own. */
function ownLetters(project: { layers: Record<string, unknown>[]; lettersByLayer?: boolean }): unknown[] {
  const [{ letters: _shared, ...canvas }, ...frames] = project.layers as [Record<string, unknown>, ...Record<string, unknown>[]]
  return project.lettersByLayer === true ? project.layers : [canvas, ...frames]
}

/** A stored value as this build writes it back: no Bead shape (ticket 0724), a Delica 11/0 copy with its sizes the right
 * way round (0722), each Project marked as holding its Background positions in the list of three (1000), each layer's own
 * Letters, the Canvas's off where it was the Frame's copy (1092), and its Row progress counted by Drop (1438). */
function writtenBack(stored: string): unknown {
  return JSON.parse(stored, (key, value) => {
    // Written back as this build writes: its own file version.
    if (key === '' && typeof value?.version === 'number' && value.version >= 13) return { ...value, version: FILE_VERSION }
    // No longer kept: the Bead shape, and Piece names.
    if (key === 'beadShape' || key === 'pieceNames') return undefined
    if (Array.isArray(value?.layers)) {
      const generic = { ...value, ...genericAsAdded(value) }
      const { removedDefaults: _removed, ...painted } = { ...generic, ...paintedAsAdded(generic) }
      return { ...painted, ...inSections(painted), backgroundPositions: 3, lettersByLayer: true, progressByDrop: true, layers: placedFrames(ownLetters(value) as Record<string, unknown>[]) }
    }
    const oldDelica = value?.id === 'miyuki/delica/11-0' && value.widthMm === 1.6 && value.heightMm === 1.3
    return oldDelica ? { ...value, widthMm: 1.3, heightMm: 1.6 } : value
  })
}

/** The current file version, which every Project file is written back as. */
const FILE_VERSION = 22
/** The current library version, which the browser library is written back as (ticket 1237). */
const LIBRARY_VERSION = 13

/** A stored layer list's Frames as file version 21 writes them back (tickets 1185, 1237): the Frame's own angle on the
 * table (the Canvas's orientation plus its turn on it), its centre there in mm (`centreMm`) in place of its Canvas
 * position and turn, and its Row progress one count: an older one kept where it ran the way the Frame is now woven. */
function placedFrames([canvas, ...frames]: Record<string, unknown>[]): Record<string, unknown>[] {
  const orientation = (canvas!.orientation as number | undefined) ?? 0
  return [
    canvas!,
    ...frames.map(({ row: _row, column: _column, orientation: turn = 0, rowProgress, ...frame }) => {
      const own = (rowProgress ?? { currentRow: 0 }) as OwnRowProgress
      const fromLast = !frame.kind && (frame.technique ?? canvas!.technique) !== 'loom'
      const kept = own.direction !== 'columns' && !!own.reversed === fromLast ? (fromLast ? own.currentRowBack : own.currentRow) : 0
      return { ...frame, angle: (orientation + (turn as number)) % 360, centreMm: { x: expect.any(Number), y: expect.any(Number) }, rowProgress: kept ?? 0 }
    }),
  ]
}

/** The Frame of a twisted file (Canvas at 37.5°, its Frame turned a quarter on it) as this build opens it: its centre on
 * the Table, in mm from the Canvas's origin (1.3 mm to a bead width). */
const TWISTED_CENTRE = { x: 1.95, y: 9.2 }

/** A file whose Canvas a twist left at 37.5° as this build writes it back (ticket 1237): the Canvas upright at its nearest
 * quarter turn with the rest as its Table turn, and the Frame at the quarter turn nearest the one it showed (90) with its
 * centre in mm (`centre`, else any) in place of its Canvas position or its centre in bead widths. */
function twistedAsWritten(stored: { projects: { layers: Record<string, unknown>[] }[] }, centre?: { x: number; y: number }): unknown {
  const [canvas, ...frames] = stored.projects[0]!.layers
  const { orientation: _turn, ...own } = canvas!
  const at = centre ? { x: expect.closeTo(centre.x, 5), y: expect.closeTo(centre.y, 5) } : { x: expect.any(Number), y: expect.any(Number) }
  const placed = frames.map(({ row: _row, column: _column, orientation: _own, centre: _centre, angle: _angle, ...frame }) => ({ ...frame, angle: 90, centreMm: at, rowProgress: 0 }))
  return { ...stored, version: FILE_VERSION, projects: [{ ...stored.projects[0]!, progressByDrop: true, layers: [{ ...own, orientation: 0, tableTurn: 37.5 }, ...placed] }] }
}

/** A stored Palette as this build writes it back (ticket 1070): a generic color its woven Bead's default colors no
 * longer are is kept as the added color of its hex, the same swatch. */
function genericAsAdded(project: { layers: { beadId: string }[]; palette?: unknown }): { palette?: string[] } {
  if (!Array.isArray(project.palette)) return {}
  const beadId = project.layers.at(-1)!.beadId
  const builtIns = defaultPalette(beadId)
  const generic = [...BUILT_IN_COLORS, ...(findBead(beadId)?.brand.colorFamilies ?? [])]
  return {
    palette: project.palette.map((id: string) => {
      const earlier = builtIns.some((color) => color.id === id) ? undefined : generic.find((color) => color.id === id)
      return earlier ? addedColorId(earlier.hex) : id
    }),
  }
}

/** A stored Palette as this build writes it back (ticket 1124): each color a layer's beads are painted in and the
 * Palette lacks joined last, layer by layer, with the next free Swatch letter, so every bead has a letter. */
function paintedAsAdded(project: { layers: { beadId: string; encodedBeads?: { colors: string[] } }[]; palette?: string[]; paletteLetters?: Record<string, string> }) {
  if (!project.palette) return {}
  const ids = [...project.palette]
  for (const hex of project.layers.flatMap((layer) => layer.encodedBeads?.colors ?? [])) {
    if (!paletteColors(ids).some((color) => color.hex === hex)) ids.push(addedColorId(hex))
  }
  if (ids.length === project.palette.length) return {}
  return { palette: ids, paletteLetters: lettersFor(paletteColors(ids).map((color) => color.hex), project.paletteLetters) }
}

/** A stored Palette as this build writes it back (ADR 0103): in sections, each code, the default colors' too, in the
 * catalog of the Bead it was woven in, every other color in Custom colors, and each code beside by hex. */
function inSections(project: { layers: { beadId: string }[]; palette?: string[]; paletteCodes?: Record<string, string> }) {
  if (!Array.isArray(project.palette)) return {}
  const beadId = project.layers.at(-1)!.beadId
  const catalog = colorCatalogOf(beadId)
  const defaults = Object.fromEntries(defaultPalette(beadId).flatMap((color) => (color.code ? [[color.hex, color.code]] : [])))
  const codes: Record<string, string> = catalog ? { ...defaults, ...project.paletteCodes } : {}
  const sections = new Map<string | undefined, string[]>()
  const held: Record<string, string> = {}
  for (const id of project.palette) {
    const hex = paletteColors([id])[0]!.hex
    const code = codes[hex]
    if (code) held[hex] = code
    const section = code ? catalog : undefined
    sections.set(section, [...(sections.get(section) ?? []), id])
  }
  return { palette: [...sections].map(([section, colors]) => ({ ...(section ? { catalog: section } : {}), colors })), paletteCodes: Object.keys(held).length > 0 ? held : undefined }
}

/** A stored value of file version 12 or library version 5 as this build writes it back (tickets 0691, 0724): the next
 * version, with brick stitch's Drop under its new id where the value held its Brick block, and no Bead shape. */
function withDrops(stored: string, version: number): unknown {
  return { ...(writtenBack(stored.replaceAll('"brickBlock"', '"brickDrop"')) as object), version }
}

/** The Frame's sheet with its place on the Canvas, the first row and column of the positions it covers (spec 1234), in
 * place of the centre on the Table it holds. */
function sheetOnCanvas(project: Project): unknown {
  const { centre: _centre, ...sheet } = frameSheetOf(project) as FrameSheet & { centre?: unknown }
  const { row, column } = coversOf(project)[0]!.frame
  return { row, column, ...sheet }
}

function layered(flat: LayeredFlat): Project {
  const { name, technique, techniqueSettings, beadId, bead, beads, frame, rowProgress, letters, pieceNames: _dropped, rotation, ...rest } = flat
  const shared = { beadId, ...(bead ? { bead } : {}), ...(letters ? { letters } : {}) }
  const canvas = { id: `${flat.id}:canvas`, name, ...weaveOf({ technique, techniqueSettings }), ...shared, beads, orientation: rotation }
  // Opening adds the colors its beads are painted in to its Palette, so each has a Swatch letter (ticket 1124).
  // Its default colors keep their codes, in its Bead's catalog's section (ADR 0103).
  const codes = rest.paletteCodes ?? codesInPalette(codesOfColors(defaultPalette(beadId)), rest.palette)
  const coded = Object.keys(codes).length > 0 ? { paletteCodes: codes } : {}
  // Its Frame lies where its Canvas position puts it on the Table, a Canvas turn of its own the Frame's angle (spec 1234).
  const laid = frame ? onCanvas({ layers: [canvas] } as unknown as Project, frame) : undefined
  // Saved before the Row order's start was (file version 22), a Frame with rows done keeps the whole of it (ticket
  // 1506): each such one here is woven from its first row, picked up from its first column.
  const started = rowProgress > 0 ? { rowStart: { row: 0, fromLast: false, backward: false, whole: true } } : {}
  return withColorsInPalette({ ...rest, ...coded, layers: laid ? [canvas, { id: `${flat.id}:frame`, ...shared, ...laid, angle: rotation, rowProgress, ...started }] : [canvas] } as Project)
}

/** A flat Project as this build opens it, its Row progress the one count. */
type LayeredFlat = Omit<FlatProject, 'frame' | 'rowProgress'> & { frame?: CanvasSheet; rowProgress: number }

/** A Project the way it should read back: every field present, nothing a newer build dropped still hanging on. */
function expectedProject(fields: Partial<Omit<FlatProject, 'beads' | 'frame' | 'rowProgress'>> & { rowProgress?: number } & Pick<FlatProject, 'id' | 'name' | 'technique'> & { grid: Grid; frameCentre?: { x: number; y: number } }): Project {
  const { grid: cells, frameCentre, ...rest } = fields
  const [, frame] = framedGrid(cells, weaveOf(fields)).layers
  const { id: _id, beadId: _beadId, rowProgress: _progress, centre: _centre, angle: _angle, ...sheet } = frame!
  return layered({
    beadId: CUBE_COPY.id,
    bead: CUBE_COPY,
    beads: {},
    frame: frameCentre ? { ...sheet, centre: frameCentre } : sheet,
    ...weaveOf(fields),
    rowProgress: 0,
    palette: defaultIds,
    paletteLetters: defaultLetters,
    rotation: 0,
    createdAt: 0,
    updatedAt: 0,
    ...rest,
  })
}

/** The bead's label, which a Project saved before names existed takes as its own. */
const CUBE_LABEL = 'TOHO Cube 1.5mm'

const v1Library: Project[] = [
  expectedProject({
    id: 'v1-oldest',
    name: CUBE_LABEL,
    technique: 'loom',
    grid: grid(loomPicture),
    // Saved before direction and the column pointer existed: they come back defaulted, the row pointer as it was.
    rowProgress: 1,
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
  }),
  expectedProject({
    id: 'v1-later',
    name: 'Peyote strap',
    technique: 'peyote',
    grid: grid(peyotePicture),
    rowProgress: 0,
    rotation: 90,
    // A turned peyote Frame's rectangle counts the half bead of its turned rows, so it opens a half bead off the block's middle.
    frameCentre: { x: -3.75, y: 4.125 },
    createdAt: 1700000002000,
    updatedAt: 1700000003000,
  }),
]

const v2Library: Project[] = [
  expectedProject({
    id: 'v2-brick',
    name: 'Brick swatch',
    technique: 'brick',
    grid: grid(brickPicture),
    createdAt: 1710000000000,
    updatedAt: 1710000001000,
  }),
  expectedProject({
    id: 'v2-loom',
    name: 'Loom rotated',
    technique: 'loom',
    grid: grid(loomPicture),
    rowProgress: 0,
    rotation: 90,
    createdAt: 1710000002000,
    updatedAt: 1710000003000,
  }),
]

/** 101 × 101 = 10,201 beads, one past the cap's worth of rows: rows cycle red, empty, blue. */
const overCapRows = Array.from({ length: 101 }, (_row, row) => ['R', '.', 'B'][row % 3]!.repeat(101))
const overCapProject = expectedProject({
  id: 'v2-over-cap',
  name: 'Over the cap',
  technique: 'peyote',
  grid: grid(overCapRows),
  rowProgress: 50,
  createdAt: 1720000000000,
  updatedAt: 1720000001000,
})

/** A Frame over a sketch as library version 4 stored it and the Frame sheet reads it (ADR 0066): the Frame's own beads,
 * counted from its first bead, the Canvas's beside them, the Frame's name its own and the one outside on the Canvas. */
const framedOverSketch: Project = layered({
  id: 'v3-framed',
  name: 'Framed over a sketch',
  technique: 'loom',
  beadId: CUBE_COPY.id,
  bead: CUBE_COPY,
  beads: { 7: { 4: COLORS.R! }, 20: { 2: COLORS.B!, 3: COLORS.B!, 4: COLORS.B! } },
  frame: {
    technique: 'loom',
    row: 6,
    column: 4,
    columns: 4,
    rows: 3,
    name: 'Ornament',
    beads: { 0: { 0: COLORS.R!, 1: COLORS.B!, 3: COLORS.K! }, 1: { 1: COLORS.K!, 2: COLORS.K! } },
  },
  rowProgress: 1,
  palette: defaultIds,
  paletteLetters: defaultLetters,
  rotation: 0,
  pieceNames: [{ name: 'Sketch', row: 20, column: 2 }],
  createdAt: 1740000000000,
  updatedAt: 1740000001000,
})
const unframedSketch: Project = layered({
  id: 'v3-unframed',
  name: 'Just a sketch',
  technique: 'peyote',
  beadId: CUBE_COPY.id,
  bead: CUBE_COPY,
  beads: { [-3]: { [-2]: COLORS.B!, [-1]: COLORS.B! }, 4: { 0: COLORS.B! } },
  rowProgress: 0,
  palette: defaultIds,
  paletteLetters: defaultLetters,
  rotation: 0,
  createdAt: 1740000002000,
  updatedAt: 1740000003000,
})

describe('stored-data compatibility', () => {
  describe('the browser library', () => {
    it('opens a version 1 library (a bare array, an object per cell) as the Projects it held', () => {
      localStorage.setItem(STORAGE_KEY, libraryV1)

      expect(loadProjects()).toEqual(v1Library)
    })

    it('opens a version 2 library (the versioned envelope, compact cells) as the Projects it held', () => {
      localStorage.setItem(STORAGE_KEY, libraryV2)

      expect(loadProjects()).toEqual(v2Library)
    })

    it('opens a Project larger than the current cell cap, every bead where it was', () => {
      expect(frameOf(overCapProject)!.columns * frameOf(overCapProject)!.rows).toBeGreaterThan(FORMER_CELL_CAP)
      localStorage.setItem(STORAGE_KEY, libraryV2OverCap)

      expect(loadProjects()).toEqual([overCapProject])
    })

    it('keeps a version 3 library aside as one it cannot read, from before the Frame held its beads (ticket 0391)', () => {
      localStorage.setItem(STORAGE_KEY, libraryV3)

      expect(loadProjects()).toEqual([])
      expect(localStorage.getItem('openbeads:patterns:unreadable')).toBe(libraryV3)
    })

    it('opens a version 4 library as it is, and saves it back with the Palette each Project now holds (ticket 0525)', () => {
      localStorage.setItem(STORAGE_KEY, libraryV4Weave)

      const opened = loadProjects()
      expect(opened).toEqual([framedOverSketch, unframedSketch])
      saveProjects(opened)

      const sections = (project: Project) => inSections({ layers: [{ beadId: BEAD }], palette: [...project.palette] }).palette
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).patterns.map((stored: { palette: unknown }) => stored.palette)).toEqual([sections(framedOverSketch), sections(unframedSketch)])
      expect(loadProjects()).toEqual(opened)
    })

    it('opens a version 4 library holding a flat Brick block with it in each layer\'s settings, and saves it back as a map (ticket 0636)', () => {
      localStorage.setItem(STORAGE_KEY, libraryV4BrickBlock)

      const opened = loadProjects()
      expect(layersView(opened[0]!)).toMatchObject({ technique: 'brick', techniqueSettings: { brickDrop: 2 }, frame: { technique: 'brick', techniqueSettings: { brickDrop: 3 }, beads: { 0: { 0: '#e63746' } } } })
      saveProjects(opened)

      const [saved] = JSON.parse(localStorage.getItem(STORAGE_KEY)!).patterns
      expect(saved).toMatchObject({ layers: [{ techniqueSettings: { brickDrop: 2 } }, { techniqueSettings: { brickDrop: 3 } }] })
      expect(saved.layers[0]).not.toHaveProperty('brickBlock')
      expect(loadProjects()).toEqual(opened)
    })

    it('opens a version 5 library as the layers each Project holds, and saves it back the same as version 6, its Brick block as brick stitch\'s Drop (tickets 0664, 0691)', () => {
      localStorage.setItem(STORAGE_KEY, libraryV5)

      const [framed, open] = loadProjects()
      expect(framed!.layers.map((layer) => layer.id)).toEqual(['layer-canvas', 'layer-frame'])
      expect(canvasOf(framed!)).toMatchObject({ name: 'Layered fox', technique: 'brick', techniqueSettings: { brickDrop: 3 }, orientation: 90 })
      // Letters was the Frame's, copied onto the Canvas: the Frame keeps it, the Canvas's own is off (ticket 1092).
      expect([lettersOn(framed!, 'canvas'), lettersOn(framed!, frameIdIn(framed!))]).toEqual([false, true])
      expect(frameOf(framed!)).toMatchObject({ technique: 'peyote', quarterTurns: 2, angle: 180, name: 'Fox', rowProgress: 0 })
      expect(open!.layers).toEqual([expect.objectContaining({ id: 'open-canvas', name: 'Open sketch', beads: { [-2]: { 4: '#1a1a1a' } }, orientation: 0 })])
      saveProjects(loadProjects())
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual(withDrops(libraryV5, LIBRARY_VERSION))
    })

    it('keeps an unreadable value aside only for a value it cannot read, never for these', () => {
      for (const stored of [libraryV1, libraryV2, libraryV2OverCap, libraryV4, libraryV4BrickBlock, libraryV5]) {
        localStorage.setItem(STORAGE_KEY, stored)
        loadProjects()
      }

      expect(localStorage.getItem('openbeads:patterns:unreadable')).toBeNull()
    })

    it.each([
      ['version 1', libraryV1, v1Library],
      ['version 2', libraryV2, v2Library],
      ['over-cap', libraryV2OverCap, [overCapProject]],
    ])('saves a %s library back in the current format and reads it back the same', (_label, stored, expected) => {
      localStorage.setItem(STORAGE_KEY, stored)

      saveProjects(loadProjects())

      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ version: LIBRARY_VERSION })
      expect(loadProjects()).toEqual(expected)
    })

    it('writes the current format the same way every time: save, load, save again is byte-for-byte the same', () => {
      localStorage.setItem(STORAGE_KEY, libraryV2)

      saveProjects(loadProjects())
      const first = localStorage.getItem(STORAGE_KEY)
      saveProjects(loadProjects())

      expect(localStorage.getItem(STORAGE_KEY)).toBe(first)
    })
  })

  describe('Project files', () => {
    it('opens a gzipped .openbeads Project file (ADR 0048)', async () => {
      const one = new File([await gzipJson(projectFileV12)], 'a.openbeads')
      expect((await readProjectsFile(one)).projects).toEqual(parseProjectsFile(projectFileV12).projects)
    })

    it('refuses a version 3 or 4 file, Project or library, as any version this build does not know (ticket 0391)', async () => {
      for (const [stored, version] of [[projectFileV3Framed, 3], [libraryFileV3Framed, 3], [projectFileV4, 4], [libraryFileV4, 4]] as const) {
        await expect(readProjectsFile(new File([await gzipJson(stored)], 'old.openbeads'))).rejects.toThrow(`Unsupported openbeads file version: ${version}`)
      }
    })

    it('opens a Motif file as its Motifs alone, exact hex and codes kept (ticket 1309)', () => {
      const opened = parseProjectsFile(motifFileV19)
      expect(opened).toMatchObject({ projects: [], motifFile: true })
      expect(opened.shelf).toEqual([expect.objectContaining({ name: 'Daisy', technique: 'peyote', gridSettings: { peyoteDrop: 2 }, cells: [{ row: 0, column: 1, color: '#3a7bd5' }, { row: 1, column: 0, color: '#e63746' }], codes: { '#e63746': { catalog: 'toho', code: '45' } } })])
    })

    it('opens a Motif file of a whole Frame with its Frame, by layout position (ticket 1459)', () => {
      const [motif] = parseProjectsFile(motifFileV21Frame).shelf
      expect(frameOf(motifProject(motif!, 'Rose'))).toMatchObject({ name: 'Rose', technique: 'peyote', shape: 'triangle', settings: { rounds: 3 }, quarterTurns: 1, beads: { 0: { 0: '#3a7bd5', 1: '#e63746' }, 2: { 4: '#3a7bd5' } } })
    })

    it('opens a version 7 file with the Bead copy of a Bead the catalog does not have, and writes it back the same (ticket 534)', () => {
      const [opened] = parseProjectsFile(projectFileV7).projects
      expect(layersView(opened!)).toMatchObject({ beadId: 'old-maker/cube/2mm', bead: { id: 'old-maker/cube/2mm', widthMm: 2, beadsPerKg: 50000 } })

      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 9 file with a Custom frame as its Frame shape, Rounds and beads by layout position, and writes it back the same (ticket 0592)', () => {
      const [opened] = parseProjectsFile(projectFileV9Custom).projects
      expect(sheetOnCanvas(opened!)).toEqual({ row: 7, column: 7, rows: 12, columns: 10, technique: 'peyote', techniqueSettings: { peyoteDrop: 1 }, shape: 'triangle', settings: { rounds: 4 }, beads: { 0: { 1: '#e63746' }, 3: { 11: '#e63746' } } })
      expect(beadsOfLayer(opened, 'canvas')).toEqual({ 0: { 0: '#2fb6ae' } })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 9 Custom frame turned by Rotate Frame with its turn, and writes it back the same (ticket 0594)', () => {
      const [opened] = parseProjectsFile(projectFileV9Turned).projects
      expect(frameOf(opened)).toMatchObject({ rows: 10, columns: 12, shape: 'triangle', settings: { rounds: 4 }, quarterTurns: 1 })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('keeps a Kaleidocycle\'s Row progress on the join it was on, its old "Close 4–5" now the ring join of pairs 3–4 and 5–6 (ticket 0877)', () => {
      const [opened] = parseProjectsFile(projectFileV14OldKaleidocycle).projects
      expect(frameOf(opened!)).toMatchObject({ shape: 'kaleidocycle', settings: { partSize: 3 } })
      // Saved on the second of the three joins that closed the ring: the Tetras of triangles 4 and 5, one of each pair.
      expect(rowProgressOf(opened!, frameIdIn(opened))).toBe(28)
      const order = frameRowOrder(opened!, frameIdIn(opened))
      expect(order.count).toBe(30)
      expect(order.stepOf?.(28)).toEqual({ kind: 'join', step: 'ring', parts: [3, 4, 5, 6] })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('keeps a Warped Square\'s Row progress on the round it was on, now read from its corner pair (ticket 0873)', () => {
      const [opened] = parseProjectsFile(projectFileV14Progress).projects
      expect(rowProgressOf(opened!, frameIdIn(opened))).toBe(2)
      const order = frameRowOrder(opened!, frameIdIn(opened))
      expect(order.stepOf?.(2)).toEqual({ kind: 'round', number: 3 })
      // Saved when round 3 read from its first side's first bead: the same 12 beads, the corner pair first.
      expect(order.positionsOf(2).map(({ column }) => column)).toEqual([11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
      expect(order.positionsOf(2).every(({ row }) => row === 2)).toBe(true)
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a Frame without a shape turned by Rotate Frame, its beads in its own rows, and writes it back the same (ticket 0667)', () => {
      const [opened] = parseProjectsFile(projectFileV11Turned).projects
      // A turned peyote Frame opens up to a position off where it was: it is placed by the middle of its turned rectangle,
      // and covers the beads under its drawn size (ticket 1241).
      expect(sheetOnCanvas(opened!)).toEqual({ row: 8, column: 6, rows: 5, columns: 4, technique: 'peyote', techniqueSettings: { peyoteDrop: 1 }, quarterTurns: 3, beads: { 0: { 0: '#e63746' }, 4: { 3: '#e63746' } } })
      // Saved down its own rows, which peyote is now woven from the last of: back at the first pass (ticket 1292).
      expect(rowProgressOf(opened, frameIdIn(opened))).toBe(0)
      expect(JSON.parse(serializeProject(opened!))).toMatchObject({ version: FILE_VERSION, projects: [{ layers: [{}, { angle: 270 }] }] })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 10 file with the Frame\'s Folded beads beyond its edge, and writes it back the same (ticket 0638)', () => {
      const [opened] = parseProjectsFile(projectFileV10Folded).projects
      expect(sheetOnCanvas(opened!)).toEqual({ row: 7, column: 7, rows: 6, columns: 2, technique: 'peyote', techniqueSettings: { peyoteDrop: 1 }, beads: { 0: { 0: '#e63746' } }, folded: { 1: { 3: '#2f6fed' }, 4: { [-2]: '#27ae60', [-1]: '#27ae60' } } })
      expect(JSON.parse(serializeProject(opened!))).toMatchObject({ version: FILE_VERSION })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 6 file with a removed default and a flat Brick block on both layers, the Brick block in each layer\'s settings (ticket 0636)', () => {
      const [opened] = parseProjectsFile(projectFileV6BrickBlock).projects
      expect(layersView(opened!)).toMatchObject({ technique: 'brick', techniqueSettings: { brickDrop: 2 }, beads: { [-3]: { [-1]: '#e63746' } } })
      // The removed defaults only kept a change of Bead from bringing them back, which it no longer does (ADR 0103).
      expect(opened).not.toHaveProperty('removedDefaults')
      expect(sheetOnCanvas(opened!)).toEqual({ row: 0, column: 0, columns: 3, rows: 2, technique: 'brick', techniqueSettings: { brickDrop: 3 }, beads: { 0: { 0: '#1a1a1a', 1: '#ffffff' }, 1: { 1: '#1a1a1a' } } })
      expect(canvasOf(opened!)).not.toHaveProperty('brickBlock')
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it.each([5, 7, 8, 9, 10])('opens the same file labelled version %i as the same Project: every version 5 to 10 stores the Brick block flat (ticket 0636)', (version) => {
      const [six] = parseProjectsFile(projectFileV6BrickBlock).projects

      const relabelled = { ...JSON.parse(projectFileV6BrickBlock), version }

      expect(parseProjectsFile(JSON.stringify(relabelled)).projects).toEqual([six])
    })

    it('opens a version 8 file with a swatch code, the Canvas\'s flat Brick block kept off brick stitch and the Frame\'s in its settings (ticket 0636)', () => {
      const [opened] = parseProjectsFile(projectFileV8BrickBlock).projects
      expect(layersView(opened!)).toMatchObject({ technique: 'loom', techniqueSettings: { brickDrop: 2 }, paletteCodes: { '#123456': { catalog: 'toho', code: 'DB1' } } })
      expect(sheetOnCanvas(opened!)).toEqual({ row: 4, column: 2, columns: 2, rows: 2, technique: 'brick', techniqueSettings: { brickDrop: 4 }, beads: { 1: { 0: '#123456', 1: '#123456' } } })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 11 file with each layer\'s settings map as it holds it, and writes it back as layers (tickets 0636, 0664)', () => {
      const [opened] = parseProjectsFile(projectFileV11).projects
      expect(layersView(opened!)).toMatchObject({ technique: 'brick', techniqueSettings: { brickDrop: 3 }, beads: { 0: { 0: '#2fb6ae' } } })
      expect(sheetOnCanvas(opened!)).toEqual({ row: 7, column: 7, rows: 2, columns: 3, technique: 'peyote', techniqueSettings: { brickDrop: 2, peyoteDrop: 1 }, beads: { 1: { 2: '#e63746' } } })
      const written = JSON.parse(serializeProject(opened!))
      expect(written).toMatchObject({ version: FILE_VERSION, projects: [{ layers: [{ techniqueSettings: { brickDrop: 3 } }, { technique: 'peyote', techniqueSettings: { brickDrop: 2 } }] }] })
      expect(parseProjectsFile(JSON.stringify(written)).projects).toEqual([opened])
    })

    it('opens a version 12 file as the layer list it holds, the Canvas first, and writes it back the same as version 13 (tickets 0664, 0691)', () => {
      const [opened] = parseProjectsFile(projectFileV12).projects
      expect(opened!.id).toBe('v12-layers')
      expect(opened!.makerName).toBe('Maria')
      expect(canvasOf(opened!)).toMatchObject({ id: 'layer-canvas', name: 'Layered fox', technique: 'brick', techniqueSettings: { brickDrop: 3 }, beadId: 'miyuki/delica/11-0', orientation: 90 })
      expect(lettersOn(opened!, 'canvas')).toBe(false)
      expect(beadsOfLayer(opened!, 'canvas')).toEqual({ 0: { 0: '#2fb6ae' }, 30: { 30: '#e63746', 31: '#e63746' } })
      expect(sheetOnCanvas(opened!)).toEqual({ row: 8, column: 5, rows: 3, columns: 4, technique: 'peyote', techniqueSettings: { peyoteDrop: 1 }, quarterTurns: 2, name: 'Fox', beads: { 0: { 0: '#e63746', 1: '#1a1a1a' }, 2: { 3: '#e63746' } }, folded: { 1: { 5: '#2f6fed' } } })
      expect(frameOf(opened!)).toMatchObject({ id: 'layer-frame', beadId: 'miyuki/delica/11-0', letters: true, angle: 180, rowProgress: 0 })
      expect(JSON.parse(serializeProject(opened!))).toEqual(withDrops(projectFileV12, FILE_VERSION))
    })

    it('opens a file whose layers saved a Bead shape, Real, Symmetric or none, drawn in each Bead\'s real cell, and writes no Bead shape back (ticket 0724)', () => {
      const delica = findBead('miyuki/delica/11-0')
      const asSaved = JSON.parse(projectFileV12)
      for (const beadShape of ['real', 'symmetric', undefined]) {
        const layers = asSaved.projects[0].layers.map(({ beadShape: _saved, ...layer }: Record<string, unknown>) => ({ ...layer, ...(beadShape ? { beadShape } : {}) }))
        const [opened] = parseProjectsFile(JSON.stringify({ ...asSaved, projects: [{ ...asSaved.projects[0], layers }] })).projects
        expect([canvasWeave(opened!).cell, frameWeave(opened!, frameIdIn(opened)).cell]).toEqual([beadCell(delica, canvasWeave(opened!).technique), beadCell(delica, frameWeave(opened!, frameIdIn(opened)).technique)])
        expect(opened!.layers.some((layer) => 'beadShape' in layer)).toBe(false)
        expect(serializeProject(opened!)).not.toContain('beadShape')
      }
    })

    it('opens a version 13 file with peyote\'s Drop and brick stitch\'s each under its own id, and writes it back the same (ticket 0691)', () => {
      const [opened] = parseProjectsFile(projectFileV13Drops).projects
      expect(canvasOf(opened!)).toMatchObject({ technique: 'brick', techniqueSettings: { brickDrop: 3, peyoteDrop: 4 } })
      expect(frameOf(opened!)).toMatchObject({ technique: 'peyote', techniqueSettings: { peyoteDrop: 2 } })
      expect(columnCycle(frameWeave(opened!, frameIdIn(opened)))).toBe(4)
      expect(JSON.parse(serializeProject(opened!))).toEqual(writtenBack(projectFileV13Drops))
    })

    /** A first-form file (tickets 0703–0710) as this build writes it back (ticket 0750): the layers' Areas and Canvas
     * Axes gone, the Mirror one record with its place. */
    function placedBack(stored: string, place: unknown): unknown {
      const back = writtenBack(stored) as { projects: { mirror: object; layers: Record<string, unknown>[] }[] }
      const [project] = back.projects
      for (const layer of project!.layers) {
        delete layer.mirrorAxes
        delete layer.mirrorArea
      }
      project!.mirror = { ...project!.mirror, place }
      return back
    }

    it('opens a version 13 file with the first form\'s Mirror on a Frame as the whole-Frame Mirror, and one from before Mirror with it off (tickets 0703, 0750)', () => {
      const [opened] = parseProjectsFile(projectFileV13Mirror).projects
      expect(mirrorSettingOf(opened!)).toEqual({ mode: 'repeat', axes: { leftRight: true, topBottom: false, radial: false }, fold: 2, counts: { leftRight: 2, topBottom: 1 }, place: { layer: 'frame' } })
      expect(JSON.parse(serializeProject(opened!))).toEqual(placedBack(projectFileV13Mirror, { layer: 'frame' }))

      const [older] = parseProjectsFile(projectFileV13Drops).projects
      expect(older!.mirror).toBeUndefined()
      expect(mirrorSettingOf(older!)).toEqual(MIRROR_OFF)
    })

    it('opens a version 13 file with the Canvas\'s Mirror Axes as the whole-Frame Mirror, the Axes dropped (tickets 0704, 0750)', () => {
      const [opened] = parseProjectsFile(projectFileV13MirrorAxes).projects
      expect(mirrorSettingOf(opened!).place).toEqual({ layer: 'frame' })
      expect(canvasOf(opened!)).not.toHaveProperty('mirrorAxes')
      expect(JSON.parse(serializeProject(opened!))).toEqual(placedBack(projectFileV13MirrorAxes, { layer: 'frame' }))
    })

    it('opens a version 13 file with each layer\'s Mirror Area as the Mirror on its Canvas Area, the Frame\'s dropped (tickets 0710, 0750)', () => {
      const [opened] = parseProjectsFile(projectFileV13MirrorArea).projects
      const place = { layer: 'canvas', area: { row: -2, column: 4, rows: 5, columns: 6 } }
      expect(mirrorSettingOf(opened!).place).toEqual(place)
      expect(frameOf(opened!)).not.toHaveProperty('mirrorArea')
      expect(JSON.parse(serializeProject(opened!))).toEqual(placedBack(projectFileV13MirrorArea, place))
    })

    it('opens a version 13 file with the one Mirror of a Project and its place, its unfit Area grown, and writes it back so (tickets 0750, 1029)', () => {
      const [opened] = parseProjectsFile(projectFileV13MirrorPlace).projects
      expect(mirrorSettingOf(opened!)).toEqual({
        mode: 'mirror',
        axes: { leftRight: false, topBottom: true, radial: false },
        fold: 2,
        counts: { leftRight: 1, topBottom: 2 },
        beforeRadial: { leftRight: false, topBottom: true },
        // 5 rows do not fit 2 Top–bottom Axes in Mirror mode on 3-drop brick: the Area opens grown down (ticket 1029).
        place: { layer: 'canvas', area: { row: -2, column: 4, rows: 7, columns: 6 } },
      })
      // The stored Fold 3 is a grid's now: 2 in this Area, which is not square (ticket 0751), and written back so.
      const back = projectFileV13MirrorPlace.replace('"fold":3', '"fold":2').replace('"rows":5,"columns":6}}}', '"rows":7,"columns":6}}}')
      expect(JSON.parse(serializeProject(opened!))).toEqual(writtenBack(back))
    })

    it('opens a version 14 file with a reference image and its picture, and writes it back the same (ticket 0790, ADR 0089)', () => {
      const { projects: [opened], pictures } = parseProjectsFile(projectFileV14Reference)
      expect(opened!.referenceImage).toEqual({
        picture: { name: 'rose.webp', type: 'image/webp', width: 2048, height: 1536, bytes: 421888 },
        place: { x: 310, y: -40, width: 640, angle: 12 },
        opacity: 25,
        shown: false,
      })
      expect(Object.keys(pictures)).toEqual(['v14-reference'])
      expect(JSON.parse(serializeProject(opened!, pictures))).toEqual(writtenBack(projectFileV14Reference))
    })

    it('opens a version 12 file with each layer\'s own Background, its position moved to the nearest of the three, and writes it back so (tickets 0666, 1000)', () => {
      const [opened] = parseProjectsFile(projectFileV12Backgrounds).projects
      // Stored as 3 in the list of five (Stone or Midnight), it shows as 2 (Stone or Ink); the Custom color is untouched.
      expect(backgroundOf(opened!, 'canvas')).toBe(2)
      expect(backgroundOf(opened!, frameIdIn(opened!))).toBe('#336699')
      expect(JSON.parse(serializeProject(opened!))).toEqual(withDrops(projectFileV12Backgrounds.replace('"background":3', '"background":2'), FILE_VERSION))
    })

    it('opens a version 14 file that marks its Background positions as in the list of three as they are, and writes it back the same (ticket 1000)', () => {
      const [opened] = parseProjectsFile(projectFileV14ThreeBackgrounds).projects
      expect(backgroundOf(opened!, 'canvas')).toBe(3)
      expect(backgroundOf(opened!, frameIdIn(opened!))).toBe('#336699')
      expect(opened).not.toHaveProperty('backgroundPositions')
      expect(JSON.parse(serializeProject(opened!))).toEqual(writtenBack(projectFileV14ThreeBackgrounds))
    })

    it('opens a version 14 file that marks each layer\'s Letters as its own as they are, and writes it back the same (ticket 1092)', () => {
      const [opened] = parseProjectsFile(projectFileV14LettersByLayer).projects
      expect([lettersOn(opened!, 'canvas'), lettersOn(opened!, frameIdIn(opened!))]).toEqual([true, false])
      expect(opened).not.toHaveProperty('lettersByLayer')
      expect(JSON.parse(serializeProject(opened!))).toEqual(writtenBack(projectFileV14LettersByLayer))
    })

    it('opens a version 14 file from before each layer had its own Letters with the Canvas\'s off and the Frame\'s as it was (ticket 1092)', () => {
      const [opened] = parseProjectsFile(projectFileV14ThreeBackgrounds).projects
      expect([lettersOn(opened!, 'canvas'), lettersOn(opened!, frameIdIn(opened!))]).toEqual([false, true])
    })

    it('opens a version 12 file from before Backgrounds with none, so each layer shows the device\'s last pick (ticket 0666)', () => {
      const [opened] = parseProjectsFile(projectFileV12).projects
      expect([backgroundOf(opened!, 'canvas'), backgroundOf(opened!, frameIdIn(opened!))]).toEqual([undefined, undefined])
    })

    it('opens a version 14 peyote Frame turned on a turned Canvas lying as last saved, its columns\' progress started over (tickets 1185, 1292)', () => {
      const [opened] = parseProjectsFile(projectFileV14PeyoteTurned).projects
      // The Canvas's quarter turn plus the Frame's own on it, on the Table at the middle of the rectangle it covered.
      expect(frameOf(opened!)).toMatchObject({ rows: 5, columns: 6, quarterTurns: 2, angle: 180 })
      expect(coversOf(opened!)[0]!.frame).toMatchObject({ row: 2, column: 3 })
      // Saved down its own columns, a way no Technique is woven.
      expect(rowProgressOf(opened!, frameIdIn(opened))).toBe(0)
      expect(JSON.parse(serializeProject(opened!))).toEqual(writtenBack(projectFileV14PeyoteTurned))
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 15 file with the Frame\'s own angle and centre on the table, the Canvas split into its quarter turn and the Table turn, and writes it back as version 21 (tickets 1185, 1237)', () => {
      const [opened] = parseProjectsFile(projectFileV15Placement).projects
      // The Canvas at 37.5° opens upright with the whole 37.5° as the Table turn: it shows exactly where it was.
      expect(canvasOf(opened!)).toMatchObject({ name: 'Leaning cuff', technique: 'peyote', orientation: 0, tableTurn: 37.5 })
      // The Frame at 127.5° leaned a quarter turn off the Canvas: its angle is that quarter turn (spec 1234). Its centre in
      // bead widths from the Canvas's origin (1.3 mm each) is turned back by the Table turn, to mm on the Table.
      const frame = frameOf(opened!)!
      expect(frame).toMatchObject({ rows: 5, columns: 6, quarterTurns: 1, angle: 90 })
      expect(frame.centre.x).toBeCloseTo(TWISTED_CENTRE.x, 5)
      expect(frame.centre.y).toBeCloseTo(TWISTED_CENTRE.y, 5)
      // Saved running left, the other way from how it is now woven.
      expect(rowProgressOf(opened!, frameIdIn(opened))).toBe(0)
      // Written back as version 21, its Palette in sections (ADR 0103), the centre in mm and the Table turn kept.
      const stored = JSON.parse(projectFileV15Placement)
      const written = JSON.parse(serializeProject(opened!))
      expect(written).toEqual(twistedAsWritten({ ...stored, projects: [{ ...stored.projects[0], ...inSections(stored.projects[0]) }] }, TWISTED_CENTRE))
      // And read back it is the same Project: the centre, the angle and the Table turn all kept.
      const [again] = parseProjectsFile(JSON.stringify(written)).projects
      expect(again).toEqual(opened)
      expect(canvasOf(again!).tableTurn).toBe(37.5)
      expect(frameOf(again!)).toMatchObject({ angle: 90, centre: frame.centre })
    })

    it('opens a version 15 file whose Frame leans off a quarter turn on the Canvas with its angle rounded to the nearest quarter about its centre, and one that rounding brings into another\'s margin nudged clear (ticket 1237)', () => {
      const file = JSON.parse(projectFileV15Placement)
      const [canvas, frame] = file.projects[0].layers
      // A second Frame at 110° (72.5° off the Canvas), on top of the first, which lies exact at 127.5°.
      file.projects[0].layers = [canvas, frame, { ...frame, id: 'layer-leaning', angle: 110, centre: { x: frame.centre.x, y: frame.centre.y + 0.2 } }]
      const [opened] = parseProjectsFile(JSON.stringify(file)).projects
      const [exact, leaning] = opened!.layers.slice(1) as FrameLayer[]
      expect([exact!.angle, leaning!.angle]).toEqual([90, 90])
      expect(exact!.centre.x).toBeCloseTo(TWISTED_CENTRE.x, 5)
      expect(exact!.centre.y).toBeCloseTo(TWISTED_CENTRE.y, 5)
      expect(frameMet(opened!, frameIdIn(opened!))).toBeUndefined()
      expect(frameMet(opened!, 'layer-leaning' as FrameId)).toBeUndefined()
      expect(leaning!.centre).not.toEqual({ x: exact!.centre.x, y: exact!.centre.y + 0.2 })
    })

    it('opens a version 16 file with its Palette in sections, each code in its own catalog, and writes it back the same (ADR 0103)', () => {
      const [opened] = parseProjectsFile(projectFileV16Sections).projects
      const palette = projectPalette(opened!)
      expect(palette.sections.map((section) => [section.id, section.colors.length])).toEqual([['miyuki-delica', 16], ['custom', 2], ['toho', 1]])
      expect(palette.byHex('#f15b55')).toMatchObject({ code: '341', catalog: 'toho' })
      expect(palette.byHex('#0d0d0d')).toMatchObject({ code: 'DB10', catalog: 'miyuki-delica', family: 'black' })
      // Written back as version 18: the Canvas's 37.5° as its Table turn, the Frame at 90° with its centre in mm (ticket 1237).
      const written = JSON.parse(serializeProject(opened!))
      expect(written).toEqual(twistedAsWritten(JSON.parse(projectFileV16Sections), TWISTED_CENTRE))
      const [again] = parseProjectsFile(JSON.stringify(written)).projects
      expect(again).toEqual(opened)
      expect(canvasOf(opened!)).toMatchObject({ orientation: 0, tableTurn: 37.5 })
      expect(frameOf(opened!)).toMatchObject({ angle: 90, quarterTurns: 1 })
    })

    it('opens a version 19 file with each Frame\'s one Row progress count, and writes it back the same (ticket 1292)', () => {
      const [opened] = parseProjectsFile(projectFileV19).projects
      expect(rowProgressOf(opened!, frameIdIn(opened!))).toBe(3)
      expect(JSON.parse(serializeProject(opened!)).projects[0].layers[1].rowProgress).toBe(3)
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 20 file with its reference image\'s crop, and writes it back the same (ticket 1340)', () => {
      const { projects: [opened], pictures } = parseProjectsFile(projectFileV20Crop)
      expect(opened!.referenceImage?.crop).toEqual({ left: 0.25, top: 0.125, width: 0.5, height: 0.75 })
      const written = JSON.parse(serializeProject(opened!, pictures))
      expect(written).toMatchObject({ version: FILE_VERSION, projects: [{ referenceImage: { crop: { left: 0.25, top: 0.125, width: 0.5, height: 0.75 } } }] })
      expect(parseProjectsFile(JSON.stringify(written)).projects).toEqual([opened])
    })

    it('reads a version 11 library with each Frame\'s one Row progress count (ticket 1292)', () => {
      const [record] = parseRecords(libraryV11).values()
      const held = heldFromRecord(record!, () => false) as Project
      expect(rowProgressOf(held, frameIdIn(held))).toBe(3)
    })

    it('opens a version 22 file and a version 13 library with the Row order\'s start as it was chosen (ticket 1506)', () => {
      // A peyote drawing 7 wide, two passes done from its fourth row, then painted wider and both ways longer.
      const rowStart = { row: 3, fromLast: true, backward: false }
      const [opened] = parseProjectsFile(projectFileV22).projects
      expect(frameOf(opened!)).toMatchObject({ rowProgress: 2, rowStart })
      expect(frameRowOrder(opened!, frameIdIn(opened)).wovenRows).toEqual([3, 2, 1, 0, 4])
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
      const [record] = parseRecords(libraryV13).values()
      expect(frameOf(heldFromRecord(record!, () => false) as Project)).toMatchObject({ rowProgress: 2, rowStart })
    })

    describe('Row progress counted by Drop (ticket 1438)', () => {
      const counts = (project: Project) => framesOf(project).map(({ rowProgress }) => rowProgress)
      // A pair of 2-drop Long diamonds in the second one's point, a 3-drop earring in its strands, a plain 2-drop Frame.
      const byDrop = [15, 4, 2]

      it('opens a version 20 file with the same rows done, a count inside a block at its start, and writes it back so', () => {
        const [opened] = parseProjectsFile(projectFileV20Drop).projects
        expect(counts(opened!)).toEqual(byDrop)
        expect(opened).not.toHaveProperty('progressByDrop')
        const written = serializeProject(opened!)
        expect(JSON.parse(written)).toMatchObject({ version: FILE_VERSION, projects: [{ progressByDrop: true }] })
        expect(parseProjectsFile(written).projects).toEqual([opened])
      })

      it('opens a version 21 file and a version 12 library as they are', () => {
        const [opened] = parseProjectsFile(projectFileV21).projects
        expect(counts(opened!)).toEqual(byDrop)
        expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
        const [record] = parseRecords(libraryV12).values()
        expect(counts(heldFromRecord(record!, () => false) as Project)).toEqual(byDrop)
      })

      it('converts a version 11 library\'s count once, though it is saved, sealed and exported in its stored form', () => {
        const [record] = parseRecords(JSON.stringify({ version: 11, patterns: JSON.parse(projectFileV20Drop).projects })).values()
        const held = heldFromRecord(record!, () => false) as Project
        expect(counts(held)).toEqual(byDrop)
        // Unchanged since it was read, it is saved as it was stored.
        const saved = JSON.stringify({ version: LIBRARY_VERSION, patterns: [JSON.parse(stampOf(held))] })
        const [again] = parseRecords(saved).values()
        const sealed = heldFromRecord(again!, () => true) as SealedProject
        expect(counts(unsealProject(sealed))).toEqual(byDrop)
        expect(counts(parseProjectsFile(serializeStoredProject(sealed.stored)).projects[0]!)).toEqual(byDrop)
        expect(counts(parseProjectsFile(serializeProject(held)).projects[0]!)).toEqual(byDrop)
      })
    })

    it('opens a version 17 file with its Last edited Frame, and writes it back the same (ticket 1220)', () => {
      const [opened] = parseProjectsFile(projectFileV17LastEdited).projects
      expect(lastEditedFrameId(opened!)).toBe(frameIdIn(opened))
      expect(JSON.parse(serializeProject(opened!))).toEqual(twistedAsWritten(JSON.parse(projectFileV17LastEdited), TWISTED_CENTRE))
      // A Frame the file names that the Project lacks is dropped.
      const gone = projectFileV17LastEdited.replace('"lastEditedFrame":"60c4e391-d153-4f64-b487-5e298cfd5fc2"', '"lastEditedFrame":"nobody"')
      expect(parseProjectsFile(gone).projects[0]!.lastEditedFrame).toBeUndefined()
    })

    it('opens a version 12 file whose Canvas a twist left at any angle, and writes it back the same (ticket 0672)', () => {
      const [opened] = parseProjectsFile(projectFileV12Twisted).projects
      expect(canvasOf(opened!)).toMatchObject({ name: 'Twisted fox', orientation: 0, tableTurn: 37.5 })
      const written = JSON.parse(serializeProject(opened!))
      expect(written).toEqual(twistedAsWritten(withDrops(projectFileV12Twisted, FILE_VERSION) as never))
      expect(parseProjectsFile(JSON.stringify(written)).projects).toEqual([opened])
    })

    it('keeps every Frame a version 12 file holds, though the app shows one (ticket 0664)', () => {
      const file = JSON.parse(projectFileV12)
      const second = { ...file.projects[0].layers[1], id: 'layer-second' }
      file.projects[0].layers.push(second)
      const [opened] = parseProjectsFile(JSON.stringify(file)).projects
      expect(opened!.layers.map((layer) => layer.id)).toEqual(['layer-canvas', 'layer-frame', 'layer-second'])
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })

    it('opens a version 5 file written on Delica with the twelve and an added color showing the same swatches (ticket 0528)', () => {
      const [project] = parseProjectsFile(projectFileV5Delica).projects
      // Delica's default colors are its codes since ticket 1070, so each of the twelve is the added color of its hex.
      expect(project!.palette).toEqual([...BUILT_IN_COLORS.map((color) => addedColorId(color.hex)), 'added-123456'])
      expect(project).not.toHaveProperty('removedDefaults')
      expect(parseProjectsFile(serializeProject(project!)).projects).toEqual([project])
    })

    it('opens a Kite saved on its old layout on the new one at the same Rows, each bead whose row and place remain in its colour (ticket 0874)', () => {
      const [opened] = parseProjectsFile(projectFileV14OldKite).projects
      // Its saved rectangle, the new layout laid in it, until a Rows change lays it out again.
      expect(frameSheetOf(opened)).toMatchObject({ rows: 40, columns: 11, shape: 'kite', settings: { rows: 21 } })
      const geometry = frameGeometryOf(opened!, frameIdIn(opened))
      expect(geometry.positions()).toHaveLength(242)
      const RED = '#e63746'
      const BLUE = '#2f6fed'
      const GOLD = '#d9b94f'
      // Row 4 holds two beads a wing now and row 5 three, so the old places past them are not shown or counted.
      const kept = beadsOfLayer(opened, frameIdIn(opened))!
      expect(kept).toEqual({ 0: { 0: RED, 1: RED }, 3: { 0: BLUE, 1: BLUE, 2: BLUE, 3: BLUE, 4: BLUE, 5: BLUE }, 4: { 6: RED, 7: RED }, 20: { 0: GOLD, 1: GOLD } })
      const shown = geometry.positions().filter(({ row, column }) => kept[row]?.[column] !== undefined)
      expect(shown.map(({ row, column }) => `${row}:${column}`)).toEqual(['0:0', '0:1', '3:0', '3:2', '3:1', '3:3', '20:0', '20:1'])
      // Row progress stays on row 4, now read back from the right wing.
      expect(rowProgressOf(opened!, frameIdIn(opened))).toBe(3)
      expect(frameRowOrder(opened!, frameIdIn(opened)).stepOf?.(3)).toEqual({ kind: 'row', number: 4 })
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])

      // Back at the first row, a Rows change lays it out in its own rectangle and folds the beads with no place.
      const regrown = changeFrame(moveToRow(opened!, 0, frameIdIn(opened)), { settings: { rows: 22 } }, frameIdIn(moveToRow(opened!, 0, frameIdIn(opened))))
      if (regrown.kind !== 'changed') throw new Error(regrown.kind)
      expect(frameOf(regrown.project)).toMatchObject({ ...customFrameSize('kite', { rows: 22 }, undefined, {}, frameWeave(opened!, frameIdIn(opened)).cell), folded: { 3: { 4: BLUE, 5: BLUE }, 4: { 6: RED, 7: RED } } })
    })

    it('opens a Star saved on the old layout of whole-square arms on the new one at the same Part size, keeping what colours it can place (ticket 0875)', () => {
      const [opened] = parseProjectsFile(projectFileV14OldStar).projects
      expect(frameOf(opened!)).toMatchObject({ shape: 'star', settings: { partSize: 5 } })
      expect(frameGeometryOf(opened!, frameIdIn(opened)).positions()).toHaveLength(125)
      // A bead keeps its name: a square's round keeps its colours where the new round has that name.
      const beads = beadsOfLayer(opened!, frameIdIn(opened!))!
      expect([0, 9].map((column) => beads[0]![column])).toEqual(['#d9b94f', '#d9b94f'])
      expect(beads[3]![1]).toBe('#f2c94c')
      // The old names the new layout lacks are kept as Folded beads: not counted, and written back the same.
      expect(Object.keys(beads[0]!)).toHaveLength(20)
      expect(computeColorQuantities(opened!, projectPalette(opened!), frameIdIn(opened)).reduce((sum, { count }) => sum + count, 0)).toBe(245)
      expect(wordChartOf(opened!, frameIdIn(opened))!.rows).toHaveLength(5 * 5 + 5)
      expect(parseProjectsFile(serializeProject(opened!)).projects).toEqual([opened])
    })
  })
})

describe('swatch codes in a file (ticket 0538)', () => {
  it('writes them in version 8, reads them back, and opens a version 7 file as it was', () => {
    const [seven] = parseProjectsFile(projectFileV7).projects
    expect(seven!.paletteCodes).toBeUndefined()
    const coded = { ...seven!, palette: [...seven!.palette, 'added-123456'], paletteCodes: { '#123456': { catalog: 'miyuki-delica', code: 'DB1' } } }
    expect(parseProjectsFile(serializeProject(coded)).projects[0]!.paletteCodes).toEqual({ '#123456': { catalog: 'miyuki-delica', code: 'DB1' } })
  })
})
