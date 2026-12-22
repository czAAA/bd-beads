import { beadsFromColors } from '../../domain/canvas'
import { createProject } from '../../domain/createProject'
import { addUsedColor, addedColorId, defaultPalette, type PaletteColor } from '../../domain/palette'
import { setPalette } from '../../domain/paletteEdits'
import type { GridPosition } from '../../domain/grid'
import { withLayer, firstFrameId } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { starterById } from '../../domain/starters'
import { DEFAULT_TECHNIQUE, type Technique } from '../../domain/weave'
import type { Translations } from '../../i18n/translations'
import { PEACOCK_CUFF, PEACOCK_RING, type PeacockDrawing, type PeacockPart } from './peacock'

// "Ring" is the one the tour plays on; "Heart" and "Bracelet" only its Saved Projects lists.

const DEMO_BEAD = 'miyuki/delica/11-0'

/** A real Delica 11/0 code with its measured color. */
function demoDefault(family: string): PaletteColor {
  return defaultPalette(DEMO_BEAD).find((color) => color.family === family)!
}

/** Its Bead's default colors, and the three the peacock needs that they lack (teal, deep blue, deep green). */
export const DEMO_COLORS = {
  W: demoDefault('white').hex,
  Y: demoDefault('yellow').hex,
  R: demoDefault('red').hex,
  B: demoDefault('blue').hex,
  G: demoDefault('green').hex,
  D: demoDefault('gold').hex,
  T: '#17c3c9',
  N: '#1c1f6e',
  E: '#0c4a3a',
} as const

export type DemoColor = keyof typeof DEMO_COLORS

/** Added to Ring's Palette as Custom color adds them: the eye's teal, its deep blue pupil and the deep green ground. */
const DEMO_OWN_COLORS: readonly DemoColor[] = ['T', 'N', 'E']

/** Its Bead's default color, or for Ring's own three the Custom color it adds. */
export function demoSwatchId(color: DemoColor): string {
  return defaultPalette(DEMO_BEAD).find((builtIn) => builtIn.hex === DEMO_COLORS[color])?.id ?? addedColorId(DEMO_COLORS[color])
}

/** A barb is the eye's green, the ground deep green. */
export const PEACOCK_COLORS: Record<PeacockPart, DemoColor> = { G: 'G', D: 'D', T: 'T', B: 'B', N: 'N', g: 'G', '.': 'E' }

/** `.` is an empty position. */
function colorsOf(rows: readonly string[]): (string | null)[][] {
  return rows.map((row) => [...row].map((letter) => (letter === '.' ? null : DEMO_COLORS[letter as DemoColor])))
}

/** The same size as the Ring's Frame, whose place it takes; its Technique (peyote) is the one the Ring is woven in. */
export const DEMO_STARTER = 'ringChevrons'
export const DEMO_TECHNIQUE: Technique = starterById(DEMO_STARTER).weave.technique

function demoProject(name: string, frameRows?: readonly string[], technique: Technique = DEFAULT_TECHNIQUE): Project {
  const size = frameRows ? { unit: 'beads' as const, width: frameRows[0].length, height: frameRows.length } : undefined
  const project = createProject({ name, technique, beadId: DEMO_BEAD, size, background: 1 })
  return frameRows ? withLayer(project, firstFrameId(project), { beads: beadsFromColors(colorsOf(frameRows)) }) : project
}

const HEART = [
  '...........',
  '..RR...RR..',
  '.RRRR.RRRR.',
  '.RWRRRRRRR.',
  '.RRRRRRRRR.',
  '..RRRRRRR..',
  '...RRRRR...',
  '....RRR....',
  '.....R.....',
  '...........',
]

const BRACELET = Array.from({ length: 24 }, (_, row) =>
  Array.from({ length: 7 }, (_, column) => (Math.abs(column - 3) === (row % 6 < 3 ? row % 3 : 3 - (row % 3)) ? 'B' : row % 6 === 0 ? 'Y' : 'W')).join(''),
)

/** In its Palette's last slots. */
function withOwnColors(project: Project): Project {
  const palette = DEMO_OWN_COLORS.reduce((ids, color) => addUsedColor(ids, DEMO_COLORS[color], project.paletteCodes).ids, project.palette)
  return setPalette(project, palette)
}

