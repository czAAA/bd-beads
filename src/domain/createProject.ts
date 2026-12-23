import { DEFAULT_BEAD, beadCopy, beadLabel, findBead } from './beads'
import { beadsFromColors, type Rect } from './canvas'
import type { FrameRef } from './grid'
import { canvasRectCentre } from './sheets'
import { weaveOf } from './layerWeave'
import { layerIds, withCanvas, withFrameFields, withLayer, firstFrameId, frameById } from './layerRecord'
import { normalizeMakerName } from './makerName'
import { codesOfColors, defaultPalette, defaultPaletteIds, type PaletteCodes, type PaletteIds } from './palette'
import { lettersOfPalette } from './paletteEdits'
import type { Background, Grid, Project } from './project'
import { gridFromSize, type StatedSize } from './projectSize'
import { DEFAULT_TECHNIQUE, startOrientation, type Technique, type TechniqueSettings } from './weave'

// A new peyote Canvas starts turned a quarter, so its staggered columns lie as staggered rows, the way a weaver
// pictures it; one made from a picture starts upright, the way the converter showed it.

export interface CreateProjectInput {
  /** Blank or omitted defaults to the bead's label. New Project never sends it blank: it names an unnamed Project
   * "Project 1" first. */
  name?: string
  technique: Technique
  /** One left out is its default. */
  techniqueSettings?: TechniqueSettings
  /** For both layers; left out, they show the device's last pick. */
  background?: Background
  beadId: string
  /** In beads or mm/cm, converted once and not remembered (ADR 0026). Left out: no Frame. */
  size?: StatedSize
  /** Blank or omitted keeps the device-wide one. */
  makerName?: string
}

/** The Homepage's first Project starts on the Starters' own instead (FIRST_PROJECT_START). */
export const NEW_PROJECT_DEFAULTS: Readonly<CreateProjectInput> = { technique: DEFAULT_TECHNIQUE, beadId: DEFAULT_BEAD.id }

export function createProject(input: CreateProjectInput): Project {
  const bead = findBead(input.beadId)
  if (!bead) {
    throw new Error(`Unknown bead id: ${input.beadId}`)
  }

  const created = weaveOf(input)
  const dimensions = input.size ? gridFromSize(input.size, bead, created.technique) : undefined
  const now = Date.now()
  const name = input.name?.trim() || beadLabel(bead)
  const makerName = normalizeMakerName(input.makerName ?? '')

  // The Bead's default colors with their codes; from then on the Palette is its own (ADR 0103).
  const palette = defaultPaletteIds(defaultPalette(bead.id))
  const codes = codesOfColors(defaultPalette(bead.id))
  const layer = {
    ...created,
    beadId: bead.id,
    bead: beadCopy(bead),
    ...(input.background !== undefined ? { background: input.background } : {}),
    beads: {},
  }
  const ids = { canvas: layerIds.canvas(), frame: layerIds.frame() }
  const canvas = { id: ids.canvas, name, ...layer, orientation: startOrientation(created.technique) }
  // The Frame starts on the Canvas's first positions, from then on on its own.
  const frame = dimensions && { id: ids.frame, ...layer, columns: dimensions.columns, rows: dimensions.rows, angle: canvas.orientation, centre: canvasRectCentre({ layers: [canvas] }, { row: 0, column: 0, ...dimensions }), rowProgress: 0 }
  return {
    id: crypto.randomUUID(),
    layers: [canvas, ...(frame ? [frame] : [])],
    palette,
    ...(Object.keys(codes).length > 0 ? { paletteCodes: codes } : {}),
    paletteLetters: lettersOfPalette(palette, undefined),
    ...(makerName ? { makerName } : {}),
    createdAt: now,
    updatedAt: now,
  }
}

export interface CreateProjectFromImageInput extends CreateProjectInput {
  /** A picture needs a Frame to land in; its size is also the grid it was sampled at. */
  size: StatedSize
  /** Sampled at the Project's own Frame size. */
  grid: Grid
  /** Left out, the built-in colors. */
  palette?: { ids: PaletteIds; codes: PaletteCodes }
  /** `size` and `grid` are the Frame's own rows, and the Frame lies a quarter turned. */
  turned?: boolean
}

function dimensionsOf(project: Project, ref: FrameRef): Pick<Rect, 'rows' | 'columns'> {
  const { rows, columns } = frameById(project, ref)!
  return { rows, columns }
}

/** Conversion never edits an open Project (ADR 0010). The grid is fitted to the stated dimensions (missing cells
 * empty, surplus dropped), so they never disagree. */
export function createProjectFromImage(input: CreateProjectFromImageInput): Project {
  const upright = withCanvas(createProject(input), { orientation: 0 })
  const ref = firstFrameId(upright)
  // A Frame turned a quarter clockwise: its own rows lie down the Canvas's columns.
  const { rows, columns } = dimensionsOf(upright, ref)
  const centre = canvasRectCentre(upright, { row: 0, column: 0, rows: input.turned ? columns : rows, columns: input.turned ? rows : columns })
  const project = withFrameFields(upright, { angle: input.turned ? 90 : 0, centre, rowProgress: 0 }, ref)
  const frame = frameById(project, ref)!
  const palette = input.palette
  const cells = Array.from({ length: frame.rows }, (_row, rowIndex) =>
    Array.from({ length: frame.columns }, (_cell, columnIndex) => input.grid[rowIndex]?.[columnIndex]?.color ?? null),
  )

  return {
    ...withLayer(project, ref, { beads: beadsFromColors(cells) }),
    ...(palette
      ? {
          palette: [...palette.ids],
          paletteLetters: lettersOfPalette(palette.ids, undefined),
          ...(Object.keys(palette.codes).length > 0 ? { paletteCodes: { ...palette.codes } } : {}),
        }
      : {}),
  }
}
