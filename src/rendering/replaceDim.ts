import { colorAt, forEachBead, type BeadMap } from '../domain/canvas'
import type { FrameRef, GridPosition } from '../domain/grid'
import type { LayerGeometry } from '../domain/layerGeometry'
import { frameById, type Layered } from '../domain/layerRecord'
import { canvasWeave, frameWeave } from '../domain/layerWeave'
import type { ReplaceLook } from '../domain/replaceColor'
import type { Weave } from '../domain/weave'
import type { Loop } from './areaOutline'
import { beadAreaOf, loopsOf, type BeadArea } from './beadArea'
import { BEAD_GAP_PX, drawsTouching, type DrawingContext, type ProjectTheme } from './beadLook'
import { boxesOf, cellsAt, cornerOf } from './passCells'
import type { Space } from './space'
import type { ViewLayer } from './surfaceView'

/** `--replace-dim-opacity`, `--replace-dim-row-mark`, `--replace-outline-width` and `--replace-outline-case`.
 * @internal The test reads them. */
export const REPLACE_DIM = { opacity: 0.22, rowMark: 0.3, outlinePx: 2, casePx: 1 }

/** The two lines at most, of a bead's short side: zoomed out they thin with it, never covering it. */
const MOST_OF_BEAD = 0.25

/** Of a rounded corner: the lines are straight edges alone (ADR 0104), and one cut shows on a round bead. */
const CORNER_EDGES = 3

const dimLooks = new WeakMap<ProjectTheme, ProjectTheme>()

/** For a bead drawn `dimmed` that would not change. One object per theme, so its colors stay kept. */
export function dimLook(theme: ProjectTheme): ProjectTheme {
  let look = dimLooks.get(theme)
  if (!look) {
    look = { ...theme, finished: { grey: false, opacity: REPLACE_DIM.opacity, whole: true } }
    dimLooks.set(theme, look)
  }
  return look
}

export interface Standing {
  beads: BeadMap
  shown?: ReplaceLook['shown']
}

const NO_BEADS: BeadMap = {}

export function standingOn(project: Layered, layer: ViewLayer, look: ReplaceLook | undefined): Standing | undefined {
  return look && { beads: look.beads.get(layer === 'canvas' ? project.layers[0].id : layer) ?? NO_BEADS, shown: look.shown }
}

type Letters = Readonly<Record<string, string>> | undefined

/** What a painted bead is shown in, and whether it dims. */
export function shownOn(standing: Standing | undefined, { row, column }: GridPosition, painted: string, letters: Letters): { color: string; stays: boolean; letter: string | undefined } {
  const stays = !!standing && colorAt(standing.beads, row, column) === null
  const shown = stays ? undefined : standing?.shown
  return { color: shown?.hex ?? painted, stays, letter: letters && (shown ? shown.letter : letters[painted]) }
}

interface Traced {
  key: string
  area: BeadArea
  /** At the zoom last drawn: the outline and the line inside it. */
  lines?: { at: string; loops: { loop: Loop; box: Bounds }[][] }
}

interface Bounds {
  left: number
  right: number
  top: number
  bottom: number
}

/** Kept with the beads it goes round: a pan, a zoom or the pointer draws it again and must not walk them. */
const areas = new WeakMap<BeadMap, Traced>()

function tracedOf(beads: BeadMap, project: Layered, layer: ViewLayer, sheet: { space: Space; geometry: LayerGeometry } | undefined): Traced {
  const { beads: _beads, centre: _centre, ...frame } = (layer !== 'canvas' && frameById(project, layer)) || {}
  const key = JSON.stringify([layer, layer === 'canvas' ? canvasWeave(project) : frame])
  const kept = areas.get(beads)
  if (kept?.key === key) return kept
  const positions: GridPosition[] = []
  forEachBead(beads, (row, column) => positions.push({ row, column }))
  const boxOf = boxesOf(canvasWeave(project))
  const cells = sheet ? cellsAt(project, sheet.space, sheet.geometry, positions, layer as FrameRef) : positions.map((position) => ({ ...boxOf(position.row, position.column), color: null, position }))
  const traced = { key, area: beadAreaOf(cells) }
  areas.set(beads, traced)
  return traced
}

function boundsOf(loop: Loop): Bounds {
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
  for (const { x, y } of loop) {
    bounds.left = Math.min(bounds.left, x)
    bounds.right = Math.max(bounds.right, x)
    bounds.top = Math.min(bounds.top, y)
    bounds.bottom = Math.max(bounds.bottom, y)
  }
  return bounds
}

/** From the middle of an edge, so it needs no closing, which costs by the shapes already in the path. */
function traceLoop(context: DrawingContext, loop: Loop): void {
  const [last, first] = [loop.at(-1)!, loop[0]!]
  const start = [(last.x + first.x) / 2, (last.y + first.y) / 2] as const
  context.moveTo(...start)
  for (const { x, y } of loop) context.lineTo(x, y)
  context.lineTo(...start)
}

/** Round the beads that would change, along their own edges just inside them, in the layer's px. `sheet` is the
 * Frame's, none for the Canvas; `zoom` is how many screen px one of the layer's is; `view` culls. */
export function drawStandingOutline(context: DrawingContext, standing: Standing, { project, layer, sheet, zoom, view, theme }: { project: Layered; layer: ViewLayer; sheet?: { space: Space; geometry: LayerGeometry }; zoom: number; view: Bounds; theme: ProjectTheme }): void {
  const weave: Weave = layer === 'canvas' ? canvasWeave(project) : frameWeave(project, layer)
  const traced = tracedOf(standing.beads, project, layer, sheet)
  const bead = boxesOf(weave)(0, 0)
  const thin = Math.min(1 / zoom, (Math.min(bead.width, bead.height) * MOST_OF_BEAD) / (REPLACE_DIM.outlinePx + REPLACE_DIM.casePx))
  const [outline, inner] = [REPLACE_DIM.outlinePx * thin, REPLACE_DIM.casePx * thin]
  const touching = drawsTouching(cornerOf(weave, 0), bead.width, theme)
  const edge = touching ? 0 : BEAD_GAP_PX / 2
  const at = `${thin}|${touching}`
  if (traced.lines?.at !== at) {
    const loops = [edge + outline / 2, edge + outline + inner / 2].map((inset) => loopsOf(traced.area, -inset, weave, theme, CORNER_EDGES).map((loop) => ({ loop, box: boundsOf(loop) })))
    traced.lines = { at, loops }
  }
  const seen = ({ box }: { box: Bounds }) => box.right >= view.left && box.left <= view.right && box.bottom >= view.top && box.top <= view.bottom
  const strokes = [[theme.outline, outline], [theme.canvas, inner]] as const
  strokes.forEach(([color, width], line) => {
    context.strokeStyle = color
    context.lineWidth = width
    context.beginPath()
    for (const each of traced.lines!.loops[line]!) if (seen(each)) traceLoop(context, each.loop)
    context.stroke()
  })
  // Emptied: WebKit moves the current path again at every later change of transform (ADR 0104).
  context.beginPath()
}