/** Ring is the newest, so it is the one that opens; its Canvas keeps the quarter turn a new peyote Project starts
 * with, so its band lies across the demo's wide box the way a ring is woven. */
export function demoLibrary(t: Translations): Project[] {
  const { ring, heart, bracelet } = t.homepage.inside.demo
  const earlier = (project: Project, minutes: number) => ({ ...project, updatedAt: project.updatedAt - minutes * 60_000, createdAt: project.createdAt - minutes * 60_000 })
  return [earlier(demoProject(bracelet, BRACELET), 2), earlier(demoProject(heart, HEART), 1), withOwnColors(demoProject(ring, undefined, DEMO_TECHNIQUE))]
}

/** On Ring's turned Canvas: its rows are the beads along the piece as it lies across, its columns the lines, top to
 * bottom. It starts on an even column, as a peyote Frame must. */
export interface DemoFrame {
  row: number
  column: number
  rows: number
  columns: number
}

/** The size of the Starters' rings at their 54 mm, DEMO_STARTER's among them. */
export const DEMO_FRAME: DemoFrame = { row: 10, column: 12, rows: PEACOCK_RING.length, columns: PEACOCK_RING.lines }

/** Its middle is where the band's is. */
export const DEMO_CUFF: DemoFrame = {
  row: DEMO_FRAME.row - (PEACOCK_CUFF.length - PEACOCK_RING.length) / 2,
  column: DEMO_FRAME.column - (PEACOCK_CUFF.lines - PEACOCK_RING.lines) / 2,
  rows: PEACOCK_CUFF.length,
  columns: PEACOCK_CUFF.lines,
}

/** `line` is the Frame's column, `along` its row. On the turned Canvas the rows run right to left, so the piece's
 * start is at the right and every eye reads the same. */
export function onCanvas(frame: DemoFrame, line: number, along: number): GridPosition {
  return { row: frame.row + along, column: frame.column + line }
}

/** They cut the band into 4 strips an eye long. */
export const DEMO_RING_AXES = PEACOCK_RING.length / PEACOCK_RING.period - 1

/** Between its 3 eyes: Colors built in paints a pupil in each. */
export const DEMO_CUFF_AXES = PEACOCK_CUFF.length / PEACOCK_CUFF.period - 1

/** The first two from the left as the band lies: the first row draws its eye in one, the Mirror row again in the
 * other. */
export const DEMO_FIRST_STRIP = DEMO_RING_AXES
export const DEMO_MIRROR_STRIP = DEMO_RING_AXES - 1

/** By line and how far along: on the ground beside the first eye, where the second eye leaves ground too. */
export const DEMO_EDIT_BEADS: readonly (readonly [number, number])[] = [[4, 27], [4, 26], [4, 25]]

/** By line and how far along: in the middle of the band, so the Radial toolbox opens with room all round it. */
export const DEMO_TOOLBOX_BEADS: readonly (readonly [number, number])[] = [[3, 19], [3, 18], [3, 17]]

/** A row of the Frame for each bead along the piece. */
function frameColors(drawing: PeacockDrawing): string[][] {
  return Array.from({ length: drawing.length }, (_, along) => drawing.rows.map((line) => DEMO_COLORS[PEACOCK_COLORS[line[along] as PeacockPart]]))
}

/** The cuff the tour traces, finished as the tour leaves it at the end of Reference image (no purple pupils), on a
 * Canvas turned as a new peyote Project's is, so it lies across as it is woven. */
export function wovenCuff(): Project {
  const size = { unit: 'beads' as const, width: PEACOCK_CUFF.lines, height: PEACOCK_CUFF.length }
  const project = createProject({ name: '', technique: DEMO_TECHNIQUE, beadId: DEMO_BEAD, size, background: 1 })
  return withLayer(project, firstFrameId(project), { beads: beadsFromColors(frameColors(PEACOCK_CUFF)) })
}

/** In beads, either side of the cuff's Frame. */
export const DEMO_VIEW_MARGIN = 4
